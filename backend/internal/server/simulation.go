package server

import (
	"fmt"
	"log/slog"
	"os"
	"pending/internal/dialogue"
	"pending/internal/game"
	"pending/internal/sim"
	"time"
)

func (r Repo) count(sql string, args ...any) int {
	var i int
	check(r.row(sql, args...).Scan(&i))
	return i
}
func (r Repo) index(product, day int) int {
	return r.count("select coalesce(max(price_index),10000) from market_history where game_save_id=? and category=? and day=?", r.save, sim.Category(product), day)
}
func (r Repo) setup(t game.Clock) {
	r.exec("insert into simulation_states(game_save_id) values(?) on conflict do nothing", r.save)
	prev := r.count("select last_day from simulation_states where game_save_id=?", r.save)
	if prev >= t.CurrentDay {
		return
	}
	if prev == 0 {
		for _, m := range r.many("select c.code,c.name,coalesce(ss.relationship_score,50) trust from chat_conversations c left join suppliers s on s.supplier_code=c.code-9 left join supplier_states ss on ss.supplier_id=s.id and ss.game_save_id=c.game_save_id where c.game_save_id=? union all select 109,name,50 from employees where employee_code=9", r.save) {
			code := num(m, "code")
			r.insert("npc_states", M{"code": code, "name": m["name"], "trust": m["trust"], "archetype": sim.Personality(code).Name})
		}
	}
	for d := prev + 1; d <= t.CurrentDay; d++ {
		for _, cat := range sim.Categories() {
			old := 10000
			if d > 1 {
				old = r.count("select price_index from market_history where game_save_id=? and category=? and day=?", r.save, cat, d-1)
			}
			v := sim.DayMarket(sim.Seed(r.save), d, old, cat)
			r.insert("market_history", M{"category": cat, "day": d, "price_index": v.Index, "change": v.Change, "supply": v.Supply, "demand": v.Demand, "condition": v.Condition})
		}
	}
	// Aggregate the last three workdays. Change pressure by at most one step.
	stats := r.one(`select w.adaptive,w.pressure,w.stress,
 (select count(*) from purchase_requests where game_save_id=w.game_save_id and status<>'Completed' and deadline_day<?) overdue,
 (select count(*) from purchase_requests where game_save_id=w.game_save_id and status<>'Completed') backlog,
 (select count(*) from goods_receipts where game_save_id=w.game_save_id and received_day>=?-3) completed,
 (select coalesce(avg((previous_total-total)*100/previous_total),0)::int from quotation_revisions where game_save_id=w.game_save_id and reason='Negotiated' and stamp>=(?-4)*540) savings,
 (select coalesce(avg(stress),w.stress)::int from wellbeing_history where game_save_id=w.game_save_id and day>=?-3) strain,
 (select avg(satisfaction)::int from npc_states where game_save_id=w.game_save_id and code between 9 and 23) satisfaction,
 (select count(*) from event_instances where game_save_id=w.game_save_id and status='EXPIRED' and day>=?-3) missed,
 (select available_budget*100/total_budget from budgets where game_save_id=w.game_save_id) free
 from simulation_states w where w.game_save_id=?`, t.CurrentDay, t.CurrentDay, t.CurrentDay, t.CurrentDay, t.CurrentDay, r.save)
	pressure := 0
	if stats["adaptive"] == true && t.CurrentDay > 2 {
		pressure = num(stats, "pressure")
		switch {
		case num(stats, "strain") >= 60 || num(stats, "stress") >= 60 || num(stats, "missed") >= 2 || num(stats, "overdue") >= 5 || num(stats, "satisfaction") < 42 || num(stats, "free") < 10 && num(stats, "backlog") > 10:
			pressure = max(-2, pressure-1)
		case num(stats, "strain") < 35 && (num(stats, "completed") >= 2 || num(stats, "savings") >= 4) && num(stats, "overdue") < 3:
			pressure = min(2, pressure+1)
		case pressure > 0:
			pressure--
		case pressure < 0:
			pressure++
		}
	}
	r.exec("update simulation_states set last_day=?,generated=0,pressure=?,stress=greatest(0,stress-?+?) where game_save_id=?", t.CurrentDay, pressure, min(20, prev*20), min(10, num(stats, "overdue")), r.save)
	r.exec("update npc_states set stress=greatest(0,stress-15),mood=case when trust>=75 then 'Friendly' else 'Neutral' end where game_save_id=?", r.save)
	if prev > 0 {
		if r.count("select count(*) from game_saves where id=? and tutorial_completed", r.save) > 0 {
			top := r.one("select category,condition,change from market_history where game_save_id=? and day=? order by abs(change) desc,category limit 1", r.save, t.CurrentDay)
			r.mail(t, "SupplierHub", "Indeks pasar · "+top["category"].(string), fmt.Sprintf("%s · %+d bp. Buka SupplierHub untuk tren harga.", top["condition"], num(top, "change")), nil)
		}
		r.record(t, "Overnight")
	}
}
func (r Repo) record(t game.Clock, reason string) {
	r.exec("insert into wellbeing_history(game_save_id,day,stamp,reason,energy,stress,integrity,pressure) select game_save_id,?,?,?,energy,stress,integrity,pressure from simulation_states join players using(game_save_id) where game_save_id=?", t.CurrentDay, stamp(t), reason, r.save)
}
func (r Repo) cost(t game.Clock, minutes, energy, stress, rep, integrity int, reason string) {
	if minutes > 0 && t.CurrentMinute+minutes >= 1020 {
		fail(409, "NOT_ENOUGH_TIME")
	}
	if r.exec("update players set energy=least(100,energy-?),reputation=least(100,greatest(0,reputation+?)),integrity=least(100,greatest(0,integrity+?)) where game_save_id=? and energy>=?", energy, rep, integrity, r.save, energy) == 0 {
		fail(409, "REST_REQUIRED")
	}
	r.exec("update simulation_states set stress=least(100,greatest(0,stress+?)) where game_save_id=?", stress, r.save)
	if minutes > 0 {
		t.CurrentMinute += minutes
		r.exec("update game_saves set current_minute=? where id=?", t.CurrentMinute, r.save)
		r.events(t)
	}
	r.record(t, reason)
	r.log(t, "simulation", reason)
}
func (r Repo) relate(t game.Clock, code, delta int, kind, entity, summary string, importance int) {
	n := r.one("select * from npc_states where game_save_id=? and code=?", r.save, code)
	if kind == "chat" && delta > 0 && stamp(t)-num(n, "last_gain") < 60 {
		return
	}
	if kind == "chat" && delta > 0 && r.skill(16) {
		delta++
	}
	if kind == "event" && delta < 0 && r.skill(18) {
		delta++
	}
	trust := sim.Bound(num(n, "trust") + delta)
	stress := sim.Bound(num(n, "stress") - delta*2)
	changes := M{"trust": trust, "respect": sim.Bound(num(n, "respect") + delta), "cooperation": sim.Bound(num(n, "cooperation") + delta*2), "familiarity": sim.Bound(num(n, "familiarity") + 1), "satisfaction": sim.Bound(num(n, "satisfaction") + delta), "stress": stress, "mood": sim.Mood(trust, 100-stress)}
	if delta > 0 {
		changes["last_gain"] = stamp(t)
	}
	r.update("npc_states", n["id"].(string), changes)
	r.exec("update supplier_states set relationship_score=? where game_save_id=? and supplier_id=(select id from suppliers where supplier_code=?)", trust, r.save, code-9)
	r.insert("npc_memories", M{"npc_id": n["id"], "kind": kind, "entity": entity, "summary": summary, "importance": importance, "day": t.CurrentDay, "expires": t.CurrentDay + 2 + importance/5, "sentiment": delta, "delta": trust - num(n, "trust"), "stamp": stamp(t)})
	r.exec("delete from npc_memories where id in (select id from npc_memories where npc_id=? order by importance+day*3 desc,created_at desc offset 50)", n["id"])
}
func (r Repo) reply(a *API, c *C, t game.Clock, n M, msg string) string {
	code := num(n, "code")
	avail := sim.Availability(code, t.CurrentDay, t.CurrentMinute)
	if code == 0 && avail == "IN_MEETING" && r.recordCareer("meeting", fmt.Sprint(t.CurrentDay, t.CurrentMinute >= 870), M{}) {
		r.c.Counts["meeting"]++
	}
	chat := dialogue.Chat{Code: code, Availability: avail, Trust: num(n, "trust"), Mood: n["mood"].(string)}
	if answer, ok := r.choiceReply(t, code, msg); ok {
		return answer
	}
	check(r.db.Raw("select body as text,mine from chat_messages where game_save_id=? and conversation_id=? order by sequence desc limit 12", r.save, n["id"]).Scan(&chat.History).Error)
	if dialogue.Gratitude(msg) && avail == "AVAILABLE" {
		r.relate(t, code, 1, "chat", "", "Menghargai bantuan tim.", 20)
	}
	var docs []dialogue.Document
	fallback := chat.Reply(msg, func(text string) []dialogue.Document {
		if docs == nil {
			query := `select p.pr_number as number,p.title,p.status,p.deadline_day as deadline,
   coalesce(o.po_number,'') as "order",coalesce(o.expected_delivery_day,0) as eta
   from purchase_requests p left join purchase_orders o on o.game_save_id=p.game_save_id and o.purchase_request_id=p.id
   where p.game_save_id=?`
			args := []any{r.save}
			if code >= 9 && code < 109 {
				query += " and o.supplier_id=(select id from suppliers where supplier_code=?)"
				args = append(args, code-9)
			}
			check(r.db.Raw(query+" order by p.code desc", args...).Scan(&docs).Error)
		}
		return dialogue.MatchDocuments(text, docs)
	})
	if a.local == nil || n["mode"] == "RULE_BASED" {
		return fallback
	}
	start := time.Now()
	text, source := a.local.Respond(c.Request.Context(), chat, msg, fallback)
	slog.Info("officechat", "source", source, "elapsed_ms", time.Since(start).Milliseconds())
	return text
}
func (r Repo) revise(q M, v sim.Terms, reason string, t game.Clock) {
	rev := num(q, "revision") + 1
	valid := num(q, "validity_day")
	if reason != "Negotiated" {
		valid = max(valid+1, t.CurrentDay+3)
	}
	r.insert("quotation_revisions", M{"quotation_id": q["id"], "revision": rev, "reason": reason, "terms": jsonText(v), "unit_price": v.Unit, "shipping": v.Shipping, "total": v.Total(), "previous_total": q["total_amount"], "lead_days": v.Lead, "valid_day": valid, "stamp": stamp(t)})
	subject := fmt.Sprintf("%s · R%d · %s", q["quotation_number"], rev, reason)
	body := fmt.Sprintf("%d × %s + ongkir %s = %s. NET %d · %d hari · garansi %d bulan · MOQ %d. Berlaku sampai hari %d.", v.Qty, dialogue.Rp(v.Unit), dialogue.Rp(v.Shipping), dialogue.Rp(v.Total()), v.Net, v.Lead, v.Warranty, v.MOQ, valid)
	r.exec("update approvals set status='Superseded',reviewed_day=? where game_save_id=? and purchase_request_id=? and status='Pending Approval'", t.CurrentDay, r.save, q["pr"])
	r.exec("update purchase_requests set status=case when status='Pending Approval' then 'RFQ' else status end,history=array_append(history,?::text),updated_at=now() where id=? and game_save_id=?", subject, q["pr"], r.save)
	r.mail(t, "SupplierHub", subject, body, q["pr"])
	r.insert("virtual_files", M{"folder": "Quotations", "name": subject + ".txt", "content": body})
	r.notice(t, "ProcureERP", "Approval", subject)
}
func (a *API) opening(c *C, r Repo, d Deal, decision string) string {
	phrases := dialogue.Phrases(sim.Personality(d.Code).Style)
	fallback := phrases[(sim.Seed(r.save).Draw(d.ID, 5)+d.Round)%5]
	if a.ai.Provider == nil || r.count("select count(*) from simulation_states where game_save_id=? and external_ai and mode<>'RULE_BASED'", r.save) == 0 {
		return fallback
	}
	if r.count("select count(*) from ai_usage_logs where game_save_id=? and session_id=?", r.save, d.ID) >= sim.Config("AI_SESSION_REQUEST_LIMIT", 30, 0, 100) {
		return fallback
	}
	r.one("select id from users where id=? for update", r.user)
	// Avoid oversubscribing the shared budget. Other saves can fall back without waiting on a remote call.
	if r.one("select pg_try_advisory_xact_lock(47833191) acquired")["acquired"] != true {
		return fallback
	}
	if r.count("select count(*) from ai_usage_logs where created_at>now()-interval '24 hours'") >= sim.Config("AI_GLOBAL_DAILY_LIMIT", 1000, 0, 100000) {
		return fallback
	}
	u := r.one("select count(*) total,count(*) filter(where l.created_at>now()-interval '1 minute') recent from ai_usage_logs l join game_saves g on l.game_save_id=g.id where g.user_id=? and l.created_at>now()-interval '24 hours'", r.user)
	if num(u, "total") >= sim.Config("AI_DAILY_REQUEST_LIMIT", 100, 0, 1000) || num(u, "recent") >= 6 {
		return fallback
	}
	var history []string
	check(r.db.Raw("select decision from negotiation_rounds where session_id=? and delivered order by round desc limit ?", d.ID, sim.Config("AI_MAX_CONTEXT_MESSAGES", 8, 0, 10)).Scan(&history).Error)
	i, tokens := a.ai.Pick(c.Request.Context(), phrases, decision, history)
	outcome := "fallback"
	if i >= 0 {
		outcome = "assisted"
		fallback = phrases[i]
	}
	if os.Getenv("AI_ENABLE_USAGE_LOGGING") == "false" {
		tokens = 0
		outcome = "counted"
	}
	r.insert("ai_usage_logs", M{"session_id": d.ID, "round": d.Round, "tokens": tokens, "outcome": outcome})
	return fallback
}
func (a *API) deliver(c *C, r Repo, t game.Clock) {
	for _, row := range r.many(`select h.id,b.id bid,b.terms,b.decision,b.delta,b.patience from negotiation_sessions h join negotiation_rounds b on h.id=b.session_id and b.round=h.round where h.game_save_id=? and not b.delivered and h.status='WAITING_SUPPLIER' and h.due<=? and h.expires>?`, r.save, stamp(t), stamp(t)) {
		d, ctx := r.deal(row["id"].(string), t)
		decision := row["decision"].(string)
		terms := unpack(jsonText(row["terms"]))
		status := "COUNTER_OFFERED"
		switch decision {
		case "REJECT", "REQUEST_JUSTIFICATION":
			status = "ACTIVE"
		case "END_NEGOTIATION":
			status = "REJECTED"
		}
		line := dialogue.Reply(a.opening(c, r, d, decision), decision, terms)
		r.update("negotiation_sessions", d.ID, M{"terms": jsonText(terms), "patience": row["patience"], "status": status, "due": nil, "version": d.Version + 1})
		r.update("negotiation_rounds", row["bid"].(string), M{"reply": line, "delivered": true})
		if status == "REJECTED" {
			r.c.Counts["streak"] = 0
			r.cost(t, 0, 0, 4, 0, 0, "Negotiation failed")
		}
		r.chat(t, d.Code, line, false)
		r.notice(t, "OfficeChat", "Chat", d.Name+" · "+d.QuotationNumber+" · "+decision)
		r.relate(t, d.Code, num(row, "delta"), "offer", d.ID, d.QuotationNumber+" · "+decision, 40)
		r.update("npc_states", d.NpcID, M{"mood": sim.Mood(ctx.Trust, num(row, "patience"))})
	}
	for _, m := range r.many("select id,npc_id from negotiation_sessions where game_save_id=? and status in ('ACTIVE','COUNTER_OFFERED','WAITING_SUPPLIER') and expires<=?", r.save, stamp(t)) {
		r.exec("update negotiation_sessions set status='EXPIRED',version=version+1 where id=?", m["id"])
		r.c.Counts["streak"] = 0
		r.relate(t, r.count("select code from npc_states where id=?", m["npc_id"]), -1, "expiry", fmt.Sprint(m["id"]), "Diskusi melewati tenggat.", 40)
		r.cost(t, 0, 0, 3, 0, 0, "Negotiation expired")
	}
}
