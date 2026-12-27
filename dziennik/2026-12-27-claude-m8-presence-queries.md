# [M8] Odpytanie obecności bez transakcji: 3 zapytania zamiast 7
Harness: engine-v3/test/world-presence-heartbeat-db.integration.mjs
Nauka: w często odpytywanym endpointcie nie trzymaj połączenia z puli przez całe żądanie i nie otwieraj transakcji dla samych odczytów. Zapis, który potrzebuje blokady, mieści się w jednej instrukcji (`WITH ... FOR KEY SHARE` + `INSERT ... SELECT`).

Zrobione: postać, gildia, sesja i świeżość wpisu to jedno zapytanie (`presenceViewer`); odświeżenie wpisu to jedna instrukcja; każde zapytanie bierze połączenie tylko na siebie, także gdy czekamy na wspólny odczyt. Po M7 zostawały: świeże odpytanie 7 zapytań, z zapisem 9.
Pomiar na PostgreSQL 17 (Docker lokalnie), 200 graczy na jednej mapie, pula 10, handler bez HTTP, wspólne odczyty 500 ms, przed → po: świeże odpytanie 7 → 3 zapytania, z zapisem 9 → 4; mediana pojedynczego 2,79 → 1,32 ms; połączenie zajęte 2,9 → 1,3 ms; przy 10 / 50 / 200 równoległych 2212 / 2243 / 2236 → 4946 / 5110 / 4560 odpytań/s, p95 przy 200 100 → 56 ms.
Sprawdzone: nowy test pada na starym kodzie, a bez `FOR KEY SHARE` kończy się naruszeniem klucza obcego zamiast 401; w przeglądarce dwie postacie widzą się nawzajem na polu, wpisy obecności świeże.
Zostało: `authenticate` (wspólne dla całego API) i odczyt cooldownów walk to nadal osobne zapytania.
