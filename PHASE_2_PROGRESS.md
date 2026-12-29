# PO Pending · Phase 2 verification

## Initial assessment and approach

Phase 1 had one browser-local save, positional references between email, chat, vendor and PR arrays, scripted responses and a projected finance ledger. It lacked server identity, persistence and concurrency. The integration keeps that UI and offline repository. In API mode the client projects relational results into the desktop view and submits individual commands with a version and idempotency key. The backend controls balances, elapsed time, event delivery and daily rollover.

## Milestones

- [x] 2.1 · Native Go 1.27.5, Gin, GORM and PostgreSQL 18. Health, readiness and version routes work. Native development uses an independent cluster on 55439.
- [x] 2.2 · Explicit SQL migration, down migration, catalog generator, reusable seeds and atomic career initialization. Verified 41 application tables excluding schema_migrations. Measured 8 departments, 14 employee definitions including 2 group contacts, 15 suppliers, 30 products, 450 price links and 20 request templates. Each new career has 60 demo quotes, 8 sample PO documents, 15 initial emails, 24 conversations, 31 initial messages plus Dimas’s welcome, calendar entries, virtual files and 30 working days of scheduled events.
- [x] 2.3 · Guest, register, login, upgrade, logout, profile, short-lived bearer tokens, rotating refresh families, cookie protections, allowlisted origins and authentication throttling.
- [x] 2.4 · Three slots, version and ownership checks, 35-second clock leases, crossed events, reports and weekend rollover. Verified 30 reports and rejection of day 31.
- [x] 2.5 · Application resources, basic PR transitions, ledger updates, conversations, email, notes, files, notifications, calendars, settings, layout and tutorial.
- [x] 2.6 · React API adapter, explicit mock mode, guest and account menus, import dialog, network status and checkpoints. Original desktop artwork and apps retained.
- [x] 2.7 · Native tests, game documentation, OpenAPI, ERD, collection and Compose configuration.
- [ ] Full container startup. The standalone Compose CLI accepted the configuration. Running up --build could not connect to the Windows docker_engine pipe. No Docker daemon is installed or running here. Container build and automatic Compose startup still need verification on a Docker host.

## Checks performed

| Area | Result |
| --- | --- |
| Go dependencies and build | go mod tidy, go fmt ./..., go vet ./..., go build ./... passed |
| Go unit and isolated integration tests | go test -count=1 ./... and go test -race -count=1 ./... passed using po_test and LLVM-MinGW for cgo |
| Database | Applied, reversed and reapplied in isolated po_test. Repeated seeds retained data. Verified rollback, authorization, cross-save ownership, duplicate mutations and parallel stale clock requests |
| Restart | Created a guest career, restarted the Go API, and restored the same player with the original session |
| Frontend | npm install, lint, strict TypeScript and Vite build passed. 17 Vitest tests passed. Rollup removed unrecognized annotation comments inside Zod |
| Live Chrome | Play as Guest through all 10 tutorial steps, laptop PR, 3 suppliers, chat, new note, checkpoint, reload, Continue, end day, next day passed |
| Accounts | Local import preserved the original and ignored elevated player level. Upgrade, rename, second slot, switching, logout and login passed in Chrome |
| Live utilities | Draft, send, rename, recycle, restore, reminder add/delete, wallpaper, finance opening, calculator keyboard, drag, resize, shortcut movement and slot reset passed |
| Mock browser | Original Phase 1 browser suite exercised all apps, window controls, keyboard input, notes, day rollover, phone touch and responsive bounds |
| API artifacts | Generated 107 operations. Exercised the collection's 17 requests in order through Node against the native server. The Postman GUI was not used |

## Limits before Phase 3

- Native verification does not establish that the container images start. Run the Docker smoke check before treating Compose as release-ready.
- The game retains fixed request and vendor scenarios, illustrative KPI values, scripted dialogue and informational deadline and approval alerts. No advanced workflow, negotiation, inventory, multiplayer or promotion engine.
- The UI retains the Phase 1 optimistic projection alongside the query cache. Recent chat and alerts are capped at 100 for display. API lists support pagination. Save conflicts require a reload and pending in-memory edits can be lost.
- Local import covers selected profile, preference, tutorial, note and email fields. It resets finances, workday, statistics and other application history. See [integration details](docs/FRONTEND_INTEGRATION.md).
- The tests are representative. Physical touch devices, all browser engines, production deployment, large-scale performance, external security review and every individual endpoint permutation remain unverified.

The native foundation is ready for Phase 3 development. Keep demo approval rules separate from future transaction and policy logic.
