# Before opening access
- Terminate HTTPS at a trusted edge. Keep port 8088 on loopback and verify cookies in the target browser.
- Rotate unique database and JWT credentials outside the repository. Use a separate least-privileged runtime database role before a public rollout. The bundled isolated stack uses its bootstrap role.
- Check per-client limits at the edge. Gin ignores forwarding headers, so clients behind one proxy share its auth bucket.
- Retain backups off host, restrict access and exercise a fresh restore.
- Run dependency checks, verify release digests, verify asset licenses, monitor 5xx and slow requests. No debug endpoint or model key is required.
- Restrict logs and test artifacts. Keep personal saves out of public screenshots and shared caches.
