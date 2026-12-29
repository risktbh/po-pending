# Dialogue boundary
See [local OfficeChat](AI_CONFIGURATION.md) for optional Qwen3 social replies. The following model restrictions apply to external negotiation greetings.

The Go parser extracts Indonesian money and proposes a typed move. Total budgets subtract freight before integer division. The player reviews and submits separately. The model never parses user instructions or receives them. It selects one of five vetted Indonesian greetings by integer. Reply terms and decisions are rendered in Go. No tools, secrets, supplier economics or player identifiers in the prompt. Fallback selection is seeded per round. See the [Responses structured output guide](https://developers.openai.com/api/docs/guides/structured-outputs) and [official Go SDK](https://github.com/openai/openai-go).

One optional greeting selection per delivered round, with up to two transient retries inside a save transaction. An external outage can delay that write up to the timeout. Never enable this path by default. The mock tests exercise positive, refused and invalid selections. No live calls during QA.
