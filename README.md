# PO Pending

**Everyone wants it today. Nobody approved it yesterday.**

Ten laptops. A Rp120 million budget. A Friday deadline. Do you choose the cheapest supplier or pay more for a faster delivery?

PO Pending is a browser game by **Riski Mardianto** set in a Jakarta procurement office. Walk to your desk, open the request, negotiate a better offer and check what actually arrives. The interface combines Indonesian dialogue with English business terms.

**[Play in your browser](https://risktbh.github.io/po-pending/)** · [Download the offline demo](docs/portfolio/PO-Pending-Demo.zip) · [Watch the 79-second walkthrough](docs/portfolio/quick-demo.webm) · [Architecture](docs/ARCHITECTURE.md) · [API](backend/docs/openapi.yaml)

[![The procurement team on the second floor of the Jakarta office](docs/screenshots/05-procurement-office.png)](https://risktbh.github.io/po-pending/)

## Play one order in four minutes

[Open the live demo](https://risktbh.github.io/po-pending/) to start immediately. For offline play, download the ZIP using GitHub's download button, extract it and open **index.html** in Chrome. No account, installation or internet connection is required. Choose **Replay** to start over.

1. Select **Temui Dimas**, then **Meja saya** to open your workstation.
2. Read Budi’s request in MailBox. Compare three quotes by price, quality and delivery.
3. Try Piksel Mandiri and ask for 5% off. The supplier counters with 4%, saving Rp4,726,000 on its original quote.
4. Issue the order and enter **9** at receipt. Payment stays locked until you confirm all **10** laptops.

| Guided demo | Full career |
|---|---|
| One accelerated order and three preset offers | Six floors, twelve desktop apps, career progression and saved games |
| Runs in memory and resets on replay | Go API, PostgreSQL and optional local Qwen3 dialogue |
| [Demo script](docs/portfolio/DEMO_SCRIPT.md) | [Run locally](#quick-start-with-docker) |

To rebuild the demo with Node 24 and test it in Chrome, run

```sh
npm ci
npm run build:demo
npm run test:standalone
```

The build writes **release/demo/index.html**. [GitHub Pages instructions and bilingual portfolio copy](docs/portfolio/GITHUB.md) · [Interview guide](docs/portfolio/INTERVIEW_GUIDE.md) · [Release assessment](RELEASE_READINESS.md)

## Inside the full game

| Compare suppliers | Inspect a delivery |
|---|---|
| ![Supplier comparison](docs/screenshots/08-supplier-comparison.png) | ![Warehouse receipt](docs/screenshots/11-warehouse-inspection.png) |
| **Negotiate a quotation** | **Review the budget** |
| ![Supplier negotiation](docs/screenshots/09-negotiation.png) | ![Finance ledger](docs/screenshots/12-finance.png) |

## Engineering overview

![PO Pending architecture. React and Phaser share the browser. Nginx routes REST requests to the Go API, which manages PostgreSQL, negotiation rules and optional dialogue.](docs/architecture.svg)

In career mode, Nginx serves the React desktop and forwards API calls to Go. Phaser handles movement in the browser. The standalone demo runs entirely in the browser.

Each career owns its clock, orders, conversations and progress. PostgreSQL row locks, expected versions and idempotency keys protect updates. Unique reward sources prevent repeat grants. The server checks a matching unverified invoice and committed ledger row before recording payment. The available budget is a generated column. A separate receipt history tracks the personal wallet.

The request state machine goes from review through RFQ, approval and completion. The comparison weights price 40%, quality 30%, historical delivery 20% and rating 10%. Approval creates the order. A full receipt settles it. Supplier outreach, partial invoicing and separate refund workflows remain open. The Go dialogue provider interface isolates optional greetings from commercial terms.

A Phaser scene class owns rendering and camera behavior. A* uses a binary heap as its priority queue. React receives interactions and arrival events. Career skill prerequisites form a dependency graph. See [trade-offs](docs/portfolio/TECHNICAL_DECISIONS.md), [engineering challenges](docs/portfolio/ENGINEERING_CHALLENGES.md), [database](docs/ERD.md), [asset credits](docs/ASSET_MANIFEST.md) and [open issues](docs/audit/KNOWN_ISSUES.md).

## Profile transfer

Open Account, expand a slot with **View details** and choose **Export profile**. Use **Import profile** when creating a career. Only the name, avatar and difficulty transfer in a versioned JSON document. Progress, money, rewards and credentials stay with the original account. See [backup and restore](docs/deployment/BACKUP_AND_RECOVERY.md) for full database recovery.

## Candidate checks

Run `npm run typecheck`, `npm run test:coverage` and `npm run build`. After building, `npx playwright test` uses a local preview. With native services running use `npm run test:demo` and `npm run test:golden`. Read [test evidence](docs/testing/TEST_COVERAGE.md), [performance](docs/optimization/FRONTEND_PERFORMANCE.md), [production setup](docs/deployment/DOCKER.md) and [rollback](docs/deployment/ROLLBACK.md).

## Career mode

A browser procurement game set at PT Sinar Karya Nusantara. Start as junior procurement staff in Jakarta. Dimas walks you through your first purchase request in Indonesian. The original pixel-art desktop has 12 apps, floating windows, supplier comparisons, a 30-workday clock and a local demo. Phase 2 adds server-backed guests and registered accounts with three careers each.

## Explore the office

Start PostgreSQL, the API and Vite using the instructions below. Apply migrations through 000005 with the seed command. Choose **New Game → Play as Guest**, enter a name and enable **Jelajahi kantor**. Existing careers can opt in from **Settings → Accessibility**. The offline mock uses desktop mode.

1. From the car park, open **Peta → Masuk gedung**, enter G and choose **Absensi → Absen masuk**.
2. Take the lift to 2. Talk to Dimas, select **Meja saya** and open ProcurementOS. Use **Leave Desk** to return to the floor. Try the coffee machine or visit the locker.
3. Approve PR-1002 in Approval Center. Leave the order active until its ETA. After clock-in that day, visit **Inspeksi kiriman** on G, scan the SKU and enter the ordered quantity to verify receipt and invoice.
4. Use **Jurnal** for objectives. Clock out at the scanner or choose **Opsi → Absen pulang**. Use **Opsi → Desktop saja** to leave exploration.

Move with WASD, arrows, the touch stick or a click. Hold Shift or double-click to run. Use E or Space to interact, M for the map and J for the journal.

Run `npm run test:phase6` with Chrome, Vite on localhost port 5173 and the development API on port 8080. The test creates a guest career. See [Phase 6 verification](PHASE_6_PROGRESS.md), [controls and engine](docs/GAME_ENGINE.md), [world actions](docs/INTERACTION_SYSTEM.md), [save API](docs/WORLD_PERSISTENCE.md), [asset workflow](docs/ASSET_GUIDELINES.md) and [performance](docs/PERFORMANCE.md).

## Progress through a career

Use API mode and apply migrations through 000005 via the seed command below. Choose **Quick** for a five-day trial, **Standard** for 120 workdays or **Endless** for an open career. Junior starts at level 3. Choose Intern for level 1. Imported saves and earlier API clients keep the 30-day Legacy calendar.

Click your level to open **My Career**. Complete PR-1001 and PR-1002, then check Missions, Skills and Reviews. Two completed orders give the review enough evidence for award consideration. End the fifth day to see the weekly review. Quick also settles pay on day five. Open My Wallet and OfficeMart to buy and equip a desk item. Standard settles salary every 20 workdays. At Senior choose Management or Specialist. Keep one of your three slots free to start New Game Plus after the final report.

Run `npm run test:phase5` against both local services. See [verification](PHASE_5_PROGRESS.md), [career API](docs/CAREER_API.md), [career calendar](docs/CAREER_PROGRESSION.md), [KPI rules](docs/KPI_ENGINE.md) and [simulation results](docs/PROGRESSION_BALANCING.md).

## Run negotiation and event scenarios

Use API mode with migrations through 000005 applied. Existing saves initialize their simulation on the first clock write. The standalone browser mock retains the Phase 1 tutorial. The API runs on local rules by default and needs no AI key.

After the tutorial open **Events → Story scenarios**. The clock continues while the panel is open. Disabled stories require the conditions shown or have already run today.

| Story | How to play |
|---|---|
| Harga Sudah Mentok, Pak | Open PR-1001 in ProcureERP, negotiate Q-0-1, type “Rp11 juta per unit”, review and send. Wait for the counter, accept and inspect R1. |
| Besok Harus Sudah Ada | Keep PR-1010 open. Consider an express revision with Rp250.000 extra freight before approval. |
| Titipan Supplier | Start a negotiation, then open Events before closing the deal. Watch integrity and delayed consequences. |
| Pak Bambang Lagi Meeting | Keep a pending approval due within two days. Try PR-1002 at 09.00 on day one. Request extension or delegate to Maya. |
| Budget Dipotong 20 Persen | Check Finance, decide priorities and allow 25 working minutes between follow-ups. The target preserves committed funds. |

Open SupplierHub for market indices and contact profiles. Use Events to recover energy and Settings to disable adaptive difficulty or manage optional AI. Run `npm run test:phase4` with the local development API and frontend on ports 8080 and 5173.

## Quick start with Docker

Install Docker Engine with Compose and Node.js 24. In the repository root run

```sh
node setup.mjs
docker compose up --build
```

Open [the game](http://localhost:5173). The setup script creates an ignored .env with random local secrets only if the file is absent. If you copied .env.example manually, supply random URL-safe POSTGRES_PASSWORD and JWT_SECRET values. Keep them stable across restarts. The database volume persists on shutdown. Use `docker compose down` to stop. Do not remove the volume unless you intend to delete the database.

Compose exposes PostgreSQL on 5432, API on 8080 and Vite on 5173. Stop any conflicting services first or adjust the host mapping. If changing the API host or port, update VITE_API_BASE_URL and ORIGINS. Keep the frontend and API on the same hostname for cookies. The Compose migration runner applies SQL and seeds on first startup and is safe to rerun.

## Native development

Use Node 24, Go 1.27.5 or newer and PostgreSQL 18. Create empty po_game and po_test databases using your local database administrator. The API uses environment variables directly. It does not read a backend dotenv file automatically. See [backend settings](backend/.env.example).

In a PowerShell terminal with Go and PostgreSQL on PATH, set DATABASE_URL to your URL with URL-encoded credentials, then run

```powershell
$env:DATABASE_URL = 'postgres://po:REPLACE_ME@127.0.0.1:5432/po_game?sslmode=disable'
$env:TEST_DATABASE_URL = $env:DATABASE_URL.Replace('/po_game?', '/po_test?')
$env:JWT_SECRET = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
Set-Location backend
go mod download
go run ./cmd/seed
go run ./cmd/api
```

Use a secret manager or a persistent local environment for JWT_SECRET. The example generates an ephemeral key for this PowerShell session. For the frontend, open a second terminal in the project root.

```powershell
npm.cmd ci
$env:VITE_DATA_MODE = 'api'
$env:VITE_API_BASE_URL = 'http://localhost:8080/api/v1'
npm.cmd run dev
```

The API defaults to loopback. Check [health](http://localhost:8080/health), [database readiness](http://localhost:8080/ready) and [version](http://localhost:8080/api/v1/version).

### Current Windows workspace

The development setup used a separate ignored localtools directory and an isolated PostgreSQL cluster on port 55439. This does not change your installed database. On this machine only, if the native processes have stopped, restart from the root with PowerShell 7 and the installed PostgreSQL 18 tools.

```powershell
. ./localtools/env.ps1
pg_ctl -D localtools/pg status
# Run the following start command only if that cluster is stopped.
pg_ctl -D localtools/pg -o "-p 55439 -h 127.0.0.1" -l localtools/pg.log start
Set-Location backend
go run ./cmd/seed
go run ./cmd/api
```

Keep localtools private. It includes the local cluster, development credentials and portable compilers. It is not required on another machine. The normal Docker and native setup instructions above do not depend on it.

### Explicit offline demo

Install the frontend dependencies, set `$env:VITE_DATA_MODE = 'mock'` and run `npm.cmd run dev` in PowerShell. On Unix use `VITE_DATA_MODE=mock npm run dev`. Restart Vite after changing mode. Connection failures in API mode show a retry dialog and do not switch to the offline save.

## Controls

- Choose New Game → Play as Guest, enter a name, pick an avatar and choose a difficulty. A different request costs 1, 3 or 5 energy once per day. Energy resets on the next working day.
- Open the account icon on the title screen to register, upgrade a guest, manage slots or sign in. Continue restores the latest career. Upgrade before logging out of a guest account.
- Double-click an icon, select it and press Enter, or tap on a phone. Right-click the wallpaper for desktop actions. Drag shortcuts into free cells with a mouse.
- Drag title bars and edges. Double-click a title bar to maximize or restore. Taskbar buttons minimize or restore. Click the narrow button on the right to show the desktop.
- Use the HUD to pause or change speed. Ctrl + S saves, F1 opens help and Escape closes dialogs. Wait for Saved before exiting. The ProcurementOS menu ends the day early or returns to the title screen.
- Open Budi’s laptop request in MailBox. Follow PR-1001 into ProcureERP, compare vendors in SupplierHub and talk to Pak Bambang in OfficeChat. Approval commits funds. Completion records payment.
- Use Calendar, Finance, Analytics and Calculator for deadlines, budgets, KPI examples and purchasing costs. My Files and Recycle Bin manage virtual documents. Notes supports pinned checklists. Settings includes wallpaper, sound, accessibility, profile editing and tutorial replay.

## Commands

| Make | PowerShell equivalent from root |
| --- | --- |
| make setup | node setup.mjs |
| make dev | docker compose up --build |
| make up | docker compose up --build -d |
| make down | docker compose down |
| make build | docker compose build |
| make migrate-up | docker compose run --rm migrate ./seed up |
| make migrate-down | docker compose run --rm migrate ./seed down |
| make seed | docker compose run --rm migrate ./seed |
| make logs | docker compose logs -f |
| make test | npm.cmd run test followed by go test ./... in backend |
| make test-integration | go test -count=1 -run Integration ./... in backend |
| make lint | npm.cmd run lint followed by go vet ./... in backend |

The down command reverses one migration. Reversing the initial schema destroys data. Use it only on a disposable database. For tests, set TEST_DATABASE_URL to a database whose name ends with _test, then from backend initialize it with

```powershell
$live = $env:DATABASE_URL
try {
  $env:DATABASE_URL = $env:TEST_DATABASE_URL
  go run ./cmd/seed
} finally { $env:DATABASE_URL = $live }
go fmt ./...
go vet ./...
go test -count=1 ./...
go test -race ./...
go build ./...
```

Race detection requires cgo and a compatible native compiler. Without TEST_DATABASE_URL the integration suite skips. Use `npm run build` for strict TypeScript and the production bundle. Run `npm run test:browser` for the mock desktop suite or `npm run test:api` against a running local development stack. The browser tests require Chrome. They create test accounts on the target API. Use a development database only.

## Implementation and documentation

The frontend uses React, TypeScript, Vite, Tailwind, Zustand, Immer, TanStack Query, Axios, Zod, Framer Motion, react-rnd and Lucide. Fontsource serves local fonts. The API uses Go, Gin, GORM, PostgreSQL, golang-migrate, bcrypt, JWT, validator, UUID and slog. External greeting selection is optional and can incur provider fees.

- [Phase 4 verification](PHASE_4_PROGRESS.md) and [API examples](docs/PHASE_4_API.md)
- [Negotiation](docs/NEGOTIATION_ENGINE.md), [dialogue architecture](docs/AI_ARCHITECTURE.md) and [configuration](docs/AI_CONFIGURATION.md)
- [NPC profiles](docs/NPC_PERSONALITIES.md), [memory](docs/NPC_MEMORY.md) and [relationships](docs/RELATIONSHIP_SYSTEM.md)
- [Events](docs/RANDOM_EVENT_ENGINE.md), [chains](docs/EVENT_CHAINS.md), [markets](docs/MARKET_SIMULATION.md) and [ethics](docs/ETHICS_SYSTEM.md)
- [Adaptive difficulty](docs/ADAPTIVE_DIFFICULTY.md) and [balancing](docs/GAME_BALANCING.md)
- [Architecture and production considerations](docs/ARCHITECTURE.md)
- [Relational model](docs/ERD.md)
- [Clock, state and financial rules](docs/GAME_STATE.md)
- [Client integration and Phase 1 import limits](docs/FRONTEND_INTEGRATION.md)
- [OpenAPI specification](backend/docs/openapi.yaml) and [Postman workflow](backend/docs/po-pending.postman_collection.json)
- [Phase 2 status](PHASE_2_PROGRESS.md) and [original Phase 1 checklist](PHASE_1_PROGRESS.md)

The OpenAPI document uses JSON syntax, valid YAML 1.2. Regenerate it and the collection from backend with `node docs.mjs`. In Postman run the collection in order against a fresh local guest. Keep generated collection variables private.

This workspace uses Phase 2 demo requests and approval controls. A complete Phase 3 workflow was absent. RFQs and offers are seeded, receipt and invoice verification share the Completed transition, and some events model recommendations through messages and player stats. OfficeMart inventory covers personal cosmetics. Warehouse inventory is outside this build. Browser form drafts, calculator history and unfinished in-memory commands are temporary. See the status file for verification limits.
