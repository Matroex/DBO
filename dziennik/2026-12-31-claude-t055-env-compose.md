# [T-055] DBO_DB_POOL i DBO_PUBLIC_URL docierają przez Compose

Harness: engine-v3/tools/harness.test.mjs
Nauka: Każda zmienna DBO_* czytana przez grę musi być rozliczona w każdym pliku Compose osobno: wpisana na sztywno w tym pliku, przekazana z `.env` albo jawnie przypisana do drugiego pliku (tylko online). Test skanuje też `.js` i `.cjs`, więc nowa zmienna nie zginie po zmianie rozszerzenia.

Zrobione: `DBO_DB_POOL` i `DBO_PUBLIC_URL` z `.env.example` są przekazywane do `engine` w `compose.yaml` i `compose.online.yaml`. Puste wartości zachowują dotychczasowe domyślne: pula połączeń 10, adres publiczny z `DBO_PUBLIC_HOST` albo localhost. Z testu zniknęła lista `notPassed`, wyjątki `fixed` są sprawdzane per plik, a skan `src/` obejmuje `.mjs`, `.cjs`, `.js` i `.ts`.

Sprawdzone: nowy test padał przed poprawką na `compose.yaml` z `['DBO_DB_POOL','DBO_PUBLIC_URL']`. `npm test`: 1270 pass, 0 fail, 1 skip. `npm run test:db`: 219 pass, 0 fail. `docker compose config --format json` z przykładowym `.env` (bez prawdziwych sekretów) dla obu plików przekazuje ustawione wartości; online wszystkie zmienne z `.env.example`, lokalny wszystkie poza czterema tylko-online; przy pustych wartościach oba przekazują puste `DBO_DB_POOL` i `DBO_PUBLIC_URL`, więc domyślne w grze się nie zmieniają. Mutacje bramki wykryte: usunięcie `DBO_DB_POOL` z `compose.yaml`, zła nazwa `${DBO_PUBLIC_URL_X}`, usunięcie stałego `DBO_TRUST_PROXY` z online, usunięcie `DBO_DB_POOL` z `.env.example`, nowy plik `.js` w `src/` czytający `DBO_PROBE_TMP`.

Zostało: uwagi low z recenzji #107 spoza zakresu (`finished_at` w sprzedaży łupu z Wieży Mocy, wywołanie `sweepBattles()` w timerze, niedokończone `*.dump.part` poza `backups/`).
