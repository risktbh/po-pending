# Feature verification
Paths refer to src or backend/internal. Results include Phase 7 retests. See the release report for current runs.

|Expected feature|Actual implementation|Status|Severity|Source|Coverage and result|Correction|
|---|---|---|---|---|---|---|
|Desktop apps, tutorial and local recovery|Window manager, local backup|IMPLEMENTED_AND_VERIFIED|P3|game/windows.ts, services/storage.ts|Phase 1 Chrome pass|Repeat on phones|
|Guest, login, rotation, upgrade, slots|JWT family and ownership|IMPLEMENTED_AND_VERIFIED|P1|server/auth.go, saves.go|Phase 2 integration pass|Retest on HTTPS|
|One clock, reports and scheduling|Server lease and version|IMPLEMENTED_AND_VERIFIED|P1|server/time.go|Integration pass|Check long idle sessions|
|Request creation and sourcing|Templates and three seeded offers|PARTIALLY_IMPLEMENTED|P1|server/init.sql|Phase 4 Chrome|Add supplier invitations|
|Weighted selection|Price, quality, delivery and rating|IMPLEMENTED_AND_VERIFIED|P2|features/ERP.tsx|Unit and laptop journey|Review weights with players|
|Negotiation and stale approval|Go revision changes PR back to RFQ|IMPLEMENTED_AND_VERIFIED|P1|server/negotiation.go|TestSimulation pass|Keep replay checks|
|Approval and PO|Combined action with manager availability|PARTIALLY_IMPLEMENTED|P1|server/procurement.go|API flow|Separate approver roles|
|Warehouse inspection|Full quantity and SKU|IMPLEMENTED_AND_VERIFIED|P1|server/office.go|Office flow pass|Support partial receipt|
|Invoice and ledger|Full payment with row and amount checks|IMPLEMENTED_AND_VERIFIED|P1|server/procurement.go|Rollback tests and day four inspection|Keep reconciliation gate|
|Partial payment, refunds, replacements|No separate lifecycle|MISSING|P1|server/procurement.go|None|Add explicit states|
|AI fallback and NPC memory|Local rules, optional greeting|IMPLEMENTED_AND_VERIFIED|P2|dialogue, server/world.go|Mock TLS and simulation pass|Keep external calls opt-in|
|XP, skills, wallet, missions, pay|Profile and unique receipts|IMPLEMENTED_AND_VERIFIED|P1|server/progression.go|Phase 5 database pass|Reconcile wallet|
|All endings|Successor slots and simulated outcomes|IMPLEMENTED_NOT_VERIFIED|P2|server/performance.go|Quick path only in Chrome|Play entire campaigns|
|World navigation, desk and cosmetics|Six floors and retained DOM|IMPLEMENTED_AND_VERIFIED|P2|world/engine.ts, Office.tsx|Phase 6 pass|Device testing|
|Container release|Local production stack|IMPLEMENTED_AND_VERIFIED|P1|docker-compose.prod.yml|Health, restart and demo|Stage under HTTPS|
|PO evaluation|Completed order evaluation|IMPLEMENTED_AND_VERIFIED|P2|server/career_api.go|Golden journey through day five|Independent supplier reviews remain open|
|Portfolio and Quick Demo|Isolated guided tour|IMPLEMENTED_AND_VERIFIED|P2|src, e2e|Chrome, offline restart and API isolation|Test physical devices|
|Profile portability|Strict versioned cosmetic and difficulty data|IMPLEMENTED_AND_VERIFIED|P2|game/profile.ts|Unit and two account journeys|Keep financial data server-side|

