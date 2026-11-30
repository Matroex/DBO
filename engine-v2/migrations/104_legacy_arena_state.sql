CREATE TABLE legacy_arena_state (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 day date NOT NULL,
 refreshes integer NOT NULL CHECK(refreshes BETWEEN 0 AND 2),
 fights integer NOT NULL CHECK(fights BETWEEN 0 AND 10),
 opponent_ids text[] NOT NULL CHECK(cardinality(opponent_ids)<=7),
 last_fight bigint NOT NULL CHECK(last_fight>=0),
 cooldowns jsonb NOT NULL CHECK(jsonb_typeof(cooldowns)='object')
);
