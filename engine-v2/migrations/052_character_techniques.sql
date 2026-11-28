-- Technique ownership is character-scoped and granted by authoritative gameplay.
CREATE TABLE character_techniques (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 technique_id text NOT NULL,
 level integer NOT NULL DEFAULT 1 CHECK(level>=1),
 unlocked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,technique_id)
);
