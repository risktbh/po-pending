package game

import "time"

type Clock struct {
	CurrentDay    int
	CurrentMinute int
	GameSpeed     int
	Fraction      int64
	Anchor        time.Time
	LeaseUntil    time.Time
	IsPaused      bool
	Version       int64
}

func (c *Clock) Advance(at time.Time) {
	until := at
	if until.After(c.LeaseUntil) {
		until = c.LeaseUntil
	}
	if !c.IsPaused && until.After(c.Anchor) {
		elapsed := (until.Sub(c.Anchor).Nanoseconds() * int64(c.GameSpeed)) + c.Fraction
		c.CurrentMinute += int(elapsed / int64(time.Second))
		c.Fraction = elapsed % int64(time.Second)
	}
	if !at.Before(c.LeaseUntil) {
		c.IsPaused = true
	}
	if c.CurrentMinute >= 1020 {
		c.CurrentMinute = 1020
		c.IsPaused = true
		c.Fraction = 0
	}
	c.Anchor = at
}
func (c *Clock) Resume(now time.Time) {
	if c.CurrentMinute < 1020 {
		c.IsPaused = false
		c.Anchor = now
		c.LeaseUntil = now.Add(35 * time.Second)
	}
}
func Date(day int) time.Time {
	return time.Date(2026, 1, 5+day-1+2*((day-1)/5), 0, 0, 0, 0, time.FixedZone("Asia/Jakarta", 7*3600))
}
func Amount(total, committed, spent int64) int64 { return total - committed - spent }
