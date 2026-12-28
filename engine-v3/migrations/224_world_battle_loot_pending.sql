-- Status, start walki i sprzątacz nie mogą rozpakowywać stanu całej historii postaci.
-- Kolumny wyliczane, a nie indeks na samym `state`: wtedy każde rozliczenie trwającej walki (zapis `state`) przestałoby być aktualizacją HOT.
ALTER TABLE active_world_battles
 ADD COLUMN loot_pending boolean NOT NULL GENERATED ALWAYS AS (
  status='finished' AND state->'lootClaimed' IS DISTINCT FROM 'true'::jsonb
  AND CASE WHEN jsonb_typeof(state->'pendingLoot')='array' THEN jsonb_array_length(state->'pendingLoot')>0 ELSE false END
 ) STORED,
 -- Koniec walki to jej zegar (`processedThrough`, ms). `updated_at` przesuwa się też przy odbiorze łupu.
 ADD COLUMN finished_at timestamptz GENERATED ALWAYS AS (
  CASE WHEN status='finished' AND jsonb_typeof(state->'processedThrough')='number' THEN to_timestamp((state->>'processedThrough')::double precision/1000) END
 ) STORED;
CREATE INDEX active_world_battles_loot_pending ON active_world_battles(character_id,created_at DESC) WHERE loot_pending;
