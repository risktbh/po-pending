# Backup and restore
Set PGHOST, PGPORT, PGDATABASE and PGUSER and use a private PostgreSQL password file. Run `./scripts/backup.ps1 -RetentionDays 30` from PowerShell. The script writes a custom archive, lists its contents and flags old archives for operator review. It never deletes an archive. Encrypt dumps, restrict access and replicate off host.

An equivalent native command is `pg_dump -Fc --no-owner -f career.dump`. Inspect with `pg_restore --list career.dump`. For a restore drill set PGHOST to 127.0.0.1 and run `./scripts/restore-test.ps1 -Archive ./backups/FILE.dump`. It creates a new randomly named test database and restores with a single transaction. Verify schema version and counts. Set DATABASE_URL to that restored database and run `go run ./cmd/reconcile` from backend. A nonzero discrepancy count requires a manual investigation. Keep the original database unchanged.

Local drill restored 27 synthetic saves with migration 5 clean and zero reconciliation discrepancies. A separate live check at a later time examined 69 synthetic saves with zero discrepancies. These counts refer to different snapshots.

