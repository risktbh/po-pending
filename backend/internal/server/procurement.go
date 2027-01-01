package server

import (
	"github.com/google/uuid"
	"pending/internal/career"
	"pending/internal/game"
	"pending/internal/sim"
)

func (r Repo) review(c *C, t game.Clock, id string) {
	var in struct {
		Status string
		Vendor int
	}
	if c.Request.ContentLength != 0 {
		decode(c, &in)
	}
	r.reviewStatus(t, id, in.Status, in.Vendor)
}
func (r Repo) reviewStatus(t game.Clock, id, statusTo string, vendor int) {
	in := struct {
		Status string
		Vendor int
	}{statusTo, vendor}
	var status, number, department string
	sid := r.save
	check(r.row("select status,pr_number,department_id from purchase_requests where game_save_id=? and id=? for update", sid, id).Scan(&status, &number, &department))
	if r.exec("insert into player_activity_logs(game_save_id,day,minute,action,detail) select ?,?,?,'review',? where not exists(select 1 from player_activity_logs where game_save_id=? and day=? and action='review' and detail=?)", sid, t.CurrentDay, t.CurrentMinute, number, sid, t.CurrentDay, number) > 0 {
		r.exec("update players p set energy=greatest(0,energy-greatest(0,(case g.difficulty when 'Relaxed' then 1 when 'Normal' then 3 else 5 end)-?)) from game_saves g where g.id=p.game_save_id and g.id=?", career.Flag(r.skill(12)), sid)
	}
	if status != "Completed" && status != "Approved" {
		r.earn(t, "review", id)
	}
	if in.Status == "" {
		return
	}
	next := map[string]string{"Draft": "Submitted", "Submitted": "In Review", "In Review": "RFQ", "RFQ": "Pending Approval", "Pending Approval": "Approved", "Approved": "Completed", "Rejected": "Draft"}
	if next[status] != in.Status && !(status == "Pending Approval" && in.Status == "Rejected") {
		fail(409, "INVALID_TRANSITION")
	}
	var q, s string
	var amount int64
	var rev, lead, valid int
	check(r.row("select q.id,q.supplier_id,q.total_amount,q.revision,q.lead_time_days,q.validity_day from effective_quotes q join request_for_quotations f on f.id=q.rfq_id join suppliers s on s.id=q.supplier_id where q.game_save_id=? and f.purchase_request_id=? and s.supplier_code=?", sid, id, in.Vendor).Scan(&q, &s, &amount, &rev, &lead, &valid))
	day := t.CurrentDay
	if (in.Status == "Approved" || in.Status == "Pending Approval") && day > valid {
		fail(409, "RENEW_QUOTE")
	}
	if in.Status == "Approved" {
		if sim.MeetingLeft(t.CurrentMinute) > 0 && r.count("select count(*) from approvals a join employees e on e.id=a.approver_id where a.game_save_id=? and a.purchase_request_id=? and a.status='Pending Approval' and e.employee_code=9", sid, id) == 0 {
			fail(409, "MANAGER_IN_MEETING")
		}
		if r.count("select count(*) from purchase_requests where id=? and coalesce(vendor,?)=?", id, in.Vendor, in.Vendor) != 1 {
			fail(409, "RESUBMIT_VENDOR")
		}
		if r.count("select count(*) from negotiation_sessions where quotation_id=? and status in ('ACTIVE','WAITING_SUPPLIER','COUNTER_OFFERED')", q) > 0 {
			fail(409, "FINISH_NEGOTIATION")
		}
	}
	switch in.Status {
	case "RFQ":
		r.earn(t, "rfq", id)
		r.earn(t, "source", id)
	case "Pending Approval":
		if r.count("select count(*) from effective_quotes where rfq_id=(select rfq_id from quotations where id=?) and validity_day>=?", q, day) >= 2 {
			r.earn(t, "compare", id)
		}
		r.exec("insert into approvals(game_save_id,purchase_request_id,approver_id,status,submitted_day) select ?,?,id,'Pending Approval',? from employees where employee_code=0", sid, id, day)
	case "Rejected":
		r.cost(t, 0, 0, 5, 0, 0, "Rejected approval")
		r.exec("update approvals set status='Rejected',reviewed_day=? where game_save_id=? and purchase_request_id=? and status='Pending Approval'", day, sid, id)
	case "Approved":
		if r.count("select count(*) from approvals a join employees e on e.id=a.approver_id where a.game_save_id=? and a.purchase_request_id=? and a.status='Pending Approval' and e.employee_code in(0,9)", sid, id) == 0 {
			fail(409, "APPROVER_REQUIRED")
		}
		r.earn(t, "approval", id)
		r.earn(t, "po", id)
		var total, committed, spent int64
		check(r.row("select total_budget,committed_amount,spent_amount from budgets where game_save_id=? for update", sid).Scan(&total, &committed, &spent))
		if amount > game.Amount(total, committed, spent) {
			fail(409, "INSUFFICIENT_BUDGET")
		}
		r.exec("update negotiation_sessions set status='CANCELLED',version=version+1 where game_save_id=? and status in ('ACTIVE','COUNTER_OFFERED','WAITING_SUPPLIER') and quotation_id in (select q.id from quotations q join request_for_quotations f on f.id=q.rfq_id where f.purchase_request_id=?)", sid, id)
		po := uuid.NewString()
		r.exec("insert into purchase_orders(id,game_save_id,po_number,purchase_request_id,quotation_id,supplier_id,total_amount,status,order_day,expected_delivery_day) values (?,?,?,?,?,?,?,'Active',?,?)", po, sid, "PO"+number[2:], id, q, s, amount, day, day+lead)
		r.update("purchase_orders", po, M{"accepted_revision": rev})
		r.insert("invoice_checks", M{"purchase_order_id": po, "amount": amount})
		r.exec("insert into purchase_order_items(game_save_id,purchase_order_id,product_id,quantity,unit_price,negotiated_shipping) select ?,?,i.product_id,i.quantity,q.unit_price,q.shipping_cost from quotation_items i join effective_quotes q on q.id=i.quotation_id where i.quotation_id=?", sid, po, q)
		r.exec("update approvals set status='Approved',purchase_order_id=?,reviewed_day=? where game_save_id=? and purchase_request_id=? and status='Pending Approval'", po, day, sid, id)
		r.exec("update budgets set committed_amount=committed_amount+? where game_save_id=?", amount, sid)
		r.exec("insert into budget_transactions(game_save_id,purchase_order_id,department_id,transaction_type,amount,description,transaction_day) values(?,?,?,'Committed',?,?,?)", sid, po, department, amount, number, day)
		r.exec("update supplier_states set total_orders=total_orders+1 where game_save_id=? and supplier_id=?", sid, s)
	case "Completed":
		if r.c.Counts["periodBad"] == 0 {
			r.c.Counts["compliant"]++
		}
		r.earn(t, "inspection", id)
		r.earn(t, "complete", id)
		x := r.one("select estimated_budget,priority,deadline_day from purchase_requests where id=?", id)
		if num(x, "deadline_day") >= day {
			r.c.Counts["onTime"]++
		}
		if x["priority"] == "Urgent" {
			r.c.Counts["urgent"]++
		}
		savings := num(x, "estimated_budget") - int(amount)
		r.c.Counts["saved"] += savings
		if r.count("select count(*) from quotation_revisions where quotation_id=? and reason='Negotiated'", q) > 0 {
			base := r.count("select total_amount from quotations where id=?", q)
			if base > int(amount) && savings > 0 {
				r.earn(t, "saving", id)
				r.c.Counts["discount"] = max(r.c.Counts["discount"], (base-int(amount))*100/base)
			}
		}
		var po string
		check(r.row("update purchase_orders set status='Completed' where game_save_id=? and purchase_request_id=? and quotation_id=? and status='Active' and total_amount=? returning id", sid, id, q, amount).Scan(&po))
		if r.exec("update invoice_checks set verified=true where game_save_id=? and purchase_order_id=? and amount=? and not verified", sid, po, amount) != 1 {
			fail(409, "INVOICE_MISMATCH")
		}
		r.relate(t, in.Vendor+9, 4, "delivery", po, "Serah terima "+number+" selesai.", 75)
		r.cost(t, 0, 0, -6, 2, 0, "Delivery")
		r.exec("update budgets set committed_amount=committed_amount-?,spent_amount=spent_amount+? where game_save_id=?", amount, amount, sid)
		if r.exec("update budget_transactions set transaction_type='Paid',transaction_day=? where game_save_id=? and purchase_order_id=? and transaction_type='Committed' and amount=?", day, sid, po, amount) != 1 {
			fail(409, "COMMITMENT_MISMATCH")
		}
		r.exec("insert into goods_receipts(game_save_id,purchase_order_id,receipt_number,received_day,inspection_status) values(?,?,?,?,'Accepted')", sid, po, "GR-"+number, day)
		r.exec("update supplier_states set successful_orders=successful_orders+1 where game_save_id=? and supplier_id=?", sid, s)
	}
	r.exec("update purchase_requests set status=?,vendor=?,history=array_append(history,?::text),updated_at=now() where game_save_id=? and id=?", in.Status, in.Vendor, game.Date(day).Format("2006-01-02")+" · "+in.Status, sid, id)
	if in.Status == "Approved" || in.Status == "Rejected" {
		if r.recordCareer("initiative", number+"/"+in.Status, M{"pr": number, "status": in.Status}) {
			if in.Status == "Approved" {
				r.prompt(t, "dispatch", number)
			} else {
				r.prompt(t, "revise", number)
			}
		}
	}
}
