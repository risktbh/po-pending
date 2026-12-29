# Release risks

## Open
- P1 • The full procurement journey requires supplier invitations and replies, separate approval and issuance, independent matching, partial payments, replacements and refunds. Seeded quotes and a single full receipt cover a smaller journey. A completed order can be evaluated.
- P1 • The isolated deployment uses a bootstrap database account and the proxy shares one application auth bucket across clients. Provision a restricted role, enforce per-client edge limits and verify HTTPS sessions before public use.
- P2 • At 25 concurrent synthetic guests p95 varied from 1,262.50 ms to 167.34 ms across two builds. A prior guest setup returned HTTP 500 under local contention. Collect traces under controlled load.
- P2 • Simulation history grows. Abrupt tab termination can lose movement since the last checkpoint. Heap and listener counts grew during the mock desktop run. Profile a longer session.
- P2 • Physical devices, screen readers, all career endings, remote CI and target hosting remain unverified. Coverage falls short of the desired level.
- P3 • Actor silhouettes repeat. Deferred Phaser exceeds the default Vite chunk warning threshold.

## Resolved in this candidate
- Invoice and commitment mutations now require matching rows. Inconsistent completion rolls back.
- Slot switching no longer schedules a clock change behind session teardown. Two consecutive profile and login journeys passed.
- The delayed desk close no longer closes the following interaction. The native order journey passed through day five.
- Docker was available for local stack tests. See [deployment](../deployment/DOCKER.md).

