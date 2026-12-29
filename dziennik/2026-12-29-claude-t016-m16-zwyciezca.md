# [M16] Historia turniejów czyta zwycięzcę z osobnej kolumny

Harness: engine-v3/test/tournament-winner-db.integration.mjs
Nauka: pole wyciągane z dużego JSONB rozpakowuje cały dokument, więc to, co czytamy często, trzymamy w osobnej kolumnie.

- Zrobione: migracja 229 (kolumna `tournaments.winner` i backfill), zapis przy rozliczeniu, historia i lista dnia czytają `COALESCE(winner,result->'winner')`.
- Zapas w COALESCE: stary serwer może rozliczyć turniej już po migracji; PostgreSQL sięga po `result` tylko wtedy.
- Pomiar (lokalnie, PostgreSQL 17, 32 graczy, 31 turniejów, wynik ok. 244 kB tekstu, mediana z 7 serii): zapytanie historii 1,48 → 0,09 ms (129 → 5 buforów), cały widok 9,95 → 8,05 ms (zakresy się nakładają). Odpowiedź identyczna.
- Dla M18: logi można kasować z `result`, zwycięzca zostaje w kolumnie. Przed kasowaniem trzeba dopełnić wiersze z pustym `winner`.
