package career

import (
	"fmt"
	"math"
	"pending/internal/sim"
	"sort"
	"strings"
)

func Limit(mode string) int { return map[string]int{"quick": 5, "legacy": 30, "standard": 120}[mode] }
func Threshold(level int, mode string) int {
	scale := sim.Config("CURVE_"+strings.ToUpper(mode), map[string]int{"quick": 20, "standard": 45, "endless": 40, "legacy": 28}[mode], 5, 100)
	total := 0
	for i := 1; i < min(50, level); i++ {
		total += ((100+35*i+5*i*i)*scale + 50) / 100
	}
	return total
}
func Level(x int, mode string) int {
	n := 1
	for n < 50 && x >= Threshold(n+1, mode) {
		n++
	}
	return n
}
func Points(l int) int { return l - 1 + l/5 }

var Rewards = map[string]int{"review": 10, "spec": 15, "source": 20, "rfq": 15, "compare": 20, "deal": 35, "saving": 25, "approval": 30, "po": 35, "delivery": 40, "inspection": 25, "discrepancy": 40, "correction": 50, "evaluation": 20, "complete": 100, "critical": 75, "daily": 30, "bronze": 50, "silver": 100, "gold": 150, "clean": 100, "excellent": 200, "badge": 15, "project": 60}

func XP(k string) int { return sim.Config("XP_"+strings.ToUpper(k), Rewards[k], 0, 1000) }

type Job struct {
	Title, Expert, Work                                 string
	Level, Salary, KPI, Integrity, Orders, Days, Skills int
}

var Jobs = []Job{
	{"Procurement Intern", "", "Review dan arsip", 1, 3000000, 0, 0, 0, 0, 0},
	{"Junior Procurement Staff", "", "RFQ dan negosiasi", 3, 5500000, 65, 75, 2, 5, 1},
	{"Procurement Staff", "", "Sourcing mandiri", 6, 7000000, 75, 80, 5, 10, 1},
	{"Senior Procurement Staff", "", "Evaluasi risiko dan pilih jalur", 10, 9500000, 80, 85, 12, 15, 2},
	{"Procurement Supervisor", "Strategic Sourcing Specialist", "Delegasi atau proyek kategori", 15, 13000000, 85, 85, 25, 20, 3},
	{"Procurement Manager", "Senior Sourcing Specialist", "Kapasitas tim atau portofolio pemasok", 21, 18000000, 85, 90, 45, 20, 4},
	{"Head of Procurement", "", "Tata kelola dan strategi departemen", 28, 28000000, 88, 90, 70, 20, 5},
	{"Chief Procurement Officer", "", "Strategi pengadaan perusahaan", 35, 45000000, 92, 95, 100, 20, 6}}

func Title(t int, path string) string {
	j := Jobs[t]
	if path == "Specialist" && j.Expert != "" {
		return j.Expert
	}
	return j.Title
}

type Check struct {
	Label         string
	Value, Target float64
}

func Ready(cs []Check) bool {
	if len(cs) == 0 {
		return false
	}
	for _, c := range cs {
		if c.Value < c.Target {
			return false
		}
	}
	return true
}
func Flag(v bool) int {
	if v {
		return 1
	}
	return 0
}
func Checks(t, level, integrity, orders, days, skills, evidence int, kpi float64, path string, ok bool) []Check {
	if t >= 7 {
		return nil
	}
	j := Jobs[t+1]
	return []Check{{"Level", float64(level), float64(j.Level)}, {"KPI", kpi, float64(j.KPI)}, {"Integritas", float64(integrity), float64(j.Integrity)}, {"PO selesai", float64(orders), float64(j.Orders)}, {"Hari di posisi", float64(days), float64(j.Days)}, {"Skill", float64(skills), float64(j.Skills)}, {"Bukti periode", float64(evidence), 2}, {"Jalur dipilih", float64(Flag(path != "")), float64(Flag(t >= 3))}, {"Bebas sanksi", float64(Flag(ok)), 1}}
}
func Grade(score float64) string {
	for i, v := range []float64{95, 85, 75, 65, 50, 0} {
		if score >= v {
			return []string{"S", "A", "B", "C", "D", "E"}[i]
		}
	}
	return "N/A"
}
func Bonus(base int, g string, eligible bool) int {
	if !eligible {
		return 0
	}
	return base * sim.Config("BONUS_"+g, map[string]int{"S": 30, "A": 20, "B": 10, "C": 5}[g], 0, 50) / 100
}
func Pay(salary, days int) int { return salary * days / 20 }

type Metric struct {
	Name, Explanation                        string
	Raw, Target, Score, Weight, Contribution float64
	Samples                                  int
	Sources                                  []string
}
type Score struct {
	Metrics                         []Metric
	Total                           float64
	Grade, Feedback, Best, Worst    string
	Evidence, Savings, Open, Policy int
}

func Evaluate(ms []Metric, evidence, savings, open int) Score {
	x := Score{Metrics: ms, Evidence: evidence, Savings: savings, Open: open, Policy: 1}
	weight := 0.
	high, low := -1., 101.
	for i := range ms {
		m := &ms[i]
		if m.Samples == 0 {
			continue
		}
		weight += m.Weight
		m.Score = math.Min(100, math.Max(0, m.Raw*100/m.Target))
		if m.Score > high {
			high = m.Score
			x.Best = m.Name
		}
		if m.Score < low {
			low = m.Score
			x.Worst = m.Name
		}
	}
	if weight == 0 {
		x.Total = -1
	} else {
		for i := range ms {
			m := &ms[i]
			m.Contribution = m.Score * m.Weight / weight
			x.Total += m.Contribution
		}
	}
	x.Grade = Grade(x.Total)
	x.Feedback = fmt.Sprintf("Pak Bambang · %d PO selesai, %d PR terbuka. Prioritaskan tenggat terdekat. Fokus perbaikan: %s.", evidence, open, x.Worst)
	if evidence == 0 {
		x.Feedback = "Dimas · Belum ada PO selesai. Coba tuntaskan pesanan kecil dulu, jangan cuma buka tab."
	}
	return x
}

type Rank struct {
	Name, Dept              string
	Score                   float64
	Integrity, OnTime, Load int
}

func Ranking(seed sim.RandomSource, day int, p Rank) []Rank {
	rows := []Rank{p}
	for i, n := range []string{"Ayu K.", "Rian", "Laras", "Surya", "Nina", "Miko", "Tari", "Yanto", "Lily", "Gilang"} {
		skill := seed.Draw(n, 17) + 68
		load := seed.Draw(fmt.Sprint(day, n), 10) + 1
		rows = append(rows, Rank{n, []string{"Procurement", "Procurement", "Operations"}[i%3], float64(skill + seed.Draw(n+fmt.Sprint(day), 14) - load/2), 85 + seed.Draw(n+"ethics", 16), skill + 10, load})
	}
	sort.Slice(rows, func(i, j int) bool {
		a, b := rows[i], rows[j]
		if a.Score != b.Score {
			return a.Score > b.Score
		}
		if a.Integrity != b.Integrity {
			return a.Integrity > b.Integrity
		}
		if a.OnTime != b.OnTime {
			return a.OnTime > b.OnTime
		}
		return a.Name < b.Name
	})
	return rows
}
func Endings(t int, path string, kpi float64, integrity, saved, trust, badges int, c map[string]int, warning, rest bool) []string {
	out := []string{}
	add := func(ok bool, n string) {
		if ok {
			out = append(out, n)
		}
	}
	add(warning && c["warnings"] >= 3, "A New Beginning")
	add(rest && c["strain"] >= 3, "Time for a Break")
	add(t >= 6 && kpi >= 95 && integrity >= 95 && badges >= 25 && trust >= 80, "Corporate Legend")
	add(t == 7 && kpi >= 85 && integrity >= 90, "The Executive")
	add(path == "Specialist" && c["deal"] >= 15 && trust >= 80, "The Master Negotiator")
	add(path == "Management" && c["team"] >= 5 && c["friends"] >= 5, "The People's Leader")
	add(saved >= 10000000 && kpi >= 85 && integrity >= 90 && c["reliable"] > 0, "The Budget Hero")
	add(integrity >= 95 && c["refused"] > 0 && c["violation"] == 0, "The Honest Employee")
	add(c["healthy"] >= 5 && kpi >= 75 && trust >= 60, "The Balanced Professional")
	add(c["recovered"] > 0 && kpi >= 65, "Corporate Survivor")
	add(len(out) == 0, "Langkah Berikutnya")
	return out
}
