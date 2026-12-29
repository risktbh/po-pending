# Verification strategy
Use an isolated cluster, a database ending in _test for Go integration tests and a separate disposable database for Chrome. Run the seed command against both. Only synthetic accounts belong in these environments.

1. Check map generation and run Vitest, ESLint, TypeScript and Vite.
2. Run Go module verification, vet, tests, coverage, race and build. TestSimulation includes a negotiated revision, mismatched invoice, mismatched ledger and a repeated completion. Both failures must roll back.
3. Run browser scenarios against the local API, then the separate mock and texture programs. See [journeys](E2E_SCENARIOS.md).
4. Verify both Compose configurations, migrations, readiness, API restart and a separate restore. Review screenshots manually. There is no pixel-difference gate or physical-device certification.
