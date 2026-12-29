# Dialogue settings

## Qwen3 for local OfficeChat

This optional feature is independent of the external greeting selector. The Windows portable setup uses localtools/ollama/ollama.exe and localtools/ollama-models. Neither runtime nor model is distributed in the repository. Start the local service from the project root in PowerShell.

```powershell
./scripts/officechat-ollama.ps1
```

Alternatively use an existing local Ollama service and run `ollama pull qwen3:4b`. Check that `http://127.0.0.1:11434/api/tags` lists qwen3:4b. After starting Ollama, run `./scripts/officechat-warmup.ps1` in another PowerShell terminal to load the model before playing. On this Windows machine the first test request took about 191 seconds including loading. Allow the warmup to complete. The model may unload after 20 minutes idle. For the native API, set the following in the same terminal as the existing database and signing configuration, then start Go.

```powershell
$env:OFFICECHAT_OLLAMA = "1"
$env:AI_MODE = "rule_based"
Set-Location backend
go run ./cmd/api
```

New saves use AUTO when the local feature is enabled. For existing saves, choose **Aktifkan Qwen3 lokal** in OfficeChat. That button sets AUTO and disables external greetings. Switch back to RULE_BASED in Settings to turn off local generation. The UI label describes configuration. The API log field source distinguishes ollama, rules and fallback outcomes without recording text. This setup uses host loopback. The Docker API cannot reach a host Ollama service through its own loopback.

The API posts to /api/chat with thinking and streaming disabled and a JSON schema requiring a single balasan field. Incomplete or malformed output is discarded. It supplies a character voice, mood, relationship cue and up to six recent filtered messages from that conversation. The current message and context are visible to the local Ollama process. No OpenAI key is needed. Use a trusted local instance. Inference shares the save transaction, has one slot per API process and a 6.5 s timeout. Long inputs, unavailable NPCs, busy inference, cold starts, filtered responses and failures use local rules. The model may still make mistakes. It only contributes displayed text. The server owns purchase decisions, amounts and rewards.

## Optional external negotiation greetings

The default AI_MODE=rule_based runs locally. For optional assistance set AI_MODE to auto or ai_assisted, AI_PROVIDER to openai, OPENAI_MODEL to a Responses model supporting structured output, and supply OPENAI_API_KEY to the server process. Restart the API. In each save open Settings, choose AUTO or AI_ASSISTED and enable external greetings. Both modes fall back to local dialogue on failure. Never put a secret in a VITE variable. Compose reads .env on the host. Native Go reads process variables.

| Variable | Default | Meaning |
|---|---:|---|
| AI_TIMEOUT_SECONDS | 8 | Shared deadline across attempts, 1–10 s |
| AI_MAX_OUTPUT_TOKENS | 200 | Output cap, 32–500 |
| AI_MAX_CONTEXT_MESSAGES | 8 | Prior decision labels, 0–10 |
| AI_DAILY_REQUEST_LIMIT | 100 | Per account, rolling 24 h |
| AI_SESSION_REQUEST_LIMIT | 30 | Per negotiation |
| AI_GLOBAL_DAILY_LIMIT | 1000 | Across saved usage rows in 24 h |
| AI_ENABLE_USAGE_LOGGING | true | false retains quota rows but omits outcome detail and token totals |

The limit is six assisted rounds per account per minute. One transaction at a time can reserve global capacity. Contention uses local dialogue. Retries on 429 or 5xx wait 200 then 400 ms. Three failed selections open a one-minute circuit per process. Limits count persisted rounds. Retries, rolled-back transactions and deleted games can cause differences from provider billing. Configure provider-side spending controls separately.

Tests use a local TLS mock, injected providers and rule-based Chrome sessions. No paid test traffic is needed.
