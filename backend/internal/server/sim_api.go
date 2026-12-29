package server

import (
	"pending/internal/dialogue"
	"pending/internal/game"
	"pending/internal/sim"
	"strings"
)

func isSimulation(op string) bool {
	for _, p := range []string{"/simulation", "/negotiations", "/npcs", "/relationships", "/events", "/event-chains", "/market/", "/player/wellbeing", "/player/actions/", "/ai/", "/quotations/:id/renew"} {
		if strings.HasPrefix(op, p) {
			return true
		}
	}
	return false
}
func (r Repo) simWrite(c *C, op string, t game.Clock) {
	switch {
	case strings.HasPrefix(op, "/negotiations"):
		r.negotiate(c, t, op)
	case op == "/ai/preferences":
		var x struct {
			Mode, Frequency    string
			Adaptive, External *bool
		}
		decode(c, &x)
		if x.Mode != "" && x.Mode != "AUTO" && x.Mode != "RULE_BASED" && x.Mode != "AI_ASSISTED" || x.Frequency != "" && x.Frequency != "Normal" && x.Frequency != "Low" {
			fail(422, "INVALID_PREFERENCE")
		}
		r.exec("update simulation_states set mode=coalesce(nullif(?,''),mode),frequency=coalesce(nullif(?,''),frequency),adaptive=coalesce(?,adaptive),pressure=case when coalesce(?,adaptive) then pressure else 0 end,external_ai=coalesce(?,external_ai) where game_save_id=?", x.Mode, x.Frequency, x.Adaptive, x.Adaptive, x.External, r.save)
	case strings.HasPrefix(op, "/player/actions/"):
		action := strings.TrimPrefix(op, "/player/actions/")
		v, ok := sim.Recovery()[action]
		if !ok {
			fail(422, "UNKNOWN_ACTION")
		}
		if action == "coffee" && r.count("select count(*) from wellbeing_history where game_save_id=? and reason='coffee' and day=?", r.save, t.CurrentDay) >= 3 {
			fail(409, "RECOVERY_COOLDOWN")
		}
		if r.count("select count(*) from wellbeing_history where game_save_id=? and reason=? and day=? and (stamp>? or reason='lunch')", r.save, action, t.CurrentDay, stamp(t)-60) > 0 {
			fail(409, "RECOVERY_COOLDOWN")
		}
		r.cost(t, v[0], -v[1], v[2], 0, 0, action)
		if action == "coffee" {
			r.c.Counts["coffee"]++
		}
		if action == "coworker-break" {
			r.relate(t, 5, 1, "chat", "", "Istirahat bersama.", 15)
		}
	case op == "/quotations/:id/renew":
		id := c.Param("id")
		q, v := r.quoteData(id, t)
		if num(q, "validity_day") >= t.CurrentDay || r.count("select count(*) from negotiation_sessions where quotation_id=? and status in ('ACTIVE','WAITING_SUPPLIER','COUNTER_OFFERED')", id) > 0 {
			fail(409, "STILL_VALID")
		}
		v.Unit = int64(r.count("select unit_price from quotation_items where quotation_id=?", id)) * int64(r.index(num(q, "product"), t.CurrentDay)) / 10000
		r.revise(q, v, "Renewal", t)
		r.cost(t, 6, 2, 1, 0, 0, "Renewal")
	default:
		r.choose(c, t, op)
	}
}

const rounds = "select session_id,round,proposal,terms,decision,reply,due from negotiation_rounds where game_save_id=? and delivered"

func (a *API) simRead(c *C, r Repo, op string, t game.Clock) any {
	id, s := c.Param("id"), r.save
	switch op {
	case "/negotiations":
		return r.many(publicSessions+" order by h.created_at desc", s)
	case "/negotiations/:id":
		return r.one(publicSessions+" and h.id=?", s, id)
	case "/negotiations/:id/history":
		r.deal(id, t)
		return r.many(rounds+" and session_id=? order by round", s, id)
	case "/negotiations/:id/available-actions", "/negotiations/:id/preview", "/negotiations/:id/message":
		d, ctx := r.deal(id, t)
		if d.Expires <= stamp(t) || d.Status != "ACTIVE" && d.Status != "COUNTER_OFFERED" || r.count("select count(*) from negotiation_rounds where session_id=? and decision in ('FINAL_OFFER','ACCEPT')", id) > 0 {
			if strings.HasSuffix(op, "actions") {
				return []sim.Action{}
			}
			fail(409, "SESSION_NOT_ACTIONABLE")
		}
		if strings.HasSuffix(op, "actions") {
			return ctx.Available()
		}
		var p sim.Proposal
		if strings.HasSuffix(op, "message") {
			var x struct{ Message string }
			decode(c, &x)
			if intent := dialogue.Intent(x.Message); intent != "UNKNOWN" {
				return M{"intent": intent}
			}
			var ok bool
			p, ok = dialogue.Parse(x.Message, ctx.Current)
			if !ok {
				fail(422, "CLARIFY_AMOUNT")
			}
		} else {
			decode(c, &p)
		}
		if _, e := (sim.Engine{Random: sim.Seed(s)}).Decide(ctx, p); e != nil {
			fail(422, "INELIGIBLE_PROPOSAL")
		}
		v := ctx.Current
		if p.Price > 0 {
			v.Unit = p.Price
		}
		switch p.Strategy {
		case "shipping":
			v.Shipping = p.Freight
		case "delivery":
			v.Lead--
		case "payment":
			v.Net = 14
		case "warranty":
			v.Warranty += 6
		case "moq":
			v.MOQ = 1
		case "installation":
			v.Installation = true
		case "replacement":
			v.Replacement = true
		case "accessories":
			v.Accessories = true
		}
		return M{"intent": map[string]string{"shipping": "REQUEST_FREE_SHIPPING", "price": "MAKE_PRICE_OFFER", "bulk": "REQUEST_BULK_DISCOUNT", "payment": "REQUEST_PAYMENT_TERMS", "delivery": "REQUEST_FASTER_DELIVERY", "discount": "REQUEST_DISCOUNT", "warranty": "REQUEST_WARRANTY", "final": "FINAL_OFFER", "partnership": "REQUEST_PARTNERSHIP", "competitor": "COMPARE_COMPETITOR", "moq": "REQUEST_LOWER_MOQ", "accessories": "REQUEST_ACCESSORIES", "installation": "REQUEST_INSTALLATION", "replacement": "REQUEST_REPLACEMENT"}[p.Strategy], "proposal": p, "terms": v, "total": v.Total(), "savings": ctx.Original.Total() - v.Total(), "message": dialogue.Ask(p)}
	case "/npcs", "/relationships", "/npcs/:id", "/npcs/:id/availability", "/npcs/:id/relationship":
		list := r.many("select id,code,name,archetype,trust,respect,cooperation,familiarity,satisfaction,mood from npc_states where game_save_id=? order by code", s)
		for _, m := range list {
			m["level"] = sim.Level(num(m, "trust"))
			m["availability"] = sim.Availability(num(m, "code"), t.CurrentDay, t.CurrentMinute)
			if m["id"] == id {
				return m
			}
		}
		if id != "" {
			fail(404, "NO_CONTACT")
		}
		return list
	case "/relationships/history":
		return r.many("select npc_id,kind,summary,stamp,delta from npc_memories where game_save_id=? order by stamp desc limit 100", s)
	case "/market/categories/:id", "/market/categories/:id/history":
		m := r.one("select * from market_history where id=? and game_save_id=?", id, s)
		if strings.HasSuffix(op, "history") {
			return r.many("select * from market_history where category=? and game_save_id=? order by day", m["category"], s)
		}
		return m
	case "/market/overview", "/market/categories", "/market/news":
		return r.many("select * from market_history where game_save_id=? and day=? order by category", s, t.CurrentDay)
	case "/player/wellbeing", "/ai/preferences":
		m := r.one("select stress,adaptive,frequency,mode,external_ai,savings_target,energy,reputation,integrity from simulation_states join players using(game_save_id) where game_save_id=?", s)
		m["label"] = sim.StressLabel(num(m, "stress"))
		return m
	case "/ai/status":
		return M{"available": a.ai.Provider != nil, "local_chat": a.local != nil}
	case "/ai/usage":
		return r.one("select count(*) requests,coalesce(sum(tokens),0) tokens,count(*) filter(where outcome='fallback') fallbacks from ai_usage_logs where game_save_id=?", s)
	case "/simulation":
		m := M{"office": r.officeRead(c, "/world", t), "career": r.dashboard(t), "stamp": stamp(t), "stories": r.stories(t), "budget": r.one("select available_budget,committed_amount,spent_amount,total_budget from budgets where game_save_id=?", s), "rounds": r.many(rounds+" order by due", s), "quotes": r.many("select q.*,exists(select 1 from approvals a join employees e on a.approver_id=e.id where a.purchase_request_id=p.id and a.status='Pending Approval' and e.employee_code=9) delegated,p.priority,p.code product,p.status progress,p.vendor,p.history,p.title,p.estimated_budget,s.supplier_code supplier from effective_quotes q join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id join suppliers s on s.id=q.supplier_id where q.game_save_id=? order by p.code,s.supplier_code", s), "revisions": r.many("select * from quotation_revisions where game_save_id=? order by stamp desc", s), "wellness": r.many("select stamp,energy,stress,integrity,reason from wellbeing_history where game_save_id=? order by created_at desc limit 60", s), "markets": r.many("select category,day,price_index from market_history where game_save_id=? order by day", s), "orders": r.many("select p.id,p.po_number,p.total_amount,p.status,p.expected_delivery_day,p.accepted_revision,i.verified from purchase_orders p left join invoice_checks i on i.purchase_order_id=p.id where p.game_save_id=?", s)}
		for k, path := range map[string]string{"npcs": "/npcs", "sessions": "/negotiations", "memories": "/relationships/history", "events": "/events/history", "market": "/market/overview", "state": "/player/wellbeing", "ai": "/ai/status", "usage": "/ai/usage"} {
			m[k] = a.simRead(c, r, path, t)
		}
		return m
	default:
		return r.eventRead(id, op)
	}
}
