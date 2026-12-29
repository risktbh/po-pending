package career

import (
	"pending/internal/sim"
	"testing"
)

func TestRules(t *testing.T) {
	for _, mode := range []string{"standard", "endless", "legacy", "quick"} {
		for n := 2; n <= 50; n++ {
			v := Threshold(n, mode)
			if Level(v, mode) != n || Level(v-1, mode) != n-1 {
				t.Fatal(n)
			}
		}
	}
	if Points(50) != 59 || Level(10000000, "standard") != 50 {
		t.Fatal("levels")
	}
	for v, g := range map[float64]string{49.99: "E", 50: "D", 64.99: "D", 65: "C", 74.99: "C", 75: "B", 84.99: "B", 85: "A", 94.99: "A", 95: "S", 100: "S"} {
		if Grade(v) != g {
			t.Fatal(v)
		}
	}
	if Ready(Checks(1, 6, 79, 5, 10, 1, 5, 100, "", true)) || !Ready(Checks(1, 6, 80, 5, 10, 1, 5, 75, "", true)) {
		t.Fatal("promotion")
	}
	if Pay(5500000, 10)+Pay(7000000, 10) != 6250000 || Bonus(5500000, "A", true) != 1100000 || Bonus(5500000, "A", false) != 0 {
		t.Fatal("pay")
	}
	if Evaluate(nil, 0, 0, 0).Grade != "N/A" || Evaluate([]Metric{{Raw: 4, Target: 8, Weight: 20, Samples: 1}, {Weight: 10}}, 1, 0, 0).Total != 50 {
		t.Fatal("missing")
	}
	if Ranking(sim.Seed("a"), 5, Rank{Name: "X", Score: 100})[0].Name != "X" {
		t.Fatal("rank")
	}
	if Endings(7, "Specialist", 97, 99, 0, 95, 30, map[string]int{}, false, false)[0] != "Corporate Legend" {
		t.Fatal("ending")
	}
}

func TestCatalog(t *testing.T) {
	if !Valid(Skills) || Valid([]Skill{{ID: "a", Requires: "b"}}) || Valid([]Skill{{ID: "a", Requires: "b"}, {ID: "b", Requires: "a"}}) {
		t.Fatal("DAG")
	}
	if len(Badges) != 51 || len(Items) < 25 || len(Skills) != 25 {
		t.Fatal("catalog")
	}
	m := Missions(5, false, map[string]int{"work": 1}, map[string]int{"complete": 3})
	if !m[0].Done || !m[4].Done || m[5].Done {
		t.Fatal("missions")
	}
}
