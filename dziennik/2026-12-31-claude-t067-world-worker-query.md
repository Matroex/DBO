# [L12] Worker walk rozpakowuje state raz na walkę (T-067)
Harness: engine-v3/test/world-worker-db.integration.mjs
Nauka: `updated_at` walki nie mówi, do kiedy jest rozliczona (porcja nadrabiania i odbiór łupu odświeżają go przy zaległym `processedThrough`), więc worker nie może po nim zawężać; każde `b.state->` rozpakowuje cały JSONB od nowa.

Co 5 s zapytanie dla każdej trwającej walki sprawdzało warunki „idle” i kilka razy rozpakowywało `state`. Teraz `jsonb_to_record` robi to raz, a świeże walki odpadają przed warunkami „idle”. Ten sam zbiór i ta sama kolejność. Jedyna różnica w SQL: `"manualTower": null` liczyłoby się jak brak klucza (nic takiego nie zapisuje).

Pomiar (jednorazowy PostgreSQL 17, 3000 walk sklonowanych z 3 prawdziwych, 10% zaległych, mediana z 20 przebiegów `EXPLAIN ANALYZE`):

| state w bazie | przed | po | bufory przed → po |
|---|---|---|---|
| 1,6–1,9 KB (dwie serie) | 46,9 i 42,7 ms | 14,2 i 11,1 ms | 10 718 → 898 |
| powiększony o 6,4 KB (TOAST) | 98,0 ms | 24,2 ms | 77 642 → 12 718 |

Kierunek z audytu (`updated_at < now()-30 s`) odrzucony: mutant z tym warunkiem oblewa oba testy bazy. Nadal jest to przejście po wszystkich trwających walkach; dalej w dół tylko przez kolumnę z `processedThrough` i indeks (migracja, koszt HOT), na razie niepotrzebne.
