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
	"pending/internal/career"
	"strings"
	"testing"
)

func TestCareer(t *testing.T) {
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

	sid := first["id"].(string)
	r := Repo{db: db, save: sid}
	profile := func() *Profile { return r.profile() }
	require.Empty(t, profile().Badges)
	send("/shop/items/6/purchase", M{}, 409)
	// Two tabs have read the same save version. Only one may spend.
	race := func(path string) {
		codes := make(chan int, 2)
		for range 2 {
			go func(v string) {
				req := httptest.NewRequest("POST", "/api/v1"+base+path, strings.NewReader("{}"))
				req.Header.Set("Authorization", "Bearer "+token)
				req.Header.Set("If-Match", v)
				req.Header.Set("Idempotency-Key", uuid.NewString())
				res := httptest.NewRecorder()
				api.ServeHTTP(res, req)
				codes <- res.Code
			}(version)
		}
		require.ElementsMatch(t, []int{200, 409}, []int{<-codes, <-codes})
		call("GET", base+"/bootstrap", "", 200)
	}
	race("/shop/items/1/purchase")
	require.Equal(t, 950000, profile().Wallet)
	send("/inventory/1/equip", M{}, 200)
	send("/shop/items/1/purchase", M{}, 409)
	require.EqualValues(t, 150000000, read()["budget"].(M)["available_budget"])
	complete := func(code int) {
		row := r.one("select p.id,t.vendor,p.status from purchase_requests p join request_templates t on t.code=coalesce(p.template_code,p.code) where p.game_save_id=? and p.code=?", sid, code)
		next := map[string]string{"Draft": "Submitted", "Submitted": "In Review", "In Review": "RFQ", "RFQ": "Pending Approval", "Pending Approval": "Approved", "Approved": "Completed"}
		for status := row["status"].(string); status != "Completed"; {
			status = next[status]
			send("/purchase-requests/"+row["id"].(string)+"/review", M{"vendor": row["vendor"], "status": status}, 200)
		}
	}
	complete(1)
	complete(2)
	race("/skills/1/unlock")
	send("/skills/1/unlock", M{}, 409)
	send("/skills/respec", M{}, 200)
	send("/skills/1/unlock", M{}, 200)
	send("/skills/respec", M{}, 409)
	send("/achievements/1/claim", M{}, 409)
	send("/missions/break/refresh", M{}, 200)
	send("/missions/break/refresh", M{}, 409)
	send("/missions/work/claim", M{}, 409)
	send("/clock/end-day", M{}, 200)
	original := r.one("select report from performance_reviews where game_save_id=? and day=1", sid)
	send("/clock/end-day", M{}, 200)
	require.Equal(t, original, r.one("select report from performance_reviews where game_save_id=? and day=1", sid))
	for day := 2; day <= 20; day++ {
		send("/clock/next-day", M{}, 200)
		if day == 2 {
			complete(3)
			complete(12)
			complete(14)
		}
		if day >= 6 {
			complete(r.count("select max(code) from purchase_requests where game_save_id=?", sid))
		}
		if day == 20 {
			// Force a uniqueness failure after payroll. Save lock and all credits must roll back.
			prior := profile().Wallet
			require.NoError(t, db.Exec("insert into performance_reviews(game_save_id,period,day,report) values(?,'Monthly',20,'{}')", sid).Error)
			send("/clock/end-day", M{}, 409)
			require.Equal(t, prior, profile().Wallet)
			require.Equal(t, 19, profile().Closed)
			require.NoError(t, db.Exec("delete from performance_reviews where game_save_id=? and period='Monthly'", sid).Error)
		}
		send("/clock/end-day", M{}, 200)
		if day == 10 {
			require.Equal(t, 2, profile().Tier)
		}
	}
	send("/clock/end-day", M{}, 200)
	require.Equal(t, career.Pay(5500000, 10)+career.Pay(7000000, 10), profile().SalaryTotal)
	require.Equal(t, 1, r.count("select count(*) from personal_transactions where game_save_id=? and kind='SALARY'", sid))
	require.Equal(t, 1, r.count("select count(*) from player_xp_ledger where game_save_id=? and reward='gold' and day<=5", sid))
	require.Equal(t, original, r.one("select report from performance_reviews where game_save_id=? and day=1", sid))
	require.Equal(t, "1", profile().Equipped["Mug"])
	send("/clock/next-day", M{}, 200)
	require.EqualValues(t, 300000000, read()["budget"].(M)["total_budget"])
	// Controlled advanced-career fixture. No fixture endpoint in production.
	r.c = profile()
	r.c.Tier = 4
	r.c.Level = 20
	r.c.Skills["21"] = 1
	r.c.Skills["22"] = 1
	r.c.Warning = "Written warning"
	r.c.Counts["beforePlan"] = r.c.Counts["complete"]
	r.persist()
	send("/career/select-path", M{"Path": "Management", "Confirm": true}, 200)
	send("/career/select-path", M{"Path": "Specialist", "Confirm": true}, 409)
	team := read()["career"].(M)["team"].([]any)
	for _, v := range team {
		if v.(M)["available"] == true {
			send("/team/assignments", M{"Request": "PR-1001", "Member": v.(M)["id"]}, 200)
			break
		}
	}
	require.Len(t, profile().Tasks, 1)
	send("/career/improvement-plan/objectives/mentor/submit", M{}, 409)
	code := r.count("select max(code) from purchase_requests where game_save_id=?", sid)
	complete(code)
	complete(code - 2)
	send("/career/improvement-plan/objectives/mentor/submit", M{}, 200)
	require.Empty(t, profile().Warning)
	send("/clock/end-day", M{}, 200)
	require.Equal(t, "Done", profile().Tasks[0].Status)
	for day := 22; day <= 25; day++ {
		send("/clock/next-day", M{}, 200)
		if day < 25 {
			send("/clock/end-day", M{}, 200)
		}
	}
	send("/career/request-review", M{}, 200)
	send("/career/select-path", M{"Path": "Specialist", "Confirm": true}, 200)
	send("/specialist/projects/1/start", M{}, 200)
	send("/specialist/projects/1/submit", M{"Strategy": "Dual source"}, 200)
	send("/specialist/projects/1/start", M{}, 409)
	require.Equal(t, 1, profile().Counts["project"])
	if os.Getenv("LONG_CAMPAIGN") == "1" {
		for day := 25; day <= 120; day++ {
			if day > 25 {
				send("/clock/next-day", M{}, 200)
			}
			if day >= 26 {
				complete(r.count("select max(code) from purchase_requests where game_save_id=?", sid))
			}
			send("/clock/end-day", M{}, 200)
		}
		require.Equal(t, 120, profile().Closed)
		require.NotEmpty(t, profile().Endings)
		require.Equal(t, 6, r.count("select count(*) from personal_transactions where game_save_id=? and kind='SALARY'", sid))
		send("/clock/next-day", M{}, 409)
		send("/career/new-game-plus", M{"Confirm": true, "Slot": 2}, 200)
		send("/career/new-game-plus", M{"Confirm": true, "Slot": 2}, 409)
		child := r.one("select id from game_saves where user_id=(select user_id from game_saves where id=?) and slot_number=2", sid)["id"].(string)
		defer db.Exec("delete from game_saves where id=?", child)
		next := Repo{db: db, save: child}
		np := next.profile()
		require.Equal(t, 1000000, np.Wallet)
		require.Empty(t, np.Skills)
		require.Equal(t, 1, np.Day)
		require.Equal(t, profile().Badges, np.Badges)
		require.Equal(t, profile().Owned, np.Owned)
		require.Equal(t, 0, next.count("select count(*) from purchase_orders where game_save_id=?", child))
		require.Equal(t, 120, profile().Closed)
		t.Logf("Standard 120 days, %d orders, %d XP, %d badges, endings %v", profile().Counts["complete"], profile().XP, len(profile().Badges), profile().Endings)
	}
}
