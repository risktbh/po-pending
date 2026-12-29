package sim

import "testing"

func TestConcessions(t *testing.T) {
	e := Engine{Seed("x")}
	for i := 9; i < 16; i++ {
		v := Terms{Unit: 11800000, Qty: 10, Shipping: 150000, Lead: 3, Net: 30, Warranty: 12}
		p := Personality(i)
		c := Context{Profile: p, Current: v, Original: v, Limit: p.Rounds, Patience: p.Patience, Trust: 65, Market: 10000, Reserve: e.Floor(v, p, 10000)}
		if c.Reserve <= 0 || c.Reserve > v.Unit {
			t.Fatal(c)
		}
		for _, x := range []Proposal{{Strategy: "price", Quantity: 20, Price: 10}, {Strategy: "price", Price: -2}, {Strategy: "competitor"}} {
			if _, err := e.Decide(c, x); err == nil {
				t.Fatal(x)
			}
		}
		for c.Round = 0; c.Round < c.Limit; c.Round++ {
			o, err := e.Decide(c, Proposal{Strategy: "price", Price: 1})
			if err != nil || o.Terms.Unit < c.Reserve || o.Terms.Unit > c.Current.Unit || o.Patience > c.Patience {
				t.Fatal(o)
			}
			c.Current = o.Terms
			c.Patience = o.Patience
		}
		if _, err := e.Decide(c, Proposal{Strategy: "discount"}); err == nil {
			t.Fatal("limit")
		}
		c.Round = 0
		c.Repeat = true
		o, _ := e.Decide(c, Proposal{Strategy: "price", Price: 1})
		if o.Terms != c.Current {
			t.Fatal("repeat")
		}
		c.Repeat = false
		c.Trust = 99
		c.Patience = 95
		free, _ := e.Decide(c, Proposal{Strategy: "shipping"})
		if free.Terms.Total() != c.Current.Total()-150000 {
			t.Fatal(free)
		}
	}
}
