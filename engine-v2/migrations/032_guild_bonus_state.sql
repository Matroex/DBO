CREATE TABLE guilds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL,
 level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 50),
 buildings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(buildings)='object')
);
CREATE TABLE guild_members (
 character_id uuid PRIMARY KEY REFERENCES characters(id),
 guild_id uuid NOT NULL REFERENCES guilds(id)
);
CREATE INDEX guild_members_guild_idx ON guild_members(guild_id);
