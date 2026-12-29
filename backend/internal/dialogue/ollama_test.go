package dialogue

import (
	"context"
	"encoding/json"
	"github.com/stretchr/testify/require"
	"io"
	"net/http"
	"strings"
	"testing"
)

type localTransport func(*http.Request) (*http.Response, error)

func (f localTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestLocalChat(t *testing.T) {
	t.Setenv("OFFICECHAT_OLLAMA", "0")
	require.Nil(t, ConfiguredChat())
	t.Setenv("OFFICECHAT_OLLAMA", "1")
	local := ConfiguredChat()
	npc := Chat{Code: 5, Availability: "AVAILABLE", History: []Turn{{"Boleh cerita.", false}, {"Boleh curhat?", true}, {"PR-1001", false}}}
	answer := "Capek ya? Cerita aja, gue dengerin."
	calls := 0
	local.client.Transport = localTransport(func(req *http.Request) (*http.Response, error) {
		calls++
		require.Equal(t, "http://127.0.0.1:11434/api/chat", req.URL.String())
		var body map[string]any
		require.NoError(t, json.NewDecoder(req.Body).Decode(&body))
		require.Equal(t, false, body["think"])
		require.Equal(t, false, body["stream"])
		require.Equal(t, LocalModel, body["model"])
		data, _ := json.Marshal(body["messages"])
		require.Contains(t, string(data), "Dimas")
		require.Contains(t, string(data), "Boleh curhat?")
		require.NotContains(t, string(data), "PR-1001")
		require.NotNil(t, body["format"])
		encoded, _ := json.Marshal(map[string]string{"balasan": answer})
		out, _ := json.Marshal(map[string]any{"message": line{"assistant", string(encoded)}, "done": true})
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(string(out)))}, nil
	})
	run := func(msg, want, source string) {
		t.Helper()
		got, src := local.Respond(context.Background(), npc, msg, "cadangan")
		require.Equal(t, want, got)
		require.Equal(t, source, src)
	}
	run("Gue capek.", answer, "ollama")
	run("PR-1001 sudah approved?", "cadangan", "rules")
	run("Bisa nego harga?", "cadangan", "rules")
	require.Equal(t, 1, calls)
	answer = "Sudah disetujui!"
	run("Gue capek.", "cadangan", "filtered")
	answer = "Boleh cerita."
	run("Gue capek.", "cadangan", "repeat")
	local.slot <- struct{}{}
	run("Halo", "cadangan", "busy")
	<-local.slot
	local.client.Transport = localTransport(func(*http.Request) (*http.Response, error) { return nil, context.DeadlineExceeded })
	run("Halo", "cadangan", "unavailable")
	npc.Availability = "IN_MEETING"
	run("Halo", "cadangan", "rules")
}
