CREATE TABLE character_combat_layouts (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 mode text NOT NULL CHECK(mode IN ('story','pvp')),
 moves jsonb NOT NULL CHECK(jsonb_typeof(moves)='array' AND jsonb_array_length(moves)=21),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(character_id,mode)
);
