# Phase 7 • 1.0.0-rc.1

7.1 • Inspected root, frontend and API sources, tests, schemas 1–4, local setup, phase notes, architecture, assets and build. See [audit](docs/audit/SYSTEM_AUDIT.md). No Git metadata in this copy, so a clean working tree cannot be established. Preserve Phase 6 edits and use separate databases.

7.2 • Required exact invoice and ledger matches. Tested rollback and duplicate completion. Fixed delayed desk closure and clock writes during slot teardown. Two consecutive profile round trips passed.

7.3 • Split portfolio, demo, play and engine loading. Initial gzip JavaScript moved from 240,940 to 73,113 bytes. Simplified desk refreshes and added a build budget. See [frontend](docs/optimization/FRONTEND_PERFORMANCE.md).

7.4 • Checked camera and actor lifecycle across 54 floor visits, 324 appearance changes and 30 sleep cycles. Peak 64 actor sheets. The final rooftop sample measured 72 scene updates/s. See [runtime limits](docs/optimization/GAME_PERFORMANCE.md).

7.5 • Added migration 5 and short-page count inference. Measured zero heap fetches for the indexed unread query. See [PostgreSQL](docs/optimization/DATABASE_OPTIMIZATION.md) and [load](docs/testing/LOAD_TEST_REPORT.md).

7.6 • Reviewed token, cookie and ownership controls. Added production origin safeguards, structured logs, graceful shutdown and a read-only reconciliation command. Restored 27 synthetic saves without discrepancies. [Security gates](docs/security/PRODUCTION_CHECKLIST.md) remain open.

7.7 • Ran frontend, Go integration, race, Playwright, career, mock desktop and renderer tests. 40 Vitest tests passed. Go statement coverage reached 67.9%. Simulated 8,000 campaigns. [Coverage](docs/testing/TEST_COVERAGE.md) and [balance](docs/testing/GAME_BALANCE_REPORT.md).

7.8 • Added supplier scoring, slot details, validated profile transfer and a frame-rate based graphics suggestion. Exercised ten landing widths. Physical devices remain outstanding.

7.9 • Added the portfolio, guided demo, offline restart, 17 screenshots, a short recording and interview materials. Chrome verified API isolation. [Demo](docs/portfolio/DEMO_SCRIPT.md).

7.10 • Exercised isolated PostgreSQL, migration, Go and Nginx containers. Confirmed guest persistence after API restart, rebuilt the frontend and repeated both browser specs. No public deployment.

7.11 • Prepared GitHub Actions and a private log summary tool. Hosted workflow results, external alert routing and retention remain unverified.

7.12 • The supported laptop journey reached day five after the queue repair. Published local [checklist](RELEASE_CHECKLIST.md) and [decision](RELEASE_READINESS.md). BLOCKED for the complete release. The missing procurement stages and operational gates remain explicit.

Final retest • Rebuilt the native API. The 25-guest p95 measured 167.34 ms, all 288 reads succeeded, account switching passed again and 69 synthetic saves reconciled without discrepancies.

## OfficeChat follow-up

Added conversation-scoped follow-ups, local social responses, PR and PO status lookups, ambiguity handling and supplier order filtering. The native UI retries deferred inbox refreshes after the save queue drains. Moved the desktop tutorial away from Send. The desktop mock has simpler replies. See [conversation scope](docs/NPC_MEMORY.md).

Go tests with the isolated PostgreSQL database passed. The Chrome journey covered a meal question, laptop approval, a reported 4% discount, a missing revision and delivery timing in one conversation. Frontend checks passed with 42 tests, lint and production build. Earlier coverage and Docker results predate this change.
