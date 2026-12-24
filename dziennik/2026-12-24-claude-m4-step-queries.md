# [M4] Krok chodzenia: 9 zapytań zamiast 12
Harness: engine-v3/test/world-step-queries-db.integration.mjs, engine-v3/test/world-position.test.mjs, docs/adr/0003-bramka-kroku-po-blokadzie-postaci.md
Nauka: łącząc zapytania w transakcji nie wciągaj sprawdzeń do samego `FOR UPDATE` (widzą stan sprzed czekania) i nie przesuwaj `clock_timestamp()` przed zapis `position_at` z tej samej transakcji (0 ms daje `world_movement_too_soon`).

Zrobione: bramka zajętości w jednym zapytaniu, zegar razem z lokacją. Pomiar na PostgreSQL 17 w Dockerze (200 kroków, 4 przebiegi przed i po, z autoryzacją): 12 → 9 zapytań, mediana 8,0 → 6,0 ms, p95 ok. 10,1 → 8,2 ms.
Sprawdzone: 9 mutacji zabezpieczeń wywraca testy.
Zostało (biznesowy): dłuższy `worldStepInterval` zmniejszyłby liczbę transakcji, ale zmienia chodzenie widziane przez gracza; nie wdrożone.
