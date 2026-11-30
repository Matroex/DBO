CREATE TABLE character_world_presence (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 token_hash text NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
 seen_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX world_presence_seen_idx ON character_world_presence(seen_at);
CREATE INDEX world_presence_session_idx ON character_world_presence(token_hash);
