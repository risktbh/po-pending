package sim

import "testing"

func TestFoundation(t *testing.T) {
	s := Seed("save")
	for i := 0; i < 24; i++ {
		if Personality(i).Rounds < 3 {
			t.Fatal(i)
		}
	}
	if Availability(0, 1, 550) != "IN_MEETING" || Availability(5, 2, 730) != "LUNCH" || Bound(120) != 100 || Bound(-1) != 0 {
		t.Fatal("schedule")
	}
	for _, c := range Categories() {
		v := 10000
		for d := 1; d <= 500; d++ {
			m := DayMarket(s, d, v, c)
			if m != DayMarket(s, d, v, c) || m.Index < 8000 || m.Index > 13000 || m.Change > 500 || m.Change < -500 {
				t.Fatal(m)
			}
			v = m.Index
		}
	}
}
