# PostgreSQL evidence
A local PostgreSQL 18 test database held 1,016 messages. The following read was profiled before and after applying migration 000005 in the same test database.

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM chat_messages
WHERE game_save_id=(SELECT id FROM game_saves LIMIT 1) AND NOT is_read;
```

|State|Plan|Observed work|Execution ms|
|---|---|---|---|
|4|Bitmap heap scan using save/id|32 entries, 28 filtered, two heap blocks|0.169|
|5|Index-only scan using chat_unread_by_save|4 entries, zero heap fetches|0.171|

The partial index reduces work for mostly read inboxes. A single cold sample shows no latency improvement. Check write cost and visibility map coverage on staging. No duplicate status, deadline, conversation or event schedule indexes were added. Schema 5 is additive. Its down file drops only the new index.

The bootstrap query returns a player, budget, layout and counters. The list handler infers exact totals from a short page if the page is nonempty or the first page. Full pages and empty later pages retain the count query. Parameterized predicates and ownership scope are unchanged. The simulation aggregate still needs a separate history pagination contract.
