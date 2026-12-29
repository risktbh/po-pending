-- Bootstrap counts unread messages on every save mutation.
create index chat_unread_by_save on chat_messages(game_save_id) where not is_read;
