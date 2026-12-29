create table users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  email text unique,
  password_hash text,
  is_guest boolean not null default true,
  is_active boolean default true,
  last_login_at timestamptz default now(),check(is_guest or (email is not null and password_hash is not null)),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table refresh_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  token_hash text unique not null,
  token_family_id uuid not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table game_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,unique(user_id),
  wallpaper text default 'Jakarta',
  sound_enabled boolean default true,
  sound_volume int default 30 check(sound_volume between 0 and 100),
  ui_scale int default 100,
  reduced_motion boolean default false,
  text_size int default 14,
  default_game_speed int default 1,
  dnd boolean default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table game_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  slot_number int not null check(slot_number between 1 and 3),unique(user_id,slot_number),
  save_name text not null,
  difficulty text not null check(difficulty in ('Relaxed','Normal','Challenging')),
  current_day int default 1 check(current_day between 1 and 30),
  "current_date" date default '2026-01-05',
  current_minute int default 480 check(current_minute between 480 and 1020),
  game_speed int default 1 check(game_speed in (1,2,4)),
  is_paused boolean default true,
  anchor timestamptz default now(),
  lease_until timestamptz default now(),
  fraction bigint default 0,
  game_status text default 'active',
  tutorial_step int default 0 check(tutorial_step between 0 and 11),
  tutorial_completed boolean default false,
  version bigint default 1,
  last_saved_at timestamptz default now(),
  imported boolean default false,
  creation_key uuid,unique(user_id,creation_key),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table departments (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table employees (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references departments,
  employee_code int unique not null,
  name text,
  position text,
  email text,
  avatar_id int,
  personality text,
  communication_style text,
  opening text,
  online boolean,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table players (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),unique(game_save_id),
  employee_id text,
  name text not null,
  avatar_id int check(avatar_id between 0 and 7),
  department_id uuid references departments,
  position text default 'Junior Procurement Staff',
  level int default 1,
  experience int default 0,
  salary bigint default 5500000,
  energy int default 100,
  reputation int default 50,
  integrity int default 100,
  work_life_balance int default 100,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table desktop_layouts (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),unique(game_save_id),
  icon_positions jsonb default '{}',
  window_layout jsonb default '[]',
  pinned_applications jsonb default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table employee_states (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  employee_id uuid references employees,
  relationship_score int default 50,
  availability boolean,
  last_interaction_day int,unique(game_save_id,employee_id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  supplier_code int unique not null,
  company_name text,
  category text,
  location text,
  email text,
  phone text,
  contact_person text,
  personality text,
  rating numeric(3,2),
  quality_score int,
  delivery_score int,
  price_score int,
  payment_terms text,
  logo_id int,
  opening text,
  reply text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table supplier_states (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  supplier_id uuid references suppliers,
  relationship_score int,
  is_favorite boolean default false,
  is_active boolean default true,
  total_orders int default 0,
  successful_orders int default 0,unique(game_save_id,supplier_id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table products (
  id uuid primary key default gen_random_uuid(),
  product_code int unique,
  name text,
  category text,
  description text,
  unit text,
  reference_price bigint check(reference_price>=0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table supplier_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references suppliers,
  product_id uuid references products,
  unit_price bigint,
  minimum_order int default 1,
  lead_time_days int default 3,
  available_stock int default 1000,unique(supplier_id,product_id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table request_templates (
  id uuid primary key default gen_random_uuid(),
  code int unique,
  product_id uuid references products,
  requester_id uuid references employees,
  qty int,
  priority text,
  status text,
  budget bigint,
  deadline int,
  subject text,
  body text,
  vendor int references suppliers(supplier_code),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table purchase_requests (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  pr_number text not null,unique(game_save_id,pr_number),
  code int,unique(game_save_id,code),
  requester_id uuid references employees,
  department_id uuid references departments,
  title text,
  description text,
  priority text,
  estimated_budget bigint,
  request_day int,
  deadline_day int,
  status text,
  vendor int references suppliers(supplier_code),
  history text[],
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table purchase_request_items (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  product_id uuid references products,
  quantity int check(quantity>0),
  estimated_unit_price bigint,
  specification text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table request_for_quotations (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  rfq_number text,unique(game_save_id,rfq_number),
  status text,
  issued_day int,
  deadline_day int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table quotations (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  rfq_id uuid,
  foreign key(game_save_id,rfq_id) references request_for_quotations(game_save_id,id) on delete cascade,
  supplier_id uuid references suppliers,
  quotation_number text,unique(game_save_id,quotation_number),
  subtotal bigint,
  discount_amount bigint default 0,
  tax_amount bigint default 0,
  shipping_cost bigint default 0,
  total_amount bigint,
  lead_time_days int,
  validity_day int,
  status text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table quotation_items (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  quotation_id uuid,
  foreign key(game_save_id,quotation_id) references quotations(game_save_id,id) on delete cascade,
  product_id uuid references products,
  quantity int,
  unit_price bigint,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  po_number text,unique(game_save_id,po_number),
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  quotation_id uuid,
  foreign key(game_save_id,quotation_id) references quotations(game_save_id,id) on delete cascade,
  supplier_id uuid references suppliers,
  total_amount bigint,
  status text,
  order_day int,
  expected_delivery_day int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_order_id uuid,
  foreign key(game_save_id,purchase_order_id) references purchase_orders(game_save_id,id) on delete cascade,
  product_id uuid references products,
  quantity int,
  unit_price bigint,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table approvals (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  purchase_order_id uuid,
  foreign key(game_save_id,purchase_order_id) references purchase_orders(game_save_id,id) on delete cascade,
  approver_id uuid references employees,
  status text,
  remarks text,
  submitted_day int,
  reviewed_day int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table goods_receipts (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_order_id uuid,
  foreign key(game_save_id,purchase_order_id) references purchase_orders(game_save_id,id) on delete cascade,
  receipt_number text,unique(game_save_id,receipt_number),
  received_day int,
  inspection_status text,
  notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table emails (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  code bigint not null,unique(game_save_id,code),
  sender text,
  recipient text,
  subject text,
  body text,
  folder text,
  is_read boolean default false,
  is_starred boolean default false,
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  parent_id uuid,
  foreign key(game_save_id,parent_id) references emails(game_save_id,id) on delete cascade,
  day int,
  minute int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table email_recipients (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  email_id uuid,
  foreign key(game_save_id,email_id) references emails(game_save_id,id) on delete cascade,
  address text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table email_attachments (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  email_id uuid,
  foreign key(game_save_id,email_id) references emails(game_save_id,id) on delete cascade,
  name text,
  metadata jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table chat_conversations (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  code int,unique(game_save_id,code),
  name text,
  is_group boolean default false,
  reply text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table chat_participants (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  conversation_id uuid,
  foreign key(game_save_id,conversation_id) references chat_conversations(game_save_id,id) on delete cascade,
  employee_id uuid references employees,
  supplier_id uuid references suppliers,check(num_nonnulls(employee_id,supplier_id)=1),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  conversation_id uuid,
  foreign key(game_save_id,conversation_id) references chat_conversations(game_save_id,id) on delete cascade,
  body text,
  mine boolean,
  is_read boolean default false,
  day int,
  minute int,
  sequence bigserial,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table budgets (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),unique(game_save_id),
  total_budget bigint not null default 150000000,
  committed_amount bigint not null default 0,
  spent_amount bigint not null default 0,
  available_budget bigint generated always as (total_budget-committed_amount-spent_amount) stored,check(committed_amount>=0 and spent_amount>=0 and total_budget>=committed_amount+spent_amount),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table budget_transactions (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  purchase_order_id uuid,
  foreign key(game_save_id,purchase_order_id) references purchase_orders(game_save_id,id) on delete cascade,
  department_id uuid references departments,
  transaction_type text,
  amount bigint check(amount>=0),
  description text,
  transaction_day int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table calendar_events (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  day date,
  label text,
  at_time text,
  purchase_request_id uuid,
  foreign key(game_save_id,purchase_request_id) references purchase_requests(game_save_id,id) on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table reminders (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  event_id uuid,
  foreign key(game_save_id,event_id) references calendar_events(game_save_id,id) on delete cascade,
  minute int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table sticky_notes (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  code bigint,unique(game_save_id,code),
  body text,
  color text,
  x int,
  y int,
  pinned boolean,
  checklist boolean,
  done jsonb default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table virtual_files (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  folder text,
  name text,
  content text,
  deleted boolean default false,
  parent_id uuid,
  foreign key(game_save_id,parent_id) references virtual_files(game_save_id,id) on delete cascade,
  metadata jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  kind text,
  body text,
  app text,
  day int,
  minute int,
  is_read boolean default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table game_events (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  event_type text,
  scheduled_day int,
  scheduled_minute int,
  payload jsonb,
  processed_at timestamptz,
  status text default 'pending',
  occurrence text,unique(game_save_id,occurrence),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table triggered_events (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  occurrence text,unique(game_save_id,occurrence),
  foreign key(game_save_id,occurrence) references game_events(game_save_id,occurrence) on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table daily_reports (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  day int,unique(game_save_id,day),
  emails_read int,
  messages_sent int,
  requests_reviewed int,
  energy int,
  remaining_budget bigint,
  pending_tasks int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table player_activity_logs (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  day int,
  minute int,
  action text,
  detail text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table mutation_keys (
  id uuid primary key default gen_random_uuid(),
  game_save_id uuid not null references game_saves on delete cascade,unique(game_save_id,id),
  request_key uuid,unique(game_save_id,request_key),
  version bigint,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index imported_once on game_saves(user_id) where imported;
create index on refresh_tokens(user_id,token_family_id);
create index on chat_messages(conversation_id,created_at);
create index on emails(game_save_id,is_read);
create index on notifications(game_save_id,is_read);
create index on purchase_requests(game_save_id,status);
create index on purchase_requests(game_save_id,priority);
create index on purchase_requests(game_save_id,deadline_day);
create index on game_events(game_save_id,scheduled_day,scheduled_minute) where processed_at is null;
create index on player_activity_logs(game_save_id,day);

