package dialogue

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/openai/openai-go/v4"
	"github.com/openai/openai-go/v4/option"
	"os"
	"pending/internal/sim"
	"sync"
	"time"
)

type Provider interface {
	Pick(context.Context, []string, string, []string) (int, int, error)
}
type OpenAI struct {
	Client openai.Client
	Model  string
}

func Configured() Provider {
	mode := os.Getenv("AI_MODE")
	if mode != "auto" && mode != "ai_assisted" || os.Getenv("AI_PROVIDER") != "openai" || os.Getenv("OPENAI_API_KEY") == "" || os.Getenv("OPENAI_MODEL") == "" {
		return nil
	}
	return OpenAI{openai.NewClient(option.WithMaxRetries(0), option.WithBaseURL("https://api.openai.com/v1/")), os.Getenv("OPENAI_MODEL")}
}
func (o OpenAI) Pick(ctx context.Context, phrases []string, decision string, history []string) (int, int, error) {
	var res struct {
		Output []struct{ Content []struct{ Text string } }
		Usage  struct {
			Total int `json:"total_tokens"`
		}
	}
	type M = map[string]any
	input, _ := json.Marshal(M{"choices": phrases, "decision": decision, "prior_decisions": history})
	err := o.Client.Post(ctx, "responses", M{"model": o.Model, "store": false, "instructions": "Select a natural Indonesian opening for this fictional procurement reply. Return its zero-based index.", "input": string(input), "max_output_tokens": sim.Config("AI_MAX_OUTPUT_TOKENS", 200, 32, 500), "text": M{"format": M{"type": "json_schema", "name": "opening", "strict": true, "schema": M{"type": "object", "properties": M{"index": M{"type": "integer", "enum": []int{0, 1, 2, 3, 4}}}, "required": []string{"index"}, "additionalProperties": false}}}}, &res)
	if err != nil {
		return -1, 0, err
	}
	for _, o := range res.Output {
		for _, c := range o.Content {
			var m map[string]*int
			if json.Unmarshal([]byte(c.Text), &m) == nil && len(m) == 1 {
				if i := m["index"]; i != nil && *i >= 0 && *i < len(phrases) {
					return *i, res.Usage.Total, nil
				}
			}
		}
	}
	return -1, res.Usage.Total, errors.New("invalid dialogue")
}

type Service struct {
	Provider Provider
	mu       sync.Mutex
	failures int
	until    time.Time
}

func (s *Service) Pick(parent context.Context, phrases []string, d string, h []string) (int, int) {
	s.mu.Lock()
	skip := time.Now().Before(s.until)
	s.mu.Unlock()
	if skip || s.Provider == nil {
		return -1, 0
	}
	ctx, cancel := context.WithTimeout(parent, time.Duration(sim.Config("AI_TIMEOUT_SECONDS", 8, 1, 10))*time.Second)
	defer cancel()
	i, n, e := s.Provider.Pick(ctx, phrases, d, h)
	for delay := 200 * time.Millisecond; delay <= 400*time.Millisecond && ctx.Err() == nil; delay *= 2 {
		var api *openai.Error
		if !errors.As(e, &api) || (api.StatusCode != 429 && api.StatusCode < 500) {
			break
		}
		select {
		case <-ctx.Done():
		case <-time.After(delay):
			i, n, e = s.Provider.Pick(ctx, phrases, d, h)
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if ctx.Err() != nil || e != nil || i < 0 || i >= len(phrases) {
		s.failures++
		if s.failures >= 3 {
			s.until = time.Now().Add(time.Minute)
			s.failures = 0
		}
		return -1, n
	}
	s.failures = 0
	return i, n
}
