# Container runbook
Development uses `node setup.mjs` then `docker compose up --build`. The root Dockerfile runs Vite on 5173. Stop with `docker compose down`.

For the release stack prepare a private .env.production from .env.production.example. Use two unrelated random hex secrets. Set ORIGINS to the exact external HTTPS origin without a path. In PowerShell run

```powershell
$env:COMPOSE_FILE = "docker-compose.prod.yml"
docker compose --env-file .env.production config --quiet
docker compose --env-file .env.production up -d --build --wait
docker compose --env-file .env.production ps -a
Invoke-RestMethod http://127.0.0.1:8088/ready
Invoke-RestMethod http://127.0.0.1:8088/api/v1/version
```

PostgreSQL uses a private named volume. The seed job applies pending migrations under the migration library's database lock and seeds reference rows before the API starts. A successful job exits. Nginx binds only to loopback on the host. Expose through an HTTPS edge before browser authentication. Route /healthz to Nginx and /health and /ready to Go. The port by itself is suitable for health and static checks only. Never pass -v to down for a retained deployment.

The candidate was exercised under a separate Compose project. API restart and guest restoration were tested using authorized HTTP requests on loopback with HTTPS origin and Secure cookie checks. Remote TLS and public deployment were not exercised.
