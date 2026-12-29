# Architecture

See the [release topology](deployment/PRODUCTION.md) for the Nginx, Go and PostgreSQL stack. src/main.tsx loads the public page, isolated tour or authenticated client. The service worker caches static files only. The local collector reads sanitized request summaries from stdin. The following describes the development architecture.

PO Pending uses a React client and one Go API process. PostgreSQL is the only persistence dependency. There are no workers per player.

## Deployment

The root Dockerfile builds a Vite development container. The backend Dockerfile builds two binaries in a Go stage and copies them to a non-root Alpine runtime. PostgreSQL 18 stores data in a named volume. The migrate container waits for PostgreSQL, runs golang-migrate and seeds shared definitions. API readiness gates Vite. Local ports bind to loopback. The native API defaults to 127.0.0.1:8080.

## Request path

1. cmd/api reads runtime configuration and injects GORM, the JWT signing key, CORS origins and a time source into the router.
2. internal/server/http.go handles origin checks, auth throttling, size limits, timeouts, error normalization and transaction boundaries. auth.go issues short access tokens and rotates a separate opaque refresh cookie. The cookie path is /api/v1/auth. Refresh and logout require X-PO-CSRF set to 1. Access tokens stay in memory. The session family is checked on protected requests.
3. saves.go authorizes the owning user before routing save operations. Mutations lock the save, check revision and apply elapsed server time. The service methods in time.go, procurement.go, communications.go and mutate.go use a transaction-bound Repo. Internal faults unwind the transaction before Gin emits a sanitized response.
4. repository.go provides GORM-backed query, execution and decoding helpers. Explicit SQL handles composite foreign keys, batch initialization, projections and transaction locks. Application-specific queries live next to the corresponding rules in the server package. The separate game package holds pure clock and budget logic.
5. The React adapter uses Axios, Zod and TanStack Query. Existing desktop components operate on an optimistic view. The client only sends scoped changes. A failed command blocks subsequent writes until retry or reload.

## Database

See [ERD](ERD.md) and [migration](../backend/migrations/000001_core.up.sql). Catalog codes are stable. Mutable UUIDs are unique to a career. Shared catalog seeds use conflict-safe inserts. The snapshot generator reads the original TypeScript fixtures on Node 24. From backend run `node catalog.mjs` to regenerate the embedded catalog after deliberate fixture changes. Existing definitions are preserved on re-seed. Use a new migration for corrections.

## Production work

Run behind HTTPS with APP_ENV=production, restricted ORIGINS, explicit TLS database configuration, a dedicated database role and managed secrets. Set up backup restoration tests, token cleanup and monitoring. The development Vite server and example Compose network are intended for local use. Rate limits are local to one API process. The API has received a [short loopback load test](testing/LOAD_TEST_REPORT.md). Independent production review is pending.
