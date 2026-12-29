# PO Pending relational model

```mermaid
erDiagram
  users ||--o{ refresh_tokens : contains
  users ||--o{ game_settings : contains
  users ||--o{ game_saves : contains
  departments ||--o{ employees : contains
  game_saves ||--o{ players : contains
  departments ||--o{ players : contains
  game_saves ||--o{ desktop_layouts : contains
  game_saves ||--o{ employee_states : contains
  employees ||--o{ employee_states : contains
  game_saves ||--o{ supplier_states : contains
  suppliers ||--o{ supplier_states : contains
  suppliers ||--o{ supplier_products : contains
  products ||--o{ supplier_products : contains
  products ||--o{ request_templates : contains
  employees ||--o{ request_templates : contains
  suppliers ||--o{ request_templates : contains
  game_saves ||--o{ purchase_requests : contains
  employees ||--o{ purchase_requests : contains
  departments ||--o{ purchase_requests : contains
  suppliers ||--o{ purchase_requests : contains
  game_saves ||--o{ purchase_request_items : contains
  purchase_requests ||--o{ purchase_request_items : contains
  products ||--o{ purchase_request_items : contains
  game_saves ||--o{ request_for_quotations : contains
  purchase_requests ||--o{ request_for_quotations : contains
  game_saves ||--o{ quotations : contains
  request_for_quotations ||--o{ quotations : contains
  suppliers ||--o{ quotations : contains
  game_saves ||--o{ quotation_items : contains
  quotations ||--o{ quotation_items : contains
  products ||--o{ quotation_items : contains
  game_saves ||--o{ purchase_orders : contains
  purchase_requests ||--o{ purchase_orders : contains
  quotations ||--o{ purchase_orders : contains
  suppliers ||--o{ purchase_orders : contains
  game_saves ||--o{ purchase_order_items : contains
  purchase_orders ||--o{ purchase_order_items : contains
  products ||--o{ purchase_order_items : contains
  game_saves ||--o{ approvals : contains
  purchase_requests ||--o{ approvals : contains
  purchase_orders ||--o{ approvals : contains
  employees ||--o{ approvals : contains
  game_saves ||--o{ goods_receipts : contains
  purchase_orders ||--o{ goods_receipts : contains
  game_saves ||--o{ emails : contains
  purchase_requests ||--o{ emails : contains
  game_saves ||--o{ email_recipients : contains
  emails ||--o{ email_recipients : contains
  game_saves ||--o{ email_attachments : contains
  emails ||--o{ email_attachments : contains
  game_saves ||--o{ chat_conversations : contains
  game_saves ||--o{ chat_participants : contains
  chat_conversations ||--o{ chat_participants : contains
  employees ||--o{ chat_participants : contains
  suppliers ||--o{ chat_participants : contains
  game_saves ||--o{ chat_messages : contains
  chat_conversations ||--o{ chat_messages : contains
  game_saves ||--o{ budgets : contains
  game_saves ||--o{ budget_transactions : contains
  purchase_orders ||--o{ budget_transactions : contains
  departments ||--o{ budget_transactions : contains
  game_saves ||--o{ calendar_events : contains
  purchase_requests ||--o{ calendar_events : contains
  game_saves ||--o{ reminders : contains
  calendar_events ||--o{ reminders : contains
  game_saves ||--o{ sticky_notes : contains
  game_saves ||--o{ virtual_files : contains
  game_saves ||--o{ notifications : contains
  game_saves ||--o{ game_events : contains
  game_saves ||--o{ triggered_events : contains
  game_events ||--o{ triggered_events : contains
  game_saves ||--o{ daily_reports : contains
  game_saves ||--o{ player_activity_logs : contains
  game_saves ||--o{ mutation_keys : contains
  game_saves ||--|| careers : tracks
  game_saves ||--o{ player_xp_ledger : credits
  players ||--o{ player_xp_ledger : earns
  game_saves ||--o{ personal_transactions : pays
  game_saves ||--o{ performance_reviews : assesses
  game_saves ||--o{ career_records : archives
  request_templates |o--o{ purchase_requests : supplies
```

Per-save tables reference game_saves and use composite foreign keys for mutable parents. Catalog definitions are shared. See the core migration for column types and constraints.

## Career storage in migration 000003

The campaign lives on game_saves. careers holds a JSONB snapshot for the skill graph, counters, assignments, inventory, milestones and role. started_day and last_close delimit payable days. The nonnegative wallet in rupiah is independent of company allocations. Legacy saves start at their first unsettled day. template_code allows repeat orders with distinct request codes.

Within a save, the XP source_event, personal receipt, review (period, day) and record (kind, entity) are unique. A composite player reference prevents crediting another save. Update triggers protect ledger entries, personal transactions and review snapshots. Deleting the save cascades to its career data. New Game Plus copies eligible values to a new slot without sharing rows.

Date indexes support reward and career history queries. Orders, memories and quotation revisions have lookup indexes. The dashboard limits recent reviews to 32, records to 80, personal transactions to 50 and XP entries to 30. Full histories and growing JSON state can become expensive in long Endless campaigns.
