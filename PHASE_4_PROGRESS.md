# Phase 4

Inspected Phase 1 and 2 source, README, progress, core SQL, scheduler, procurement, chat, mail and tests. No Phase 3 branch of the workflow is present in the workspace. Reuse Phase 2 demo approval, PO and ledger with immutable revision links. Add bounded shipment, invoice and quote prerequisites only. Browser-only mock remains the legacy demo. Phase 4 runs on the local Go server without network AI.

4.1 · Applied migration 2 to po_test. Verified schedule, profiles and seeded bounded markets.
4.2–4.5 · Bargaining, parser, rule provider, optional SDK and revision integration. Go suite passed. Added PostgreSQL regression for a Professional laptop counter, withheld decisions, duplicate acceptance and unchanged original.

4.6 · Verified 50 distinct templates and five three-stage chains. Added meeting deadlines, quote eligibility checks and branch-specific outcomes. Fixed an equal reputation reward caught by TestEventBalance. Go simulation unit tests passed.
4.7 · PostgreSQL TestSimulation passed with integrity loss, delayed effects, coffee cooldown, overnight recovery, eight daily indices, preserved paid totals and adaptive opt-out. A budget target uses one fifth of free funds without a debit.
4.8 · Added server eligibility to Story scenarios, live PO and budget context, chain progress, trust history, energy checks and meeting feedback. Chrome verified counteroffer, ERP revision, approvals, delivery choice, NPC trust, reconciled budget, save and reload without provider requests.

4.9 · The five story entry points use the original PRs. PostgreSQL exercises the laptop, personal gift, urgent express delivery, meeting delegation and the complete budget chain. Browser coverage includes the laptop and delivery. Manual stories share automatic eligibility but have separate quotas.

4.10 · Native QA for release 0.4.0

- Go formatting, vet, build, uncached unit and PostgreSQL tests, and race detection passed using local Go and Clang. Tests include two simultaneous submissions with the same key, delayed responses, quota fallback, cross-save and cross-user isolation, event expiry, market rollover and ledger reconciliation.
- Mock TLS Responses API tested valid, null, extraneous commercial text and invalid selections. Timeout, cancellation and circuit tests passed. No live AI requests. Assistance selects a vetted greeting only. Go renders commercial terms.
- ESLint, 17 Vitest tests and the production TypeScript/Vite build passed. Vitest now scopes discovery to src to avoid the portable SDK cache.
- Chrome ran the legacy mock suite, viewport and touch emulation, API account and save regressions, and the Phase 4 flow. The final rule-based flow verified a negotiated PO, delivery decision, trust delta, budget reconciliation, zero AI requests and restoration after reload.
- Generated OpenAPI and Postman files with backend/docs.mjs. Compose config passed. Compose startup could not connect to Docker Desktop's Linux engine. Native PostgreSQL, API and Vite were used instead.

Coverage limits include full Phase 3 procurement, separate invoice and inspection screens, all branch combinations in a real browser, a 30-day playthrough, physical mobile hardware, live provider billing and container startup. Some event outcomes are correspondence, trust, time and stress changes rather than inventory operations. See README and docs/PHASE_4_API.md.
