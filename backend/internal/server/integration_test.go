package server

import (
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
	"golang.org/x/crypto/bcrypt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
)

func TestPassword(t *testing.T) {
	hash, e := bcrypt.GenerateFromPassword([]byte("secret pass"), bcrypt.MinCost)
	require.NoError(t, e)
	require.Error(t, bcrypt.CompareHashAndPassword(hash, []byte("other")))
	require.NotEqual(t, hashToken("one"), hashToken("two"))
}
func TestIntegration(t *testing.T) {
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
	api := New(db, uuid.NewString(), "", false)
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
	call("GET", "/beta", "", 401)
	call("POST", "/auth/guest", "", 201)
	old := cookie
	call("POST", "/auth/refresh", "", 200)
	require.NotEqual(t, old.Value, cookie.Value)
	body := `{"name":"Ayu","avatar":1,"difficulty":"Normal","slot":1}`
	key = uuid.NewString()
	first := call("POST", "/saves", body, 201).(M)
	base := "/saves/" + first["id"].(string)
	require.Equal(t, first["id"], call("POST", "/saves", body, 200).(M)["id"])
	key = ""
	for i := 2; i <= 3; i++ {
		call("POST", "/saves", strings.Replace(body, "slot\":1", "slot\":"+fmt.Sprint(i), 1), 201)
	}
	call("POST", "/saves", body, 409)
	require.Len(t, call("GET", "/saves", "", 200), 3)
	b := call("GET", base+"/bootstrap", "", 200).(M)
	require.EqualValues(t, 100, b["player"].(M)["energy"])
	require.EqualValues(t, 150000000, b["budget"].(M)["available_budget"])
	list := func(path string) []any { return call("GET", base+path, "", 200).([]any) }
	id := func(path string) string { return list(path)[0].(M)["id"].(string) }
	require.NotEmpty(t, list("/purchase-requests?priority=urgent&status=submitted"))
	call("GET", base+"/purchase-requests?sort_by=invalid", "", 400)
	suppliers := list("/suppliers")
	call("POST", base+"/suppliers/compare", jsonText(M{"ids": []any{suppliers[0].(M)["id"], suppliers[1].(M)["id"]}}), 200)
	note := `{"body":"Hello","color":"#ffe690","code":12345,"done":[]}`
	key = uuid.NewString()
	call("POST", base+"/notes", note, 200)
	call("POST", base+"/notes", note, 200)
	key = ""
	notes := list("/notes")
	require.Len(t, notes, 2)
	n := notes[1].(M)["id"].(string)
	call("PATCH", base+"/notes/"+n, note, 200)
	call("DELETE", base+"/notes/"+n, "", 200)
	require.Len(t, list("/notes"), 1)
	m := id("/emails")
	call("PATCH", base+"/emails/"+m+"/read", `{"value":true}`, 200)
	require.Equal(t, true, call("GET", base+"/emails/"+m, "", 200).(M)["is_read"])
	conv := "/conversations/" + id("/conversations") + "/messages"
	before := len(list(conv))
	call("POST", base+conv, `{"body":"Halo"}`, 200)
	require.Len(t, list(conv), before+2)
	chat := func(code int, message string) string {
		var cid string
		require.NoError(t, db.Raw("select id from chat_conversations where game_save_id=? and code=?", first["id"], code).Row().Scan(&cid))
		path := "/conversations/" + cid + "/messages"
		call("POST", base+path, jsonText(M{"body": message}), 200)
		return list(path)[0].(M)["body"].(string)
	}
	require.Contains(t, chat(0, "Pak, sudah makan belum?"), "makan")
	require.Contains(t, chat(0, "Gimana approval laptop kemarin?"), "PR-1001")
	require.Contains(t, chat(0, "Supplier kasih diskon 4%"), "4%")
	require.Contains(t, chat(0, "Kapan sampai?"), "belum punya PO")
	require.NotContains(t, chat(5, "Kapan sampai?"), "PR-1001")
	require.Contains(t, chat(0, "PR-1002 gimana?"), "Approval Center")
	require.NotContains(t, chat(9, "status PR-1002"), "Approval Center")
	pr := "/purchase-requests/" + id("/purchase-requests") + "/review"
	call("POST", base+pr, `{"status":"Completed"}`, 409)
	require.EqualValues(t, 100, call("GET", base+"/player", "", 200).(M)["energy"])
	for _, s := range []string{"In Review", "RFQ", "Pending Approval", "Approved", "Completed"} {
		call("POST", base+pr, jsonText(M{"status": s, "vendor": 0}), 200)
	}
	require.Contains(t, chat(0, "Status PO-1001?"), "sudah selesai")
	require.EqualValues(t, 40500000, call("GET", base+"/finance/budget", "", 200).(M)["available_budget"])
	var wg sync.WaitGroup
	codes := make(chan int, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			req := httptest.NewRequest("POST", "/api/v1"+base+"/clock/sync", nil)
			req.Header.Set("Authorization", "Bearer "+token)
			req.Header.Set("If-Match", version)
			w := httptest.NewRecorder()
			api.ServeHTTP(w, req)
			codes <- w.Code
		}()
	}
	wg.Wait()
	require.ElementsMatch(t, []int{200, 409}, []int{<-codes, <-codes})
	call("GET", base+"/bootstrap", "", 200)
	call("POST", base+"/clock/end-day", "", 200)
	call("POST", base+"/clock/end-day", "", 200)
	require.Len(t, list("/daily-reports"), 1)
	// Career unlocks add notifications. The original scheduler must still emit exactly 15.
	var scheduled int64
	require.NoError(t, db.Raw("select count(*) from game_events where game_save_id=? and scheduled_day=1 and processed_at is not null", strings.TrimPrefix(base, "/saves/")).Scan(&scheduled).Error)
	require.EqualValues(t, 15, scheduled)
	require.GreaterOrEqual(t, len(list("/notifications")), 15)
	call("POST", base+"/clock/next-day", "", 200)
	call("PATCH", base+"/player/profile", `{"name":"Bima","salary":9999}`, 400)
	call("PATCH", base+"/player/profile", `{"name":"Bima","avatar":4}`, 200)
	require.Equal(t, "Bima", call("GET", base+"/player", "", 200).(M)["name"])
	call("POST", base+"/calendar", `{"date":"2026-01-06","at":"09:30","label":"Call Dimas"}`, 200)
	call("PATCH", "/settings", `{"speed":2,"volume":0,"sound":false}`, 200)
	require.EqualValues(t, 0, call("GET", "/settings", "", 200).(M)["volume"])
	other := call("GET", "/saves", "", 200).([]any)[2].(M)["id"].(string)
	currentVersion := version
	version = "1"
	call("PATCH", "/saves/"+other+"/emails/"+m+"/read", `{"value":true}`, 404)
	require.EqualValues(t, 150000000, call("GET", "/saves/"+other+"/finance/budget", "", 200).(M)["available_budget"])
	version = currentVersion
	for day := 2; day <= 30; day++ {
		call("POST", base+"/clock/end-day", "", 200)
		if day < 30 {
			call("POST", base+"/clock/next-day", "", 200)
		}
	}
	call("POST", base+"/clock/next-day", "", 409)
	require.Len(t, list("/daily-reports?limit=50"), 30)
	creds := jsonText(M{"email": uuid.NewString() + "@po.example", "password": "example1234", "username": "A" + strings.ReplaceAll(uuid.NewString(), "-", "")[:16]})
	call("POST", "/auth/upgrade", creds, 200)
	view := call("GET", "/beta", "", 200).(M)
	require.NotContains(t, view, "admin")
	for _, item := range view["scores"].([]any) {
		score := item.(M)
		require.Len(t, score, 2)
		require.Contains(t, score, "band")
		require.Contains(t, score, "players")
	}
	t.Setenv("BETA_ADMIN_ID", call("GET", "/auth/me", "", 200).(M)["id"].(string))
	require.Contains(t, call("GET", "/beta", "", 200).(M), "admin")
	call("GET", base+"/bootstrap", "", 200)
	call("POST", "/auth/logout", "", 204)
	call("GET", base, "", 401)
	call("POST", "/auth/login", creds, 200)
	call("GET", base, "", 200)
	call("POST", "/auth/register", strings.ReplaceAll(strings.Replace(creds, "@po", "x@po", 1), `"username":"A`, `"username":"B`), 201)
	call("GET", base, "", 404)
	require.NotContains(t, call("GET", "/beta", "", 200).(M), "admin")
}
