package server

import (
	"pending/internal/career"
	"pending/internal/game"
	"strconv"
	"time"
)

func (r Repo) events(t game.Clock) {
	type event struct {
		ID, Kind, App, Body, Occurrence string
		Minute, Contact                 int
	}
	var due []event
	check(r.db.Raw("select id,occurrence,event_type kind,scheduled_minute as minute,payload->>'app' app,payload->>'body' body,(payload->>'contact')::int contact from game_events where game_save_id=? and scheduled_day=? and scheduled_minute<=? and processed_at is null order by scheduled_minute,id for update", r.save, t.CurrentDay, t.CurrentMinute).Scan(&due).Error)
	for _, e := range due {
		// Older saves pre-scheduled the onboarding script for all 30 days.
		if t.CurrentDay > 1 && e.Occurrence == strconv.Itoa(t.CurrentDay)+"-"+strconv.Itoa(e.Minute) {
			switch e.Kind {
			case "EMAIL_RECEIVED", "CHAT_RECEIVED", "SUPPLIER_MESSAGE", "TUTORIAL_TRIGGERED":
				r.exec("update game_events set processed_at=now(),status='processed' where id=?", e.ID)
				continue
			}
		}
		if r.exec("insert into triggered_events(game_save_id,occurrence) select game_save_id,occurrence from game_events where id=? on conflict do nothing", e.ID) == 0 {
			continue
		}
		typ := "Reminder"
		switch e.Kind {
		case "EMAIL_RECEIVED":
			typ = "Email"
			r.exec("insert into emails(game_save_id,code,sender,recipient,subject,body,folder,purchase_request_id,day,minute) select ?,?,e.name,p.name,?,?,'Inbox',case when e.employee_code=2 then pr.id end,?,? from employees e join players p on p.game_save_id=? join purchase_requests pr on pr.game_save_id=p.game_save_id and pr.code=0 where employee_code=?", r.save, 100000+t.CurrentDay*2000+e.Minute, e.Body, e.Body, t.CurrentDay, e.Minute, r.save, e.Contact)
			r.exec("insert into email_recipients(game_save_id,email_id,address) select game_save_id,id,recipient from emails where game_save_id=? and code=?", r.save, 100000+t.CurrentDay*2000+e.Minute)
		case "CHAT_RECEIVED", "SUPPLIER_MESSAGE", "TUTORIAL_TRIGGERED":
			typ = "Chat"
			r.exec("insert into chat_messages(game_save_id,conversation_id,body,mine,day,minute) select ?,id,?,false,?,? from chat_conversations where game_save_id=? and code=?", r.save, e.Body, t.CurrentDay, e.Minute, r.save, e.Contact)
		case "APPROVAL_UPDATED":
			typ = "Approval"
		case "DELIVERY_REMINDER":
			typ = "Delivery"
		case "PURCHASE_REQUEST_CREATED":
			typ = "Purchase request"
		case "END_DAY_WARNING":
			typ = "Warning"
		case "WORKDAY_COMPLETED":
			typ = "System"
		}
		r.exec("insert into notifications(game_save_id,kind,body,app,day,minute) values(?,?,?,?,?,?)", r.save, typ, e.Body, e.App, t.CurrentDay, e.Minute)
		r.exec("update game_events set processed_at=now(),status='processed' where id=?", e.ID)
	}
}
func (r Repo) log(t game.Clock, action, detail string) {
	r.exec("insert into player_activity_logs(game_save_id,day,minute,action,detail) values(?,?,?,?,?)", r.save, t.CurrentDay, t.CurrentMinute, action, detail)
}
func (r Repo) clockChange(t *game.Clock, op string, now time.Time, speed int) {
	t.Advance(now)
	if op == "/clock/end-day" {
		t.CurrentMinute = 1020
		t.IsPaused = true
	}
	if t.CurrentDay%5 == 0 && t.CurrentMinute >= 960 && t.CurrentMinute < 1020 && r.c.Mode != "legacy" {
		rows := r.many("select id,pr_number from purchase_requests where game_save_id=? and status in ('Submitted','In Review','RFQ') and priority<>'Urgent' order by code desc limit 1", r.save)
		if len(rows) > 0 && r.recordCareer("friday", strconv.Itoa(t.CurrentDay), rows[0]) {
			r.exec("update purchase_requests set priority='Urgent' where id=?", rows[0]["id"])
			r.mail(*t, "Produksi", "Jumat sore · "+rows[0]["pr_number"].(string), "Satu lagi sebelum pulang. Bisa diprioritaskan besok?", rows[0]["id"])
			r.c.Counts["friday"]++
		}
	}
	r.events(*t)
	if t.CurrentMinute == 1020 {
		r.exec(`insert into daily_reports(game_save_id,day,energy,remaining_budget,pending_tasks,emails_read,messages_sent,requests_reviewed)
 select p.game_save_id,?,p.energy,b.available_budget,(select count(*) from purchase_requests where game_save_id=p.game_save_id and status<>'Completed'),
 (select count(*) from player_activity_logs where game_save_id=p.game_save_id and day=? and action='read'),
 (select count(*) from chat_messages where game_save_id=p.game_save_id and day=? and mine),
 (select count(distinct detail) from player_activity_logs where game_save_id=p.game_save_id and day=? and action='review')
 from players p join budgets b using(game_save_id) where p.game_save_id=? on conflict do nothing`, t.CurrentDay, t.CurrentDay, t.CurrentDay, t.CurrentDay, r.save)
	}
	switch op {
	case "/clock/start", "/clock/resume":
		t.Resume(now)
	case "/clock/sync":
		if !t.IsPaused {
			t.Resume(now)
		}
	case "/clock/pause":
		t.IsPaused = true
	case "/clock/speed":
		if speed != 1 && speed != 2 && speed != 4 {
			fail(422, "INVALID_SPEED")
		}
		t.GameSpeed = speed
	case "/clock/next-day":
		if t.CurrentMinute != 1020 || career.Limit(r.c.Mode) == t.CurrentDay {
			fail(409, "DAY_NOT_FINISHED")
		}
		t.CurrentDay++
		t.CurrentMinute = 480
		r.promisedUpdates(*t)
		t.Fraction = 0
		t.Resume(now)
		r.exec("update players set energy=100 where game_save_id=?", r.save)
	}
	status := "active"
	if t.CurrentMinute == 1020 {
		status = "ended"
		if career.Limit(r.c.Mode) == t.CurrentDay {
			status = "completed"
		}
	}
	r.exec(`update game_saves set current_day=?,"current_date"=?,current_minute=?,game_speed=?,fraction=?,anchor=?,lease_until=?,is_paused=?,game_status=? where id=?`, t.CurrentDay, game.Date(t.CurrentDay).Format("2006-01-02"), t.CurrentMinute, t.GameSpeed, t.Fraction, t.Anchor, t.LeaseUntil, t.IsPaused, status, r.save)
}
func version(c *C, t game.Clock) {
	v := c.GetHeader("If-Match")
	if v == "" || v != strconv.FormatInt(t.Version, 10) {
		fail(409, "STALE_VERSION")
	}
}
