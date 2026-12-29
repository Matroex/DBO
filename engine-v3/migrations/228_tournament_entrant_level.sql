-- 219 podniosła maksymalny poziom postaci; zapis na turniej nie może go ograniczać do 100.
-- Granice kategorii sprawdza enrollTournament, tak jak characters.level: tylko level>=1.
ALTER TABLE tournament_entrants
  DROP CONSTRAINT tournament_entrants_level_check,
  ADD CONSTRAINT tournament_entrants_level_check CHECK(level>=1);
