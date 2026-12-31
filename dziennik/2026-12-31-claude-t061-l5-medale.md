# [L5] Medale: upsert tylko przy awansie
Harness: engine-v3/test/medals-progress-db.integration.mjs
Nauka: nie pomijaj upsertu medalu przez porównanie progu dla `value` i `value-delta`: medal dodany albo ułatwiony po przekroczeniu progu czekałby wtedy na następny próg. `addMedalProgress` porównuje próg z zapisanym stopniem, czytanym tym samym zapytaniem, które podbija licznik. `INSERT ... ON CONFLICT DO UPDATE ... WHERE` blokuje wiersz także wtedy, gdy nic nie zmienia.

Zrobione: bez awansu jeden przyrost to 1 zapytanie (było 1 + liczba medali metryki z osiągniętym progiem; przy domyślnej definicji 2).
Pomiar (lokalny PostgreSQL w Dockerze, stary i nowy moduł naprzemiennie, transakcja na przyrost, postać z medalem, 7 serii po 1000):
- zapytania 2 → 1, WAL 227 → 171 B na przyrost, wiersz medalu blokowany w 7/7 serii → w 0/7;
- czas (mediana, zakres): 5,38 ms (5,14–5,87) → 4,88 ms (4,64–5,49) z `synchronous_commit=on`; 2,32 ms (2,00–2,76) → 1,92 ms (1,47–2,15) z `off`; zakresy się nakładają;
- poniżej pierwszego progu (8 serii po 300, `off`): 1 zapytanie przed i po, 1,44 ms (1,36–1,62) → 1,56 ms (1,50–1,72), czyli możliwy koszt podzapytania ok. 0,1 ms.
Sprawdzone: nowy test (przed poprawką pada test liczby zapytań: 3 zamiast 1; testy przyznawania po dodaniu i ułatwieniu medalu, po rollbacku i przy 40 równoległych przyrostach przechodzą przed i po), testy bazy medali, ducha, bossów i zrzutu gracza, `npm test`.
Zostało: nie mierzone na danych produkcyjnych ani pod obciążeniem wielu graczy. Interfejs bez zmian, przeglądarki nie uruchamiałem.
