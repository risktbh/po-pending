package server

import (
	"encoding/json"
	"github.com/google/uuid"
	"pending/internal/game"
	"strings"
	"time"
)

type Note struct {
	Code      int64  `validate:"min=0,max=9007199254740991"`
	Body      string `validate:"max=10000"`
	Color     string `validate:"hexcolor"`
	X         int    `validate:"min=0,max=50000"`
	Y         int    `validate:"min=0,max=50000"`
	Pinned    bool
	Checklist bool
	Done      []int `validate:"max=1000,dive,min=0,max=10000"`
}

func (r Repo) note(n Note, id string) {
	if n.Done == nil {
		n.Done = []int{}
	}
	v := M{"body": n.Body, "color": n.Color, "x": n.X, "y": n.Y, "pinned": n.Pinned, "checklist": n.Checklist, "done": jsonText(n.Done)}
	if id == "" {
		if n.Code == 0 {
			n.Code = time.Now().UnixMicro()
		}
		v["code"] = n.Code
		r.insert("sticky_notes", v)
	} else {
		r.update("sticky_notes", id, v)
	}
}
func (r Repo) mutate(c *C, op string, t game.Clock, a *API) {
	id, sid := c.Param("id"), r.save
	del := c.Request.Method == "DELETE"
	switch op {
	case "", "/player/profile":
		var x struct {
			Name   string `validate:"required,max=32"`
			Avatar *int   `validate:"omitempty,min=0,max=7"`
		}
		a.input(c, &x)
		if op == "" {
			r.exec("update game_saves set save_name=? where id=?", x.Name, sid)
		} else {
			r.exec("update players set name=?,avatar_id=coalesce(?,avatar_id) where game_save_id=?", x.Name, x.Avatar, sid)
		}
	case "/desktop-layout":
		var x struct {
			Positions map[string]json.RawMessage `validate:"max=12"`
			Recent    []string                   `validate:"max=12"`
		}
		// Preserve the original field names and fractional coordinates after validation.
		var payload map[string]json.RawMessage
		decode(c, &payload)
		var windows []map[string]any
		if len(payload) != 3 || json.Unmarshal(payload["windows"], &windows) != nil || len(windows) > 12 || json.Unmarshal(payload["positions"], &x.Positions) != nil || len(x.Positions) > 12 || json.Unmarshal(payload["recent"], &x.Recent) != nil || len(x.Recent) > 12 {
			fail(422, "INVALID_LAYOUT")
		}
		if x.Positions == nil || x.Recent == nil || windows == nil {
			fail(422, "INVALID_LAYOUT")
		}
		for k, v := range x.Positions {
			var point map[string]float64
			if !appName(k) || json.Unmarshal(v, &point) != nil || !coords(point, "x", "y") {
				fail(422, "INVALID_POSITION")
			}
		}
		seen := map[string]bool{}
		for _, w := range windows {
			key, _ := w["appId"].(string)
			if !appName(key) || seen[key] || w["id"] != key {
				fail(422, "INVALID_WINDOW")
			}
			seen[key] = true
			if w["title"] != key {
				fail(422, "INVALID_TITLE")
			}
			for _, field := range []string{"isMinimized", "isActive", "isMaximized"} {
				if _, ok := w[field].(bool); !ok {
					fail(422, "INVALID_WINDOW")
				}
			}
			if z, ok := w["zIndex"].(float64); !ok || z < 0 || z > 10000000 {
				fail(422, "INVALID_Z")
			}
			if prev, found := w["previousBounds"]; found {
				p, ok := prev.(M)
				if !ok {
					fail(422, "INVALID_BOUNDS")
				}
				validateBounds(p, "position")
				validateBounds(p, "size")
			}
			for _, k := range []string{"position", "size", "minimumSize"} {
				validateBounds(w, k)
				if _, ok := w[k].(M); !ok {
					fail(422, "INVALID_WINDOW")
				}
			}
		}
		for _, v := range x.Recent {
			if !appName(v) {
				fail(422, "INVALID_APP")
			}
		}
		r.exec("update desktop_layouts set icon_positions=?,window_layout=?,pinned_applications=?,updated_at=now() where game_save_id=?", jsonText(x.Positions), jsonText(windows), jsonText(x.Recent), sid)
	case "/tutorial/advance", "/tutorial/skip", "/tutorial/replay":
		expr := "least(11,tutorial_step+1)"
		if op == "/tutorial/skip" {
			expr = "11"
		}
		if op == "/tutorial/replay" {
			expr = "0"
		}
		r.exec("update game_saves set tutorial_step="+expr+",tutorial_completed=("+expr+")>=10 where id=?", sid)
	case "/notes", "/notes/:id":
		if del {
			r.remove("sticky_notes", id)
			return
		}
		var n Note
		a.input(c, &n)
		r.note(n, id)
	case "/calendar", "/calendar/:id":
		if id != "" {
			r.one("select id from calendar_events where game_save_id=? and id=? and purchase_request_id is null", sid, id)
			r.exec("delete from game_events where game_save_id=? and occurrence=? and processed_at is null", sid, "calendar-"+id)
			r.exec("delete from reminders where game_save_id=? and event_id=?", sid, id)
		}
		if del {
			r.remove("calendar_events", id)
			return
		}
		var x struct {
			Rid   string
			Date  string `validate:"datetime=2006-01-02"`
			Label string `validate:"required,max=255"`
			At    string `validate:"omitempty,datetime=15:04"`
		}
		a.input(c, &x)
		if id == "" {
			id = uuid.NewString()
			if x.Rid != "" {
				id = validID(x.Rid)
			}
			r.insert("calendar_events", M{"id": id, "day": x.Date, "label": x.Label, "at_time": x.At})
		} else {
			r.update("calendar_events", id, M{"day": x.Date, "label": x.Label, "at_time": x.At})
		}
		if x.At != "" {
			v, _ := time.Parse("15:04", x.At)
			m := v.Hour()*60 + v.Minute()
			if m < 480 || m > 1020 {
				fail(422, "OUTSIDE_WORK_HOURS")
			}
			r.insert("reminders", M{"event_id": id, "minute": m})
			for i := 1; i <= max(120, t.CurrentDay+240); i++ {
				if game.Date(i).Format("2006-01-02") == x.Date {
					r.exec("insert into game_events(game_save_id,event_type,scheduled_day,scheduled_minute,occurrence,payload) values(?,'MEETING_REMINDER',?,?,?,?) on conflict do nothing", sid, i, m, "calendar-"+id, jsonText(M{"app": "Calendar", "body": x.Label, "contact": 5}))
				}
			}
		}
	case "/files/:id", "/files/:id/restore":
		if del || strings.HasSuffix(op, "restore") {
			r.update("virtual_files", id, M{"deleted": del})
			return
		}
		var x struct {
			Name string `validate:"required,max=100"`
		}
		a.input(c, &x)
		r.update("virtual_files", id, M{"name": x.Name})
	case "/recycle-bin", "/recycle-bin/:id":
		if id == "" {
			r.exec("delete from virtual_files where game_save_id=? and deleted", sid)
		} else if r.exec("delete from virtual_files where game_save_id=? and deleted and id=?", sid, id) == 0 {
			fail(404, "NOT_FOUND")
		}
	case "/notifications":
		if del {
			r.exec("delete from notifications where game_save_id=?", sid)
			return
		}
		var x struct {
			Body string `validate:"required,max=300"`
			App  string
			Kind string `validate:"max=30"`
		}
		a.input(c, &x)
		if !appName(x.App) {
			fail(422, "INVALID_APP")
		}
		r.insert("notifications", M{"body": x.Body, "app": x.App, "kind": x.Kind, "day": t.CurrentDay, "minute": t.CurrentMinute})
	case "/notifications/:id":
		r.remove("notifications", id)
	case "/notifications/:id/read":
		r.update("notifications", id, M{"is_read": true})
	case "/notifications/read-all":
		r.exec("update notifications set is_read=true where game_save_id=?", sid)
	case "/suppliers/:id/favorite":
		if r.exec("update supplier_states set is_favorite=? where game_save_id=? and supplier_id=?", !del, sid, id) != 1 {
			fail(404, "NOT_FOUND")
		}
	case "/purchase-requests/:id/review":
		r.review(c, t, id)
	default:
		r.communication(a, c, op, id, t)
	}
}
func (r Repo) remove(table, id string) {
	if r.exec("delete from "+table+" where game_save_id=? and id=?", r.save, id) != 1 {
		fail(404, "NOT_FOUND")
	}
}
func coords(m map[string]float64, a, b string) bool {
	x, ok := m[a]
	y, valid := m[b]
	return ok && valid && x >= -1 && y >= -1 && x < 50000 && y < 50000
}
func validateBounds(w M, k string) {
	m, ok := w[k].(M)
	if !ok {
		fail(422, "INVALID_BOUNDS")
	}
	a, b := "width", "height"
	if k == "position" {
		a, b = "x", "y"
	}
	x, ok := m[a].(float64)
	y, valid := m[b].(float64)
	if !ok || !valid || !coords(map[string]float64{a: x, b: y}, a, b) || (k != "position" && (x <= 0 || y <= 0)) {
		fail(422, "INVALID_BOUNDS")
	}
}
func appName(v string) bool {
	return !strings.Contains(v, "|") && v != "" && strings.Contains("|MailBox|OfficeChat|ProcureERP|SupplierHub|Calendar|Analytics|Finance|Calculator|My Files|Notes|Settings|Recycle Bin|", "|"+v+"|")
}
