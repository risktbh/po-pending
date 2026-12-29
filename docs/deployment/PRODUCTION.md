# Deployment options

## Single host
Follow [Docker setup](DOCKER.md). Place the release service behind a TLS edge on the same host, replace the sample origin, and allow only the intended domain. Forward the complete URI to 127.0.0.1:8088. A minimal outer Nginx server inside http is shown below. Provide actual certificates out of band.

```nginx
server {
    listen 443 ssl;
    server_name game.example.invalid;
    ssl_certificate /run/secrets/fullchain.pem;
    ssl_certificate_key /run/secrets/key.pem;
    location / {
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_pass http://127.0.0.1:8088;
    }
}
```

Apply edge rate limits, HTTPS redirect and an access policy before staging. Keep the database inaccessible outside the deployment network. Restrict logs. Use the [checklist](../security/PRODUCTION_CHECKLIST.md) before granting public access.

## Managed services
Build dist with VITE_API_BASE_URL=/api/v1 and VITE_DATA_MODE=api. Host the SPA and proxy /api and readiness paths to an always-available Go service via the same HTTPS origin. Rewrite navigation to index.html only for frontend routes. Do not cache API data. Provide PostgreSQL with persistent storage, certificate verification and backups. Run the seed image once as a release job with a migration role. Use a restricted application role at runtime. Keep LISTEN, APP_ENV=production, ORIGINS, JWT_SECRET and DATABASE_URL in the service environment. Leave AI disabled. The clock uses leases and request-driven catch-up. There is no separate per-player worker.

Stage the exact commit and image digests. Verify routing, cookie renewal, guest, restore, reconciliation and a procurement journey before promotion. CI creates artifacts only. Publishing and production changes require an authorized operator.
