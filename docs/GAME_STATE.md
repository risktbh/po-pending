# Save protocol

A user owns slots 1 through 3. New saves start at Monday 5 January 2026 at 08:00 Jakarta time. Employees, products, price lists and request templates are shared. Initial communication, notes, documents, quotes, budget, event schedule and per-save relationships are inserted in the same transaction as the save. The eight order samples are clearly marked documents and do not reserve any funds.

Each save starts at version 1. For every save mutation send the current integer version in If-Match. Supply a fresh UUID Idempotency-Key per logical command and reuse it only when retrying that same command. The server serializes writes on the save row. An accepted key returns the current snapshot if retried. A stale new command returns 409. Reload the save to reconcile. Deletion removes the save and its keys. Auth, settings and supplier comparison do not require a save version.

## Time and events

Minutes run from 480 through 1020 at speeds 1, 2 or 4. The server accumulates elapsed nanoseconds scaled by the previous speed, preserves the fractional remainder and advances the anchor. Projection on reads is side-effect-free. A mutation settles elapsed time and all pending occurrences through that minute. The client sends sync every 16 seconds while active. After disconnection a 35-second lease caps elapsed simulation. No timer runs in PostgreSQL. Settlement waits for the next request.

Each scheduled occurrence is unique per save. An event inserts its marker, applies effects and changes status inside the same transaction. The opening inbox and employee chat history are preexisting records. Timed IT and Finance follow-ups have separate messages. Approval, delivery and deadline alerts are informational. They do not autonomously issue orders or approve a request. Calendar reminders are scheduled for workdays within the demo. End Workday skips to 17:00 and processes intervening events. A unique daily report captures counters and budget. Next day resets energy and advances past weekends. Day 30 is terminal.

## Procurement

The review route accepts an empty object to review, or an allowed next status with a catalog vendor code. The server checks the related quotation. Approval moves an integer IDR amount into commitments. Receipt moves that same amount from committed to spent, using the existing PO. Available equals total minus committed minus spent. The finance ledger changes the commitment to a payment. SQL checks prevent negative availability. Invalid transitions roll back the entire operation.

Phase 4 retains the demo status transitions. The server checks expiry and active negotiations before committing the selected effective quote. A revision supersedes an outstanding approval and returns the request to RFQ. See [simulation commands](PHASE_4_API.md).
