// Command simulate runs synthetic workloads without a database or game server.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"math/rand/v2"
	"os"
	"pending/internal/career"
	"pending/internal/sim"
	"strings"
)

type Strategy struct {
	Name                                string
	Throughput, Discount, Timely, Clean int
}

var strategies = []Strategy{{"casual", 48, 5, 71, 94}, {"efficient", 94, 8, 96, 98}, {"negotiator", 85, 11, 88, 97}, {"compliance", 82, 7, 96, 100}, {"aggressive", 93, 12, 75, 80}, {"balanced", 90, 9, 94, 99}, {"savings", 88, 13, 87, 96}, {"relationships", 79, 5, 96, 98}, {"management", 94, 8, 95, 100}, {"specialist", 88, 11, 95, 99}}

type Result struct {
	Strategy, Mode, Difficulty                                                                                          string
	Players, Days, Seed                                                                                                 int
	XP, Level, Points, Orders, Wallet, Salary, Bonus, KPI, Warnings, Achievements, FirstPromotionDay, SpecializationDay float64
	Promoted, Specialized                                                                                               int
	Positions, Endings, Grades                                                                                          map[string]int
}

func main() {
	days := flag.Int("days", 0, "workdays (0 uses mode default)")
	players := flag.Int("players", 200, "players per strategy")
	mode := flag.String("mode", "standard", "quick, standard, endless or legacy")
	difficulty := flag.String("difficulty", "Normal", "Relaxed, Normal or Challenging")
	strategy := flag.String("strategy", "all", "strategy name or all")
	seed := flag.Int("seed", 42, "seed")
	output := flag.String("out", "balance.json", "report path")
	flag.Parse()
	cap := career.Limit(*mode)
	if cap == 0 && *mode != "endless" {
		panic("invalid mode")
	}
	if *days == 0 {
		*days = cap
		if cap == 0 {
			*days = 240
		}
	}
	adjust, ok := map[string]int{"Normal": 0, "Relaxed": 5, "Challenging": -8}[*difficulty]
	if !ok || *days < 1 || *players < 1 || cap > 0 && *days > cap {
		panic("invalid scenario")
	}
	var results []Result
	for _, st := range strategies {
		if *strategy != "all" && *strategy != st.Name {
			continue
		}
		a := Result{Strategy: st.Name, Mode: *mode, Difficulty: *difficulty, Days: *days, Players: *players, Seed: *seed, Positions: map[string]int{}, Endings: map[string]int{}, Grades: map[string]int{}}
		for i := 0; i < *players; i++ {
			rng := rand.New(rand.NewPCG(uint64(*seed), uint64(i)))
			xp := career.Threshold(3, *mode)
			start := xp
			wallet := 1000000
			tier, since, accrued := 1, 1, 0
			c := map[string]int{}
			path := ""
			integrity := 100
			warning := false
			poor := 0
			trust := 62
			var score career.Score
			week, month, late, periodBad, available := 0, 0, 0, 0, 20
			badges := map[int]bool{}
			for day := 1; day <= *days; day++ {
				if day > 1 && *mode != "legacy" {
					available++
					if day%4 == 0 {
						available++
					}
				}
				n := 0
				if rng.IntN(100) < st.Throughput+adjust {
					n++
					if rng.IntN(100) < 24 {
						n++
					}
				}
				n = min(n, available)
				available -= n
				if rng.IntN(100) >= st.Clean {
					periodBad++
					integrity -= 6
					c["violation"]++
				}
				for j := 0; j < n; j++ {
					for _, k := range strings.Fields("review source rfq compare approval po inspection complete") {
						xp += career.XP(k)
						c[k]++
					}
					if rng.IntN(100) < st.Discount*7 {
						xp += career.XP("deal") + career.XP("saving")
						c["deal"]++
					}
					if rng.IntN(100) >= st.Timely {
						late++
					} else {
						c["onTime"]++
					}
					c["saved"] += st.Discount * 30000
					trust = min(100, trust+1)
				}
				if n > 0 {
					xp += career.XP("daily")
				}
				xp += rng.IntN(3) * career.XP("daily")
				week += n
				month += n
				accrued += career.Pay(career.Jobs[tier].Salary, 1)
				if day%5 != 0 {
					continue
				}
				for _, m := range career.Missions(day, false, nil, map[string]int{"complete": week})[3:] {
					if m.Done {
						xp += m.XP
					}
				}
				if week == 0 || periodBad > 1 {
					poor++
				} else {
					poor = 0
				}
				if poor >= 2 && !warning {
					warning = true
					c["warnings"]++
				} else if warning && week >= 2 && periodBad == 0 {
					warning = false
					c["recovered"]++
				}
				if day%20 == 0 || *mode == "quick" {
					c["payday"]++
				}
				for j, b := range career.Badges {
					if !badges[j] && c[b.Key] >= b.Target {
						badges[j] = true
						xp += career.XP("badge")
					}
				}
				punctual := float64(month-late) * 100 / float64(max(1, month))
				ms := []career.Metric{}
				for j, v := range []float64{float64(st.Discount + rng.IntN(5) - 2), punctual, 100 * float64(month) / float64(max(1, month+max(0, available-12))), 98, 98, float64(trust), (200 + punctual) / 3, float64(integrity)} {
					target := 100.
					if j == 0 {
						target = 8
					}
					ms = append(ms, career.Metric{Raw: v, Target: target, Samples: month, Weight: []float64{20, 15, 15, 10, 10, 10, 10, 10}[j]})
				}
				score = career.Evaluate(ms, month, c["saved"], available)
				evidence := week
				if day%20 == 0 || *mode == "quick" {
					evidence = month
					eligible := month >= 2 && !warning && integrity >= 80 && periodBad == 0
					bonus := career.Bonus(accrued, score.Grade, eligible)
					if eligible && integrity == 100 {
						xp += career.XP("clean")
					}
					if eligible && score.Total >= 85 {
						xp += career.XP("excellent")
					}
					wallet += accrued + bonus - career.Pay(1600000, min(day, 20))
					a.Bonus += float64(bonus)
					accrued = 0
				}
				level := career.Level(xp, *mode)
				if career.Ready(career.Checks(tier, level, integrity, c["complete"], day-since+1, career.Points(level)-2, evidence, score.Total, path, !warning && periodBad == 0)) {
					tier++
					since = day + 1
					c["promoted"]++
					if tier == 2 {
						a.Promoted++
						a.FirstPromotionDay += float64(day)
					}
					if tier == 3 {
						a.Specialized++
						a.SpecializationDay += float64(day)
						path = "Management"
						if st.Name == "negotiator" || i%2 == 0 {
							path = "Specialist"
						}
					}
				}
				week = 0
				if day%20 == 0 {
					month = 0
					late = 0
					periodBad = 0
					integrity = sim.Bound(integrity + 5)
				}
			}
			level := career.Level(xp, *mode)
			a.XP += float64(xp - start)
			a.Level += float64(level)
			a.Points += float64(career.Points(level) - 2)
			a.Orders += float64(c["complete"])
			a.Wallet += float64(wallet)
			a.Salary += float64(career.Jobs[tier].Salary)
			a.KPI += max(0, score.Total)
			a.Warnings += float64(c["warnings"])
			a.Achievements += float64(len(badges))
			a.Positions[career.Title(tier, path)]++
			a.Grades[score.Grade]++
			if *days == cap {
				a.Endings[career.Endings(tier, path, score.Total, integrity, c["saved"], trust, len(badges), c, warning, false)[0]]++
			}
		}
		for _, v := range []*float64{&a.XP, &a.Level, &a.Points, &a.Orders, &a.Wallet, &a.Salary, &a.Bonus, &a.KPI, &a.Warnings, &a.Achievements} {
			*v /= float64(*players)
		}
		a.FirstPromotionDay /= float64(max(1, a.Promoted))
		a.SpecializationDay /= float64(max(1, a.Specialized))
		results = append(results, a)
		fmt.Printf("%s %.1f orders level %.1f KPI %.1f promotions %d specialization %d CPO %d\n", st.Name, a.Orders, a.Level, a.KPI, a.Promoted, a.Specialized, a.Positions[career.Jobs[7].Title])
	}
	if len(results) == 0 {
		panic("unknown strategy")
	}
	b, err := json.MarshalIndent(results, "", "  ")
	if err != nil {
		panic(err)
	}
	if err = os.WriteFile(*output, b, 0644); err != nil {
		panic(err)
	}
}
