alter table game_saves drop constraint game_saves_current_day_check;
alter table game_saves add constraint positive_day check(current_day>=1);
alter table game_saves add column campaign text not null default 'legacy' check(campaign in ('legacy','quick','standard','endless'));
alter table purchase_requests add column template_code int references request_templates(code);
update purchase_requests set template_code=code;
create table careers(
 game_save_id uuid primary key references game_saves on delete cascade,
 profile jsonb not null default '{}', wallet bigint not null default 1000000 check(wallet>=0),
 last_close int not null default 0, started_day int not null default 1,
 check(coalesce((profile->>'Points')::int,0)>=0));
insert into careers(game_save_id,last_close,started_day)
 select id,current_day-1+(current_minute=1020)::int,current_day+(current_minute=1020)::int from game_saves;
create table player_xp_ledger(
 id uuid primary key default gen_random_uuid(),game_save_id uuid references game_saves on delete cascade,player_id uuid not null,
 foreign key(game_save_id,player_id) references players(game_save_id,id) on delete cascade,
 source_event text not null,entity_type text not null,entity_id text not null,reward text not null,
 amount int not null check(amount>=0),previous_total int not null,resulting_total int not null check(resulting_total=previous_total+amount),
 day int not null,minute int not null,created_at timestamptz default clock_timestamp(),
 unique(game_save_id,source_event));
create index xp_dates on player_xp_ledger(game_save_id,day,reward);
create table personal_transactions(
 id uuid primary key default gen_random_uuid(),game_save_id uuid references game_saves on delete cascade,
 receipt text not null,kind text not null, amount bigint not null,balance bigint not null check(balance>=0),
 day int not null,created_at timestamptz default clock_timestamp(),unique(game_save_id,receipt));
create table performance_reviews(
 id uuid primary key default gen_random_uuid(),game_save_id uuid references game_saves on delete cascade,
 period text not null, day int not null,score double precision check(score between 0 and 100), report jsonb not null,
 created_at timestamptz default now(),unique(game_save_id,period,day));
create table career_records(
 id uuid primary key default gen_random_uuid(),game_save_id uuid references game_saves on delete cascade,
 kind text not null,entity text not null,day int not null,detail jsonb not null,
 created_at timestamptz default clock_timestamp(),unique(game_save_id,kind,entity));
create index career_dates on career_records(game_save_id,day,kind);
create index career_orders on purchase_orders(game_save_id,purchase_request_id);
create index career_memories on npc_memories(game_save_id,entity);
create index career_quotations on quotation_revisions(quotation_id,revision desc);
create function career_immutable() returns trigger language plpgsql as $$
begin raise exception 'career ledger is immutable'; end $$;
create trigger xp_locked before update on player_xp_ledger for each row execute function career_immutable();
create trigger finance_locked before update on personal_transactions for each row execute function career_immutable();
create trigger review_locked before update on performance_reviews for each row execute function career_immutable();
