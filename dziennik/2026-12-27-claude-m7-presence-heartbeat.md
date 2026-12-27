# [M7] Heartbeat obecności nie zapisuje do bazy przy każdym odpytaniu
Harness: engine-v3/test/world-presence-heartbeat-db.integration.mjs, .github/workflows/engine-v3-db.yml
Nauka: w PostgreSQL każda blokada wiersza to zapis WAL i fsync przy COMMIT, także `FOR KEY SHARE` i `ON CONFLICT DO UPDATE`, którego `WHERE` nic nie zmienił. W często odpytywanym endpointcie najpierw czytaj bez blokady, a blokuj dopiero, gdy naprawdę piszesz. Sam dłuższy próg tego nie naprawia.

Zrobione: obecność odświeża się, gdy wpis ma ponad 5 s (albo zmieniła się postać lub sesja); migracja 222 usuwa `world_presence_seen_idx`, żeby aktualizacje były HOT.
Pomiar na PostgreSQL 17, 300 graczy co 1 s przez 30 s (9000 odpytań), na sekundę, przed → po: fsync 299 → 55, aktualizacje wiersza 189 → 50, WAL 136 → 31 kB, rekordy WAL 1847 → 313, HOT 0% → 99,6%. Sam próg 5 s z zadania (bez zmiany blokad) dawał 298 fsync/s.
Sprawdzone: test pada na starym kodzie (blokada sesji widoczna w `xmax`); w przeglądarce dwie postacie widzą się jako online.
Widoczna różnica: po zamknięciu gry gracz może zniknąć do ok. 4 s wcześniej (po 10–15 s od ostatniego sygnału zamiast 14–15 s).
