# Simulation API

Prefix paths with /api/v1/saves/{saveId}. Use a bearer token. Send If-Match with the latest decimal save version and Idempotency-Key with a fresh UUID on each mutation. Reuse that key only to replay the same command. A successful mutation returns bootstrap including the next version. Refresh GET /simulation for effective quotes, sessions, visible rounds, NPCs, market, stories, budget and events. Synchronize POST /clock/sync while playing to deliver replies and process due effects.

1. POST /negotiations with {"quotation_id":"<quote UUID>","target":11000000}. Find the session in GET /negotiations.
2. GET /negotiations/{id}/available-actions. POST /negotiations/{id}/message with {"Message":"Rp11 juta per unit"} or /preview with {"Strategy":"price","Price":11000000}. These previews do not write or require version headers.
3. Confirm the returned proposal via POST /negotiations/{id}/offer. Read /history after the scheduled reply. POST /accept, /reject, /withdraw or /end under that session. POST /quotations/{id}/renew for expired offers.
4. GET /events/active or /events/history. POST /events/story with {"Code":17} using an available code from simulation.stories. POST /events/{id}/resolve with {"Choice":0} for the first option. GET /event-chains/{id} returns all stages.
5. GET /relationships/history, /npcs/{id}/availability, /market/overview or /market/categories/{id}/history. POST /player/actions/coffee, /lunch, /short-walk, /organize-tasks or /coworker-break under player/actions.
6. PATCH /ai/preferences with {"Mode":"RULE_BASED","External":false,"Adaptive":true,"Frequency":"Normal"}. Inspect GET /ai/status and /ai/usage.

409 indicates a version conflict, missing prerequisite or locked decision. Refresh before retrying a changed proposal. 422 indicates input needing clarification. Access outside the save returns 404. The aggregate endpoint targets a 30-day single-player run and includes historical series. Use individual reads for focused clients. See the generated [OpenAPI paths](../backend/docs/openapi.yaml).
