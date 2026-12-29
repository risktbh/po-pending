create table simulation_states (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 unique(game_save_id),
 stress int default 10 check(stress between 0 and 100),
 pressure int default 0,
 adaptive boolean default true,
 frequency text default 'Normal',
 mode text default 'RULE_BASED',
 external_ai boolean default false,
 last_day int default 0,
 generated int default 0,
 recovery_until int default 0,
 savings_target bigint default 0,
 audit int default 0,
 delegated_day int default 0
);
create table npc_states (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 code int,unique(game_save_id,code),
 name text,
 archetype text,
 trust int check(trust between 0 and 100),
 respect int default 50 check(respect between 0 and 100),
 cooperation int default 50 check(cooperation between 0 and 100),
 familiarity int default 10 check(familiarity between 0 and 100),
 satisfaction int default 50 check(satisfaction between 0 and 100),
 stress int default 10 check(stress between 0 and 100),
 mood text default 'Neutral',
 last_gain int default -100
);
create table npc_memories (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 npc_id uuid not null,
 foreign key(game_save_id,npc_id) references npc_states(game_save_id,id) on delete cascade,
 kind text,
 entity text,
 summary text,
 importance int,
 sentiment int,
 day int,
 expires int,
 last_used int,
 delta int,
 stamp int
);
create table negotiation_sessions (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 quotation_id uuid not null,
 foreign key(game_save_id,quotation_id) references quotations(game_save_id,id) on delete cascade,
 npc_id uuid not null,
 foreign key(game_save_id,npc_id) references npc_states(game_save_id,id) on delete cascade,
 status text not null,
 original jsonb not null,
 terms jsonb not null,
 target bigint,
 reserve bigint not null check(reserve>0),
 round int default 0,
 max_rounds int,
 patience int check(patience between 0 and 100),
 started int,
 expires int,
 due int,
 version int default 1,
 base_revision int default 0
);
create table negotiation_rounds (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 session_id uuid not null,
 foreign key(game_save_id,session_id) references negotiation_sessions(game_save_id,id) on delete cascade,
 round int,unique(game_save_id,session_id,round),
 proposal jsonb,
 terms jsonb,
 decision text,
 patience int,
 delta int,
 due int,
 reply text,
 delivered boolean default false
);
create table quotation_revisions (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 quotation_id uuid not null,
 foreign key(game_save_id,quotation_id) references quotations(game_save_id,id) on delete cascade,
 revision int,unique(game_save_id,quotation_id,revision),
 reason text,
 terms jsonb,
 unit_price bigint not null check(unit_price>0),
 shipping bigint not null check(shipping>=0),
 total bigint not null check(total>0),
 previous_total bigint,
 lead_days int,
 valid_day int,
 stamp int
);
create table market_history (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 category text,
 day int,unique(game_save_id,category,day),
 price_index int check(price_index between 8000 and 13000),
 change int,
 demand int,
 supply int,
 condition text
);
create table event_instances (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 code int,
 occurrence text,unique(game_save_id,occurrence),
 day int,
 stamp int,
 expires int,
 status text default 'ACTIVE',
 chain_id uuid,
 stage int default 1,
 previous int default -1,
 choice int,
 entity uuid,
 npc_code int,
 story boolean default false,
 result text,
 resolved int
);
create table delayed_consequences (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 event_id uuid not null,
 foreign key(game_save_id,event_id) references event_instances(game_save_id,id) on delete cascade,unique(game_save_id,event_id),
 due int,
 applied boolean default false,
 stress int,
 reputation int,
 follow_up int
);
create table wellbeing_history (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 day int,
 stamp int,
 reason text,
 energy int,
 stress int,
 integrity int,
 pressure int
);
create table ai_usage_logs (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 session_id uuid not null,
 foreign key(game_save_id,session_id) references negotiation_sessions(game_save_id,id) on delete cascade,
 round int,unique(game_save_id,session_id,round),
 outcome text,
 tokens int default 0
);
create table invoice_checks (
 id uuid primary key default gen_random_uuid(),game_save_id uuid not null references game_saves on delete cascade,
 unique(game_save_id,id),created_at timestamptz default now(),
 purchase_order_id uuid not null,
 foreign key(game_save_id,purchase_order_id) references purchase_orders(game_save_id,id) on delete cascade,unique(game_save_id,purchase_order_id),
 amount bigint,
 verified boolean default false
);
create unique index open_negotiation on negotiation_sessions(game_save_id,quotation_id) where status in ('ACTIVE','COUNTER_OFFERED','WAITING_SUPPLIER');
create index on npc_memories(game_save_id,npc_id,expires);
create index on event_instances(game_save_id,status,expires);
create index on delayed_consequences(game_save_id,due) where not applied;
create index on ai_usage_logs(created_at);
alter table purchase_orders add column accepted_revision int;
alter table purchase_order_items add column negotiated_shipping bigint default 0;
create view effective_quotes as
 select q.id,q.game_save_id,q.rfq_id,q.supplier_id,q.quotation_number,q.status,q.created_at,q.updated_at,
 q.total_amount original_total,coalesce(v.total,q.total_amount) total_amount,coalesce(v.shipping,q.shipping_cost) shipping_cost,
 coalesce(v.unit_price,i.unit_price) unit_price,i.quantity,coalesce(v.lead_days,q.lead_time_days) lead_time_days,
 coalesce(v.valid_day,q.validity_day) validity_day,coalesce(v.revision,0) revision,v.terms,
 coalesce(v.total-v.shipping,q.subtotal) subtotal,q.discount_amount,q.tax_amount
 from quotations q join quotation_items i on i.quotation_id=q.id
 left join lateral (select * from quotation_revisions where quotation_id=q.id and game_save_id=q.game_save_id order by revision desc limit 1) v on true;
insert into simulation_states(game_save_id) select id from game_saves;

