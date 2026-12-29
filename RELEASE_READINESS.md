# PO Pending 1.0.0-rc.1

**BLOCKED for public release.** The guided portfolio tour and supported career path can be demonstrated locally. The requested procurement lifecycle still has missing P1 stages. Do not promote this build on the strength of a demo pass.

## What works

The portfolio loads without the engine or game API. Quick Demo runs a deterministic order in memory. It can restart offline after the production cache is populated. It has no effect on career saves. The server-backed game retains the office, desktop, progression, accounts and three slots. Profile JSON transfers only version, name, avatar and difficulty.

The [feature matrix](docs/audit/FEATURE_MATRIX.md) distinguishes the supported flow from roadmap items. The laptop browser test covered attendance, Dimas, desk, comparison, negotiated quote, approval and commitment, reload, day-four inspection, verified invoice, XP, achievement, daily mission, evaluation and day five. Full acceptance settles the order. The test used local rules. AI fallback was tested with fixtures. No paid provider was required.

## Repairs and verification

- Completion requires exactly one matching invoice and commitment. Integration tests cover inconsistent records, rollback and repeat completion. [Recovery](docs/deployment/BACKUP_AND_RECOVERY.md) verified 27 restored saves. The final synthetic live check covered 69 saves with zero discrepancies.
- Fixed a late desk response and clock jobs queued during session teardown. Two consecutive account journeys passed and another passed against the rebuilt native API. The laptop run used the earlier API build. The subsequent list optimization was covered by database tests and local reads.
- Frontend clean install, lint, typecheck, 40 Vitest cases, coverage and production build passed. Both Playwright release specs passed in preview and Docker. Additional Chrome scripts cover the mock desktop, API, trade, career, office and guided tour. [Test strategy](docs/testing/TEST_STRATEGY.md).
- Go module verification, vet, PostgreSQL integration, race, coverage and build passed. [Statement coverage](docs/testing/TEST_COVERAGE.md) measured 67.9% Go and 6.56% frontend. Browser coverage is separate. The 75% Go goal remains open.
- Both Compose configurations were checked. Local production containers passed migration, health, readiness, API connectivity, guest persistence across restart and static demo checks. The complete authenticated career was exercised natively. External HTTPS was outside this verification.

## Measurements

|Metric|Earlier|Candidate|Interpretation|
|---|---:|---:|---|
|[Initial JS gzip](docs/optimization/FRONTEND_PERFORMANCE.md)|240,940 B|73,113 B|69.7% smaller with a different initial route|
|[Unread count](docs/optimization/DATABASE_OPTIMIZATION.md)|32 index entries|4 entries|Zero heap fetches after migration 5. Single sample 0.169 to 0.171 ms|
|[10 guests p95](docs/testing/LOAD_TEST_REPORT.md)|218.86 ms|108.73 ms|Synthetic reads|
|25 guests p95|1,262.50 ms|167.34 ms|Zero errors in 288 final reads across all levels. Load and cache state differed|

The [Go clock benchmark](docs/optimization/BACKEND_PERFORMANCE.md) used zero allocations at 36.85 ns/op. Short result pages avoid a redundant count. Phaser reached 72 scene updates/s in a short sample. The [stability run](docs/testing/STABILITY_REPORT.md) stayed within 64 actor sheets. Heap rose 2.12 MB and listeners increased by ten over the 360 desktop interactions. Investigate retention and repeat sustained load, including the earlier guest creation failure. [Balance simulations](docs/testing/GAME_BALANCE_REPORT.md) cover 8,000 synthetic campaigns.

## Remaining work and dependencies

1. Implement supplier invitations and replies, independent approval and issuance, receipt and invoice matching, partial transactions, replacements and refunds. Run the required 40-step scenario. Preset quotes and combined actions leave this gate open.
2. Separate the database bootstrap and runtime roles. Verify per-client throttling behind the proxy. Review [security controls](docs/security/SECURITY_OVERVIEW.md) and [production gates](docs/security/PRODUCTION_CHECKLIST.md).
3. Expand coverage, test full endings, physical devices, screen readers and prolonged sessions. Recheck the combined artifact under HTTPS. See [open issues](docs/audit/KNOWN_ISSUES.md).
4. Hosted CI, certificates, staging, off-host backups and external alert routing require operator infrastructure. CI and the local structured log reader are prepared. No remote deployment or live provider certification was performed.

## Run and demonstrate

Follow [local setup](docs/deployment/LOCAL_SETUP.md) or use the development Compose stack. Open /demo for the [four-minute script](docs/portfolio/DEMO_SCRIPT.md) and /play for a career. See the [recording](docs/portfolio/quick-demo.webm) and [interview guide](docs/portfolio/INTERVIEW_GUIDE.md). Before staging follow [Docker](docs/deployment/DOCKER.md), [HTTPS deployment](docs/deployment/PRODUCTION.md), [rollback](docs/deployment/ROLLBACK.md) and the [release checklist](RELEASE_CHECKLIST.md).
