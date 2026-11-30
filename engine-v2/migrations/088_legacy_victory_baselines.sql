-- Imported totals do not create synthetic authenticated battle records.
CREATE TABLE legacy_character_victories (
 character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
 boss_wins numeric(40,0) NOT NULL CHECK(boss_wins>=0),
 pvp_wins numeric(40,0) NOT NULL CHECK(pvp_wins>=0)
);
CREATE TABLE legacy_boss_daily_usage (
 character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
 boss_id text NOT NULL,
 victory_day date NOT NULL,
 used integer NOT NULL CHECK(used BETWEEN 1 AND 3),
 last_win timestamptz,
 PRIMARY KEY(character_id,boss_id,victory_day)
);
