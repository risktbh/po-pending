# Career API

Use the [OpenAPI route list](../backend/docs/openapi.yaml). Prefix these paths with `/api/v1/saves/{saveId}`. Authenticate with the owner's bearer token. For writes include `If-Match` with the current decimal save version and a new UUID as `Idempotency-Key`. Retry a lost response with the original key and body. After a conflict reload the current version and prerequisites before issuing a new command.

| Operation | Request |
|---|---|
| Inspect profile, catalogs and recent receipts | GET /career |
| Inspect promotion gates | GET /career/promotion-readiness |
| Inspect KPI evidence and historical snapshots | GET /performance/kpis and GET /performance/reviews |
| Spend points | POST /skills/{id}/unlock with {} |
| Select a path at Senior | POST /career/select-path with {"Path":"Management","Confirm":true} or use Specialist |
| Inspect unlocked tasks | GET /team or GET /specialist/projects |
| Inspect personal receipts | GET /wallet/transactions |
| Buy and display a cosmetic | POST /shop/items/{id}/purchase then POST /inventory/{id}/equip with {} |
| Create a Standard successor in empty slot 2 | POST /career/new-game-plus with {"Slot":2,"Confirm":true} |

Use IDs from the dashboard catalogs. The server validates roles, costs, ownership, prerequisites and period boundaries. During day close the server settles reviews and earned rewards within the same save transaction. Read the dashboard again after a write. At 17.00 shopping, equipment, legacy continuation and New Game Plus remain available. Other career actions require an open day. See [simulation API](PHASE_4_API.md) for procurement actions.
