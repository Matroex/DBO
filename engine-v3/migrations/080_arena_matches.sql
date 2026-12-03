-- Arena admission and settlement records, separate from generic PvP simulations.
CREATE TABLE arena_matches (
 battle_id uuid PRIMARY KEY REFERENCES battle_records(id),
 character_id uuid NOT NULL REFERENCES characters(id),
 opponent_id uuid NOT NULL REFERENCES characters(id),
 operation_id uuid NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 player_fame_delta numeric(40,0) NOT NULL,
 opponent_fame_delta numeric(40,0) NOT NULL,
 CHECK(character_id<>opponent_id),
 UNIQUE(character_id,operation_id)
);
CREATE INDEX arena_matches_daily_idx ON arena_matches(character_id,started_at DESC);
CREATE INDEX arena_matches_cooldown_idx ON arena_matches(character_id,opponent_id,started_at DESC);
