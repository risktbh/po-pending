# Rollback
Record application digest, migration version, backup identifier and owner before rollout. Stop new writes at the edge if health checks, reconciliation or save restoration fail. Retain logs and take another archive. Switch to the previous compatible images and static assets. Migration 5 only adds an index. Leave it in place when returning to a compatible v4 client. Do not run automatic down migrations.

For incompatible data, restore a verified archive into a new database, reconcile, compare intervening writes and obtain explicit approval for the cutover. Keep both databases until validation is complete. Test sign-in, slot ownership, an existing order, a checkpoint and a refresh. Confirm active clients can save before accepting the updated service worker.
