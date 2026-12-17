-- Bonus „walki błyskawiczne” (PvP z mapy bez okna walki). Na razie nikt go nie ma; zakup za Zeni podepniemy pod tę samą flagę.
ALTER TABLE characters ADD COLUMN instant_fights boolean NOT NULL DEFAULT false;
