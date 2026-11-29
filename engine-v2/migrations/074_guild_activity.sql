CREATE TABLE guild_activity (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 guild_id uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
 actor_id uuid NOT NULL REFERENCES characters(id),
 action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 64),
 details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details)='object'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guild_activity_recent_idx ON guild_activity(guild_id,id DESC);
