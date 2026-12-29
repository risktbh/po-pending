package server

import (
	"encoding/json"
	"fmt"
	"pending/internal/career"
	"pending/internal/game"
	"pending/internal/sim"
	"strconv"
	"strings"
)

type Assignment struct {
	ID, Member, Request, Status string
	Due, Priority               int
}
type Profile struct {
	Mode, Path, Warning, Decision, Project                                                                                                                    string
	Tier, Since, Level, XP, Points, Wallet, Closed, Start, Accrued, Refreshed, Respec, WarningDay, Day, SalaryTotal, BonusTotal, Spent, Changed, PreviousRank int
	Expenses, Rest                                                                                                                                            bool
	Counts, Skills, Badges, Owned                                                                                                                             map[string]int
	Equipped                                                                                                                                                  map[string]string
	Tasks                                                                                                                                                     []Assignment
	Endings, Discoveries, Past                                                                                                                                []string
}

func (r Repo) profile() *Profile {
	p := &Profile{Tier: 1, Since: 1, Counts: map[string]int{}, Skills: map[string]int{}, Owned: map[string]int{}, Equipped: map[string]string{}, Badges: map[string]int{}}
	var raw []byte
	check(r.row("select profile,wallet,last_close,started_day,campaign,current_day,level,experience from careers join game_saves g on g.id=careers.game_save_id join players using(game_save_id) where g.id=?", r.save).Scan(&raw, &p.Wallet, &p.Closed, &p.Start, &p.Mode, &p.Day, &p.Level, &p.XP))
	day, mode := p.Day, p.Mode
	check(json.Unmarshal(raw, p))
	p.Day = day
	p.Mode = mode
	if p.Level < 3 && p.Tier == 1 {
		p.Level = 3
		p.XP = max(p.XP, career.Threshold(3, p.Mode))
	}
	return p
}
func (r Repo) persist() {
	p := r.c
	r.exec("update careers set wallet=?,last_close=?,profile=? where game_save_id=?", p.Wallet, p.Closed, jsonText(p), r.save)
	r.exec("update players set position=?,salary=?,level=?,experience=? where game_save_id=?", career.Title(p.Tier, p.Path), career.Jobs[p.Tier].Salary, p.Level, p.XP, r.save)
}
func (r Repo) recordCareer(k, id string, v any) bool {
	return r.exec("insert into career_records(game_save_id,kind,entity,day,detail) values(?,?,?,?,?) on conflict do nothing", r.save, k, id, r.c.Day, jsonText(v)) > 0
}
func (r Repo) earn(t game.Clock, k, id string) bool {
	p := r.c
	if p == nil || p.Closed >= t.CurrentDay {
		return false
	}
	a := career.XP(k)
	if r.exec("insert into player_xp_ledger(game_save_id,player_id,source_event,entity_type,entity_id,reward,amount,previous_total,resulting_total,day,minute) select game_save_id,id,?,?,?,?,?,?,?,?,? from players where game_save_id=? on conflict do nothing", k+"/"+id, k, id, k, a, p.XP, p.XP+a, t.CurrentDay, t.CurrentMinute, r.save) == 0 {
		return false
	}
	p.Counts[k]++
	p.XP += a
	n := career.Level(p.XP, p.Mode)
	if n > p.Level {
		p.Points += career.Points(n) - career.Points(p.Level)
		p.Level = n
		r.notice(t, "Analytics", "System", fmt.Sprintf("Level %d · %d poin skill tersedia", n, p.Points))
	}
	return true
}
func (r Repo) money(k, id string, amount int) bool {
	p := r.c
	if p.Wallet+amount < 0 {
		fail(409, "INSUFFICIENT_PERSONAL_FUNDS")
	}
	if r.exec("insert into personal_transactions(game_save_id,receipt,kind,amount,balance,day) values(?,?,?,?,?,?) on conflict do nothing", r.save, k+"/"+id, k, amount, p.Wallet+amount, p.Day) == 0 {
		return false
	}
	p.Wallet += amount
	if amount < 0 {
		p.Spent -= amount
	}
	return true
}
func (r Repo) skill(id int) bool { return r.c != nil && r.c.Skills[strconv.Itoa(id)] > 0 }
func (r Repo) freshWork(t game.Clock) {
	p := r.c
	if p.Mode == "legacy" || p.Day < 2 {
		return
	}
	if p.Day%20 == 1 {
		r.exec("update budgets set total_budget=total_budget+150000000 where game_save_id=?", r.save)
		r.mail(t, "Finance", "Alokasi periode baru", "Tambahan Rp150.000.000 untuk pekerjaan periode ini. Komitmen lama tetap berlaku.", nil)
	}
	// Reuse a real catalog SKU. Codes stay contiguous for the original desktop.
	for j := 0; j < 1+career.Flag(p.Day%4 == 0); j++ {
		code := r.count("select max(code)+1 from purchase_requests where game_save_id=?", r.save)
		template := []int{1, 2, 3, 8, 12, 14, 15, 17, 18, 19}[sim.Seed(r.save).Draw(fmt.Sprint("sku", code), 10)]
		number := fmt.Sprint(1001 + code)
		day := p.Day
		name := "PR-" + number
		r.exec(`insert into purchase_requests(game_save_id,code,template_code,pr_number,requester_id,department_id,title,description,priority,estimated_budget,request_day,deadline_day,status,history)
 select ?,?,t.code,?,e.id,e.department_id,p.name,t.body,t.priority,t.budget,?,?,'Submitted',array[?::text] from request_templates t join employees e on e.id=t.requester_id join products p on p.id=t.product_id where t.code=?`, r.save, code, name, day, day+4, game.Date(day).Format("2006-01-02")+" · Submitted", template)
		id := r.one("select id from purchase_requests where game_save_id=? and code=?", r.save, code)["id"]
		r.exec("insert into purchase_request_items(game_save_id,purchase_request_id,product_id,quantity,estimated_unit_price) select ?,?,product_id,qty,budget/qty from request_templates where code=?", r.save, id, template)
		r.exec("insert into request_for_quotations(game_save_id,purchase_request_id,rfq_number,status,issued_day,deadline_day) values(?,?,?,'Demo',?,?)", r.save, id, "RFQ-"+number, day, day+4)
		idx := r.index(template, day)
		r.exec(`insert into quotations(game_save_id,rfq_id,supplier_id,quotation_number,subtotal,total_amount,lead_time_days,validity_day,status)
 select ?,f.id,s.id,?||s.supplier_code,(sp.unit_price*?/10000)*t.qty,(sp.unit_price*?/10000)*t.qty,sp.lead_time_days,?,'Demo'
 from request_for_quotations f join request_templates t on t.code=? join supplier_products sp on sp.product_id=t.product_id join suppliers s on s.id=sp.supplier_id where f.purchase_request_id=? and s.supplier_code in(t.vendor,(t.vendor+1)%15,(t.vendor+2)%15)`, r.save, fmt.Sprintf("Q-%d-", code), idx, idx, day+4, template, id)
		r.exec(`insert into quotation_items(game_save_id,quotation_id,product_id,quantity,unit_price)
 select ?,q.id,i.product_id,i.quantity,q.subtotal/i.quantity from quotations q join request_for_quotations f on q.rfq_id=f.id join purchase_request_items i on i.purchase_request_id=f.purchase_request_id where i.purchase_request_id=?`, r.save, id)
		r.mail(t, "Procurement", name+" · Permintaan baru", "Tiga penawaran masuk. Cek harga dan tenggat sebelum ajukan approval.", id)
	}
}
func (r Repo) careerEvent(t game.Clock, e M, i int) {
	k, id := num(e, "code"), e["id"].(string)
	p := r.c
	if sim.Template(k, 1, 0).Critical {
		r.earn(t, "critical", id)
	}
	if num(e, "stage") > 1 {
		if k == 25 && num(e, "stage") == 3 {
			p.Counts["audit"]++
		}
		return
	}
	key := fmt.Sprint(e["entity"])
	switch k {
	case 1:
		r.earn(t, "delivery", key)
	case 6, 12:
		r.earn(t, "spec", key)
	case 20:
		r.earn(t, "discrepancy", key)
		if i == 0 {
			r.earn(t, "correction", key)
		}
	case 29, 31:
		if i == 0 {
			r.earn(t, "defect", key)
		}
	case 39:
		if i != 1 {
			p.Counts["refused"]++
		}
	case 47:
		p.Counts["help"]++
	}
	if k >= 39 && k <= 43 && i == 1 {
		p.Counts["violation"]++
		p.Counts["periodBad"]++
	}
	if k <= 8 {
		p.Counts["dispute"]++
	}
}
func (r Repo) agreement(t game.Clock, d Deal, v sim.Terms) {
	p := r.c
	c := p.Counts
	if !r.earn(t, "deal", d.RequestID) {
		return
	}
	original := unpack(d.Original)
	if v.Shipping == 0 && original.Shipping > 0 {
		c["free"]++
	}
	if d.Round == d.MaxRounds || r.count("select count(*) from negotiation_rounds where session_id=? and decision='FINAL_OFFER'", d.ID) > 0 {
		c["last"]++
	}
	if v.Warranty > original.Warranty || v.Lead < original.Lead || v.Net != original.Net || v.Installation || v.Accessories || v.Replacement {
		c["alternative"]++
	}
	c["streak"]++
}
func atoi(s string) int {
	n, e := strconv.Atoi(strings.TrimSpace(s))
	if e != nil {
		fail(422, "UNKNOWN_ITEM")
	}
	return n
}
