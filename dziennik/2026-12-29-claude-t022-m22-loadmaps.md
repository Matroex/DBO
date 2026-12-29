# [M22] Jedno sprawdzenie publikacji świata na odczyt

Harness: engine-v3/test/map-names-db.integration.mjs

Nauka: `loadMap` to za każdym razem zapytanie o publikację i kopia mapy z geometrią. Gdy potrzebne są tylko nazwy albo sprawdzenie, czy mapy istnieją, użyj `loadMapNames` (`src/battle/world-map-names.mjs`). `loadMaps` się do tego nie nadaje: zwraca też mapy z niezatwierdzoną geometrią, których `loadMap` nie oddaje.

Zmiana obejmuje `list`, `catalog` (cel podróży) i zgubione Smocze Kule. Lista celów łowcy (`character/hunter.mjs`) dalej woła `loadMap` dla każdego wiersza.

## Pomiar

Świat z repo (26 map, snapshot 165 KB) z w pełni zatwierdzoną publikacją, 10 questów w toku, 7 leżących kul, jednorazowy PostgreSQL. 7 przebiegów po 100 wywołań na stronę, na przemian; mediana (zakres) w ms na wywołanie. Odpowiedzi przed i po identyczne.

| Odczyt | zapytania przed → po | sprawdzenia publikacji | czas przed | czas po |
| --- | --- | --- | --- | --- |
| przedmioty na mapie | 19 → 13 | 7 → 1 | 14,4 (13,1–17,5) | 8,4 (7,5–10,0) |
| lista misji | 15 → 6 | 10 → 1 | 11,3 (10,8–12,3) | 4,4 (4,1–5,2) |
| szukanie zgubionych kul | 9 → 3 | 7 → 1 | 7,5 (7,3–8,1) | 1,9 (1,8–2,5) |
| katalog bez celu podróży | 10 → 10 | 0 → 0 | 7,1 | 7,1 |

## Sprawdzone

- `npm test`; testy bazy `map-names-db`, `quest-reads-db`, `dragon-balls-db`, `world-publication-check-db`.
- Nowy test na starym kodzie pada na liczbie sprawdzeń (3 zamiast 1); bez tej jednej asercji przechodzi, więc wynik się nie zmienił, także dla mapy niezatwierdzonej.
- Przeglądarki nie uruchamiałem: odpowiedzi są te same co przed zmianą.
