-- Keep the recovery worker and per-character enrollment/history lookups indexed.
CREATE INDEX tournaments_unfinished_day_idx ON tournaments(day,category) WHERE finished_at IS NULL;
CREATE INDEX tournament_entrants_character_idx ON tournament_entrants(character_id,tournament_id);
