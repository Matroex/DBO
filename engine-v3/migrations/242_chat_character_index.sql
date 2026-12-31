-- [L4] Zmiana nazwy (gracza i przez GM) podpisuje od nowa wiadomości autora bez czytania całego czatu w transakcji z zablokowaną postacią.
CREATE INDEX chat_messages_character_idx ON chat_messages(character_id);
