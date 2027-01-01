# [L14] Respawn bossa i fasolka czytają tylko ostatnie dni zwycięstw
Harness: engine-v3/test/boss-respawn-window-db.integration.mjs
Nauka: zapytanie o „ostatnie zwycięstwo” zawężaj po `boss_victories.victory_day` (indeks `boss_victories_daily_idx`), a nie tylko po `battle_records.created_at`. `victory_day` to data w strefie zasad, więc granica liczona jako data UTC potrzebuje doby zapasu. Okno respawnu liczy się z minut po odjęciu ducha i sprzętu, bo `respawnMinutes` nie ma górnej granicy.

Zrobione: `bossAvailability` czyta zwycięstwa od `now - minuty - 1 dzień`, fasolka od `now - 1 dzień - 1 dzień`. Czas odnowienia i działanie fasolki bez zmian. Skutek uboczny: bonusy ducha są czytane także wtedy, gdy postać nie ma zwycięstwa (1 zapytanie po kluczu).
Pomiar (`EXPLAIN (ANALYZE, BUFFERS)`, PostgreSQL 17 w Dockerze, jeden pomiar po dwóch rozgrzewających; 3 wygrane dziennie, w bazie 200 innych postaci):

| Zapytanie | Wygrane postaci | Czas przed → po | Bufory przed → po |
|---|---|---|---|
| respawn (30 i 360 min) | 1095 | 2,9 → 0,08 ms | 4402 → 24 |
| respawn (30 i 360 min) | 10950 | 25,9 → 0,07 ms | 6579 → 24 |
| fasolka bez odliczania | 1095 | 4,8 → 0,09 ms | 5014 → 47 |
| fasolka bez odliczania | 10950 | 24,7 → 0,18 ms | 44536 → 109 |

Sprawdzone: nowy test bazy (odnowienie 0–525600 min, północe i zmiany czasu w Warszawie, fasolka 0–25 h) przechodzi na starym i nowym kodzie; z oknem zawężonym do dzisiejszej daty pada 5 z 7 przypadków. Testy bazy mapy z bossem, sklepu premium, bonusów i skrzyń bossów, `npm test`.
Zostało: fasolka nie filtruje po bossie, więc w indeksie nadal przechodzi po wszystkich wpisach postaci (109 buforów przy 10950). Nie mierzone na danych produkcyjnych. Interfejs bez zmian, przeglądarki nie uruchamiałem.
