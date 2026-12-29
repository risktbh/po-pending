# Initial audit
The browser used one page for menu and game. Production gzip on disk was 240,940 bytes of initial JS across four files, 8,465 bytes CSS and 337,460 bytes for deferred Phaser. Two background PNGs total 3,823,895 bytes. There was no public landing page, production proxy or CI workflow. Development Compose runs Vite.

The React client projects data into Zustand. Server writes pass through save ownership, a row lock and a version check. The API serves compact bootstrap data but the separate simulation endpoint fetches historical rounds, quotes and markets. Check event, quotation and conversation volume on long campaigns before imposing any limit that could break historical references.

Migrations 1–4 cover core, simulation, careers and office. Existing indexes cover deadline, status, unread mail, chat conversation and pending event time. Budget availability is a generated column. The completion handler ignored the count of matching invoices and commitments. This is the first repair priority. No project AGENTS.md found outside downloaded dependencies. See [matrix](FEATURE_MATRIX.md).
