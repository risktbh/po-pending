package server

import (
	"pending/internal/game"
	"strconv"
	"strings"
)

func number(c *C, key, def string, max int) int {
	n, e := strconv.Atoi(c.DefaultQuery(key, def))
	if e != nil || n < 1 || n > max {
		fail(400, "INVALID_PAGINATION")
	}
	return n
}
func (r Repo) read(c *C, op string, t game.Clock) Result {
	sid := r.save
	id := c.Param("id")
	switch op {
	case "", "/clock", "/bootstrap":
		b := r.bootstrap()
		b["current_minute"] = t.CurrentMinute
		b["is_paused"] = t.IsPaused
		return ok(b)
	case "/tutorial":
		return ok(r.one("select tutorial_step,tutorial_completed from game_saves where id=?", sid))
	case "/desktop-layout":
		return ok(r.one("select * from desktop_layouts where game_save_id=?", sid))
	case "/player", "/player/statistics":
		return ok(r.one("select * from players where game_save_id=?", sid))
	case "/daily-reports/:day":
		day, e := strconv.Atoi(c.Param("day"))
		if e != nil || day < 1 || day > t.CurrentDay {
			fail(400, "INVALID_DAY")
		}
		return ok(r.one("select * from daily_reports where game_save_id=? and day=?", sid, day))
	case "/finance/budget":
		return ok(r.one("select * from budgets where game_save_id=?", sid))
	case "/finance/departments":
		return ok(r.many("select d.name,coalesce(sum(b.amount),0) amount from departments d left join budget_transactions b on b.department_id=d.id and b.game_save_id=? group by d.id", sid))
	case "/analytics/overview", "/analytics/performance":
		return ok(r.one(`select count(*) total,count(*) filter(where status='Completed') completed,count(*) filter(where status='Pending Approval') pending_approvals,
 (select available_budget from budgets where game_save_id=?) available,(select reputation from players where game_save_id=?) reputation from purchase_requests where game_save_id=?`, sid, sid, sid))
	}
	base := strings.TrimSuffix(op, "/:id")
	tables := map[string]string{"/daily-reports": "daily_reports", "/player/activity": "player_activity_logs", "/departments": "departments", "/products": "products", "/rfqs": "request_for_quotations", "/quotations": "effective_quotes", "/purchase-orders": "purchase_orders", "/approvals": "approvals", "/goods-receipts": "goods_receipts", "/finance/transactions": "budget_transactions", "/notes": "sticky_notes", "/conversations": "chat_conversations", "/notifications": "notifications"}
	args := []any{sid}
	q := ""
	order := "created_at"
	desc := "asc"
	switch base {
	case "/employees":
		q = "select e.*,d.code department,s.availability,s.relationship_score from employees e join departments d on d.id=e.department_id join employee_states s on s.employee_id=e.id where s.game_save_id=?"
		order = "employee_code"
	case "/purchase-requests":
		q = `select r.*,e.employee_code,t.vendor default_vendor,i.quantity,i.product_id from purchase_requests r join employees e on e.id=r.requester_id join request_templates t on t.code=coalesce(r.template_code,r.code) join purchase_request_items i on i.purchase_request_id=r.id where r.game_save_id=?`
		order = "code"
	case "/purchase-requests/:id/quotations":
		q = "select q.*,s.supplier_code from effective_quotes q join request_for_quotations f on q.rfq_id=f.id join suppliers s on s.id=q.supplier_id where q.game_save_id=? and f.purchase_request_id=?"
		args = append(args, id)
	case "/suppliers", "/analytics/suppliers", "/suppliers/compare":
		q = "select s.*,v.relationship_score,v.is_favorite,v.total_orders,v.successful_orders from suppliers s join supplier_states v on v.supplier_id=s.id where v.game_save_id=?"
		order = "supplier_code"
		if op == "/suppliers/compare" {
			var b struct {
				IDs []string `json:"ids"`
			}
			decode(c, &b)
			if len(b.IDs) < 2 || len(b.IDs) > 3 {
				fail(422, "COMPARE_TWO_OR_THREE")
			}
			for _, v := range b.IDs {
				validID(v)
			}
			list := r.many(q+" and s.id in ?", sid, b.IDs)
			if len(list) != len(b.IDs) {
				fail(422, "INVALID_SUPPLIERS")
			}
			return ok(list)
		}
	case "/suppliers/:id/products":
		q = "select p.*,s.unit_price,s.lead_time_days,s.available_stock from products p join supplier_products s on s.product_id=p.id where s.supplier_id=?"
		args = []any{id}
	case "/suppliers/:id/history":
		q = "select * from purchase_orders where game_save_id=? and supplier_id=?"
		args = append(args, id)
	case "/emails":
		q = `select m.*,p.code pr,coalesce((select json_agg(a.name) from email_attachments a where a.email_id=m.id),'[]') attachments from emails m left join purchase_requests p on m.purchase_request_id=p.id where m.game_save_id=?`
		order = "code"
	case "/messages", "/conversations/:id/messages":
		q = "select m.*,c.code contact,d.detail->>'key' dialogue_key,d.detail->>'pr' topic from chat_messages m join chat_conversations c on c.id=m.conversation_id left join career_records d on d.game_save_id=m.game_save_id and d.kind='dialogue' and d.entity=m.id::text where m.game_save_id=?"
		order = "sequence"
		desc = "desc"
		if id != "" {
			q += " and c.id=?"
			args = append(args, id)
		}
	case "/calendar":
		q = "select * from calendar_events where game_save_id=?"
	case "/files", "/recycle-bin":
		q = "select * from virtual_files where game_save_id=? and deleted=?"
		args = append(args, base == "/recycle-bin")
	default:
		table, found := tables[base]
		if !found {
			fail(404, "UNKNOWN_RESOURCE")
		}
		q = "select * from " + table + " where game_save_id=?"
		if base == "/departments" || base == "/products" {
			q = "select * from " + table
			args = nil
		}
		if base == "/notifications" || base == "/player/activity" {
			desc = "desc"
		}
	}
	q = "select * from (" + q + ") resource where true"
	if strings.HasSuffix(op, "/:id") {
		return ok(r.one(q+" and resource.id=?", append(args, id)...))
	}
	if v := c.Query("search"); v != "" {
		if len(v) > 120 {
			fail(400, "INVALID_SEARCH")
		}
		q += " and row_to_json(resource)::text ilike ?"
		args = append(args, "%"+v+"%")
	}
	for _, k := range []string{"status", "priority", "department_id", "folder", "category"} {
		if v := c.Query(k); v != "" {
			if k == "department_id" {
				validID(v)
			}
			q += " and lower(row_to_json(resource)->>'" + k + "')=lower(?)"
			args = append(args, v)
		}
	}
	if v := c.Query("sort_by"); v != "" {
		if !strings.Contains("|created_at|deadline_day|request_day|pr_number|title|priority|status|estimated_budget|rating|company_name|name|day|code|", "|"+v+"|") || strings.Contains(v, "|") {
			fail(400, "INVALID_SORT")
		}
		order = v
	}
	desc = strings.ToLower(c.DefaultQuery("sort_order", desc))
	if desc != "asc" && desc != "desc" {
		fail(400, "INVALID_SORT")
	}
	page, limit := number(c, "page", "1", 100000), number(c, "limit", "25", 100)

	if c.Query("sort_by") != "" {
		order = "row_to_json(resource)->>'" + order + "'"
		if strings.Contains("|estimated_budget|deadline_day|request_day|rating|code|", "|"+c.Query("sort_by")+"|") {
			order = "(" + order + ")::numeric"
		}
	}
	rows := r.many(q+" order by "+order+" "+desc+",id limit ? offset ?", append(args, limit, (page-1)*limit)...)
	// A short non-empty page tells us the total without another round trip.
	count := (page-1)*limit + len(rows)
	if len(rows) == limit || (page > 1 && len(rows) == 0) {
		check(r.row("select count(*) from ("+q+") a", args...).Scan(&count))
	}
	return Result{Data: rows, Meta: M{"page": page, "limit": limit, "total": count, "total_pages": (count + limit - 1) / limit}}
}
