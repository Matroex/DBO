CREATE TABLE arena_selections (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 day date NOT NULL,
 refreshes integer NOT NULL DEFAULT 0 CHECK(refreshes BETWEEN 0 AND 2),
 opponents uuid[] NOT NULL CHECK(cardinality(opponents)<=7),
 PRIMARY KEY(character_id,day),
 CHECK(NOT(character_id=ANY(opponents)))
);
