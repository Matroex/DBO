CREATE TABLE character_world_location (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 map_id text NOT NULL CHECK(length(map_id) BETWEEN 1 AND 128),
 encounter_zone text CHECK(encounter_zone IN ('mob','boss','dungeon')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
