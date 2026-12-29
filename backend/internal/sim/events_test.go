package sim

import "testing"

func TestCatalog(t *testing.T) {
	seen := map[string]bool{}
	for i := 1; i <= 50; i++ {
		e := Template(i, 1, 0)
		if seen[e.Title] || len(e.Choices) < 2 {
			t.Fatal(i)
		}
		seen[e.Title] = true
	}
	for k := range branches {
		for j := 2; j <= 3; j++ {
			if Template(k, j, 0).Body == Template(k, j, 1).Body {
				t.Error(k, j)
			}
		}
	}
}

func TestEventBalance(t *testing.T) {
	if len(branches) != 5 {
		t.Fatal("chain count")
	}
	for _, d := range []string{"Relaxed", "Normal", "Challenging"} {
		for day := 1; day <= 30; day++ {
			for pressure := -2; pressure <= 2; pressure++ {
				n := Slots(Seed("save"), day, d, pressure)
				low := map[string]int{"Relaxed": 1, "Normal": 2, "Challenging": 3}[d]
				if n < low || n > low+1+low/3 || n != Slots(Seed("save"), day, d, pressure) {
					t.Fatal(d, n)
				}
			}
		}
	}
	for code := range branches {
		for i := range Template(code, 1, -1).Choices {
			for j := range Template(code, 2, i).Choices {
				a := Template(code, 3, j).Choices
				if a[0].Result == a[1].Result || a[j].Reputation <= a[1-j].Reputation {
					t.Fatal(code, j)
				}
			}
		}
	}
	for m, w := range map[int]int{539: 0, 540: 80, 619: 1, 620: 0, 870: 60, 930: 0} {
		if MeetingLeft(m) != w {
			t.Fatal(m)
		}
	}
}
