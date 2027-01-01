-- Read-only checks for the Standard career created by npm run test:month.
-- psql -v sid=... -f scripts/check-month.sql
\set ON_ERROR_STOP on
begin read only;
with
s as (select * from game_saves where id=:'sid'::uuid),
d as (select * from daily_reports where game_save_id=:'sid'),
m as (select * from chat_messages where game_save_id=:'sid'),
p as (select * from performance_reviews where game_save_id=:'sid'),
r as (select * from career_records where game_save_id=:'sid'),
o as (select * from purchase_orders where game_save_id=:'sid'),
b as (select * from budgets where game_save_id=:'sid'),
feedback as (
  select ((day-1)/5+1)*5+1 as due, (detail->>'contact')::int as contact,
         greatest(-3,least(3,sum((detail->>'score')::int))) as delta
  from r where kind='teamDecision' and day<=25 group by 1,2
  having sum((detail->>'score')::int)<>0
),
checks(name,ok) as (
values
('Standard day 30 closed', (select current_day=30 and current_minute=1020 and campaign='standard' from s)),
('30 daily reports', (select count(*)=30 and count(distinct day)=30 from d)),
('Daily chat totals',not exists(select 1 from d where messages_sent<>(select count(*) from m where mine and m.day=d.day) or messages_sent=0)),
('All chat contacts', (select count(distinct conversation_id)=24 from m where mine)),
('Daily PR reviews',not exists(select 1 from d where requests_reviewed<>(select count(distinct detail) from player_activity_logs a where a.game_save_id=d.game_save_id and a.day=d.day and action='review'))),
('30 daily, 6 weekly, 1 monthly KPI', (select count(*) filter(where period='Daily')=30 and count(*) filter(where period='Weekly')=6 and count(*) filter(where period='Monthly' and day=20)=1 from p)),
('Salary reconciled', (select sum(amount)>0 and sum(amount)=(select (profile->>'SalaryTotal')::int from careers where game_save_id=:'sid') from personal_transactions where game_save_id=:'sid' and kind='SALARY')),
('Budget allocation', (select total_budget=300000000 and committed_amount=0 and spent_amount=(select sum(total_amount) from o) and available_budget=total_budget-spent_amount from b)),
('Verified PO and receipt', (select count(*)=1 from o join invoice_checks i on i.purchase_order_id=o.id join goods_receipts g on g.purchase_order_id=o.id where i.verified and i.amount=o.total_amount and o.status='Completed')),
('New requests', (select count(*)=56 and count(distinct pr_number)=56 from purchase_requests where game_save_id=:'sid')),
('Weekly contact feedback',not exists(select 1 from feedback f where (select count(*) from r where kind='weeklyFeedback' and day=f.due and (detail->>'contact')::int=f.contact and (detail->>'delta')::int=f.delta)<>1)),
('No duplicate weekly feedback', (select count(*) from feedback)=(select count(*) from r where kind='weeklyFeedback')),
('Five promises fulfilled', (select count(*)=5 from r where kind='teamDecision' and detail->>'key'='kept')),
('No duplicate reminders',not exists(select 1 from m where not mine and body like '%janji kasih kabar%' group by day,conversation_id,body having count(*)>1)),
('Single onboarding', (select count(*)=1 from m where body='Laptopnya bisa dikirim Jumat, kan?')),
('No repeated decisions for one PR and scene',not exists(select 1 from r d join r prompt on d.entity=prompt.entity and prompt.kind='dialogue' where d.kind='storyDecision' and d.detail->>'pr'<>'' group by d.detail->>'pr',prompt.detail->>'key' having count(*)>1)),
('XP ledger reconciled', (select max(resulting_total)=(select experience from players where game_save_id=:'sid') from player_xp_ledger where game_save_id=:'sid'))
)
select name,coalesce(ok,false) as passed from checks;
rollback;
