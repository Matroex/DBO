-- Dzienny limit wejść do dungeonu rośnie od Rozwoju Duchowego i chipów, więc liczymy wejścia z dnia w jednym wierszu.
ALTER TABLE character_high_tower_entries ADD COLUMN used integer NOT NULL DEFAULT 1 CHECK (used>=1);
