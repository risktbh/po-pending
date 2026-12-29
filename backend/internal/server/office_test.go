package server

import (
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"pending/internal/game"
	"strings"
	"testing"
)

func TestOffice(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL")
	}
	u, err := url.Parse(dsn)
	require.NoError(t, err)
	require.True(t, strings.HasSuffix(u.Path, "_test"), "only databases ending in _test may be used")
	db := Connect(dsn)
	Seed(db)
	Seed(db)
	fake := &testDialogue{}
	api := newWithDialogue(db, uuid.NewString(), "", false, fake)
	t.Setenv("AI_DAILY_REQUEST_LIMIT", "1")
	t.Setenv("AI_ENABLE_USAGE_LOGGING", "true")
	var token, version, key string
	var cookie *http.Cookie
	call := func(method, path, body string, status int) any {
		req := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("X-PO-CSRF", "1")
		req.Header.Set("If-Match", version)
		req.Header.Set("Idempotency-Key", key)
		if cookie != nil {
			req.AddCookie(cookie)
		}
		res := httptest.NewRecorder()
		api.ServeHTTP(res, req)
		require.Equal(t, status, res.Code, "%s %s %s", method, path, res.Body.String())
		if status == 204 {
			return nil
		}
		var out M
		require.NoError(t, json.Unmarshal(res.Body.Bytes(), &out))
		if status < 300 {
			if m, ok := out["data"].(M); ok {
				if val, ok := m["access_token"]; ok {
					token = val.(string)
					cookie = res.Result().Cookies()[0]
				}
				if v, ok := m["version"]; ok {
					version = fmt.Sprint(v)
				}
			}
		}
		return out["data"]
	}
	call("POST", "/auth/register", "{}", 422)
	call("POST", "/auth/guest", "", 201)
	old := cookie
	call("POST", "/auth/refresh", "", 200)
	require.NotEqual(t, old.Value, cookie.Value)
	body := `{"name":"Ayu","avatar":1,"difficulty":"Normal","slot":1,"campaign":"standard"}`
	key = uuid.NewString()
	first := call("POST", "/saves", body, 201).(M)
	base := "/saves/" + first["id"].(string)
	defer db.Exec("delete from game_saves where id=?", first["id"])
	send := func(path string, x any, status int) {
		key = uuid.NewString()
		call("POST", base+path, jsonText(x), status)
	}

	sid := first["id"].(string)
	r := Repo{db: db, save: sid}
	profile := func() *Profile { return r.profile() }

	send("/world/checkpoint", M{"Enabled": true}, 200)
	send("/world/checkpoint", M{"Floor": "P", "X": 6, "Y": 1}, 409)
	send("/world/transition", M{"Floor": "P", "X": 6, "Y": 2, "To": "G"}, 200)
	send("/attendance/clock-in", M{}, 409)
	send("/attendance/clock-in", M{"Floor": "G", "X": 5, "Y": 9}, 200)
	send("/attendance/clock-in", M{}, 409)
	send("/world/transition", M{"Floor": "G", "X": 7, "Y": 1, "To": "2"}, 200)
	send("/pantry/drink", M{"Index": 2}, 409)
	payload := M{"Floor": "2", "X": 14, "Y": 2, "Index": 2}
	send("/pantry/drink", payload, 200)
	call("POST", base+"/pantry/drink", jsonText(payload), 200)
	require.Equal(t, 985000, profile().Wallet)
	send("/player/actions/coffee", M{}, 409)
	send("/pantry/drink", payload, 409)
	send("/desk/items/equip", M{"Floor": "2", "X": 7, "Y": 9, "Item": "1"}, 409)
	send("/shop/items/1/purchase", M{}, 200)
	send("/desk/items/equip", M{"Floor": "2", "X": 7, "Y": 9, "Item": "1"}, 200)
	send("/desk/items/equip", M{"Item": "1", "Index": 1}, 409)
	send("/world/npcs/0/interact", M{"Floor": "2", "X": 3, "Y": 3, "Action": "review", "Order": r.one("select id from purchase_requests where game_save_id=? and code=1", sid)["id"]}, 200)
	row := r.one("select p.id,t.vendor from purchase_requests p join request_templates t on t.code=p.code where p.game_save_id=? and p.code=1", sid)
	send("/purchase-requests/"+row["id"].(string)+"/review", M{"vendor": row["vendor"], "status": "Approved"}, 200)
	order := r.one(shipmentSQL, sid)
	r.exec("update game_saves set current_minute=550 where id=?", sid)
	send("/meetings/1/join", M{"Floor": "2", "X": 3, "Y": 13}, 200)
	send("/meetings/1/respond", M{"Answer": "guess", "Order": order["id"]}, 409)
	send("/meetings/1/respond", M{"Answer": "check"}, 200)
	send("/meetings/1/respond", M{"Answer": "check"}, 409)
	send("/world/transition", M{"Floor": "2", "X": 8, "Y": 1, "To": "4"}, 200)
	send("/canteen/purchase", M{"Floor": "4", "X": 3, "Y": 6, "Index": 5}, 200)
	send("/player/actions/lunch", M{}, 409)
	require.Equal(t, 915000, profile().Wallet)
	send("/world/transition", M{"Floor": "4", "X": 8, "Y": 1, "To": "G"}, 200)
	inspect := M{"Floor": "G", "X": 11, "Y": 10, "Order": order["id"], "Qty": 0, "SKU": order["sku"], "Answer": "accept"}
	path := "/world/interactions/box/execute"
	send(path, inspect, 404)
	r.exec("update purchase_orders set expected_delivery_day=1 where game_save_id=?", sid)
	send(path, inspect, 409)
	inspect["Qty"] = order["quantity"]
	send(path, inspect, 200)
	send(path, inspect, 404)
	require.Equal(t, 1, r.count("select count(*) from goods_receipts where game_save_id=?", sid))
	send("/attendance/clock-out", M{"Floor": "G", "X": 5, "Y": 9}, 200)
	send("/attendance/clock-out", M{}, 409)
	require.Equal(t, 1, profile().Badges["51"])
	require.Equal(t, 1, r.count("select count(*) from daily_reports where game_save_id=?", sid))
	call("GET", base+"/simulation", "", 200)
	send("/clock/next-day", M{}, 200)
	s := call("GET", base+"/world/state", "", 200).(M)
	require.Equal(t, "P", s["Floor"])
	require.Equal(t, false, s["In"])
}
func TestOfficeRules(t *testing.T) {
	require.Equal(t, weather("abc", 1), weather("abc", 1))
	require.Equal(t, "IN_MEETING", employees(game.Clock{CurrentDay: 1, CurrentMinute: 550})["0"].Status)
	require.Equal(t, "4", employees(game.Clock{CurrentDay: 1, CurrentMinute: 732})["5"].Floor)
	for id, f := range floors {
		a := tile{f.Spawn[0], f.Spawn[1]}
		require.True(t, reachable(id, a, a))
		require.False(t, reachable(id, a, tile{-1, -1}))
	}
}
