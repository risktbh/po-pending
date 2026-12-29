# Persistence and API

Migration 000004 adds player_world_states keyed by save, attendance_records keyed by save/day and world_interactions keyed by save/day/receipt. Cascading deletion follows the save. Legacy saves default to desktop-only until explicitly enabled. A missing snapshot starts at the gate. New days reset the map, activity, meeting and attendance while retaining appearance and decorations. Invalid positions fall back to a map spawn. Weather uses the save ID and day as a deterministic seed and is written with the state and attendance.

Prefix routes with /api/v1/saves/{saveId}. Send the owner bearer token, current If-Match version and a new UUID Idempotency-Key for writes. Reuse the same key on a network retry. The existing save lock serializes movement, rewards and personal payments. See the [generated API](../backend/docs/openapi.yaml).

| Request | Usage |
|---|---|
| GET /world | State, people, pending approvals, deliveries, menu and meeting |
| POST /world/checkpoint | Enable with {"Enabled":true}. Send Floor, X, Y, Facing and Track for a settled position |
| POST /world/transition | Include To and a valid position next to the door or lift |
| POST /attendance/clock-in | Stand next to the G scanner |
| POST /pantry/drink | Index into the full office menu |
| POST /canteen/purchase | Use a full menu index starting at 4 |
| POST /world/interactions/box/execute | Order UUID, Qty, SKU and Answer equal to accept or report |
| POST /meetings/{id}/respond | Day number, Order and Answer equal to price, lead or check |
| PUT /desk/layout | Decor array of four strings |
| POST /attendance/clock-out | Scanner or Action equal to accessible |

Actions can carry position with the command. Server checks current floor, connectivity, proximity, schedule and ownership. Idle checkpoints run every seven seconds after movement. Closing a tab before acknowledgment can lose the last few steps. The normal end-day transaction writes a single report. Automatic close at 17.00 also settles attendance.
