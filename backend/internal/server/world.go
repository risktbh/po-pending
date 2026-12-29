package server

import (
	"fmt"
	"github.com/google/uuid"
	"pending/internal/dialogue"
	"pending/internal/game"
	"pending/internal/sim"
	"strings"
)

func (r Repo) eventRead(id, op string) any {
	q := "select e.*,(select delta from npc_memories m where m.game_save_id=e.game_save_id and m.kind='event' and m.entity=e.id::text limit 1) trust_delta from event_instances e where game_save_id=?"
	if op == "/events/active" {
		q += " and status='ACTIVE'"
	}
	if strings.HasPrefix(op, "/event-chains") {
		q += " and chain_id is not null"
	}
	args := []any{r.save}
	if id != "" {
		if strings.HasPrefix(op, "/event-chains") {
			q += " and chain_id=?"
		} else {
			q += " and id=?"
		}
		args = append(args, id)
	}
	ms := r.many(q+" order by created_at desc,stage desc", args...)
	for _, m := range ms {
		m["template"] = sim.Template(num(m, "code"), num(m, "stage"), num(m, "previous"))
	}
	if id != "" {
		if len(ms) == 0 {
			fail(404, "NO_EVENT")
		}
		if strings.HasSuffix(op, "choices") {
			return ms[0]["template"].(sim.Event).Choices
		}
		if op == "/events/:id" {
			return ms[0]
		}
	}
	return ms
}

type targets map[int]string

func (r Repo) targets(t game.Clock) targets {
	z := targets{}
	for _, m := range r.many(`select p.id,p.code,p.status,p.vendor,s.supplier_code,q.id quote,q.validity_day,q.shipping_cost,o.id po,i.id invoice,h.id session
 from purchase_requests p join request_for_quotations f on f.purchase_request_id=p.id join effective_quotes q on q.rfq_id=f.id join suppliers s on s.id=q.supplier_id left join purchase_orders o on o.quotation_id=q.id and o.status='Active' left join invoice_checks i on i.purchase_order_id=o.id left join negotiation_sessions h on h.quotation_id=q.id and h.status in ('ACTIVE','WAITING_SUPPLIER','COUNTER_OFFERED') where p.game_save_id=? order by p.code desc,q.quotation_number desc`, r.save) {
		id := m["id"].(string)
		if m["po"] != nil {
			for _, k := range []int{1, 19, 29, 30, 31, 32, 33, 42} {
				z[k] = m["po"].(string)
			}
			if m["invoice"] != nil {
				for _, k := range []int{20, 21, 22, 43} {
					z[k] = m["invoice"].(string)
				}
			}
		}
		if m["status"] == "Completed" || m["status"] == "Approved" {
			continue
		}
		if m["session"] != nil {
			z[39] = m["session"].(string)
		}
		for k := 9; k <= 16; k++ {
			if k != 13 && k != 9 || num(m, "code") == 9 {
				z[k] = id
			}
		}
		if num(m, "code") == 9 {
			z[2] = id
		}
		if m["status"] == "Pending Approval" {
			z[41] = id
		}
		if num(m, "validity_day") >= t.CurrentDay && m["session"] == nil {
			for _, k := range []int{3, 4, 6, 8, 28, 40} {
				z[k] = m["quote"].(string)
			}
			if num(m, "shipping_cost") > 0 {
				z[7] = m["quote"].(string)
			}
			if m["status"] == "Pending Approval" && sim.Availability(0, t.CurrentDay, t.CurrentMinute) == "IN_MEETING" && num(m, "validity_day") <= t.CurrentDay+2 {
				if (m["vendor"] == nil || m["vendor"] == m["supplier_code"]) && sim.MeetingLeft(t.CurrentMinute) >= 15 {
					z[23] = m["quote"].(string)
				}
			}
		}
	}
	for _, k := range []int{5, 17, 18, 24, 25, 26, 27, 34, 35, 36, 37, 38, 44, 45, 46, 47, 48, 49, 50} {
		z[k] = r.save
	}
	return z
}
func (r Repo) spawn(t game.Clock, k int, entity, occ string, story bool, prior M) {
	id := uuid.NewString()
	stage, prev := 1, -1
	var chain any
	if prior != nil {
		stage = num(prior, "stage") + 1
		prev = num(prior, "choice")
		chain = prior["chain_id"]
	}
	e := sim.Template(k, stage, prev)
	if e.Chain != "" && chain == nil {
		chain = id
	}
	npc := map[string]int{"Finance": 1, "Supplier": 9, "Warehouse": 4, "Management": 0, "Procurement": 6, "Market": 109, "Office": 5, "Ethics": 5}[e.Category]
	if k == 39 {
		npc = r.count("select n.code from negotiation_sessions h join npc_states n on n.id=h.npc_id where h.id=?", entity)
	}
	if k == 1 {
		npc = r.count("select s.supplier_code+9 from purchase_orders p join suppliers s on s.id=p.supplier_id where p.game_save_id=? and p.id=?", r.save, entity)
	}
	if k == 3 || k == 4 || k == 6 || k == 7 || k == 8 {
		npc = r.count("select s.supplier_code+9 from quotations q join suppliers s on s.id=q.supplier_id where q.game_save_id=? and q.id=?", r.save, entity)
	}
	if k == 25 || k == 17 {
		npc = 109
	}
	duration := 150
	if story || stage > 1 {
		duration = 540
	}
	if k == 23 {
		duration = sim.MeetingLeft(t.CurrentMinute)
	}
	r.insert("event_instances", M{"id": id, "code": k, "day": t.CurrentDay, "stamp": stamp(t), "expires": stamp(t) + duration, "entity": entity, "npc_code": npc, "chain_id": chain, "story": story, "stage": stage, "previous": prev, "occurrence": occ})
	if story || r.count("select count(*) from simulation_states where game_save_id=? and frequency='Normal'", r.save) > 0 {
		r.notice(t, "OfficeChat", "Reminder", e.Title)
	}
	if k == 39 {
		r.chat(t, npc, e.Body, false)
	} else {
		r.mail(t, e.Category, e.Title, e.Body+" Lihat Event Center.", nil)
	}
}
func (r Repo) eligible(k int, entity any, t game.Clock) bool {
	var q string
	switch k {
	case 1, 19, 29, 30, 31, 32, 33, 42:
		q = "select count(*) from purchase_orders where game_save_id=? and id=? and status='Active'"
	case 20, 21, 22, 43:
		q = "select count(*) from invoice_checks where game_save_id=? and id=? and not verified"
	case 39:
		q = "select count(*) from negotiation_sessions where game_save_id=? and id=? and status in ('ACTIVE','COUNTER_OFFERED','WAITING_SUPPLIER')"
	case 2, 9, 10, 11, 12, 13, 14, 15, 16, 41:
		q = "select count(*) from purchase_requests where game_save_id=? and id=? and status not in ('Approved','Completed')"
		if k == 41 {
			q += " and status='Pending Approval'"
		}
	case 3, 4, 6, 7, 8, 23, 28, 40:
		q = "select count(*) from effective_quotes q join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id where q.game_save_id=? and q.id=? and p.status not in ('Approved','Completed') and q.validity_day>=" + fmt.Sprint(t.CurrentDay)
		if k == 7 {
			q += " and q.shipping_cost>0"
		}
		if k == 3 || k == 4 || k == 7 || k == 23 {
			q += " and not exists(select 1 from negotiation_sessions h where h.quotation_id=q.id and h.status in ('ACTIVE','WAITING_SUPPLIER','COUNTER_OFFERED'))"
		}
		if k == 23 {
			q += " and p.status='Pending Approval' and (p.vendor is null or p.vendor=(select supplier_code from suppliers where id=q.supplier_id))"
			if sim.Availability(0, t.CurrentDay, t.CurrentMinute) != "IN_MEETING" {
				return false
			}
		}
	default:
		return true
	}
	return r.count(q, r.save, entity) > 0
}
func (r Repo) world(t game.Clock) {
	now := stamp(t)
	for _, m := range r.many("select id,code,entity,expires from event_instances where game_save_id=? and status='ACTIVE'", r.save) {
		k := num(m, "code")
		if now < num(m, "expires") && !r.eligible(k, m["entity"], t) {
			r.update("event_instances", m["id"].(string), M{"status": "CANCELLED", "resolved": now, "result": "Situasi berubah · ditutup tanpa penalti"})
		} else if now >= num(m, "expires") && sim.Template(k, 1, 0).Critical {
			r.cost(t, 0, 0, 5, 0, 0, "Critical deadline")
		}
	}
	r.exec("update event_instances set status='EXPIRED',resolved=?,result='Tenggat berlalu' where game_save_id=? and status='ACTIVE' and expires<=?", now, r.save, now)
	if t.CurrentMinute >= 1000 || r.count("select count(*) from game_saves where id=? and tutorial_completed", r.save) == 0 {
		return
	}
	for _, m := range r.many("select e.*,d.stress,d.reputation,d.follow_up from delayed_consequences d join event_instances e on e.id=d.event_id where d.game_save_id=? and not d.applied and due<=? order by due,e.id", r.save, now) {
		r.exec("update delayed_consequences set applied=true where event_id=?", m["id"])
		r.cost(t, 0, 0, num(m, "stress"), num(m, "reputation"), 0, "Follow-up · "+sim.Template(num(m, "code"), 1, 0).Title)
		if k := num(m, "follow_up"); k > 0 && r.eligible(k, m["entity"], t) {
			r.spawn(t, k, m["entity"].(string), "after"+m["id"].(string), true, m)
		}
	}
	w := r.one("select w.*,g.difficulty from simulation_states w join game_saves g on g.id=w.game_save_id where w.game_save_id=?", r.save)
	n := num(w, "generated")
	seed := sim.Seed(r.save)
	slots := sim.Slots(seed, t.CurrentDay, w["difficulty"].(string), num(w, "pressure"))
	if n >= slots || now < num(w, "recovery_until") || t.CurrentMinute < 510+n*420/slots || t.CurrentMinute > 955 {
		return
	}
	used := map[int]bool{}
	cats := map[string]int{}
	active, critical := 0, 0
	for _, m := range r.many("select status,day,story,code from event_instances where game_save_id=? and day>?", r.save, t.CurrentDay-sim.Config("EVENT_COOLDOWN_DAYS", 3, 1, 10)) {
		k := num(m, "code")
		used[k] = true
		e := sim.Template(k, 1, 0)
		if m["day"] == float64(t.CurrentDay) && m["story"] == false {
			cats[e.Category]++
			if e.Critical {
				critical++
			}
		}
		if m["status"] == "ACTIVE" && m["story"] == false {
			active++
		}
	}
	if active >= sim.Config("EVENT_ACTIVE_LIMIT", 3, 1, 5) {
		return
	}
	z := r.targets(t)
	pool := []int{}
	for k := 1; k <= 50; k++ {
		e := sim.Template(k, 1, 0)
		if z[k] == "" || used[k] || cats[e.Category] >= 2 || e.Critical && critical >= sim.Config("EVENT_CRITICAL_LIMIT", 1, 1, 3) {
			continue
		}
		pool = append(pool, k)
		if e.Category == "Office" && num(w, "stress") >= 50 || e.Critical && num(w, "pressure") > 0 || k == 25 && num(w, "audit") > 0 {
			pool = append(pool, k, k, k)
		}
	}
	if len(pool) == 0 {
		return
	}
	occ := fmt.Sprintf("day-%d-%d", t.CurrentDay, n)
	k := pool[seed.Draw(occ, len(pool))]
	r.spawn(t, k, z[k], occ, false, nil)
	r.exec("update simulation_states set generated=generated+1,recovery_until=? where game_save_id=?", now+35, r.save)
}

// Manual stories use the same targets as automatic events. The UI gets only eligible codes.
func (r Repo) stories(t game.Clock) targets {
	available := targets{}
	if t.CurrentMinute >= 995 || r.count("select count(*) from game_saves where id=? and tutorial_completed", r.save) == 0 {
		return available
	}
	z := r.targets(t)
	for _, k := range []int{1, 2, 6, 17, 23, 25, 39} {
		if z[k] != "" {
			available[k] = z[k]
		}
	}
	for _, m := range r.many("select code from event_instances where game_save_id=? and (status='ACTIVE' or day=?)", r.save, t.CurrentDay) {
		delete(available, num(m, "code"))
	}
	return available
}

func (r Repo) choose(c *C, t game.Clock, op string) {
	var x struct {
		Code   int
		Choice *int
	}
	decode(c, &x)
	if op == "/events/story" {
		k := x.Code
		z := r.stories(t)
		if z[k] == "" {
			fail(409, "STORY_PREREQUISITE")
		}
		r.spawn(t, k, z[k], fmt.Sprint("story-", t.CurrentDay, "-", k), true, nil)
		return
	}
	id := c.Param("id")
	m := r.one("select * from event_instances where game_save_id=? and id=? and status='ACTIVE' and expires>?", r.save, id, stamp(t))
	k, stage := num(m, "code"), num(m, "stage")
	e := sim.Template(k, stage, num(m, "previous"))
	if x.Choice == nil || *x.Choice < 0 || *x.Choice >= len(e.Choices) {
		fail(422, "INVALID_CHOICE")
	}
	i := *x.Choice
	v := e.Choices[i]
	now := stamp(t) + v.Minutes
	if now > num(m, "expires") {
		fail(409, "NOT_ENOUGH_TIME")
	}
	if k == 23 && now >= num(m, "expires") {
		fail(409, "NOT_ENOUGH_TIME")
	}
	if stage == 1 {
		if k == 17 {
			r.exec("update simulation_states set savings_target=(select available_budget/5 from budgets where game_save_id=?) where game_save_id=?", r.save, r.save)
			v.Result += " · target " + dialogue.Rp(int64(r.count("select savings_target from simulation_states where game_save_id=?", r.save)))
		}
		if k == 23 || k == 4 || k == 7 || k == 3 {
			q, terms := r.quoteData(m["entity"].(string), t)
			if i == 0 && r.count("select count(*) from negotiation_sessions where quotation_id=? and status in ('WAITING_SUPPLIER','ACTIVE','COUNTER_OFFERED')", m["entity"]) == 0 {
				if k == 7 {
					terms.Shipping = 0
				}
				if k == 3 {
					terms.Unit = max(r.reservation(q, terms, t), terms.Unit*98/100)
				}
				r.revise(q, terms, e.Title, t)
				v.Result += " · revisi dikirim, periksa approval"
			} else if k == 23 && i == 1 {
				v.Result += " · Maya menerima antrean approval, cek ProcureERP"
				r.exec("update simulation_states set delegated_day=? where game_save_id=?", t.CurrentDay, r.save)
				r.exec("update approvals set approver_id=(select id from employees where employee_code=9) where game_save_id=? and purchase_request_id=? and status='Pending Approval'", r.save, q["pr"])
			}
		}
		if k == 1 {
			v.Result += fmt.Sprintf(" · ETA +%d hari", 2-i)
			r.exec("update purchase_orders set expected_delivery_day=expected_delivery_day+? where game_save_id=? and id=? and status='Active'", 2-i, r.save, m["entity"])
		}
		if k == 2 {
			r.exec("update purchase_requests set priority='Urgent',history=array_append(history,?::text) where game_save_id=? and id=? and status not in ('Completed','Approved')", v.Label, r.save, m["entity"])
			if i == 1 {
				quotes := r.many("select q.id from effective_quotes q join request_for_quotations f on f.id=q.rfq_id where q.game_save_id=? and f.purchase_request_id=? and q.validity_day>=? and not exists(select 1 from negotiation_sessions h where h.quotation_id=q.id and h.status in ('ACTIVE','COUNTER_OFFERED','WAITING_SUPPLIER')) order by q.total_amount limit 1", r.save, m["entity"], t.CurrentDay)
				if len(quotes) == 0 {
					fail(409, "RENEW_OR_FINISH_NEGOTIATION")
				}
				q, terms := r.quoteData(quotes[0]["id"].(string), t)
				terms.Lead = 1
				terms.Shipping += 250000
				r.revise(q, terms, "Express", t)
				v.Result += " · " + q["quotation_number"].(string) + " perlu approval"
			} else if i == 2 {
				r.exec("update purchase_requests set status='RFQ' where id=? and status='In Review'", m["entity"])
			} else if i == 3 {
				r.chat(t, 6, "Tolong lampirkan spesifikasi pengganti untuk persetujuan teknis. Jangan terbitkan PO dulu.", false)
			}
			r.mail(t, "Produksi", e.Title, v.Label+" · perlu verifikasi dan persetujuan sebelum PO.", m["entity"])
		}
	}
	if k == 17 && stage == 2 {
		if i == 0 {
			rows := r.many(`select q.id from effective_quotes q join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id
           where q.game_save_id=? and p.status='RFQ' and q.validity_day>=? and not exists(select 1 from negotiation_sessions h where h.quotation_id=q.id and h.base_revision=q.revision)
           order by q.total_amount desc,q.quotation_number limit 1`, r.save, t.CurrentDay)
			if len(rows) > 0 {
				q, terms := r.quoteData(rows[0]["id"].(string), t)
				terms.Unit = max(r.reservation(q, terms, t), terms.Unit*98/100)
				r.revise(q, terms, "Finance review", t)
				v.Result += " · " + q["quotation_number"].(string) + " · " + dialogue.Rp(terms.Unit) + "/unit, masih perlu persetujuan"
			} else {
				v.Result += " · belum ada RFQ aktif yang bisa direvisi"
			}
		} else {
			r.mail(t, "Finance", e.Title, "Mohon lampirkan alasan kebutuhan dan dampak penundaan setiap PR sebelum rapat anggaran.", nil)
		}
	}
	if v.Integrity < 0 {
		r.exec("update simulation_states set audit=audit+1 where game_save_id=?", r.save)
	}
	r.careerEvent(t, m, i)
	r.cost(t, v.Minutes, v.Energy, v.Stress, v.Reputation, v.Integrity, e.Title)
	r.relate(t, num(m, "npc_code"), v.Trust, "event", id, e.Title+" · "+v.Label, 65)
	r.update("event_instances", id, M{"choice": i, "result": v.Result, "resolved": now, "status": "RESOLVED"})
	follow, stress, rep := 0, -1, 0
	if e.Chain != "" && stage < 3 {
		follow = k
	}
	if stage == 3 && k == 25 && i == 1 {
		r.exec("update simulation_states set audit=greatest(0,audit-1) where game_save_id=?", r.save)
	}
	if v.Integrity < 0 {
		stress = 7
		rep = -4
	}
	if i == 0 && k == 2 && stage == 1 {
		stress = 5
		rep = -1
	}
	r.insert("delayed_consequences", M{"event_id": id, "due": now + 25, "stress": stress, "reputation": rep, "follow_up": follow})
	if e.Critical {
		r.exec("update simulation_states set recovery_until=? where game_save_id=?", now+75, r.save)
	}
}
