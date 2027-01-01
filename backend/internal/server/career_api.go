package server

import (
	"fmt"
	"github.com/google/uuid"
	"pending/internal/career"
	"pending/internal/game"
	"pending/internal/sim"
	"strconv"
	"strings"
)

func isCareer(op string) bool {
	switch strings.Split(strings.TrimPrefix(op, "/"), "/")[0] {
	case "progression", "career", "skills", "performance", "achievements", "missions", "wallet", "salary", "bonuses", "shop", "inventory", "team", "specialist":
		return true
	}
	return false
}
func (r Repo) dashboard(t game.Clock) M {
	p := r.c
	s := r.score(p.Day - (p.Day-1)%20)
	integrity := r.count("select integrity from players where game_save_id=?", r.save)
	return M{"profile": p, "badgeXP": career.XP("badge"), "expenses": sim.Config("MONTHLY_EXPENSES", 1600000, 0, 10000000), "final": r.many("select detail->'score' as score from career_records where game_save_id=? and kind='ending' order by day desc limit 1", r.save), "title": career.Title(p.Tier, p.Path), "limit": career.Limit(p.Mode), "floor": career.Threshold(p.Level, p.Mode), "next": career.Threshold(p.Level+1, p.Mode), "jobs": career.Jobs, "skills": career.Skills, "badges": career.Badges, "items": career.Items, "projects": career.Projects, "missions": r.missions(t), "score": s, "checks": r.checks(s, integrity),
		"reviews": r.many("select id,report from performance_reviews where game_save_id=? order by day desc,case period when 'Monthly' then 1 when 'Weekly' then 2 else 3 end limit 32", r.save),
		"history": r.many("select * from career_records where game_save_id=? and kind not in ('dialogue','initiative','storyDecision') order by created_at desc limit 80", r.save),
		"income":  r.many("select * from personal_transactions where game_save_id=? order by created_at desc limit 50", r.save),
		"ledger":  r.many("select * from player_xp_ledger where game_save_id=? order by created_at desc limit 30", r.save),
		"team":    r.team(t), "portfolio": r.portfolio()}
}
func (r Repo) team(t game.Clock) []M {
	list := []M{}
	for i, n := range []string{"Adi", "Sari", "Fajar"} {
		id := strconv.Itoa(i + 1)
		load := 0
		for _, a := range r.c.Tasks {
			if a.Member == id && a.Status == "Pending" {
				load++
			}
		}
		ability := min(99, 65+i*9+min(10, r.c.Counts["mentor"+id]*2))
		stress := load*15 + 15
		duration := max(20, 125-ability+stress-career.Flag(r.skill(24))*15)
		list = append(list, M{"id": id, "name": n, "skill": ability, "load": load, "stress": stress, "duration": duration, "available": load < 3 && sim.Availability(3+i, t.CurrentDay, t.CurrentMinute) == "AVAILABLE"})
	}
	return list
}
func (r Repo) portfolio() []M {
	return r.many(`select s.company_name,count(*) orders,sum(o.total_amount) spend,
 round(avg(case when g.received_day<=p.deadline_day then 100 else 0 end)) reliability, s.quality_score quality
 from purchase_orders o join suppliers s on s.id=o.supplier_id join purchase_requests p on p.id=o.purchase_request_id join goods_receipts g on g.purchase_order_id=o.id where o.game_save_id=? group by s.id order by spend desc`, r.save)
}
func (r Repo) careerRead(c *C, op string, t game.Clock) any {
	p := r.c
	id := c.Param("id")
	switch op {
	case "/progression", "/career":
		return r.dashboard(t)
	case "/progression/levels":
		a := []int{}
		for i := 1; i <= 50; i++ {
			a = append(a, career.Threshold(i, p.Mode))
		}
		return a
	case "/progression/experience", "/progression/history":
		return r.many("select * from player_xp_ledger where game_save_id=? order by created_at desc", r.save)
	case "/career/positions":
		return career.Jobs
	case "/career/paths":
		return []string{"Management", "Specialist"}
	case "/career/promotions":
		return r.many("select * from career_records where game_save_id=? and kind='promotion' order by day", r.save)
	case "/career/requirements", "/career/promotion-readiness":
		return r.dashboard(t)["checks"]
	case "/career/warnings", "/career/improvement-plan", "/career/improvement-plan/progress":
		return M{"active": p.Warning, "since": p.WarningDay, "history": r.many("select * from career_records where game_save_id=? and kind in ('warning','recovered')", r.save)}
	case "/career/endings":
		return p.Endings
	case "/career/prestige":
		return M{"past": p.Past, "discovered": p.Discoveries}
	case "/career/final-report":
		return r.one("select detail from career_records where game_save_id=? and kind='ending' order by day desc limit 1", r.save)
	case "/skills", "/skills/tree":
		return M{"nodes": career.Skills, "owned": p.Skills, "points": p.Points}
	case "/skills/modifiers":
		return p.Skills
	case "/skills/:id":
		for _, v := range career.Skills {
			if v.ID == id {
				return v
			}
		}
	case "/performance/overview", "/performance/kpis", "/performance/kpis/:id", "/performance/feedback":
		s := r.score(p.Day - (p.Day-1)%20)
		if id != "" {
			i := atoi(id)
			if i < 1 || i > 8 {
				fail(404, "NO_METRIC")
			}
			return s.Metrics[i-1]
		}
		if op == "/performance/feedback" {
			return s.Feedback
		}
		return s
	case "/performance/reviews/:id", "/salary/payslips/:id":
		v := r.one("select * from performance_reviews where game_save_id=? and id=?", r.save, validID(id))
		if strings.HasPrefix(op, "/salary") && v["period"] != "Monthly" {
			fail(404, "NO_PAYSLIP")
		}
		return v
	case "/salary/payslips", "/salary/history":
		return r.many("select id,day,report->'pay' as pay from performance_reviews where game_save_id=? and period='Monthly' order by day desc", r.save)
	case "/performance/reviews", "/performance/trends", "/missions/history":
		return r.many("select * from performance_reviews where game_save_id=? order by day desc", r.save)
	case "/performance/ranking":
		return r.many("select period,day,report->'ranking' as ranking from performance_reviews where game_save_id=? and period in ('Weekly','Monthly') order by day desc", r.save)
	case "/achievements", "/achievements/progress":
		return M{"badges": career.Badges, "progress": p.Counts, "unlocked": p.Badges}
	case "/achievements/:id":
		n := atoi(id)
		if n > 0 && n <= len(career.Badges) {
			return M{"badge": career.Badges[n-1], "day": p.Badges[id], "progress": p.Counts[career.Badges[n-1].Key]}
		}
	case "/achievements/recent":
		return r.many("select * from career_records where game_save_id=? and kind='achievement' order by created_at desc limit 10", r.save)
	case "/missions/daily":
		return r.missions(t)[:3]
	case "/missions/weekly":
		return r.missions(t)[3:]
	case "/wallet":
		return M{"balance": p.Wallet, "salary": p.SalaryTotal, "bonus": p.BonusTotal, "spent": p.Spent}
	case "/wallet/transactions", "/wallet/income", "/wallet/expenses", "/bonuses":
		return r.many("select * from personal_transactions where game_save_id=? "+map[string]string{"/wallet/income": "and amount>0", "/wallet/expenses": "and amount<0", "/bonuses": "and kind='PERFORMANCE_BONUS'"}[op]+" order by created_at desc", r.save)
	case "/shop/items":
		return career.Items
	case "/shop/items/:id":
		for _, v := range career.Items {
			if v.ID == id {
				return v
			}
		}
	case "/inventory":
		return M{"owned": p.Owned, "equipped": p.Equipped}
	case "/team", "/team/workload", "/team/members/:id":
		if id == "" {
			return M{"members": r.team(t), "tasks": p.Tasks}
		}
		for _, v := range r.team(t) {
			if v["id"] == id {
				return v
			}
		}
	case "/specialist/projects", "/specialist/projects/:id":
		if id == "" {
			return career.Projects
		}
		i := atoi(id)
		if i > 0 && i <= 5 {
			return M{"name": career.Projects[i-1], "portfolio": r.portfolio()}
		}
	case "/career/history", "/progression/milestones":
		return r.many("select * from career_records where game_save_id=? order by created_at desc", r.save)
	}
	fail(404, "NO_RECORD")
	return nil
}
func (r Repo) admin(t game.Clock, n int) {
	pct := 100
	for i, v := range map[int]int{11: 5, 14: 10, 15: 10} {
		if r.skill(i) {
			pct -= v
		}
	}
	r.cost(t, max(1, n*pct/100), 2, 1, 0, 0, "Career")
}
func (r Repo) careerWrite(c *C, op string, t game.Clock, a *API) {
	p := r.c
	day := p.Day
	id := c.Param("id")
	key := strconv.Itoa(day)
	var x struct {
		Path, Request, Member, Strategy string
		Confirm, Enabled                bool
		Slot, Priority                  int
	}
	if c.Request.ContentLength != 0 {
		decode(c, &x)
	}
	if t.CurrentMinute >= 1020 && op != "/career/continue-endless" && op != "/career/new-game-plus" && op != "/inventory/:id/equip" && op != "/inventory/:id/unequip" && op != "/shop/items/:id/purchase" {
		fail(409, "DAY_ENDED")
	}
	switch op {
	case "/skills/:id/unlock":
		for _, v := range career.Skills {
			if v.ID == id {
				if p.Points < v.Cost || p.Skills[id] > 0 || p.Level < v.Level || v.Requires != "" && p.Skills[v.Requires] == 0 {
					fail(409, "SKILL_LOCKED")
				}
				p.Points -= v.Cost
				p.Skills[id] = day
				r.recordCareer("skill", fmt.Sprint(p.Respec, "/", id), v)
				return
			}
		}
		fail(404, "NO_SKILL")
	case "/skills/respec":
		if len(p.Skills) == 0 || p.Respec > 0 && day-p.Respec < sim.Config("RESPEC_DAYS", 20, 5, 60) {
			fail(409, "RESPEC_COOLDOWN")
		}
		r.money("PERSONAL_EXPENSE", "respec"+key, -100000)
		p.Respec = day
		p.Points += len(p.Skills)
		p.Skills = map[string]int{}
	case "/wallet/preferences":
		p.Expenses = x.Enabled
	case "/shop/items/:id/purchase", "/inventory/:id/equip", "/inventory/:id/unequip":
		for _, v := range career.Items {
			if v.ID == id {
				if strings.HasSuffix(op, "purchase") {
					if p.Owned[id] > 0 || v.Price <= 0 {
						fail(409, "NOT_FOR_SALE")
					}
					r.money("COSMETIC_PURCHASE", id, -v.Price)
					p.Owned[id] = day
				} else if p.Owned[id] == 0 {
					fail(409, "NOT_OWNED")
				} else if strings.HasSuffix(op, "unequip") {
					if p.Equipped[v.Category] == id {
						delete(p.Equipped, v.Category)
					}
				} else {
					p.Equipped[v.Category] = id
				}
				return
			}
		}
		fail(404, "NO_ITEM")
	case "/career/request-review":
		if p.Path == "" || p.Changed != 0 || day%5 != 0 {
			fail(409, "REVIEW_ON_FRIDAY")
		}
		p.Counts["reviewDay"] = day
		r.mail(t, "HR", "Review jalur karier", "Konfirmasi perubahan sebelum pulang. Hanya satu kali.", nil)
	case "/career/select-path":
		if p.Path != "" {
			for _, a := range p.Tasks {
				if a.Status == "Pending" {
					fail(409, "FINISH_TEAM_ASSIGNMENTS")
				}
			}
		}
		if !x.Confirm || p.Tier < 3 || x.Path != "Management" && x.Path != "Specialist" || x.Path == p.Path || p.Path != "" && (p.Changed != 0 || p.Counts["reviewDay"] != day) {
			fail(409, "PATH_LOCKED")
		}
		if p.Path != "" {
			p.Changed = day
			p.Project = ""
		}
		p.Path = x.Path
		if x.Path == "Specialist" {
			p.Counts["specialist"] = 1
		}
		r.recordCareer("path", p.Path, M{"path": p.Path})
	case "/missions/:id/refresh":
		if id != "break" || p.Refreshed == day || r.missions(t)[1].Done {
			fail(409, "MISSION_LOCKED")
		}
		p.Refreshed = day
	case "/achievements/:id/claim", "/missions/:id/claim":
		fail(409, "AUTO_CLAIM_ONLY")
	case "/career/improvement-plan/objectives/:id/submit":
		if p.Warning == "" || id != "mentor" {
			fail(409, "NO_PLAN")
		}
		r.admin(t, 20)
		if p.Counts["badAtPlan"] != p.Counts["violation"] {
			p.Counts["badAtPlan"] = p.Counts["violation"]
			p.Counts["beforePlan"] = p.Counts["complete"]
			r.chat(t, 5, "Mulai lagi. Dua PO bersih, lalu kabari saya.", false)
			return
		}
		if p.Counts["complete"]-p.Counts["beforePlan"] < 2 {
			fail(409, "COMPLETE_TWO_ORDERS")
		}
		p.Warning = ""
		p.Counts["poor"] = 0
		p.Counts["recovered"]++
		r.recordCareer("recovered", key, M{"mentor": "Dimas"})
		r.cost(t, 0, 0, -5, 2, 5, "Mentoring")
		r.chat(t, 5, "Bukti lengkap, dua PO beres. Catatan perbaikan ditutup.", false)
	case "/career/evaluate":
		if r.count("select count(*) from purchase_orders where game_save_id=? and po_number=? and status='Completed'", r.save, x.Request) == 0 || !r.earn(t, "evaluation", x.Request) {
			fail(409, "INVALID_EVALUATION")
		}
		r.admin(t, 12)
		r.recordCareer("evaluation", x.Request, M{"result": "Receipt and invoice verified"})
	case "/career/network":
		if !r.skill(17) || !r.recordCareer("intro", key, M{}) {
			fail(409, "NETWORK_LOCKED")
		}
		r.admin(t, 15)
		r.relate(t, 9+day%15, 2, "network", key, "Perkenalan profesional", 50)
		r.chat(t, 9+day%15, "Salam kenal! Boleh kirim kebutuhan dan target waktu?", false)
	case "/team/assignments", "/team/assignments/:id/reassign", "/team/members/:id/mentor":
		r.teamAction(t, id, x.Member, x.Request, x.Priority, op)
	case "/specialist/projects/:id/start", "/specialist/projects/:id/submit":
		n := atoi(id)
		if n < 1 || n > 5 || p.Tier < 4 || p.Path != "Specialist" && !(p.Path == "Management" && r.skill(25)) {
			fail(409, "PROJECT_LOCKED")
		}
		k := fmt.Sprint((day-1)/20, "/", id)
		if strings.HasSuffix(op, "start") {
			if p.Project != "" || len(r.portfolio()) == 0 || r.count("select count(*) from career_records where game_save_id=? and kind='project' and entity=?", r.save, k) > 0 {
				fail(409, "PROJECT_ACTIVE_OR_DONE")
			}
			r.admin(t, 20)
			p.Project = id
			return
		}
		if p.Project != id || x.Strategy != "Dual source" && x.Strategy != "Consolidate" {
			fail(409, "INVALID_PLAN")
		}
		r.admin(t, 35)
		pct := []int{6, 4, 8, 3, 5}[n-1]
		risk := "High"
		if x.Strategy == "Dual source" {
			pct /= 2
			risk = "Low"
		}
		projected := r.count("select coalesce(sum(total_amount),0) from purchase_orders where game_save_id=? and status='Completed'", r.save) * pct * 240 / max(1, day) / 100
		r.recordCareer("project", k, M{"strategy": x.Strategy, "risk": risk, "project": career.Projects[n-1], "projection": projected})
		r.earn(t, "project", k)
		p.Project = ""
		r.mail(t, "Strategy", career.Projects[n-1], fmt.Sprintf("Proyeksi tahunan Rp%d · risiko %s. Belum menjadi penghematan aktual.", projected, risk), nil)
	case "/career/break":
		if p.Counts["strain"] < 2 || !x.Confirm {
			fail(409, "BREAK_LOCKED")
		}
		p.Rest = true
	case "/career/continue-endless":
		if p.Mode != "legacy" || p.Closed != 30 || !x.Confirm {
			fail(409, "NOT_COMPLETED")
		}
		p.Mode = "endless"
		p.Endings = nil
		r.exec("update game_saves set campaign='endless',game_status='ended' where id=?", r.save)
	case "/career/new-game-plus":
		if !x.Confirm || p.Closed != career.Limit(p.Mode) || p.Closed == 0 || x.Slot < 1 || x.Slot > 3 || r.count("select count(*) from game_saves where user_id=? and slot_number=?", r.user, x.Slot) > 0 {
			fail(409, "FREE_SLOT_REQUIRED")
		}
		v := r.one("select name,avatar_id,difficulty from players join game_saves g on g.id=game_save_id where g.id=?", r.save)
		res := a.newSlot(c, r, NewSave{Name: v["name"].(string), Difficulty: v["difficulty"].(string), Slot: x.Slot, Avatar: num(v, "avatar_id"), Campaign: "standard"})
		child := r
		child.save = res.Data.(M)["id"].(string)
		child.c = child.profile()
		child.c.Owned = p.Owned
		child.c.Badges = p.Badges
		child.c.Discoveries = p.Discoveries
		child.c.Past = append(p.Past, fmt.Sprintf("%s · %d hari · %d PO · %s", career.Title(p.Tier, p.Path), day, p.Counts["complete"], strings.Join(p.Endings, ", ")))
		child.persist()
		r.recordCareer("prestige", child.save, M{"slot": x.Slot})
	default:
		fail(404, "UNKNOWN_ACTION")
	}
}
func (r Repo) teamAction(t game.Clock, id, member, request string, priority int, op string) {
	p := r.c
	if p.Tier < 4 || p.Path != "Management" || !r.skill(21) {
		fail(409, "TEAM_LOCKED")
	}
	mentor := strings.HasSuffix(op, "mentor")
	if mentor {
		member = id
	}
	for _, m := range r.team(t) {
		if member != m["id"] {
			continue
		}
		if m["available"] != true {
			fail(409, "NOT_AVAILABLE")
		}
		if mentor {
			if !r.recordCareer("mentor", fmt.Sprint(p.Day, "/", member), m) {
				fail(409, "ALREADY_MENTORED")
			}
			r.admin(t, 20)
			p.Counts["help"]++
			p.Counts["mentor"+member]++
			r.relate(t, 5, 2, "mentoring", member, "Bimbingan staf", 40)
			return
		}
		if !r.skill(22) {
			fail(409, "DELEGATION_LOCKED")
		}
		duration := m["duration"].(int)
		if priority == 1 {
			duration -= 5
		}
		r.admin(t, 10)
		if id != "" {
			for i, a := range p.Tasks {
				if a.ID == id && a.Status == "Pending" && a.Due > stamp(t) {
					p.Tasks[i].Member = member
					p.Tasks[i].Due = stamp(t) + duration
					r.recordCareer("reassign", uuid.NewString(), p.Tasks[i])
					return
				}
			}
			fail(409, "NOT_PENDING")
		}
		if r.count("select count(*) from purchase_requests where game_save_id=? and pr_number=? and status not in ('Approved','Completed')", r.save, request) == 0 {
			fail(409, "NO_REQUEST")
		}
		for _, a := range p.Tasks {
			if a.Request == request {
				fail(409, "ALREADY_ASSIGNED")
			}
		}
		duration += r.count("select case when estimated_budget>=10000000 then 15 else 0 end from purchase_requests where game_save_id=? and pr_number=?", r.save, request)
		task := Assignment{uuid.NewString(), member, request, "Pending", stamp(t) + duration, priority}
		p.Tasks = append(p.Tasks, task)
		r.recordCareer("assign", task.ID, task)
		return
	}
	fail(404, "NO_MEMBER")
}
