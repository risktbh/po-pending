package game

import (
	"testing"
	"time"
)

func BenchmarkClock(b *testing.B) {
	now := time.Unix(100, 0)
	c := Clock{CurrentMinute: 480, GameSpeed: 4}
	b.ReportAllocs()
	for b.Loop() {
		c.CurrentMinute = 480
		c.Resume(now)
		c.Advance(now.Add(time.Second))
	}
}
