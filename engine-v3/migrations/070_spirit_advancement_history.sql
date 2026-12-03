-- Durable server-generated spiritual advancement events, one per attained level.
CREATE TABLE character_spirit_advancements (
 character_id uuid NOT NULL REFERENCES characters(id),
 level integer NOT NULL CHECK (level BETWEEN 2 AND 36),
 bonus_id text NOT NULL CHECK (length(bonus_id) BETWEEN 1 AND 64),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(character_id,level)
);
