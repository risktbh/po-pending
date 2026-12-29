package sim

import (
	"fmt"
	"hash/fnv"
	"math/rand/v2"
	"os"
	"strconv"
)

type RandomSource interface{ Draw(key string, n int) int }
type Seed string

func (s Seed) Draw(key string, n int) int {
	h := fnv.New64a()
	fmt.Fprint(h, s, ":", key)
	return rand.New(rand.NewPCG(h.Sum64(), 42)).IntN(n)
}
func Bound(v int) int { return min(100, max(0, v)) }
func Config(key string, d, lo, hi int) int {
	v, e := strconv.Atoi(os.Getenv(key))
	if e != nil {
		return d
	}
	return min(hi, max(lo, v))
}

type Profile struct {
	Name, Style                                                                                              string
	Friendliness, Patience, Assertiveness, Professionalism, Flexibility, Honesty, Risk, Skill, Rounds, Delay int
}

func Personality(code int) Profile {
	profiles := []Profile{
		{"Friendly", "hangat", 92, 88, 40, 75, 75, 85, 55, 65, 6, 3},
		{"Professional", "formal", 60, 75, 70, 97, 48, 95, 45, 87, 5, 4},
		{"Aggressive", "langsung", 31, 43, 96, 70, 25, 72, 78, 90, 3, 3},
		{"Flexible", "solutif", 84, 92, 47, 80, 92, 82, 65, 70, 6, 4},
		{"Opportunistic", "komersial", 52, 55, 85, 72, 36, 52, 85, 91, 4, 5},
		{"Relationship", "akrab", 90, 90, 55, 82, 70, 89, 43, 75, 6, 3},
		{"Slow", "santai", 73, 70, 45, 66, 62, 83, 30, 65, 4, 14}}
	i := (code + 5) % 7
	if code >= 9 && code <= 23 {
		i = (code - 9) % 7
	} else if code < 9 {
		i = []int{1, 1, 0, 3, 6, 5, 2, 5, 6}[code]
	}
	p := profiles[i]
	p.Rounds = Config("ROUNDS_"+p.Name, p.Rounds, 2, 10)
	return p
}
func MeetingLeft(m int) int {
	if m >= 540 && m < 620 {
		return 620 - m
	}
	if m >= 870 && m < 930 {
		return 930 - m
	}
	return 0
}
func Availability(code, day, m int) string {
	switch {
	case m >= 1020 || m < 480:
		return "OFFLINE"
	case m >= 720 && m < 780:
		return "LUNCH"
	case code == 0 && MeetingLeft(m) > 0:
		return "IN_MEETING"
	case day > 1 && (day+code)%13 == 0:
		return "ON_LEAVE"
	case (m/30+code+day)%9 == 0:
		return "BUSY"
	}
	return "AVAILABLE"
}
func Level(t int) string {
	switch {
	case t < 20:
		return "Hostile"
	case t < 40:
		return "Distant"
	case t < 60:
		return "Neutral"
	case t < 80:
		return "Friendly"
	case t < 95:
		return "Trusted"
	}
	return "Strategic Partner"
}
func Mood(trust, patience int) string {
	switch {
	case patience < 10:
		return "Frustrated"
	case patience < 30:
		return "Impatient"
	case trust < 35 || patience < 45:
		return "Hesitant"
	case trust >= 75:
		return "Friendly"
	case trust >= 55:
		return "Interested"
	}
	return "Neutral"
}
func Categories() []string {
	return []string{"Electronics", "Office supplies", "Industrial equipment", "Raw materials", "Packaging", "Furniture", "Logistics", "Software licenses"}
}
func Category(code int) string {
	return Categories()[[]int{0, 1, 1, 2, 2, 3, 5, 0, 4, 2, 0, 6, 1, 7, 1, 5, 0, 2, 4, 6}[code%20]]
}

type Market struct {
	Index, Change, Demand, Supply int
	Condition                     string
}

func DayMarket(seed RandomSource, day, old int, category string) Market {
	key := category + strconv.Itoa(day)
	d, s := 20+seed.Draw(key+"d", 71), 20+seed.Draw(key+"s", 71)
	c := "STABLE"
	delta := (d-s)*6 + seed.Draw(key, 141) - 70 + (10000-old)/10
	switch {
	case s < 26:
		c = "SHORTAGE"
	case d > 80:
		c = "HIGH_DEMAND"
	case d < 27:
		c = "LOW_DEMAND"
	case s > 80:
		c = "OVERSTOCK"
	case seed.Draw(key+"log", 12) == 0:
		c = "LOGISTICS_DISRUPTION"
		delta += 240
	case seed.Draw(key+"sale", 10) == 0:
		c = "SEASONAL_DISCOUNT"
		delta -= 250
	}
	if day == 1 {
		delta = 0
		c = "STABLE"
	}
	idx := min(Config("MARKET_MAX", 12500, 10500, 13000), max(Config("MARKET_MIN", 8500, 8000, 9500), old+min(500, max(-500, delta))))
	return Market{idx, idx - old, d, s, c}
}
func StressLabel(s int) string {
	if s < 30 {
		return "Calm"
	}
	if s < 60 {
		return "Busy"
	}
	if s < 80 {
		return "Overwhelmed"
	}
	return "Highly stressed"
}
func Stamp(day, m int) int { return (day-1)*540 + m - 480 }
func Recovery() map[string][3]int {
	return map[string][3]int{"coffee": {10, 8, -5}, "lunch": {35, 24, -18}, "short-walk": {15, 10, -10}, "organize-tasks": {10, 4, -7}, "coworker-break": {20, 12, -12}}
}
