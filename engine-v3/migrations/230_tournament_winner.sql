-- Historia i lista dnia potrzebują tylko zwycięzcy. result->'winner' rozpakowywało cały wynik z logami walk.
-- Osobna kolumna przetrwa też późniejsze kasowanie logów.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS winner jsonb;
UPDATE tournaments SET winner=result->'winner' WHERE winner IS NULL AND result IS NOT NULL;
