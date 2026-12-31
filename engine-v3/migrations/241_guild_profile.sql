-- Profil gildii: publiczny opis (osobny od prywatnych notatek i ogłoszenia) oraz prośby o dołączenie.
ALTER TABLE guilds ADD COLUMN public_description text NOT NULL DEFAULT '' CHECK (char_length(public_description)<=1000);
CREATE TABLE guild_join_requests (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(guild_id,character_id)
);
CREATE INDEX guild_join_requests_character_idx ON guild_join_requests(character_id);
