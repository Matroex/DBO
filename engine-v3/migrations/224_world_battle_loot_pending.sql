-- Status, start walki i sprzątacz nie mogą rozpakowywać stanu całej historii postaci.
-- Kolumny wyliczane, a nie indeks na samym `state`: wtedy każde rozliczenie trwającej walki (zapis `state`) przestałoby być aktualizacją HOT.
ALTER TABLE active_world_battles
 ADD COLUMN loot_pending boolean NOT NULL GENERATED ALWAYS AS (
  status='finished' AND state->'lootClaimed' IS DISTINCT FROM 'true'::jsonb
  AND CASE WHEN jsonb_typeof(state->'pendingLoot')='array' THEN jsonb_array_length(state->'pendingLoot')>0 ELSE false END
 ) STORED,
 -- Chwila, w której serwer zapisał koniec walki. Nie zegar walki (`processedThrough`): w ręcznej Wieży
 -- to czas ostatniego ruchu, więc porzucona walka byłaby kasowalna od razu po przerwaniu.
 -- Starsze walki mają NULL i liczą się od `updated_at`.
 ADD COLUMN finished_at timestamptz;
CREATE INDEX active_world_battles_loot_pending ON active_world_battles(character_id,created_at DESC) WHERE loot_pending;
