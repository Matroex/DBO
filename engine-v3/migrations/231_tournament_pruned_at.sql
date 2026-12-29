-- Po 7 dniach kasujemy logi walk i zapisy uczestników. Znacznik: przebieg nie rozpakowuje ponownie starych wyników.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS pruned_at timestamptz;
CREATE INDEX IF NOT EXISTS tournaments_unpruned_day_idx ON tournaments(day) WHERE finished_at IS NOT NULL AND pruned_at IS NULL;
