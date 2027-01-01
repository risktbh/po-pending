package server

import (
	"fmt"
	"pending/internal/career"
	"pending/internal/game"
	"pending/internal/sim"
	"strconv"
	"strings"
)

func (r Repo) score(from int) career.Score {
	ms := []career.Metric{}
	for i, n := range []string{"Penghematan", "Tepat waktu", "Penyelesaian PR", "Kualitas", "Anggaran", "Relasi pemasok", "Kepuasan internal", "Kepatuhan"} {
		target := 100.
		if i == 0 {
			target = 8
		}
		ms = append(ms, career.Metric{Name: n, Target: target, Weight: []float64{20, 15, 15, 10, 10, 10, 10, 10}[i], Explanation: []string{"Selisih estimasi terkunci dan biaya aktual, target 8%", "Penerimaan sesuai tenggat PR termasuk PO terlambat", "PR selesai sesuai SLA termasuk backlog", "Jumlah diterima pada pemeriksaan pertama", "PO dalam batas estimasi", "Trust pemasok yang digunakan", "Ketepatan, spesifikasi, dan penyelesaian", "Integritas dan verifikasi invoice"}[i]})
	}
	sums, weights := [8]int{}, [8]int{}
	add := func(i, x, w int, id string) {
		m := &ms[i]
		m.Samples++
		m.Sources = append(m.Sources, id)
		sums[i] += x
		weights[i] += w
	}
	open := 0
	day := r.c.Day
	for _, m := range r.many(`select p.pr_number,p.estimated_budget,p.deadline_day,p.status,o.po_number,o.total_amount,g.received_day,g.inspection_status,i.verified,n.trust,pi.quantity,
 exists(select 1 from event_instances e where e.game_save_id=p.game_save_id and e.entity=o.id and e.code in (29,31) and e.stamp<=(coalesce(g.received_day,?)*540)) defect
 from purchase_requests p join purchase_request_items pi on pi.purchase_request_id=p.id
 left join purchase_orders o on o.purchase_request_id=p.id left join goods_receipts g on g.purchase_order_id=o.id left join invoice_checks i on i.purchase_order_id=o.id
 left join suppliers s on s.id=o.supplier_id left join npc_states n on n.game_save_id=p.game_save_id and n.code=s.supplier_code+9
 where p.game_save_id=? and (g.received_day>=? or g.id is null) order by p.code`, day, r.save, from) {
		pr := m["pr_number"].(string)
		due := num(m, "deadline_day")
		done := m["received_day"] != nil
		if !done {
			open++
			if due > day {
				continue
			}
		}
		on := career.Flag(done && num(m, "received_day") <= due)
		add(2, on, 1, pr)
		if m["po_number"] == nil {
			continue
		}
		po := m["po_number"].(string)
		add(1, on, 1, po)
		if !done {
			continue
		}
		base, cost, qty := num(m, "estimated_budget"), num(m, "total_amount"), num(m, "quantity")
		pass := career.Flag(m["inspection_status"] == "Accepted" && m["defect"] == false)
		add(0, base-cost, base, po)
		add(3, pass*qty, qty, po)
		add(4, career.Flag(cost <= base), 1, po)
		add(5, num(m, "trust"), 100, po)
		add(6, 1+on+pass, 3, po)
		add(7, career.Flag(m["verified"] == true)*100, 100, po)
	}
	integrity := r.count("select integrity from players where game_save_id=?", r.save)
	for _, m := range r.many("select id,choice from event_instances where game_save_id=? and code between 39 and 43 and status='RESOLVED' and resolved>=?", r.save, (from-1)*540) {
		add(7, career.Flag(num(m, "choice") != 1), 1, m["id"].(string))
	}
	for i := range ms {
		ms[i].Raw = float64(sums[i]) * 100 / float64(max(1, weights[i]))
	}
	ms[7].Raw = min(ms[7].Raw, float64(integrity))
	decisions := r.many("select detail->>'pr' pr,(detail->>'score')::int points from career_records where game_save_id=? and kind='teamDecision' and day between ? and ? order by day", r.save, from, day)
	net := 0
	for _, d := range decisions {
		net += num(d, "points")
	}
	// Keep the delivery sample count and promotion evidence tied to actual work.
	before := ms[6].Raw
	if len(decisions) > 0 && ms[6].Samples > 0 {
		ms[6].Raw = min(100., max(0., before+float64(max(-10, min(10, net*3)))))
		ms[6].Explanation += " · Koordinasi lintas tim (maks. ±10 poin)"
		for _, d := range decisions {
			ms[6].Sources = append(ms[6].Sources, fmt.Sprintf("%s · koordinasi %+d", d["pr"], num(d, "points")))
		}
	}
	s := career.Evaluate(ms, ms[0].Samples, sums[0], open)
	if len(decisions) > 0 {
		s.Feedback += fmt.Sprintf(" Koordinasi tim: %d keputusan, dampak kepuasan internal %+.1f.", len(decisions), ms[6].Raw-before)
		if ms[6].Samples == 0 {
			s.Feedback += " Dampak dihitung saat ada penerimaan dalam periode ini."
		}
	}
	return s
}
func (r Repo) checks(s career.Score, integrity int) []career.Check {
	p := r.c
	list := career.Checks(p.Tier, p.Level, integrity, p.Counts["complete"], p.Day-p.Since+1, len(p.Skills), s.Evidence, s.Total, p.Path, p.Warning == "" && p.Counts["periodBad"] == 0)
	if p.Tier == 3 {
		id := 22
		if p.Path == "Specialist" {
			id = 7
		}
		list = append(list, career.Check{Label: "Skill #" + strconv.Itoa(id), Value: float64(career.Flag(r.skill(id))), Target: 1})
	}
	return list
}
func (r Repo) missions(t game.Clock) []career.Mission {
	p := r.c
	w := map[string]int{}
	for _, v := range r.many("select action,count(*) n from player_activity_logs where game_save_id=? and day=? group by action", r.save, p.Day) {
		w[v["action"].(string)] = num(v, "n")
	}
	w["work"] = w["review"] + r.count("select count(*) from event_instances where game_save_id=? and status='RESOLVED' and resolved>=?", r.save, (p.Day-1)*540)
	w["contact"] = r.count("select count(*) from chat_messages where game_save_id=? and day=? and mine", r.save, p.Day)
	w["break"] = r.count("select count(*) from wellbeing_history where game_save_id=? and day=? and reason in ('coffee','lunch','short-walk','organize-tasks','coworker-break')", r.save, p.Day)
	if t.CurrentMinute == 1020 && r.count("select energy from players where game_save_id=?", r.save) > 30 {
		w["energy"] = 1
	}
	week := r.count("select count(*) from player_xp_ledger where game_save_id=? and reward='complete' and day>=?", r.save, p.Day-(p.Day-1)%5)
	return career.Missions(p.Day, p.Refreshed == p.Day, w, map[string]int{"complete": week})
}
func (r Repo) awards(t game.Clock) {
	p := r.c
	c := p.Counts
	c["wealth"] = max(c["wealth"], p.Wallet)
	c["friends"] = r.count("select count(*) from npc_states where game_save_id=? and trust>=80 and familiarity>10", r.save)
	c["trusted"] = r.count("select count(*) from npc_states where game_save_id=? and code between 9 and 23 and trust>=80 and familiarity>10", r.save)
	c["boss"] = r.count("select count(*) from npc_states where game_save_id=? and code=0 and trust>=80", r.save)
	for i, b := range career.Badges {
		id := strconv.Itoa(i + 1)
		if p.Badges[id] > 0 || c[b.Key] < b.Target {
			continue
		}
		if r.recordCareer("achievement", id, b) {
			p.Badges[id] = p.Day
			r.earn(t, "badge", id)
			r.notice(t, "Analytics", "System", "★ "+b.Name)
			if i == 32 {
				p.Owned["7"] = p.Day
			}
		}
	}
}
func (r Repo) progress(t game.Clock, op string) {
	p := r.c
	if p.Closed >= p.Day {
		return
	}
	c := p.Counts
	day := p.Day
	end := t.CurrentMinute == 1020
	if !end && (strings.HasPrefix(op, "/clock/") || op == "/desktop-layout") && len(p.Tasks) == 0 {
		return
	}
	for i, a := range p.Tasks {
		if a.Status == "Pending" && a.Due <= stamp(t) {
			if r.count("select count(*) from purchase_requests where game_save_id=? and pr_number=? and status not in ('Approved','Completed')", r.save, a.Request) == 0 {
				p.Tasks[i].Status = "Closed"
				continue
			}
			p.Tasks[i].Status = "Done"
			if r.recordCareer("team", a.ID, p.Tasks[i]) {
				r.exec("update purchase_requests set history=array_append(history,?::text) where game_save_id=? and pr_number=?", "Review administratif · "+[]string{"Adi", "Sari", "Fajar"}[atoi(a.Member)-1], r.save, a.Request)
				c["team"]++
				c["help"]++
				r.notice(t, "ProcureERP", "System", a.Member+" · hasil review "+a.Request+" siap. Approval tetap terpisah.")
			}
		}
	}
	if r.count("select count(*) from game_saves where id=? and tutorial_step>=10 and tutorial_completed", r.save) > 0 && op != "/tutorial/skip" {
		if r.count("select tutorial_step from game_saves where id=?", r.save) == 10 {
			c["tutorial"] = 1
		}
	}
	missions := r.missions(t)
	for i, m := range missions {
		if m.Done {
			k := m.ID
			if i < 3 {
				k = "daily"
			}
			r.earn(t, k, fmt.Sprint(m.End, "/", m.ID))
		}
	}
	if end {
		state := r.one("select energy,stress,integrity from players join simulation_states using(game_save_id) where game_save_id=?", r.save)
		if num(state, "energy") > 30 && num(state, "stress") < 60 {
			c["healthy"]++
		} else {
			c["healthy"] = 0
		}
		if num(state, "stress") >= 80 {
			c["strain"]++
		} else {
			c["strain"] = 0
		}
		if r.count("select count(*) from emails where game_save_id=? and folder='Inbox' and not is_read and purchase_request_id is not null", r.save) == 0 && r.count("select count(*) from player_activity_logs where game_save_id=? and day=? and action='read'", r.save, day) > 0 {
			c["inbox"]++
		}
		p.Accrued += career.Pay(career.Jobs[p.Tier].Salary, 1)
		r.awards(t)
		r.closePeriod(t, "Daily", day, state, missions)
		if day%5 == 0 {
			r.closePeriod(t, "Weekly", day-4, state, missions)
		}
		if day%20 == 0 || (p.Mode == "quick" && day == 5) {
			r.closePeriod(t, "Monthly", max(p.Start, day-19), state, missions)
		}
		if day%60 == 0 {
			r.closePeriod(t, "Quarterly", day-59, state, missions)
		}
		if day%240 == 0 {
			r.closePeriod(t, "Annual", day-239, state, missions)
		}
		r.awards(t)
		if day == career.Limit(p.Mode) {
			s := r.score(p.Start)
			p.Endings = career.Endings(p.Tier, p.Path, s.Total, num(state, "integrity"), c["saved"], int(s.Metrics[5].Raw), len(p.Badges), c, p.Warning != "", p.Rest)
			p.Discoveries = append(p.Discoveries, p.Endings...)
			r.recordCareer("ending", fmt.Sprint(day), M{"titles": p.Endings, "score": s, "profile": p, "state": state})
		}
		p.Closed = day
	} else {
		r.awards(t)
	}
}
func (r Repo) closePeriod(t game.Clock, period string, from int, state M, missions []career.Mission) {
	p := r.c
	c := p.Counts
	day := p.Day
	id := strconv.Itoa(day)
	s := r.score(from)
	integrity := num(state, "integrity")
	old := career.Title(p.Tier, p.Path)
	salary := career.Jobs[p.Tier].Salary
	report := M{"score": s, "from": from, "day": day, "period": period, "position": old, "salary": salary, "state": state, "missions": missions, "skills": p.Skills, "achievements": len(p.Badges)}
	prev := r.many("select score,day from performance_reviews where game_save_id=? and period=? order by day desc limit 1", r.save, period)
	report["previous"] = prev
	if period == "Daily" {
		if s.Evidence > 0 && s.Metrics[1].Raw >= 90 && s.Metrics[3].Raw >= 90 {
			c["reliable"]++
		}
		if s.Evidence >= 3 && s.Metrics[2].Raw >= 100 {
			c["efficiency"]++
		}
		report["reviewed"] = r.count("select count(distinct detail) from player_activity_logs where game_save_id=? and action='review' and day=?", r.save, day)
		report["quotes"] = r.count("select count(*) from quotations q join request_for_quotations f on f.id=q.rfq_id where q.game_save_id=? and f.issued_day=?", r.save, day)
		report["resolved"] = r.count("select count(*) from event_instances where game_save_id=? and status='RESOLVED' and resolved>=?", r.save, (day-1)*540)
		report["activity"] = r.many("select reward,count(*) n from player_xp_ledger where game_save_id=? and day=? group by reward", r.save, day)
	}
	if period == "Weekly" || period == "Monthly" {
		ranks := career.Ranking(sim.Seed(r.save), day, career.Rank{Name: "You", Dept: "Procurement", Score: s.Total, Integrity: integrity, OnTime: int(s.Metrics[1].Raw), Load: s.Open})
		report["ranking"] = ranks
		report["previousRank"] = c["rank"+period]
		for i, v := range ranks {
			if v.Name == "You" {
				c["rank"+period] = i + 1
			}
		}
		if period == "Monthly" {
			for i, v := range ranks {
				if v.Name == "You" {
					p.PreviousRank = i + 1
				}
			}
			eligible := s.Evidence >= 2 && p.Warning == "" && c["periodBad"] == 0 && integrity >= 80
			if eligible && ranks[0].Name == "You" {
				c["first"]++
				r.mail(t, "Sinta · HR", "Employee of the Month", "Selamat! Peringkat pertama periode ini. Lencana emas tersedia di OfficeMart.", nil)
				r.chat(t, 5, "Juara bulan ini! Kopi satu tim aman, kan?", false)
			}
			if eligible && integrity == 100 {
				r.earn(t, "clean", id)
			}
			if eligible && s.Total >= 85 {
				r.earn(t, "excellent", id)
			}
			if eligible && s.Metrics[4].Raw == 100 && s.Evidence >= 5 {
				c["volume"]++
			}
			if eligible && s.Metrics[7].Raw == 100 && r.count("select count(*) from player_xp_ledger where game_save_id=? and day>=? and reward='discrepancy'", r.save, from) == 0 {
				c["reconciled"]++
			}
			report["pay"] = r.payroll(t, s, from, eligible)
		}
		if period == "Weekly" {
			if s.Total >= 0 && s.Total < 65 || s.Evidence == 0 && s.Open > 0 || c["periodBad"] > 0 {
				c["poor"]++
			} else {
				c["poor"] = 0
			}
			if c["poor"] >= 2 && (p.Warning == "" || day >= p.WarningDay+10 && c["warnings"] < 6) {
				if p.Warning == "" {
					c["beforePlan"] = c["complete"]
					c["badAtPlan"] = c["violation"]
				}
				c["warnings"]++
				p.WarningDay = day
				p.Warning = []string{"Informal feedback", "Verbal warning", "Written warning 1", "Written warning 2", "Final warning", "Performance Improvement Plan"}[min(5, c["warnings"]-1)]

				body := fmt.Sprintf("%s · %d periode bermasalah, %d PO selesai minggu ini, %d pelanggaran periode. Selesaikan dua PO patuh dan konsultasi mentor sebelum hari %d. Kebijakan simulasi.", p.Warning, c["poor"], s.Evidence, c["periodBad"], day+10)
				r.recordCareer("warning", id, M{"body": body})
				r.insert("virtual_files", M{"folder": "Personal Documents", "name": "HR-D" + id + ".txt", "content": body})
				r.mail(t, "Sinta · HR", p.Warning, body, nil)
			}
		}
		if period == "Monthly" || day%20 != 0 && p.Mode != "quick" {
			r.awards(t)
			checks := r.checks(s, integrity)
			report["checks"] = checks
			p.Decision = "ADDITIONAL_REQUIREMENTS"
			switch {
			case p.Tier == 7:
				p.Decision = "NOT_ELIGIBLE"
			case p.Warning != "":
				p.Decision = "PERFORMANCE_IMPROVEMENT_REQUIRED"
			case s.Evidence < 2:
				p.Decision = "REVIEW_DEFERRED"
			case career.Ready(checks):
				p.Tier++
				p.Since = day + 1
				p.Decision = "PROMOTED"
				c["promoted"]++
				title := career.Title(p.Tier, p.Path)
				if p.Tier == 3 {
					c["senior"]++
				}
				if p.Tier == 4 && p.Path == "Management" {
					c["supervisor"]++
				}
				if p.Tier == 5 && p.Path == "Management" {
					c["manager"]++
				}
				if p.Tier == 7 {
					c["chief"]++
				}
				r.recordCareer("promotion", id, M{"old": old, "new": title, "salary": salary, "next": career.Jobs[p.Tier].Salary, "effective": day + 1})
				r.mail(t, "Sinta · HR", "Selamat atas Promosi Jabatan!", "Mulai besok kamu menjadi "+title+". "+career.Jobs[p.Tier].Work+".", nil)
				r.chat(t, 5, "Wih, akhirnya naik jabatan juga. Jangan lupa traktiran ya.", false)
				r.chat(t, 0, "Selamat. Tanggung jawabnya juga bertambah ya.", false)
				r.notice(t, "Analytics", "System", "Promosi · "+title)
			}
			report["decision"] = p.Decision
			for _, v := range checks {
				if v.Value < v.Target {
					s.Feedback += fmt.Sprintf(" Untuk promosi, lengkapi %s (%.1f / %.1f).", v.Label, max(0, v.Value), v.Target)
					break
				}
			}
			report["score"] = s
			r.chat(t, 0, s.Feedback, false)
		}
		if period == "Monthly" {
			c["periodBad"] = 0
		}
	}
	report["xp"] = r.count("select coalesce(sum(amount),0) from player_xp_ledger where game_save_id=? and day>=?", r.save, from)
	report["level"] = p.Level
	var score any
	if s.Total >= 0 {
		score = s.Total
	}
	r.exec("insert into performance_reviews(game_save_id,period,day,score,report) values(?,?,?,?,?)", r.save, period, day, score, jsonText(report))
}
func (r Repo) payroll(t game.Clock, s career.Score, from int, eligible bool) M {
	p := r.c
	id := strconv.Itoa(p.Day)
	gross := p.Accrued
	bonus := career.Bonus(gross, s.Grade, eligible)
	r.money("SALARY", id, gross)
	p.SalaryTotal += gross
	p.Counts["payday"]++
	p.Accrued = 0
	if bonus > 0 {
		r.money("PERFORMANCE_BONUS", id, bonus)
		p.BonusTotal += bonus
	}
	expense := 0
	if p.Expenses {
		expense = min(p.Wallet, career.Pay(sim.Config("MONTHLY_EXPENSES", 1600000, 0, 10000000), p.Day-from+1))
		paidMeals := r.count("select coalesce(sum(detail::int),0) from world_interactions where game_save_id=? and receipt='paid-lunch' and day between ? and ?", r.save, from, p.Day)
		expense = max(0, expense-paidMeals)
		r.money("PERSONAL_EXPENSE", id, -expense)
	}
	emp := r.one("select name,employee_id from players where game_save_id=?", r.save)
	body := fmt.Sprintf("SIMULASI · %s / %s · %s\nD%d–%d · Nilai %s\nGaji Rp%d · Bonus Rp%d · Tambahan Rp0 · Potongan Rp%d · Bersih Rp%d", emp["name"], emp["employee_id"], career.Title(p.Tier, p.Path), from, p.Day, s.Grade, gross, bonus, expense, gross+bonus-expense)
	r.insert("virtual_files", M{"folder": "Personal Documents", "name": "Slip-D" + id + ".txt", "content": body})
	r.notice(t, "My Files", "System", "Gajian · Slip D"+id)
	r.mail(t, "Bu Ratna · Finance", "Slip gaji D"+id, body, nil)
	return M{"gross": gross, "bonus": bonus, "expenses": expense, "net": gross + bonus - expense, "body": body, "eligible": eligible}
}
