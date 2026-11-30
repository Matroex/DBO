CREATE TABLE character_zen_effects (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 color text NOT NULL CHECK(color IN ('green','purple')),
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(character_id,color)
);
