package server

import (
	"github.com/google/uuid"
	"pending/internal/career"
	"pending/internal/game"
	"strings"
)

type NewSave struct {
	Campaign   string `json:"campaign" validate:"omitempty,oneof=quick standard endless legacy"`
	Intern     bool   `json:"intern"`
	Name       string `json:"name" validate:"required,max=24"`
	Avatar     int    `json:"avatar" validate:"min=0,max=7"`
	Slot       int    `json:"slot" validate:"min=1,max=3"`
	Difficulty string `json:"difficulty" validate:"oneof=Relaxed Normal Challenging"`
	Import     *struct {
		Notes []Note `json:"notes" validate:"max=100,dive"`
		Step  int    `json:"step" validate:"min=0,max=11"`
		Read  []int  `json:"read" validate:"max=15,dive,min=0,max=14"`
	} `json:"import"`
}

func (a *API) create(c *C, r Repo) Result {
	var in NewSave
	a.input(c, &in)
	return a.newSlot(c, r, in)
}
func (a *API) newSlot(c *C, r Repo, in NewSave) Result {
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		fail(422, "NAME_REQUIRED")
	}
	var key any
	if k := c.GetHeader("Idempotency-Key"); k != "" {
		key = validID(k)
		r.one("select id from users where id=? for update", r.user)
		var old string
		if r.row("select id from game_saves where user_id=? and creation_key=?", r.user, key).Scan(&old) == nil {
			return ok(r.one("select * from game_saves where id=?", old))
		}
	}
	r.save = uuid.NewString()
	r.exec("insert into game_saves(id,user_id,slot_number,save_name,difficulty,imported,creation_key,game_speed) select ?,user_id,?,?,?,?,?,default_game_speed from game_settings where user_id=?", r.save, in.Slot, in.Name, in.Difficulty, in.Import != nil, key, r.user)
	r.exec("insert into players(game_save_id,employee_id,name,avatar_id,department_id) select ?,?,?,?,id from departments where code='Procurement'", r.save, "SKN-"+r.save[:8], in.Name, in.Avatar)
	r.exec(strings.ReplaceAll(initialize, "@sid", "'"+r.save+"'::uuid"))
	if in.Campaign == "" {
		in.Campaign = "legacy"
	}
	r.exec("update game_saves set campaign=? where id=?", in.Campaign, r.save)
	r.exec("insert into careers(game_save_id) values(?)", r.save)
	r.c = r.profile()
	if in.Intern {
		r.c.Tier = 0
		r.c.Level = 1
		r.c.XP = 0
	}
	r.c.XP = career.Threshold(r.c.Level, r.c.Mode)
	r.persist()
	r.setup(game.Clock{CurrentDay: 1, CurrentMinute: 480})
	if a.local != nil {
		r.exec("update simulation_states set mode='AUTO' where game_save_id=?", r.save)
	}
	if x := in.Import; x != nil {
		r.exec("update game_saves set tutorial_step=?,tutorial_completed=? where id=?", x.Step, x.Step >= 10, r.save)
		if len(x.Read) > 0 {
			r.exec("update emails set is_read=true where game_save_id=? and code in ?", r.save, x.Read)
		}
		r.exec("delete from sticky_notes where game_save_id=?", r.save)
		for _, n := range x.Notes {
			r.note(n, "")
		}
	}
	r.events(game.Clock{CurrentDay: 1, CurrentMinute: 480})
	return created(r.one("select * from game_saves where id=?", r.save))
}
func (a *API) game(c *C, r Repo, path string) Result {
	method := c.Request.Method
	if path == "/settings" {
		return a.settings(c, r)
	}
	if path == "/saves" {
		if method == "POST" {
			return a.create(c, r)
		}
		return ok(r.many("select * from game_saves where user_id=? order by last_saved_at desc", r.user))
	}
	r.save = validID(c.Param("saveId"))
	if c.Param("id") != "" && !officePath(strings.TrimPrefix(path, "/saves/:saveId")) && !isCareer(strings.TrimPrefix(path, "/saves/:saveId")) {
		validID(c.Param("id"))
	}
	op := strings.TrimPrefix(path, "/saves/:saveId")
	read := method == "GET" || op == "/suppliers/compare" || strings.HasSuffix(op, "/preview") || strings.HasSuffix(op, "/message")
	lock := ""
	if !read {
		lock = " for update"
	}
	var t game.Clock
	res := r.db.Raw("select * from game_saves where id=? and user_id=?"+lock, r.save, r.user).Scan(&t)
	check(res.Error)
	if res.RowsAffected != 1 {
		fail(404, "SAVE_NOT_FOUND")
	}
	r.c = r.profile()
	if read {
		if isCareer(op) {
			return ok(r.careerRead(c, op, t))
		}
		t.Advance(a.now())
		if officePath(op) {
			return ok(r.officeRead(c, op, t))
		}
		if isSimulation(op) {
			return ok(a.simRead(c, r, op, t))
		}
		return r.read(c, op, t)
	}
	k := c.GetHeader("Idempotency-Key")
	if k != "" {
		validID(k)
		var exists bool
		check(r.row("select exists(select 1 from mutation_keys where game_save_id=? and request_key=?)", r.save, k).Scan(&exists))
		if exists {
			return ok(r.bootstrap())
		}
	}
	if (officePath(op) || isSimulation(op) || isCareer(op)) && k == "" {
		fail(400, "KEY_REQUIRED")
	}
	version(c, t)
	if t.CurrentMinute == 1020 && (strings.HasPrefix(op, "/purchase-requests") || strings.HasPrefix(op, "/conversations") || strings.HasPrefix(op, "/emails")) {
		fail(409, "DAY_ENDED")
	}
	if op == "" && method == "DELETE" {
		r.exec("delete from game_saves where id=?", r.save)
		return Result{Status: 204}
	}
	speed := 0
	if op == "/clock/speed" {
		var b struct{ Speed int }
		decode(c, &b)
		speed = b.Speed
	}
	if op == "/clock/next-day" && r.c.Closed < t.CurrentDay {
		if t.CurrentMinute != 1020 {
			fail(409, "CLOSE_DAY_FIRST")
		}
		r.setup(t)
		a.deliver(c, r, t)
		r.world(t)
		r.progress(t, "/clock/end-day")
	}
	clockOp := op
	if op == "/attendance/clock-out" {
		r.officeWrite(c, op, t)
		clockOp = "/clock/end-day"
	}
	if op == "/attendance/clock-in" {
		clockOp = "/clock/resume"
	}
	r.clockChange(&t, clockOp, a.now(), speed)
	r.c.Day = t.CurrentDay
	r.setup(t)
	if op == "/clock/next-day" {
		r.weeklyFeedback(t)
		r.freshWork(t)
	}
	a.deliver(c, r, t)
	r.world(t)
	if t.CurrentMinute == 1020 && strings.HasPrefix(op, "/purchase-requests") {
		fail(409, "DAY_ENDED")
	}
	if officePath(op) {
		if op != "/attendance/clock-out" {
			r.officeWrite(c, op, t)
		}
	} else if isCareer(op) {
		r.careerWrite(c, op, t, a)
	} else if isSimulation(op) {
		if t.CurrentMinute >= 1020 && op != "/ai/preferences" {
			fail(409, "DAY_ENDED")
		}
		r.simWrite(c, op, t)
	} else if !strings.HasPrefix(op, "/clock/") && op != "/checkpoint" {
		r.mutate(c, op, t, a)
	}
	if officePath(op) || isSimulation(op) || isCareer(op) || op == "/tutorial/skip" || strings.HasSuffix(op, "/review") {
		t.CurrentMinute = r.count("select current_minute from game_saves where id=?", r.save)
		a.deliver(c, r, t)
		r.world(t)
	}
	if t.CurrentMinute == 1020 && op != "/attendance/clock-out" && r.exec("update attendance_records set departure=1020 where game_save_id=? and day=? and departure is null", r.save, t.CurrentDay) > 0 {
		s := r.office(t)
		s.Out = true
		s.First = true
		r.storeOffice(s)
		r.c.Counts["officeDay"] = 1
	}
	if op == "/clock/next-day" || op == "/clock/start" {
		s := r.office(t)
		if s.Enabled && !s.In {
			r.exec("update game_saves set is_paused=true where id=?", r.save)
			r.storeOffice(s)
		}
	}
	r.initiative(t)
	r.progress(t, clockOp)
	r.persist()
	r.exec("update game_saves set version=version+1,last_saved_at=now(),updated_at=now() where id=?", r.save)
	if k != "" {
		r.exec("insert into mutation_keys(game_save_id,request_key,version) values(?,?,?)", r.save, k, t.Version+1)
	}
	return ok(r.bootstrap())
}
func (r Repo) bootstrap() M {
	return r.one(`select g.*,row_to_json(p) player,row_to_json(b) budget,row_to_json(d) layout,
 (select count(*) from emails where game_save_id=g.id and not is_read and folder='Inbox') unread_email,
 (select count(*) from chat_messages where game_save_id=g.id and not is_read) unread_messages,
 (select count(*) from notifications where game_save_id=g.id and not is_read) unread_notifications,
 (select count(*) from purchase_requests where game_save_id=g.id and status<>'Completed') pending_requests,
 (select count(*) from player_activity_logs where game_save_id=g.id and day=g.current_day and action='read') emails_read,
 (select count(*) from chat_messages where game_save_id=g.id and day=g.current_day and mine) messages_sent,
 (select coalesce(json_agg(distinct detail),'[]') from player_activity_logs where game_save_id=g.id and day=g.current_day and action='review') reviewed
 from game_saves g join players p on p.game_save_id=g.id join budgets b on b.game_save_id=g.id join desktop_layouts d on d.game_save_id=g.id where g.id=?`, r.save)
}
func (a *API) settings(c *C, r Repo) Result {
	if c.Request.Method == "PATCH" {
		var v struct {
			Wallpaper *string `validate:"omitempty,oneof=Jakarta Office Sage"`
			Sound     *bool
			Volume    *int `validate:"omitempty,min=0,max=100"`
			Scale     *int `validate:"omitempty,min=85,max=120"`
			Reduced   *bool
			Text      *int `validate:"omitempty,min=12,max=20"`
			Speed     *int `validate:"omitempty,oneof=1 2 4"`
			Dnd       *bool
		}
		a.input(c, &v)
		r.exec("update game_settings set wallpaper=coalesce(?,wallpaper),sound_enabled=coalesce(?,sound_enabled),sound_volume=coalesce(?,sound_volume),ui_scale=coalesce(?,ui_scale),reduced_motion=coalesce(?,reduced_motion),text_size=coalesce(?,text_size),default_game_speed=coalesce(?,default_game_speed),dnd=coalesce(?,dnd) where user_id=?", v.Wallpaper, v.Sound, v.Volume, v.Scale, v.Reduced, v.Text, v.Speed, v.Dnd, r.user)
	}
	return ok(r.one("select wallpaper,sound_enabled sound,sound_volume volume,ui_scale scale,reduced_motion reduced,text_size as text,default_game_speed speed,dnd from game_settings where user_id=?", r.user))
}
