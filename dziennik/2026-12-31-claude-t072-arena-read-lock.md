# [T-072 / L18] Odczyt areny nie blokuje postaci
Harness: engine-v3/test/arena-read-lock-db.integration.mjs
Nauka: GET areny nie bierze blokady wiersza postaci. Blokada należy do losowania, a po niej stan czyta się od nowa. Potwierdzenie losowania czytaj przed listą przeciwników. Licznik walk zostaje w jednym zapytaniu ze sławą i przerwami, bo bez blokady osobne zapytania mogą pochodzić z różnych chwil.
Zrobione: `FOR UPDATE` tylko przed pierwszym wejściem dnia i losowaniem. Postać usunięta w trakcie odczytu daje `not_found`.
Sprawdzone: nowy test na starym kodzie pada na czekaniu odczytu; pada też po usunięciu blokady, ponownego odczytu, kolejności potwierdzenia, obsługi usuniętej postaci i wspólnego zapytania. `npm test`, testy bazy areny i rankingu. GET przy postaci zajętej przez 500 ms: przedtem 509-515 ms, potem 10-25 ms (5 prób, 1 postać, lokalny PostgreSQL).
Zostało: losowanie (pierwsze wejście dnia i odświeżenie) nadal trzyma blokadę do końca odpowiedzi, razem z rankingiem.
