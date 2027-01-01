package server

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"pending/internal/career"
	"pending/internal/game"
	"pending/internal/sim"
	"strconv"
	"strings"
)

//go:embed maps.json
var rawMaps []byte

type floorPlan struct {
	Name, Items, People string
	Size                int
	Spawn               []int
}

var floors map[string]floorPlan

func init() { check(json.Unmarshal(rawMaps, &floors)) }

type tile struct{ X, Y int }
type fixture struct {
	tile
	Kind, Label string
}

func fixtures(s string) []fixture {
	var out []fixture
	for _, line := range strings.Split(s, "|") {
		a := strings.Fields(line)
		if len(a) >= 3 {
			out = append(out, fixture{tile{atoi(a[1]), atoi(a[2])}, a[0], strings.Join(a[3:], " ")})
		}
	}
	return out
}
func adjacent(a, b tile) bool { return a.X >= b.X-1 && a.X <= b.X+1 && a.Y >= b.Y-1 && a.Y <= b.Y+1 }
func reachable(f string, a, b tile) bool {
	m := floors[f]
	valid := func(p tile) bool { return p.X >= 0 && p.Y >= 0 && p.X < m.Size && p.Y < m.Size }
	if !valid(a) || !valid(b) {
		return false
	}
	seen := map[tile]bool{}
	for _, v := range fixtures(m.Items) {
		seen[v.tile] = true
	}
	if seen[a] || seen[b] {
		return false
	}
	q := []tile{a}
	seen[a] = true
	for len(q) > 0 {
		p := q[0]
		q = q[1:]
		if p == b {
			return true
		}
		for _, d := range []tile{{1, 0}, {0, 1}, {-1, 0}, {0, -1}} {
			x := tile{p.X + d.X, p.Y + d.Y}
			if valid(x) && !seen[x] {
				seen[x] = true
				q = append(q, x)
			}
		}
	}
	return false
}

type personalVisit struct{ Stage, Day int }
type activeTalk struct {
	ID, Floor string
	Position  tile
	Until     int
}

func (s officeState) people(t game.Clock) map[string]coworker {
	out := employees(t)
	a := s.Talk
	if a != nil && t.CurrentMinute < a.Until && s.Floor == a.Floor && adjacent(s.tile, a.Position) {
		if v, ok := out[a.ID]; ok && v.Floor == a.Floor && (v.Status == "AVAILABLE" || v.Status == "LUNCH") {
			v.tile = a.Position
			v.Activity = "talk"
			out[a.ID] = v
		}
	}
	return out
}

type officeState struct {
	Talk     *activeTalk
	Personal map[string]personalVisit
	tile
	Conversations                                      map[string]string
	Floor, Weather, Track, Last, Activity              string
	Day, Facing, Look                                  int
	Enabled, In, Out, Joined, Met, Guide, First, Badge bool
	Decor                                              [4]string
}

func (s *officeState) enter(f string) {
	m := floors[f]
	s.Talk = nil
	s.Floor = f
	s.tile = tile{m.Spawn[0], m.Spawn[1]}
	s.Activity = "idle"
}
func weather(id string, day int) string {
	return strings.Fields("SUNNY PARTLY_CLOUDY CLOUDY LIGHT_RAIN HEAVY_RAIN AFTER_RAIN")[sim.Seed(id).Draw(fmt.Sprint("sky", day), 6)]
}
func (r Repo) office(t game.Clock) officeState {
	var s officeState
	var raw []byte
	check(r.row("select coalesce((select state from player_world_states where game_save_id=?),'{}'::jsonb)", r.save).Scan(&raw))
	check(json.Unmarshal(raw, &s))
	if s.Day != t.CurrentDay {
		s.Day = t.CurrentDay
		s.enter("P")
		s.In = false
		s.Out = false
		s.Met = false
		s.Joined = false
		s.Track = ""
		s.Last = ""
		s.Weather = weather(r.save, s.Day)
	}
	if !reachable(s.Floor, s.tile, s.tile) {
		if _, ok := floors[s.Floor]; !ok {
			s.Floor = "P"
		}
		s.enter(s.Floor)
	}
	return s
}
func (r Repo) storeOffice(s officeState) {
	r.exec("insert into player_world_states values(?,?) on conflict(game_save_id) do update set state=excluded.state", r.save, jsonText(s))
}

type coworker struct {
	fixture
	Floor, Status, Activity string
}

func employees(t game.Clock) map[string]coworker {
	out := map[string]coworker{}
	for f, m := range floors {
		for _, a := range fixtures(m.People) {
			i := atoi(a.Kind)
			v := coworker{a, f, "AVAILABLE", "typing"}
			if i <= 8 {
				v.Status = sim.Availability(i, t.CurrentDay, t.CurrentMinute)
			}
			switch {
			case t.CurrentMinute >= 1020 || v.Status == "ON_LEAVE":
				v.Floor = ""
				v.Status = "OFFLINE"
				v.Activity = "idle"
			case v.Status == "IN_MEETING":
				v.Floor = "2"
				v.tile = tile{3, 13}
				v.Activity = "talk"
			case v.Status == "LUNCH":
				v.Floor = "4"
				v.tile = tile{4 + 3*(i%4), 8 + 3*(i/4)}
				v.Activity = "eat"
			case i == 5 && t.CurrentMinute < 495:
				v.tile = tile{14, 3}
				v.Activity = "drink"
			case i == 7 && t.CurrentMinute%60 < 10:
				v.tile = tile{1, 7}
				v.Activity = "read"
			case i == 4:
				v.Activity = "inspect"
				if t.CurrentMinute%60 >= 30 {
					v.tile = tile{13, 5}
				}
			case i == 0:
				v.Activity = "read"
			case i >= 30:
				v.Activity = "idle"
			}
			out[a.Kind] = v
		}
	}
	return out
}

type food struct {
	Name                           string
	Price, Minutes, Energy, Stress int
	Reason                         string
}

var menu = []food{
	{"Air Mineral", 0, 5, 3, 0, "water"}, {"Kopi Hitam", 0, 10, 10, -5, "coffee"}, {"Kopi Susu", 15000, 10, 15, -5, "coffee"}, {"Teh Hangat", 5000, 10, 5, -8, "tea"},
	{"Bekal sendiri", 0, 35, 24, -18, "lunch"}, {"Nasi Goreng", 20000, 35, 28, -20, "lunch"}, {"Ayam Geprek", 22000, 35, 30, -16, "lunch"}, {"Nasi Padang", 25000, 40, 34, -20, "lunch"}, {"Soto Ayam", 18000, 30, 26, -20, "lunch"}, {"Bakso", 17000, 30, 26, -18, "lunch"}, {"Mie Ayam", 15000, 30, 25, -18, "lunch"}, {"Gado-Gado", 18000, 30, 25, -21, "lunch"}, {"Es Teh Manis", 5000, 10, 6, -7, "tea"}}

func officePath(op string) bool {
	for _, p := range []string{"/world", "/desk/", "/meetings", "/attendance", "/canteen/", "/pantry/"} {
		if op == "/desktop-layout" {
			return false
		}
		if strings.HasPrefix(op, p) {
			return true
		}
	}
	return false
}

const shipmentSQL = "select o.id,o.po_number,o.expected_delivery_day eta,o.purchase_request_id pr,p.title,p.vendor,i.quantity,d.product_code sku,exists(select 1 from event_instances e where e.game_save_id=o.game_save_id and e.entity in(o.id,o.quotation_id) and e.code in(6,29,31) and e.status='ACTIVE') issue from purchase_orders o join purchase_requests p on p.id=o.purchase_request_id join purchase_order_items i on i.purchase_order_id=o.id join products d on d.id=i.product_id where o.game_save_id=? and o.status='Active'"

func meetingName(day int) string {
	return strings.Split("Rapat procurement|Evaluasi pemasok|Review anggaran|Sourcing darurat|Presentasi direksi|Review kinerja|Audit internal|Koordinasi tim", "|")[(day-1)%8]
}
func (r Repo) officeRead(c *C, op string, t game.Clock) any {
	s := r.office(t)
	id := c.Param("id")
	switch op {
	case "/world/maps":
		return floors
	case "/world/maps/:id":
		if m, ok := floors[id]; ok {
			return m
		}
		fail(404, "NO_MAP")
	case "/world/character/equipment":
		return r.c.Equipped
	case "/desk/layout":
		return s.Decor
	case "/canteen/menu":
		return menu[4:]
	case "/world/weather":
		return s.Weather
	case "/world/npcs":
		return s.people(t)
	case "/world/npcs/:id", "/world/npcs/:id/availability":
		if v, ok := s.people(t)[id]; ok {
			return v
		}
		fail(404, "NO_NPC")
	case "/world/interactions/:id":
		for _, v := range fixtures(floors[s.Floor].Items) {
			if v.Kind == id {
				return v
			}
		}
		fail(404, "NO_OBJECT")
	case "/meetings", "/meetings/:id":
		if id != "" && id != strconv.Itoa(s.Day) {
			fail(404, "NO_MEETING")
		}
		return M{"day": s.Day, "title": meetingName(s.Day), "joined": s.Joined, "completed": s.Met}
	case "/world":
		return M{"state": s, "people": s.people(t), "menu": menu, "meeting": meetingName(s.Day), "shipments": r.many(shipmentSQL+" order by eta,o.id", r.save), "pending": r.many("select id,pr_number,title from purchase_requests where game_save_id=? and status='Pending Approval' order by code", r.save)}
	}
	return s
}

type officeInput struct {
	X, Y, Facing, Look, Index, Qty, SKU           int
	Floor, Track, To, Item, Order, Answer, Action string
	Decor                                         []string
	Enabled, Guide                                *bool
}

func (r Repo) receipt(t game.Clock, k, msg string) {
	if r.exec("insert into world_interactions values(?,?,?,?,?) on conflict do nothing", r.save, t.CurrentDay, k, t.CurrentMinute, msg) == 0 {
		fail(409, "ALREADY_DONE")
	}
}
func (r Repo) officeWrite(c *C, op string, t game.Clock) {
	var x officeInput
	if c.Request.ContentLength != 0 {
		decode(c, &x)
	}
	s := r.office(t)
	id := c.Param("id")
	day := strconv.Itoa(s.Day)
	if x.Floor != "" {
		p := tile{x.X, x.Y}
		if s.Floor != x.Floor || !reachable(s.Floor, s.tile, p) || x.Facing < 0 || x.Facing > 7 || len(x.Track) > 120 {
			fail(409, "INVALID_POSITION")
		}
		s.tile = p
		if s.Talk != nil && !adjacent(p, s.Talk.Position) {
			s.Talk = nil
		}
		s.Facing = x.Facing
		s.Track = x.Track
	}
	near := func(kinds ...string) {
		for _, a := range fixtures(floors[s.Floor].Items) {
			for _, k := range kinds {
				if k == a.Kind && adjacent(a.tile, s.tile) {
					return
				}
			}
		}
		fail(409, "MOVE_CLOSER")
	}
	if op == "/world/checkpoint" {
		if x.Enabled != nil {
			s.Enabled = *x.Enabled
		}
		if x.Guide != nil {
			s.Guide = *x.Guide
		}
		if s.Enabled && !s.In && t.CurrentMinute < 1020 {
			r.exec("update game_saves set is_paused=true where id=?", r.save)
		}
		r.storeOffice(s)
		return
	}
	if !s.Enabled {
		fail(409, "WORLD_DISABLED")
	}
	if !s.In && op != "/attendance/clock-in" && op != "/world/transition" && op != "/world/character/appearance" {
		fail(409, "CLOCK_IN_FIRST")
	}
	if t.CurrentMinute >= 1020 && op != "/attendance/clock-out" && op != "/world/transition" {
		fail(409, "DAY_ENDED")
	}
	switch op {
	case "/world/transition":
		s.Joined = false
		if _, ok := floors[x.To]; !ok || x.To == s.Floor {
			fail(422, "INVALID_FLOOR")
		}
		switch {
		case s.Floor == "P" && x.To == "G":
			near("door")
			s.enter("G")
			s.tile = tile{4, 13}
		case s.Floor == "G" && x.To == "P":
			near("exit")
			s.enter("P")
		case s.Floor != "P" && x.To != "P" && s.In:
			near("lift")
			s.enter(x.To)
		default:
			fail(409, "CLOCK_IN_FIRST")
		}
	case "/attendance/clock-in":
		near("scan")
		if s.In {
			fail(409, "ALREADY_IN")
		}
		s.In = true
		for _, order := range r.many(shipmentSQL+" and o.expected_delivery_day<=?", r.save, s.Day) {
			if r.recordCareer("arrived", order["id"].(string), order) {
				r.notice(t, "ProcureERP", "Delivery", "Agus · "+order["po_number"].(string)+" tiba. Periksa di gudang.")
			}
		}
		r.exec("insert into attendance_records values(?,?,?,?,null)", r.save, s.Day, s.Weather, t.CurrentMinute)
		r.insert("calendar_events", M{"day": game.Date(s.Day).Format("2006-01-02"), "at_time": "09:00", "label": meetingName(s.Day) + " · Lt 2"})
		r.notice(t, "Calendar", "Reminder", meetingName(s.Day)+" pukul 09.00 atau 14.30 di Procurement.")
	case "/attendance/clock-out":
		if s.Out {
			fail(409, "ALREADY_OUT")
		}
		if x.Action != "accessible" {
			near("scan")
		}
		s.Out = true
		r.exec("update attendance_records set departure=? where game_save_id=? and day=?", t.CurrentMinute, r.save, s.Day)
		if !s.First {
			s.First = true
			r.c.Counts["officeDay"] = 1
		}
	case "/world/character/appearance":
		if x.Look < 0 || x.Look > 4095 || (x.Look&256 != 0 && !s.Badge && r.c.Owned["7"] == 0) {
			fail(422, "INVALID_LOOK")
		}
		s.Look = x.Look
	case "/desk/layout", "/desk/items/equip", "/desk/items/remove":
		near("desk", "locker")
		if op == "/desk/layout" {
			if len(x.Decor) != 4 {
				fail(422, "INVALID_LAYOUT")
			}
			copy(s.Decor[:], x.Decor)
		} else {
			if x.Index < 0 || x.Index >= 4 {
				fail(422, "NO_SLOT")
			}
			if op == "/desk/items/remove" {
				x.Item = ""
			}
			s.Decor[x.Index] = x.Item
		}
		seen := map[string]bool{}
		for _, v := range s.Decor {
			if v == "" {
				continue
			}
			item := strings.TrimSuffix(v, "R")
			ok := false
			for _, it := range career.Items {
				if it.ID == item && (it.Category == "Mug" || it.Category == "Plant" || it.Category == "Decor" || item == "3" || item == "7") {
					ok = true
				}
			}
			if seen[item] || !ok || r.c.Owned[item] == 0 {
				fail(409, "INVALID_DECOR")
			}
			seen[item] = true
		}
	case "/pantry/drink", "/canteen/purchase", "/world/activities/rest":
		var a food
		if op == "/world/activities/rest" {
			near("bench", "sofa", "chair")
			a = food{"Istirahat", 0, 15, 10, -10, "short-walk"}
		} else {
			if x.Index < 0 || x.Index >= len(menu) {
				fail(422, "NO_MENU")
			}
			a = menu[x.Index]
			if x.Index >= 4 {
				near("cash", "stall")
			} else if x.Index == 0 {
				near("water", "coffee", "fridge")
			} else {
				near("coffee", "fridge", "cafe")
			}
		}
		if r.count("select count(*) from wellbeing_history where game_save_id=? and reason=? and day=? and (stamp>? or reason='lunch')", r.save, a.Reason, s.Day, stamp(t)-60) > 0 || a.Reason == "coffee" && r.count("select count(*) from wellbeing_history where game_save_id=? and reason='coffee' and day=?", r.save, s.Day) >= 3 {
			fail(409, "RECOVERY_COOLDOWN")
		}
		if a.Price > 0 && !r.money("PERSONAL_EXPENSE", fmt.Sprintf("office/%d/%d/%s", s.Day, t.CurrentMinute, a.Reason), -a.Price) {
			fail(409, "PAID")
		}
		if a.Reason == "coffee" {
			r.c.Counts["coffee"]++
		}
		if a.Reason == "lunch" && s.people(t)["5"].Status == "LUNCH" {
			r.relate(t, 5, 1, "chat", "", "Makan siang bersama.", 20)
		}
		r.cost(t, a.Minutes, -a.Energy, a.Stress, 0, 0, a.Reason)
		if a.Reason == "lunch" && a.Price > 0 {
			r.receipt(t, "paid-lunch", strconv.Itoa(a.Price))
		}
		s.Last = a.Name

	case "/world/npcs/:id/interact":
		v, ok := s.people(t)[id]
		if !ok || v.Floor != s.Floor || !adjacent(s.tile, v.tile) {
			fail(409, "NPC_MOVED")
		}
		if v.Status != "AVAILABLE" && v.Status != "LUNCH" {
			fail(409, "NOT_AVAILABLE")
		}
		s.Talk = &activeTalk{ID: id, Floor: v.Floor, Position: v.tile, Until: t.CurrentMinute + 15}
		s.Last = "Obrolan dengan " + v.Label
		if s.Conversations == nil {
			s.Conversations = map[string]string{}
		}
		if x.Action != "review" && x.Action != "badge" && len(x.Action) < 512 {
			s.Conversations[id] = x.Action
		}
		if entry, ok := dialogueLines[x.Action]; ok && entry.Target != nil {
			s.Last = r.refer(t, entry, x.Order, v.Label, -1)
			s.Conversations[id] = x.Action + " · " + x.Order
		} else if x.Action == "personal" {
			if s.Personal == nil {
				s.Personal = map[string]personalVisit{}
			}
			p := s.Personal[id]
			if p.Day == t.CurrentDay || p.Stage >= 2 || x.Index != p.Stage {
				fail(409, "ALREADY_DONE")
			}
			p.Stage++
			p.Day = t.CurrentDay
			s.Personal[id] = p
			s.Last = "Obrolan pribadi dengan " + v.Label
		} else if ok && entry.Scene != "" && atoi(id) < 9 {
			body := entry.Line
			if x.Order != "" {
				body += " · " + x.Order
			}
			s.Last = r.storyReply(t, atoi(id), entry, x.Order)
			s.Conversations[id] = body
			r.exchange(t, atoi(id), body, s.Last)
		} else if ok && atoi(id) < 9 && entry.Key == "answer"+id {
			if r.count("select count(*) from purchase_requests where game_save_id=? and pr_number=?", r.save, x.Order) == 0 {
				fail(422, "INVALID_REQUEST")
			}
			s.Last = entry.Reply
			s.Conversations[id] = x.Action + " · " + x.Order
			r.exchange(t, atoi(id), s.Conversations[id], entry.Reply)
		} else if x.Action == "review" {
			if id != "0" || v.Status != "AVAILABLE" {
				fail(409, "MANAGER_BUSY")
			}
			req := r.one("select p.pr_number from purchase_requests p join approvals a on a.purchase_request_id=p.id join employees e on e.id=a.approver_id where p.game_save_id=? and p.id=? and p.status='Pending Approval' and a.status=p.status and e.employee_code=0", r.save, validID(x.Order))
			if !r.recordCareer("followup", x.Order, req) {
				fail(409, "ALREADY_FOLLOWED")
			}
			s.Last = req["pr_number"].(string) + " masuk daftar review Pak Bambang. Cek Approval Center."
			r.exec("update purchase_requests set history=array_append(history,?::text) where game_save_id=? and id=?", s.Last, r.save, x.Order)
		} else if x.Action == "badge" {
			if id != "3" || s.Badge || r.count("select count(*) from career_records where game_save_id=? and kind='promotion'", r.save) == 0 {
				fail(409, "NO_PROMOTION")
			}
			s.Badge = true
			s.Last = "Lencana promosi diterbitkan HR"
		}
		if atoi(id) <= 8 && dialogueLines[x.Action].Scene == "" {
			r.relate(t, atoi(id), 1, "chat", x.Action, s.Last, 15)
		}
		r.cost(t, 5, 1, -1, 0, 0, "Office chat")
	case "/meetings/:id/join", "/meetings/:id/respond", "/meetings/:id/leave":
		near("table")
		if s.Floor != "2" || id != day || s.Met {
			fail(409, "NO_MEETING")
		}
		if strings.HasSuffix(op, "/leave") {
			s.Joined = false
			break
		}
		if sim.MeetingLeft(t.CurrentMinute) == 0 {
			fail(409, "OUTSIDE_MEETING")
		}
		if strings.HasSuffix(op, "/join") {
			if s.Joined {
				fail(409, "ALREADY_JOINED")
			}
			s.Joined = true
			break
		}
		if !s.Joined {
			fail(409, "JOIN_FIRST")
		}
		summary := "Periksa ulang perbandingan sebelum memutuskan."
		if x.Answer != "check" {
			order := r.one("select o.po_number,o.total_amount,q.lead_time_days,(select min(total_amount) from effective_quotes where rfq_id=q.rfq_id) cheapest,(select min(lead_time_days) from effective_quotes where rfq_id=q.rfq_id) fastest from purchase_orders o join effective_quotes q on q.id=o.quotation_id where o.id=? and o.game_save_id=?", validID(x.Order), r.save)
			if x.Answer == "price" && num(order, "total_amount") == num(order, "cheapest") {
				summary = "Harga terendah."
			} else if x.Answer == "lead" && num(order, "lead_time_days") == num(order, "fastest") {
				summary = "Lead time tercepat."
			} else {
				fail(409, "UNSUPPORTED_CLAIM")
			}
			summary = order["po_number"].(string) + " · " + summary
			r.relate(t, 0, 1, "chat", x.Order, summary, 35)
		}
		s.Last = meetingName(s.Day) + " · " + summary
		s.Met = true
		s.Joined = false
		r.receipt(t, "minutes", s.Last)
		r.insert("virtual_files", M{"folder": "Personal Documents", "name": "Notulen-D" + day + ".txt", "content": s.Last})
		r.exec("update calendar_events set label=? where game_save_id=? and day=? and label=?", s.Last, r.save, game.Date(s.Day).Format("2006-01-02"), meetingName(s.Day)+" · Lt 2")
		r.cost(t, 15, 2, 0, 0, 0, "Meeting")
	case "/world/interactions/:id/cancel":
		s.Activity = "idle"
	case "/world/interactions/:id/execute":
		near(id)
		switch id {
		case "desk":
			s.Activity = "typing"
		case "box":
			o := r.one(shipmentSQL+" and o.id=? and o.expected_delivery_day<=?", r.save, validID(x.Order), s.Day)
			if o["issue"] == true {
				if x.Answer != "report" {
					fail(409, "INSPECTION_REQUIRED")
				}
				s.Last = "Temuan dicatat. Tindak lanjuti di Events."
				r.receipt(t, "issue/"+x.Order, s.Last)
				r.notice(t, "ProcureERP", "Delivery", s.Last)
				break
			}
			if x.Qty != num(o, "quantity") || x.SKU != num(o, "sku") || x.Answer != "accept" {
				fail(409, "CHECK_LABEL")
			}
			r.reviewStatus(t, o["pr"].(string), "Completed", num(o, "vendor"))
			s.Last = "Penerimaan " + o["po_number"].(string) + " selesai"
		case "plant":
			r.receipt(t, id, "Disiram")
			r.cost(t, 3, 1, -2, 0, 0, "Gardening")
			s.Last = "Tanaman segar lagi."
		case "print", "copier":
			p := r.one("select pr_number,title,status from purchase_requests where game_save_id=? and id=?", r.save, validID(x.Order))
			s.Last = p["pr_number"].(string) + " · " + p["title"].(string)
			r.receipt(t, "print/"+x.Order, s.Last)
			r.insert("virtual_files", M{"folder": "Quotations", "name": p["pr_number"].(string) + ".txt", "content": s.Last + " · " + p["status"].(string)})
			r.cost(t, 3, 1, 0, 0, 0, "Print")
		default:
			fail(422, "UNKNOWN_ACTION")
		}
	default:
		fail(404, "UNKNOWN_ACTION")
	}
	r.storeOffice(s)
}
