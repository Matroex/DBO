# [T-079] Profil kopiuje jedną mapę zamiast wszystkich
Harness: engine-v3/test/profile-location-db.integration.mjs
Nauka: nazwa lokacji w profilu obejmuje też mapy bez zatwierdzonej geometrii. `loadMap` i `loadMapNames` je pomijają, więc jedną mapę bez tego filtra daje `inspectMap`.
`publicCharacterProfile` dostaje `loadMap(c,mapId)` zamiast `loadMaps`; `server.mjs` podaje `inspectMap`.

## Pomiar

Świat z repo (26 map) z zatwierdzoną publikacją, jednorazowy PostgreSQL, Node 24, 20 rdzeni. 7 przebiegów po 200 wywołań na stronę, na przemian w jednym procesie; mediana (zakres) w ms na wywołanie.

| `publicCharacterProfile` | przed | po |
| --- | --- | --- |
| czas | 17,4 (16,0–19,6) | 14,4 (13,8–15,8) |
| CPU procesu Node | 5,4 (3,9–5,9) | 2,8 (2,2–3,6) |

Odpowiedź identyczna. Sam odczyt nazwy: 4,7 → 1,8 ms. Resztę czasu profilu zajmują zapytania do bazy.

## Sprawdzone

- Nowy test przed poprawką: 500, bo profil woła `loadMaps`. Po poprawce przechodzi: mapa niezatwierdzona, nieistniejąca i nazwa po nowej publikacji.
- `npm test`; testy bazy `profile-location-db`, `ranking-db`, `ranking-cache-db`, `rebirth-db`, `technique-levels-db`, `mail-db`.
- Przeglądarka: nowa postać, Świat, Ranking, podgląd profilu pokazuje „Lokalizacja: Błękitna Laguna”.

## Widok podróży (F25-3, F31-2)

`TravelService` czytał `loadMaps` tylko dla id i nazw. Teraz bierze `mapNames` (`world-runtime.mjs`: wszystkie mapy, także bez zatwierdzonej geometrii; `loadMap.names` je pomija). Bez `mapNames` (adaptery testowe) liczy je z `loadMaps`. Start lotu liczy widok raz (M35), więc zyskuje to samo.

Pomiar: świat z repo (26 map, jedna niezatwierdzona), 25 celów na liście, Node 24, 20 rdzeni, 7 naprzemiennych przebiegów po 200 wywołań `read`; mediana (zakres) w ms.

| `GET /travel` (`TravelService.read`) | przed | po |
| --- | --- | --- |
| czas | 14,6 (13,8–18,8) | 11,8 (9,1–12,7) |
| CPU procesu Node | 4,3 (3,6–4,8) | 2,1 (1,6–2,4) |

Odpowiedź identyczna. `POST /travel` osobno nie mierzony. Przeglądarki dla podróży nie uruchamiano; HTTP `GET /travel` sprawdza rozszerzony `profile-location-db`.
