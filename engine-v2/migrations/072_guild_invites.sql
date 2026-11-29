CREATE TABLE guild_invites (
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 invited_by uuid NOT NULL REFERENCES characters(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(guild_id,character_id)
);
CREATE INDEX guild_invites_character_idx ON guild_invites(character_id);
