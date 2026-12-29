package game

import (
	"github.com/stretchr/testify/require"
	"testing"
	"time"
)

func TestClock(t *testing.T) {
	now := time.Unix(1000, 0)
	c := Clock{CurrentMinute: 480, GameSpeed: 1}
	c.Resume(now)
	c.Advance(now.Add(1500 * time.Millisecond))
	require.Equal(t, 481, c.CurrentMinute)
	c.GameSpeed = 4
	c.Advance(now.Add(2 * time.Second))
	require.Equal(t, 483, c.CurrentMinute)
	c.Advance(now.Add(time.Hour))
	require.True(t, c.IsPaused)
	require.Equal(t, 615, c.CurrentMinute)
	c.Advance(now.Add(2 * time.Hour))
	require.Equal(t, 615, c.CurrentMinute)
	c.CurrentMinute = 1019
	c.Resume(now)
	c.Advance(now.Add(3 * time.Second))
	require.Equal(t, 1020, c.CurrentMinute)
	require.True(t, c.IsPaused)
}
func TestWeekends(t *testing.T) {
	require.Equal(t, time.Monday, Date(6).Weekday())
	require.Equal(t, time.Friday, Date(30).Weekday())
}
func TestAmount(t *testing.T) { require.EqualValues(t, 500, Amount(1000, 300, 200)) }
