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
	// Each branch starts with an independent conversation on the same save.
	for _, option := range dialogueLines {
		if option.Scene == "" {
			continue
		}
		t.Run("dialogue/"+option.Key, func(t *testing.T) {
			tx := db.Begin()
			require.NoError(t, tx.Error)
			defer tx.Rollback()
			repo := Repo{db: tx, save: sid}
			repo.c = repo.profile()
			now := game.Clock{CurrentDay: repo.c.Day, CurrentMinute: 600}
			actor := dialogueLines[dialogueKeys[option.Scene]].Actor
			pr, status := "PR-1001", "Submitted"
			switch option.Scene {
			case "coffee", "coffeeAgain", "photo", "album", "group":
				pr = ""
			case "revise", "reviewRejection":
				status = "Rejected"
			case "dispatch", "dock", "truck":
				status = "Approved"
				if actor < 0 {
					actor = 9
				}
			}
			if pr != "" {
				repo.exec("update purchase_requests set status=?,vendor=0 where game_save_id=? and pr_number=?", status, sid, pr)
			}
			repo.prompt(now, option.Scene, pr)
			require.Equal(t, option.Reply, repo.storyReply(now, actor, option, pr))
			require.Contains(t, repo.storyReply(now, actor, option, pr), "Sudah kita bahas")
			if option.Key == "reason" {
				// Even after the three-day cooldown the same rejection needs no second decision.
				repo.exec("update purchase_requests set deadline_day=1 where game_save_id=? and pr_number=?", sid, pr)
				repo.c.Day = 8
				repo.initiative(game.Clock{CurrentDay: 8, CurrentMinute: 560})
				require.Equal(t, 1, repo.count("select count(*) from career_records where game_save_id=? and kind='initiative' and day=8 and detail->>'pr'<>?", sid, pr))
			}
			if option.Next != "" {
				repo.prompt(now, option.Next, pr)
				next := dialogueLines[dialogueKeys[option.Next]]
				require.Equal(t, 1, repo.count("select count(*) from career_records where game_save_id=? and kind='dialogue' and detail->>'key'=? and detail->>'pr'=? and (detail->>'contact')::int=?", sid, next.Key, pr, next.Actor))
			}
		})
	}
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
	// Verify the same PR survives an email reply, two chats and another API read.
	decisionCount := func(kind string) int {
		return r.count("select count(*) from career_records where game_save_id=? and kind=? and detail->>'pr'='PR-1001'", sid, kind)
	}
	require.Equal(t, 1, decisionCount("initiative"))
	email := r.one("select id from emails where game_save_id=? and code=0", sid)["id"].(string)
	send("/emails/"+email+"/reply", M{"Body": dialogueKeys["split"] + " · PR-1001"}, 200)
	chat := func(code int, choice string) {
		conv := r.one("select id from chat_conversations where game_save_id=? and code=?", sid, code)["id"].(string)
		send("/conversations/"+conv+"/messages", M{"Body": dialogueKeys[choice] + " · PR-1001"}, 200)
	}
	chat(1, "single")
	chat(3, "rotate")
	require.Equal(t, 3, decisionCount("storyDecision"))
	require.Equal(t, 1, decisionCount("teamDecision"))
	chat(3, "rotate")
	require.Equal(t, 1, decisionCount("teamDecision"))
	messages := jsonText(call("GET", base+"/messages?limit=100", "", 200))
	for _, key := range []string{"rush", "split", "freight", "single", "onboard", "rotate", "dispatch"} {
		require.Contains(t, messages, `"dialogue_key":"`+key+`"`)
	}
	chat(2, "promise")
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
	require.Equal(t, 1, r.count("select count(*) from chat_messages where game_save_id=? and day=2 and body like '%janji%PR-1001%'", sid))
	chat(2, "update")
	require.Equal(t, 2, decisionCount("teamDecision"))
	require.Zero(t, r.count("select count(*) from game_events where game_save_id=? and scheduled_day>1 and event_type in ('CHAT_RECEIVED','SUPPLIER_MESSAGE','EMAIL_RECEIVED')", sid))
	r.exec("insert into game_events(game_save_id,scheduled_day,scheduled_minute,event_type,occurrence,payload) select game_save_id,2,scheduled_minute,event_type,'2-510',payload from game_events where game_save_id=? and occurrence='1-510'", sid)
	r.events(game.Clock{CurrentDay: 2, CurrentMinute: 510})
	require.Equal(t, 1, r.count("select count(*) from game_events where game_save_id=? and occurrence='2-510' and processed_at is not null", sid))
	require.Equal(t, 1, r.count("select count(*) from chat_messages where game_save_id=? and body='Laptopnya bisa dikirim Jumat, kan?'", sid))
	s := call("GET", base+"/world/state", "", 200).(M)
	require.Equal(t, "P", s["Floor"])
	require.Equal(t, false, s["In"])
	// Isolate each actor at the same lunch break. Position the fixture beside
	// that actor, then use the real endpoint for the conversation and referral.
	lunch := game.Clock{CurrentDay: 2, CurrentMinute: 725}
	people := employees(lunch)
	require.Len(t, people, 18)
	for id, person := range people {
		r.exec("update game_saves set current_minute=725,is_paused=true where id=?", sid)
		state := r.office(lunch)
		state.In = true
		state.Enabled = true
		state.Floor = person.Floor
		state.enter(person.Floor)
		for _, d := range []tile{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
			candidate := tile{person.X + d.X, person.Y + d.Y}
			if reachable(person.Floor, state.tile, candidate) {
				state.tile = candidate
				break
			}
		}
		require.True(t, adjacent(state.tile, person.tile), person.Label)
		r.storeOffice(state)
		path := "/world/npcs/" + id + "/interact"
		send(path, M{"Action": "personal", "Index": 0}, 200)
		require.Equal(t, 1, r.office(lunch).Personal[id].Stage, person.Label)
		send(path, M{"Action": "personal", "Index": 0}, 409)
		target := "5"
		if id == "5" {
			target = "7"
		}
		send(path, M{"Action": dialogueKeys["link"+target], "Order": "PR-1001"}, 200)
		require.Equal(t, 1, r.count("select count(*) from chat_messages m join chat_conversations c on m.conversation_id=c.id where c.game_save_id=? and c.code=? and m.body=?", sid, atoi(target), "PR-1001 · Info dari "+person.Label+" · "+dialogueLines[dialogueKeys["link"+target]].Incoming), person.Label)
	}
	for n := 0; n < 15; n++ {
		for _, prefix := range []string{"sales", "detail"} {
			key := fmt.Sprint(prefix, n)
			chat(9+n, key)
			require.Equal(t, 1, r.count("select count(*) from chat_messages m join chat_conversations c on m.conversation_id=c.id where c.game_save_id=? and c.code=? and not m.mine and m.body=?", sid, 9+n, dialogueLines[dialogueKeys[key]].Reply), key)
		}
	}
	// Carry the actual Sinta decision and Budi commitment across a week boundary.
	r.exec("update npc_states set trust=50 where game_save_id=? and code in (2,3,5)", sid)
	r.exec("update game_saves set current_day=5,current_minute=1020,is_paused=true where id=?", sid)
	r.c = r.profile()
	for i := 0; i < 4; i++ {
		require.True(t, r.recordCareer("teamDecision", fmt.Sprint("test/", i), M{"contact": 5, "score": -1, "pr": fmt.Sprint("PR-", 1002+i)}))
	}
	send("/clock/next-day", M{}, 200)
	r.c = r.profile()
	require.Equal(t, 6, r.c.Day)
	r.weeklyFeedback(game.Clock{CurrentDay: 6, CurrentMinute: 480})
	for code, want := range map[int]int{2: 51, 3: 51, 5: 47} {
		require.Equal(t, want, r.count("select trust from npc_states where game_save_id=? and code=?", sid, code))
		require.Equal(t, 1, r.count("select count(*) from chat_messages m join chat_conversations c on c.id=m.conversation_id where c.game_save_id=? and c.code=? and m.day=6 and m.body like '%Minggu lalu%'", sid, code))
	}
	require.Equal(t, 3, r.count("select count(*) from npc_memories where game_save_id=? and kind='weeklyFeedback'", sid))
}
func TestOfficeRules(t *testing.T) {
	for _, entry := range dialogueLines {
		if entry.Warm == "" {
			continue
		}
		require.NotEmpty(t, entry.Guarded)
		require.Equal(t, entry.Warm, varied(entry.Key, 0, 80, "Friendly", "AVAILABLE", entry.Reply))
		require.Equal(t, entry.Guarded, varied(entry.Key, 0, 80, "Impatient", "AVAILABLE", entry.Reply))
		require.Equal(t, entry.Reply, varied(entry.Key, 0, 50, "Neutral", "AVAILABLE", entry.Reply))
	}
	state := officeState{tile: tile{13, 4}, Floor: "2", Talk: &activeTalk{ID: "5", Position: tile{14, 3}, Floor: "2", Until: 510}}
	require.Equal(t, tile{14, 3}, state.people(game.Clock{CurrentDay: 1, CurrentMinute: 500})["5"].tile)
	require.Equal(t, employees(game.Clock{CurrentDay: 1, CurrentMinute: 510})["5"], state.people(game.Clock{CurrentDay: 1, CurrentMinute: 510})["5"])
	require.Equal(t, weather("abc", 1), weather("abc", 1))
	require.Equal(t, "IN_MEETING", employees(game.Clock{CurrentDay: 1, CurrentMinute: 550})["0"].Status)
	require.Equal(t, "4", employees(game.Clock{CurrentDay: 1, CurrentMinute: 732})["5"].Floor)
	for id, f := range floors {
		a := tile{f.Spawn[0], f.Spawn[1]}
		require.True(t, reachable(id, a, a))
		require.False(t, reachable(id, a, tile{-1, -1}))
	}
}
