alter table game_saves add constraint game_saves_current_day_check check(current_day between 1 and 30);
drop table career_records,performance_reviews,personal_transactions,player_xp_ledger,careers;
drop function career_immutable();
drop index career_orders,career_memories,career_quotations;
alter table purchase_requests drop column template_code;
alter table game_saves drop constraint positive_day,drop column campaign;
