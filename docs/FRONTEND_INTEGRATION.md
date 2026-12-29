# Frontend integration

Use VITE_DATA_MODE=api (default) or mock. API mode never falls back to fixtures after a connection error. Configure VITE_API_BASE_URL to the same site on port 8080 with /api/v1. Use either localhost on both sides or 127.0.0.1 on both sides for SameSite cookies.

The account icon opens login, guest and registration options. New Game also offers guest play. Signed-in players can rename, load and delete slots and upgrade a guest. Continue opens the latest save. Settings in a career exposes Profile. A guest who clears the refresh cookie or logs out without upgrading loses access to that guest account.

- client.ts centralizes authorization, single-flight refresh, cache keys, pagination and response checks. A browser lock coordinates refresh across tabs when supported. Local storage contains a boolean session hint, never a bearer or refresh token.
- resources.ts maps UUIDs and fixture codes to the desktop's numeric selections. Catalog data comes from PostgreSQL. Loading a career fetches bootstrap and paginated working sets in parallel. Recent messages and notifications are capped at 100 in the desktop. Older records are available through the paginated API. The app polls communication via Query during clock synchronization.
- sync.ts translates optimistic edits into scoped mutations. The client keeps the existing Zustand game view for compatibility. The query cache contains API responses. No endpoint accepts a complete client game state. Layout, preferences and note edits are debounced. Manual save drains pending changes and requests a checkpoint. Wait for Saved before refreshing. The queue is memory-only. Reloading after a conflict can discard unsynchronized changes.
- Offline demo uses the original versioned local storage repository and deterministic clock. It does not synchronize with the API automatically.

## Optional import

An existing valid po-pending-v1 save or backup prompts after sign-in. Import Progress creates a new career in a free slot. It imports name, difficulty, portrait, supported preferences, notes, tutorial step and initial read markers. It leaves the original local record in place. Current day, transactions, player statistics, request status, money, custom files, calendar edits, window layout and chat history are not imported. Start Fresh dismisses for this account in this browser. Decide Later allows a later prompt. The database enforces one imported save per account while the imported save exists.

## Tests

npm run test:browser starts its own Vite mock instance on port 5190. npm run test:api requires a live frontend at localhost:5173 plus a seeded API. The latter creates disposable users in the connected development database. Never target a live production system. Chrome must be installed for both. Browser contexts are isolated. The account test uses Node 24 TypeScript stripping to generate its local-save fixture.
