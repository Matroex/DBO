-- [M6] „Gracze na polu” i boss grupowy pytają o jedno pole (32 px): bez indeksu każde pytanie czytało wszystkie postacie.
-- Cena: zapis pozycji przestaje być HOT (ok. +230 B WAL na krok); odczyt przy 100 tys. postaci spada z 4 ms do 0,02 ms.
CREATE INDEX character_world_location_tile ON character_world_location (map_id,(floor(position_x/32)),(floor(position_y/32)));
CREATE INDEX kwatera_presence_tile ON kwatera_presence (origin_map_id,(floor(origin_x/32)),(floor(origin_y/32)));
