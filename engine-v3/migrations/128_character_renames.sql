-- Liczba płatnych zmian nazwy: każda kolejna kosztuje o 100 Zeni więcej.
ALTER TABLE characters ADD COLUMN paid_renames integer NOT NULL DEFAULT 0 CHECK (paid_renames>=0);
