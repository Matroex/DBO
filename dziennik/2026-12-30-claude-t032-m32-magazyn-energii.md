# [M32] Magazyn energii KI w zwartej formie
Harness: engine-v3/test/ki-store.test.mjs, engine-v3/test/ki-store-db.integration.mjs
Nauka: odpowiedź ekwipunku niesie energie spoza plecaka jako `kiStore` (definicje i linie bonusów raz), a `player-api` od razu rozpakowuje je do zwykłych `items`; nowe pole energii liczone z wiersza trzeba dodać też w `packKiStore`/`unpackKiStore`.

Zrobione: `inventory-http.mjs` pakuje, `player-api.mjs` rozpakowuje, więc odbiorcy w kliencie (kula, targ, kupiec, komunikaty o zdobyczy) bez zmian. Ścieżka GM i serwerowe czytają `listInventory` wprost, jak dotąd. Bez nowych limitów i bez zmian danych.

Pomiar przy 1000 energii: 670 520 B → 176 210 B (3,8× mniej), po gzip 57 059 B → 39 043 B. Czas odpowiedzi: mediana 21–30 ms przed, 25–31 ms po, rozrzut obu się pokrywa; samo pakowanie z serializacją 2,26 → 2,51 ms.

Sprawdzone w przeglądarce (1000 energii wstawionych do jednorazowej bazy): okno kuli, łączenie, włożenie do koła, przepalenie (jedno żądanie, M31 działa), pełne odświeżenie po zamknięciu, zakładka KI przy wystawianiu na targ. Nie sprawdzone w przeglądarce: sprzedaż energii u kupca (czyta te same wiersze z `items`).
