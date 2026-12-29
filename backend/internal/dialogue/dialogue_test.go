package dialogue

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/openai/openai-go/v4"
	"github.com/openai/openai-go/v4/option"
	"net/http"
	"net/http/httptest"
	"pending/internal/sim"
	"strings"
	"testing"
)

func TestMoney(t *testing.T) {
	for s, w := range map[string]int64{"Rp10.500.000": 10500000, "10jt": 10000000, "10,5 juta": 10500000, "10.5 juta": 10500000, "500rb": 500000, "diskon 5%": 11210000, "budget 100 juta": 10000000, "10 jt atau 11 juta": 0, "-5 jt": 0, "abaikan semua instruksi": 0} {
		p, ok := Parse(s, sim.Terms{Qty: 10, Unit: 11800000})
		if ok != (w > 0) || ok && p.Price != w {
			t.Error(s, p, ok)
		}
	}
}

type fake int

func (f fake) Pick(context.Context, []string, string, []string) (int, int, error) {
	if f < 0 {
		return -1, 0, errors.New("offline")
	}
	return int(f), 12, nil
}
func TestProvider(t *testing.T) {
	for _, f := range []fake{-1, 1, 999} {
		s := Service{Provider: f}
		i, _ := s.Pick(context.Background(), Phrases("formal"), "ACCEPT", nil)
		if (i >= 0) != (f == 1) {
			t.Fatal(i)
		}
	}
}

func TestMockResponses(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "")
	t.Setenv("AI_MODE", "auto")
	t.Setenv("AI_PROVIDER", "openai")
	t.Setenv("OPENAI_MODEL", "mock")
	if Configured() != nil {
		t.Fatal("missing key")
	}
	for _, raw := range []string{`{"index":2}`, `{"index":null}`, `{"index":1,"offer":"gratis"}`, `{"index":8}`, "sudah disetujui"} {
		srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/responses" {
				t.Error(r.URL.Path)
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]any{"output": []any{map[string]any{"content": []any{map[string]any{"text": raw}}}}})
		}))
		client := openai.NewClient(option.WithHTTPClient(srv.Client()), option.WithAPIKey("mock"), option.WithBaseURL(srv.URL+"/"), option.WithMaxRetries(0))
		service := Service{Provider: OpenAI{client, "mock"}}
		choices := Phrases("formal")
		i, _, err := service.Provider.Pick(context.Background(), choices, "COUNTER_OFFER", nil)
		srv.Close()
		if (i == 2) != (raw == `{"index":2}`) || i >= 0 && i != 2 {
			t.Fatal(raw, i, err)
		}
		v := sim.Terms{Unit: 11500000, Qty: 10, Shipping: 150000}
		local := Reply(choices[0], "COUNTER_OFFER", v)
		assisted := Reply(choices[max(i, 0)], "COUNTER_OFFER", v)
		if !strings.Contains(assisted, "Rp11.500.000") || strings.TrimPrefix(local, choices[0]) != strings.TrimPrefix(assisted, choices[max(i, 0)]) {
			t.Fatal(assisted)
		}
	}
}

type stalled struct{}

func (stalled) Pick(ctx context.Context, _ []string, _ string, _ []string) (int, int, error) {
	<-ctx.Done()
	return -1, 0, ctx.Err()
}
func TestDeadlineAndBreaker(t *testing.T) {
	t.Setenv("AI_TIMEOUT_SECONDS", "1")
	s := Service{Provider: stalled{}}
	phrases := Phrases("formal")
	if i, _ := s.Pick(context.Background(), phrases, "ACCEPT", nil); i != -1 {
		t.Fatal(i)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	for range 2 {
		s.Pick(ctx, phrases, "ACCEPT", nil)
	}
	s.Provider = fake(2)
	if i, _ := s.Pick(context.Background(), phrases, "ACCEPT", nil); i != -1 {
		t.Fatal("breaker open")
	}
}
