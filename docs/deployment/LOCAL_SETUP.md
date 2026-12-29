# Local setup
Use Node 24, Go 1.27.5 and PostgreSQL 18. From the root run `npm ci`. Create a database and a separate test database ending in _test. Configure DATABASE_URL, TEST_DATABASE_URL, ORIGINS and a persistent random JWT_SECRET of at least 32 bytes using backend/.env.example as a reference. Export variables in the shell. From backend run `go run ./cmd/seed` then `go run ./cmd/api`. From a second terminal run `npm run dev`. Open http://localhost:5173, /play for the menu or /demo for the isolated tour.

Use the same hostname on both ports. Run migrations against the test database before Go tests. Leave AI_MODE=rule_based. A separate desktop-only mock is available with VITE_DATA_MODE=mock. Never connect load tests to the ordinary game database.
