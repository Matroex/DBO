-- [L2] Sprzątanie czatu (co minutę usuwa wiadomości starsze niż 30 dni) nie czyta już całej tabeli.
CREATE INDEX chat_messages_created_idx ON chat_messages(created_at);
