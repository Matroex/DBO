# [M6] Lista „Gracze na polu” nie skanuje już wszystkich postaci
Harness: engine-v3/test/world-tile-index-db.integration.mjs
Nauka: indeks na wyrażeniu po kolumnie, którą gra zapisuje co krok, wyłącza HOT dla tej tabeli (tu pozycja: WAL ok. 260 → 500 B na zapis). Zmierz też zapis, nie tylko odczyt. Zapytanie o pole musi używać dokładnie `floor(position_x/32)`, inaczej indeks nie pasuje (pilnuje test).

Zrobione: migracja 221 z indeksami `(map_id, floor(position_x/32), floor(position_y/32))` na `character_world_location` i po `origin_*` na `kwatera_presence`.
Pomiar na PostgreSQL 17, 100 tys. postaci, 20 map: odczyt pola 4,2 ms → 0,022 ms; zapytanie bossa grupowego o pole 6,4 ms → 0,02 ms; zapis pozycji bez fsync ok. 41 → 49 µs, WAL ok. 260 → 500 B, HOT 97% → 0%. Krok chodzenia w teście (mediana, z fsync): ok. 6 ms przed i po, 9 zapytań.
Sprawdzone: test pada bez migracji; w przeglądarce druga postać widzi na polu postać offline.
Zostało: przejście na inne pole w przeglądarce (w panelu klawisze nie wywołały kroku).
