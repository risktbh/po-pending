# PO Pending · Phase 6
Inspected README, progress files 1, 2, 4 and 5, frontend, assets, saves, clock, Phase 4 availability and Phase 5 inventory. No separate Phase 3 implementation exists. Use the approved order and existing completion transaction as the delivery boundary. Keep ProcurementOS mounted. Build and inspect the Procurement floor before adding other maps.
6.1–6.5 · Phaser 3.90, original canvas pixel art, eight directions, A* routes, camera and retained desktop. Chrome verified the initial Procurement floor, Dimas, workstation, MailBox and Leave Desk twice. Corrected wall faces and HUD contrast after screenshot review.

## Building and simulation

| Milestone | Implemented | Verification |
| --- | --- | --- |
| 6.6 | Lobby scanner, lift, meeting room and support departments | Chrome arrival and lift flow, Go attendance checks |
| 6.7 | Parking, warehouse, production area, pantry, canteen, lounge and roof | Route tests for every labeled target on six maps, Chrome floor visits |
| 6.8 | Shared availability, scheduled destinations, conversations and follow-up | Dimas and manager dialogs, server rules |
| 6.9 | Daylight, weather, shadows, steam, scanner, proximity animations and synthesized effects | Reviewed wet and cloudy parking views and connected the lobby canopy to the facade |
| 6.10 | Inspection, meetings, food, locker, desk, directory and journal | PostgreSQL office tests, Chrome coffee and PO receipt |
| 6.11 | Existing order completion, wallet, inventory, save lock and daily close | API and account flows, Phase 4 and 5 regressions, reload and next-day checks |
| 6.12 | Touch map, desktop-only option, route guidance, graphics settings and documentation | Chrome tests at 1366 × 768, 390 × 844 and 1280 × 720, [performance notes](docs/PERFORMANCE.md) |

## Reproduction and results

Follow [Play Phase 6](README.md). The browser script creates a Standard intern, checks in, talks to Dimas, enters ProcurementOS, approves PR-1002, drinks coffee and reopens MailBox. It checks the restored floor, both coordinates and facing, taps the map at phone width, then advances to day four, verifies a shipment and visits 3, 4 and R before clocking out. The script skips the optional desktop tutorial. Earlier API tests completed the desktop tutorial separately.

The development server returned to the menu during one run while project configuration was changing. A clean rerun passed. The mock browser regression also passed on retry after a navigation timeout. Earlier API logs contained two internal errors on files and conversations during regression testing. The successful office reruns did not reproduce them. Their cause remains unconfirmed.

Frontend lint, all 31 Vitest tests and the production build passed. The manifest check covers 92 asset families and six floors. The lazy engine chunk triggers a size warning. Two consecutive touch-enabled Chrome runs passed through day four.

Go formatting, vet and build passed. The earlier full Go suite and race detector passed, including the database-backed office tests. Compose configuration passed with temporary environment values. The Linux engine pipe was missing, so startup and container tests remain unverified.

## Remaining work and limits

- Check physical phones, long-session texture memory and low-end GPU frame pacing. Touch emulation only covers a subset of gestures.
- Some staff share silhouettes and furniture variants. Several poses are reserved for future actions. Desktop portraits still use SVG. See the [asset guide](docs/ASSET_GUIDELINES.md).
- Staff crossing floors appear at scheduled destinations. In-person follow-up records contact. Final approval remains in Approval Center.
- Inspection reuses the existing order and invoice transaction. There is no separate Phase 3 inventory ledger. See [world interactions](docs/INTERACTION_SYSTEM.md).
- The server validates connectivity and proximity but does not measure walking speed. Closing a tab between checkpoints can lose recent movement.

## Phase 6.12 follow-up

Bound the actor texture cache across scene restarts. Chrome passed 288 appearance changes over 18 visits to six floors with a peak of 64 actor sheets. See [performance notes](docs/PERFORMANCE.md) for reproduction and measurement limits.
