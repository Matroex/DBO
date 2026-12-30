# [M33] Odczyty Smoczych Kul: koszt nie rośnie z liczbą leżących kul

Harness: engine-v3/test/dragon-balls-reads-db.integration.mjs

Nauka: opis M33 pochodzi z audytu z 2026-12-22 i jest sprzed M22. `lostBalls` pyta już o mapy raz (`loadMapNames`), więc kodu gry nie zmieniam. Wariantu `checkedUntil` (pomijanie sprawdzenia przez kilka sekund) nie dodawać: po życzeniu, usunięciu postaci lub nowej publikacji świata zostawiłby na ten czas stary stan.

## Pomiar

Zapytania jednego wywołania (z BEGIN/COMMIT), świat z repo z zatwierdzoną publikacją, leżące kule każda na innej mapie, jednorazowy PostgreSQL.

| Odczyt | przed M22: 1 kula → 7 kul | teraz: 1 kula → 7 kul |
| --- | --- | --- |
| `view` | 11 → 17 | 11 → 11 |
| `pickups` | 13 → 19 | 13 → 13 |

## Sprawdzone

- Nowy test pada na kodzie sprzed M22 (`3dff4e64^`, 17 zamiast 11) i przechodzi na obecnym.
- Testy bazy `dragon-balls-reads-db`, `map-names-db`, `dragon-balls-db`; `npm test`.
- Przeglądarki nie uruchamiałem: `src/` i `public/` bez zmian.
