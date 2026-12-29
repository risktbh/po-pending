create table player_world_states(game_save_id uuid primary key references game_saves on delete cascade,state jsonb not null);
create table attendance_records(game_save_id uuid references game_saves on delete cascade,day int not null,weather text not null,arrival int,departure int,primary key(game_save_id,day));
create table world_interactions(game_save_id uuid references game_saves on delete cascade,day int not null,receipt text not null,minute int not null,detail text not null,primary key(game_save_id,day,receipt));
