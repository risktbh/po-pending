package sim

import "errors"

type Terms struct {
	Unit, Shipping                         int64
	Qty, Lead, Net, Warranty, MOQ          int
	Accessories, Installation, Replacement bool
}

func (v Terms) Total() int64 { return v.Unit*int64(v.Qty) + v.Shipping }

type Proposal struct {
	Strategy       string
	Price, Freight int64
	Quantity       int
	Justification  string
}
type Context struct {
	Profile                                                 Profile
	Current, Original                                       Terms
	Round, Limit, Trust, Patience, Market, Pressure, Stress int
	Reserve                                                 int64
	Repeat, Competitor                                      bool
}
type Response struct {
	Terms                                   Terms
	Decision                                string
	Delta, Patience, Delay, Energy, Minutes int
}
type PricingStrategy interface {
	Floor(Terms, Profile, int) int64
}
type NegotiationStrategy interface {
	Decide(Context, Proposal) (Response, error)
}
type Engine struct{ Random RandomSource }

func (Engine) Floor(v Terms, p Profile, market int) int64 {
	// A fictional cost model. Never infer a cost from player input.
	cost := v.Unit * int64(7800+p.Skill*3) / 10000
	margin := cost * int64(500+p.Assertiveness*2) / 10000
	extra := v.Unit * int64(max(0, market-10000)/3+max(0, 4-v.Lead)*55) / 10000
	return min(v.Unit, max(int64(1), cost+margin+extra))
}

type Action struct {
	Key, Label                       string
	Minutes, Energy, Patience, Boost int
}

func Actions() []Action {
	return []Action{
		{"discount", "Ask Discount", 3, 2, 9, 0}, {"price", "Make Offer", 4, 3, 12, 0}, {"bulk", "Bulk Purchase", 6, 4, 10, 8}, {"partnership", "Long-Term Partnership", 6, 3, 8, 6}, {"competitor", "Competitor Comparison", 7, 4, 15, 10}, {"payment", "Payment Terms", 5, 3, 9, 5}, {"shipping", "Free Shipping", 4, 2, 8, 3}, {"warranty", "Better Warranty", 4, 2, 10, 0}, {"delivery", "Faster Delivery", 6, 4, 14, -5}, {"final", "Final Offer", 5, 3, 20, 10}, {"moq", "Lower MOQ", 4, 2, 8, 0}, {"accessories", "Free accessories", 4, 2, 10, 0}, {"installation", "Installation", 5, 3, 12, 0}, {"replacement", "Replacement policy", 5, 3, 10, 0}}
}
func (c Context) Available() []Action {
	var out []Action
	v := c.Current
	for _, a := range Actions() {
		if a.Key == "competitor" && !c.Competitor || a.Key == "bulk" && v.Qty < 5 || a.Key == "payment" && v.Net <= 14 || a.Key == "delivery" && v.Lead <= 1 || a.Key == "warranty" && v.Warranty >= 24 || a.Key == "shipping" && v.Shipping == 0 || a.Key == "moq" && v.MOQ <= 1 || a.Key == "accessories" && v.Accessories || a.Key == "replacement" && v.Replacement || a.Key == "installation" && v.Installation || a.Key == "partnership" && c.Trust < 40 {
			continue
		}
		if c.Stress >= 30 {
			a.Energy++
		}
		if c.Stress >= 60 {
			a.Minutes += 3
		}
		if c.Stress >= 80 {
			a.Minutes += 3
		}
		out = append(out, a)
	}
	return out
}
func (e Engine) Decide(c Context, p Proposal) (Response, error) {
	v := c.Current
	var a Action
	for _, opt := range c.Available() {
		if opt.Key == p.Strategy {
			a = opt
		}
	}
	bad := errors.New("invalid proposal")
	if p.Freight < 0 || p.Freight > 0 && (a.Key != "shipping" || p.Freight >= v.Shipping) || p.Price > 0 && a.Key != "price" && a.Key != "final" && a.Key != "competitor" && a.Key != "bulk" {
		return Response{}, bad
	}
	if a.Key == "" || c.Round >= c.Limit || v.Unit < c.Reserve || p.Quantity != 0 && p.Quantity != v.Qty || p.Price < 0 || p.Price > v.Unit || len(p.Justification) > 500 {
		return Response{}, bad
	}
	social := 2
	penalty := a.Patience
	if c.Repeat || p.Price > 0 && p.Price < c.Reserve*9/10 {
		social = -3
		penalty += 19
	}
	delay := max(2, c.Profile.Delay+(65-c.Trust)/15+c.Pressure)
	out := Response{v, "COUNTER_OFFER", social, Bound(c.Patience - penalty), delay, a.Energy, a.Minutes}
	final := c.Round+1 >= c.Limit || out.Patience < 12 || a.Key == "final"
	if c.Repeat {
		out.Decision = "REJECT"
		if final {
			out.Decision = "END_NEGOTIATION"
		}
		return out, nil
	}
	power := (30*c.Profile.Flexibility+25*c.Trust+20*min(100, v.Qty*4)+15*(c.Round+1)*100/c.Limit+10*c.Patience)/100 + a.Boost - c.Pressure*4 - (c.Market-10000)/150 - max(0, 3-v.Lead)*5 + e.Random.Draw(a.Key, 5) - 2
	if c.Profile.Name == "Relationship" {
		power += (c.Trust - 50) / 3
	}
	if c.Profile.Name == "Opportunistic" && c.Market > 10000 {
		power -= 10
	}
	if c.Profile.Name == "Professional" && a.Key == "partnership" && p.Justification == "" && !final {
		out.Decision = "REQUEST_JUSTIFICATION"
		return out, nil
	}
	switch a.Key {
	case "delivery", "replacement", "installation", "accessories", "warranty", "shipping", "moq":
		if power < 32 {
			out.Decision = "REJECT"
			if final {
				out.Decision = "END_NEGOTIATION"
			}
			return out, nil
		}
		switch a.Key {
		case "delivery":
			v.Lead--
		case "replacement":
			v.Replacement = true
		case "installation":
			v.Installation = true
		case "accessories":
			v.Accessories = true
		case "warranty":
			v.Warranty += 6
		case "shipping":
			v.Shipping = p.Freight
		case "moq":
			v.MOQ = 1
		}
		out.Decision = "ACCEPT"
	default:
		if (a.Key == "price" || a.Key == "final") && p.Price <= 0 {
			return Response{}, bad
		}
		if a.Key == "payment" {
			v.Net = 14
		}
		room := v.Unit - c.Reserve
		step := min(room, max(int64(1), room*int64(max(10, min(85, power*2/3)))/100))
		if p.Price > 0 && p.Price >= v.Unit-step {
			v.Unit = p.Price
			out.Decision = "ACCEPT"
		} else if room == 0 {
			if v.Warranty < 24 {
				v.Warranty += 6
				out.Decision = "OFFER_ALTERNATIVE_TERMS"
			} else {
				out.Decision = "END_NEGOTIATION"
			}
		} else {
			v.Unit -= step
		}
	}
	if final && out.Decision != "ACCEPT" && out.Decision != "END_NEGOTIATION" {
		out.Decision = "FINAL_OFFER"
	}
	out.Terms = v
	return out, nil
}
