package server

import (
	"encoding/json"
	"fmt"
	"pending/internal/dialogue"
	"pending/internal/game"
	"pending/internal/sim"
	"strconv"
	"strings"
)

type Deal struct {
	ID, QuotationID, NpcID, Status, Original, Terms, RequestID, PrNumber, Title, Name, QuotationNumber                       string
	Target, Reserve                                                                                                          int64
	Round, MaxRounds, Patience, Started, Expires, Due, Version, BaseRevision, Code, Trust, Product, Market, Stress, Pressure int
	Competitor                                                                                                               bool
}

func unpack(raw string) sim.Terms { var v sim.Terms; check(json.Unmarshal([]byte(raw), &v)); return v }
func stamp(t game.Clock) int      { return sim.Stamp(t.CurrentDay, t.CurrentMinute) }
func (r Repo) deal(id string, t game.Clock) (Deal, sim.Context) {
	var d Deal
	res := r.db.Raw(`select h.*,p.id request_id,p.pr_number,p.title,coalesce(p.template_code,p.code) product,n.name,n.code,n.trust,q.quotation_number,w.stress,w.pressure,
 exists(select 1 from effective_quotes alt where alt.rfq_id=q.rfq_id and alt.supplier_id<>q.supplier_id and alt.validity_day>=? and alt.total_amount<q.total_amount) competitor
 from negotiation_sessions h join effective_quotes q on q.id=h.quotation_id join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id join npc_states n on n.id=h.npc_id join simulation_states w on w.game_save_id=h.game_save_id where h.id=? and h.game_save_id=?`, t.CurrentDay, id, r.save).Scan(&d)
	check(res.Error)
	if res.RowsAffected == 0 {
		fail(404, "NO_SESSION")
	}
	d.Market = r.index(d.Product, t.CurrentDay)
	return d, sim.Context{Profile: sim.Personality(d.Code), Current: unpack(d.Terms), Original: unpack(d.Original), Round: d.Round, Limit: d.MaxRounds, Trust: d.Trust, Patience: d.Patience, Market: d.Market, Pressure: d.Pressure, Stress: d.Stress, Reserve: d.Reserve, Competitor: d.Competitor}
}

const publicSessions = `select h.id,h.base_revision,h.status,h.round,h.max_rounds,h.started,h.expires,h.due,h.version,h.original,h.terms,h.quotation_id,h.target,n.code,n.name,n.mood,n.trust,p.title,p.pr_number,p.estimated_budget,q.quotation_number,q.revision,q.validity_day from negotiation_sessions h join npc_states n on n.id=h.npc_id join effective_quotes q on q.id=h.quotation_id join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id where h.game_save_id=?`

func (r Repo) chat(t game.Clock, code int, line string, mine bool) {
	r.exec("insert into chat_messages(game_save_id,conversation_id,body,mine,is_read,day,minute) select ?,id,?,?,?,?,? from chat_conversations where game_save_id=? and code=?", r.save, line, mine, mine, t.CurrentDay, t.CurrentMinute, r.save, code)
}
func (r Repo) notice(t game.Clock, app, kind, body string) {
	r.insert("notifications", M{"app": app, "kind": kind, "body": body, "day": t.CurrentDay, "minute": t.CurrentMinute})
}
func (r Repo) mail(t game.Clock, from, subject, body string, pr any) {
	r.exec(`insert into emails(game_save_id,code,sender,recipient,subject,body,folder,purchase_request_id,day,minute) select ?,coalesce((select max(code) from emails where game_save_id=? and code between 300000 and 999999),300000)+1,?,name,?,?,'Inbox',?,?,? from players where game_save_id=?`, r.save, r.save, from, subject, body, pr, t.CurrentDay, t.CurrentMinute, r.save)
	r.exec("insert into email_recipients(game_save_id,email_id,address) select game_save_id,id,recipient from emails where game_save_id=? and code between 300000 and 999999 order by code desc limit 1", r.save)
}
func (r Repo) quoteData(q string, t game.Clock) (M, sim.Terms) {
	m := r.one(`select q.*,p.id pr,coalesce(p.template_code,p.code) product,p.status progress,s.supplier_code vendor,s.payment_terms,n.id npc,n.code,n.trust from effective_quotes q join suppliers s on s.id=q.supplier_id join npc_states n on n.code=s.supplier_code+9 and n.game_save_id=q.game_save_id join request_for_quotations f on f.id=q.rfq_id join purchase_requests p on p.id=f.purchase_request_id where q.id=? and q.game_save_id=?`, q, r.save)
	if m["progress"] == "Approved" || m["progress"] == "Completed" {
		fail(409, "FINAL_DOCUMENT")
	}
	v := sim.Terms{Unit: int64(num(m, "unit_price")), Qty: num(m, "quantity"), Lead: num(m, "lead_time_days"), Shipping: int64(num(m, "shipping_cost")), Warranty: 12, MOQ: min(5, num(m, "quantity"))}
	v.Net, _ = strconv.Atoi(strings.TrimPrefix(m["payment_terms"].(string), "NET "))
	if m["quotation_number"] == "Q-0-1" {
		v.Net = 30
	}
	if m["terms"] != nil {
		v = unpack(jsonText(m["terms"]))
	}
	return m, v
}
func num(m M, k string) int { v, _ := m[k].(float64); return int(v) }

// Revisions cannot compound discounts below the cost basis of the last market renewal.
func (r Repo) reservation(q M, v sim.Terms, t game.Clock) int64 {
	basis := v
	basis.Unit = int64(r.count(`select coalesce((select unit_price from quotation_revisions where game_save_id=? and quotation_id=? and reason='Renewal' order by revision desc limit 1),unit_price) from quotation_items where quotation_id=?`, r.save, q["id"], q["id"]))
	return min(v.Unit, sim.Engine{}.Floor(basis, sim.Personality(num(q, "code")), r.index(num(q, "product"), t.CurrentDay)))
}
func (r Repo) beginDeal(c *C, t game.Clock) {
	var x struct {
		QuotationID string `json:"quotation_id"`
		Target      int64
	}
	decode(c, &x)
	q := validID(x.QuotationID)
	m, v := r.quoteData(q, t)
	if num(m, "validity_day") < t.CurrentDay || t.CurrentMinute >= 1000 {
		fail(409, "QUOTE_EXPIRED_OR_TOO_LATE")
	}
	if sim.Availability(num(m, "code"), t.CurrentDay, t.CurrentMinute) == "ON_LEAVE" {
		fail(409, "CONTACT_ON_LEAVE")
	}
	if x.Target < 0 || x.Target > v.Unit {
		fail(422, "INVALID_TARGET")
	}
	if r.count("select count(*) from negotiation_sessions where game_save_id=? and quotation_id=? and base_revision=?", r.save, q, m["revision"]) > 0 {
		fail(409, "ROUND_ALREADY_PLAYED")
	}
	if r.count("select count(*) from negotiation_sessions where game_save_id=? and quotation_id=? and status='AGREED' and expires>=?", r.save, q, (t.CurrentDay-1)*540+1) > 0 {
		fail(409, "TERMS_ALREADY_AGREED")
	}
	code := num(m, "code")
	profile := sim.Personality(code)
	if r.skill(5) && profile.Name != "Aggressive" {
		profile.Rounds++
	}

	r.insert("negotiation_sessions", M{"quotation_id": q, "npc_id": m["npc"], "status": "ACTIVE", "original": jsonText(v), "terms": jsonText(v), "reserve": r.reservation(m, v, t), "target": x.Target, "started": stamp(t), "expires": min(stamp(t)+180, t.CurrentDay*540), "max_rounds": profile.Rounds, "patience": profile.Patience, "base_revision": m["revision"]})
	r.chat(t, code, "Untuk "+m["quotation_number"].(string)+", bagian mana yang perlu kami tinjau?", false)
}
func (r Repo) negotiate(c *C, t game.Clock, op string) {
	if op == "/negotiations" {
		r.beginDeal(c, t)
		return
	}
	id := c.Param("id")
	d, ctx := r.deal(id, t)
	if d.Expires <= stamp(t) || d.Status != "ACTIVE" && d.Status != "COUNTER_OFFERED" {
		fail(409, "SESSION_NOT_ACTIONABLE")
	}
	q, _ := r.quoteData(d.QuotationID, t)
	if num(q, "revision") != d.BaseRevision || num(q, "validity_day") < t.CurrentDay {
		fail(409, "STALE_QUOTE")
	}
	switch op {
	case "/negotiations/:id/accept":
		if d.Status != "COUNTER_OFFERED" {
			fail(409, "NO_OFFER")
		}
		r.agreement(t, d, ctx.Current)
		r.revise(q, ctx.Current, "Negotiated", t)
		r.update("negotiation_sessions", id, M{"status": "AGREED", "version": d.Version + 1})
		r.relate(t, d.Code, 3, "agreement", d.ID, "Revisi "+d.QuotationNumber+" disepakati.", 90)
		r.cost(t, 2, 1, -5, 1, 0, "Agreement")
		r.chat(t, d.Code, "Sepakat. Revisi sudah masuk email. PO tetap menunggu persetujuan internal.", false)
	case "/negotiations/:id/offer":
		var p sim.Proposal
		decode(c, &p)
		if r.count("select count(*) from negotiation_rounds where session_id=? and decision in ('FINAL_OFFER','ACCEPT')", id) > 0 {
			fail(409, "FINAL_RESPONSE")
		}
		ctx.Repeat = r.count(`select count(*) from negotiation_rounds where session_id=? and proposal->>'Strategy'=? and proposal->>'Price'=? and decision<>'REQUEST_JUSTIFICATION'`, id, p.Strategy, fmt.Sprint(p.Price)) > 0
		if p.Quantity != 0 && p.Quantity != ctx.Current.Qty {
			fail(422, "SCOPE_APPROVAL_REQUIRED")
		}
		if p.Strategy == "payment" && ctx.Current.Net < 30 {
			fail(422, "PAYMENT_NOT_AUTHORIZED")
		}
		engine := sim.Engine{Random: sim.Seed(r.save + id + fmt.Sprint(d.Round))}
		if r.skill(3) {
			ctx.Profile.Flexibility = sim.Bound(ctx.Profile.Flexibility + 5)
		}
		if p.Strategy == "partnership" && r.skill(20) {
			ctx.Profile.Flexibility = sim.Bound(ctx.Profile.Flexibility + 8)
		}
		if r.skill(19) {
			ctx.Trust = sim.Bound(ctx.Trust + 4)
		}
		o, err := engine.Decide(ctx, p)
		if err != nil {
			fail(422, "INELIGIBLE_PROPOSAL")
		}
		if r.skill(13) {
			o.Energy = max(1, o.Energy-1)
		}
		avail := sim.Availability(d.Code, t.CurrentDay, t.CurrentMinute)
		if avail == "ON_LEAVE" {
			fail(409, "CONTACT_ON_LEAVE")
		}

		if avail == "BUSY" {
			o.Delay += 6
		}
		ready := t.CurrentMinute + o.Minutes
		if ready >= 720 && ready < 780 {
			ready = 780
		}
		due := sim.Stamp(t.CurrentDay, ready+o.Delay)
		if ready < 720 && ready+o.Delay >= 720 {
			due += 60
		}
		if due >= d.Expires {
			fail(409, "NOT_ENOUGH_TIME")
		}
		r.cost(t, o.Minutes, o.Energy, 1, 0, 0, "Proposal")
		r.update("negotiation_sessions", id, M{"status": "WAITING_SUPPLIER", "round": d.Round + 1, "due": due, "version": d.Version + 1})
		r.insert("negotiation_rounds", M{"session_id": id, "round": d.Round + 1, "proposal": jsonText(p), "terms": jsonText(o.Terms), "decision": o.Decision, "patience": o.Patience, "delta": o.Delta, "due": due})
		if ctx.Profile.Name == "Slow" {
			r.c.Counts["slow"]++
		}
		r.chat(t, d.Code, dialogue.Ask(p), true)
	default:
		status := map[string]string{"/negotiations/:id/withdraw": "WITHDRAWN", "/negotiations/:id/reject": "REJECTED", "/negotiations/:id/end": "CANCELLED"}[op]
		if status == "" {
			fail(400, "BAD_ACTION")
		}
		r.update("negotiation_sessions", id, M{"status": status, "version": d.Version + 1})
		r.c.Counts["streak"] = 0
		r.relate(t, d.Code, -2, "cancel", id, "Pembahasan "+d.QuotationNumber+" dihentikan.", 45)
		r.cost(t, 2, 1, 3, 0, 0, "Closed")
	}
}
