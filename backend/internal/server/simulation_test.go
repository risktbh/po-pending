package server

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
)

type testDialogue struct{ calls int }

func (f *testDialogue) Pick(context.Context, []string, string, []string) (int, int, error) {
	f.calls++
	return 1, 12, nil
}

func TestSimulation(t *testing.T) {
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
	read := func() M { return call("GET", base+"/simulation", "", 200).(M) }
	send("/tutorial/skip", M{}, 200)
	// Exercise explicit stories independently of random draws.
	require.NoError(t, db.Exec("update simulation_states set generated=5 where game_save_id=?", first["id"]).Error)
	key = uuid.NewString()
	call("PATCH", base+"/ai/preferences", `{"Mode":"AUTO","External":true}`, 200)
	m := read()
	require.Len(t, m["market"], 8)
	require.Len(t, m["npcs"], 25)
	q := m["quotes"].([]any)[1].(M)
	require.EqualValues(t, 11800000, q["unit_price"])
	review := "/purchase-requests/" + call("GET", base+"/purchase-requests", "", 200).([]any)[0].(M)["id"].(string) + "/review"
	for _, s := range []string{"In Review", "RFQ", "Pending Approval"} {
		send(review, M{"status": s, "vendor": 1}, 200)
	}
	send("/negotiations", M{"quotation_id": q["id"], "target": 11000000}, 200)
	session := read()["sessions"].([]any)[0].(M)
	require.Nil(t, session["reserve"])
	path := "/negotiations/" + session["id"].(string)
	p := call("POST", base+path+"/message", `{"message":"Rp11 juta per unit"}`, 200).(M)["proposal"]
	send("/events/story", M{"Code": 1}, 409)
	send("/events/story", M{"Code": 39}, 200)
	gift := read()["events"].([]any)[0].(M)
	send("/events/"+gift["id"].(string)+"/resolve", M{"Choice": 1}, 200)
	require.EqualValues(t, 82, read()["state"].(M)["integrity"])
	codes := make(chan int, 2)
	offerKey := uuid.NewString()
	for range 2 {
		go func(ver, auth string) {
			req := httptest.NewRequest("POST", "/api/v1"+base+path+"/offer", strings.NewReader(jsonText(p)))
			req.Header.Set("Authorization", "Bearer "+auth)
			req.Header.Set("If-Match", ver)
			req.Header.Set("Idempotency-Key", offerKey)
			w := httptest.NewRecorder()
			api.ServeHTTP(w, req)
			codes <- w.Code
		}(version, token)
	}
	for range 2 {
		require.Equal(t, 200, <-codes)
	}
	key = offerKey
	call("POST", base+path+"/offer", jsonText(p), 200)
	require.EqualValues(t, 1, read()["sessions"].([]any)[0].(M)["round"])
	send(path+"/offer", p, 409)
	require.Empty(t, read()["rounds"])
	send("/player/actions/short-walk", M{}, 200)
	send("/clock/sync", M{}, 200)
	require.Equal(t, "COUNTER_OFFER", read()["rounds"].([]any)[0].(M)["decision"])
	require.Equal(t, 1, fake.calls)
	require.EqualValues(t, 12, read()["usage"].(M)["tokens"])
	send(path+"/accept", M{}, 200)
	call("POST", base+path+"/accept", "{}", 200)
	m = read()
	require.Len(t, m["revisions"], 1)
	q = m["quotes"].([]any)[1].(M)
	require.EqualValues(t, 118150000, q["original_total"])
	require.Less(t, q["total_amount"], q["original_total"])

	pr := "/purchase-requests/" + call("GET", base+"/purchase-requests", "", 200).([]any)[0].(M)["id"].(string) + "/review"
	require.Equal(t, "RFQ", q["progress"])
	for _, s := range []string{"Pending Approval", "Approved"} {
		send(pr, M{"status": s, "vendor": 1}, 200)
	}
	require.Equal(t, q["total_amount"], read()["orders"].([]any)[0].(M)["total_amount"])
	send("/events/story", M{"Code": 1}, 200)
	require.EqualValues(t, 10, read()["events"].([]any)[0].(M)["npc_code"])
	send("/events/story", M{"Code": 17}, 200)
	for j := 1; j <= 3; j++ {
		var ev M
		for _, row := range read()["events"].([]any) {
			e := row.(M)
			if num(e, "code") == 17 && num(e, "stage") == j {
				ev = e
			}
		}
		require.NotNil(t, ev)
		endpoint := "/events/" + ev["id"].(string) + "/resolve"
		send(endpoint, M{"Choice": 1}, 200)
		send(endpoint, M{"Choice": 1}, 404)
		if j < 3 {
			db.Exec("update game_saves set current_minute=current_minute+26 where id=?", first["id"])
			send("/clock/sync", M{}, 200)
		}
	}
	for _, table := range []string{"invoice_checks", "budget_transactions"} {
		fix := "update " + table + " set amount=? where game_save_id=?"
		require.NoError(t, db.Exec(fix, 1, first["id"]).Error)
		send(pr, M{"status": "Completed", "vendor": 1}, 409)
		snapshot := read()
		require.EqualValues(t, 0, snapshot["budget"].(M)["spent_amount"])
		require.Equal(t, false, snapshot["orders"].([]any)[0].(M)["verified"])
		require.NoError(t, db.Exec(fix, q["total_amount"], first["id"]).Error)
	}
	send(pr, M{"status": "Completed", "vendor": 1}, 200)
	send(pr, M{"status": "Completed", "vendor": 1}, 409)
	b := call("GET", base+"/finance/budget", "", 200).(M)
	require.Equal(t, q["total_amount"], b["spent_amount"])
	require.EqualValues(t, 0, b["committed_amount"])
	require.True(t, read()["orders"].([]any)[0].(M)["verified"].(bool))
	require.EqualValues(t, num(b, "available_budget")/5, read()["state"].(M)["savings_target"])
	findEvent := func(code int) M {
		for _, row := range read()["events"].([]any) {
			e := row.(M)
			if num(e, "code") == code {
				return e
			}
		}
		t.Fatalf("event %d missing", code)
		return nil
	}
	require.Equal(t, "CANCELLED", findEvent(1)["status"])
	send("/events/story", M{"Code": 2}, 200)
	send("/events/"+findEvent(2)["id"].(string)+"/resolve", M{"Choice": 1}, 200)
	require.Equal(t, "Express", read()["revisions"].([]any)[0].(M)["reason"])
	require.Equal(t, b["available_budget"], read()["budget"].(M)["available_budget"])
	require.NoError(t, db.Exec("update game_saves set current_minute=870 where id=?", first["id"]).Error)
	send("/events/story", M{"Code": 23}, 200)
	meeting := findEvent(23)
	require.EqualValues(t, 450, meeting["expires"])
	var request string
	var vendor int
	require.NoError(t, db.Raw("select f.purchase_request_id,s.supplier_code from quotations q join suppliers s on s.id=q.supplier_id join request_for_quotations f on f.id=q.rfq_id where q.id=?", meeting["entity"]).Row().Scan(&request, &vendor))
	approve := "/purchase-requests/" + request + "/review"
	send(approve, M{"status": "Approved", "vendor": vendor}, 409)
	send("/events/"+meeting["id"].(string)+"/resolve", M{"Choice": 1}, 200)
	send(approve, M{"status": "Approved", "vendor": vendor}, 200)
	send("/player/actions/coffee", M{}, 200)
	send("/player/actions/coffee", M{}, 409)
	oldQuote := read()["quotes"].([]any)[1].(M)
	require.NoError(t, db.Exec("update game_saves set current_minute=1020 where id=?", first["id"]).Error)
	send("/clock/next-day", M{}, 200)
	m = read()
	require.Len(t, m["markets"], 16)
	require.Equal(t, oldQuote["total_amount"], m["quotes"].([]any)[1].(M)["total_amount"])
	require.Equal(t, b["spent_amount"], m["budget"].(M)["spent_amount"])
	require.EqualValues(t, 100, m["state"].(M)["energy"])
	key = uuid.NewString()
	call("PATCH", base+"/ai/preferences", `{"Adaptive":false}`, 200)
	require.Equal(t, false, read()["state"].(M)["adaptive"])
	// Day two, a fresh RFQ with the user's AI budget exhausted.
	var next M
	for _, row := range read()["quotes"].([]any) {
		if num(row.(M), "product") == 2 {
			next = row.(M)
			break
		}
	}
	send("/negotiations", M{"quotation_id": next["id"]}, 200)
	second := read()["sessions"].([]any)[0].(M)
	send("/negotiations/"+second["id"].(string)+"/offer", M{"Strategy": "discount"}, 200)
	send("/player/actions/lunch", M{}, 200)
	require.Len(t, read()["rounds"], 2)
	require.Equal(t, 1, fake.calls)
	var automatic M
	for _, row := range read()["events"].([]any) {
		if row.(M)["story"] == false {
			automatic = row.(M)
			break
		}
	}
	require.NotNil(t, automatic)
	send("/clock/sync", M{}, 200)
	require.Equal(t, automatic["id"], findEvent(num(automatic, "code"))["id"])
	require.NoError(t, db.Exec("update game_saves set current_minute=690 where id=?", first["id"]).Error)
	send("/clock/sync", M{}, 200)
	require.Equal(t, "EXPIRED", findEvent(num(automatic, "code"))["status"])
	key = uuid.NewString()
	other := call("POST", "/saves", strings.Replace(body, `"slot":1`, `"slot":2`, 1), 201).(M)
	defer db.Exec("delete from game_saves where id=?", other["id"])
	isolated := "/saves/" + other["id"].(string)
	call("GET", isolated+path, "", 404)
	require.Empty(t, call("GET", isolated+"/relationships/history", "", 200))
	call("POST", "/auth/guest", "", 201)
	call("GET", base+"/simulation", "", 404)
}
