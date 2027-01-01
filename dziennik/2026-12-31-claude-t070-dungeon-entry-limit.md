# [T-070] Limit wejść do wieży bez pełnego snapshotu walki
Harness: engine-v3/test/dungeon-entries-db.integration.mjs
Nauka: bonus ze sprzętu poza walką liczy `loadGearSources` (sam ekwipunek), nie `loadPlayerSnapshot`. Podgląd mapy ma już snapshot, więc przekazuje dalej `equipment` i `spirit`; zapis (zajęcie wejścia) ich nie podaje i czyta świeżo.

Zrobione: mapa mountainLake czyta stan postaci raz zamiast dwóch (18 → 16 zapytań przy rozgrzanej treści, 24 → 22 przy pierwszym), spirit raz zamiast trzech. Limit i zajęcie wejścia mają tyle samo zapytań (3 i 6), ale lżejsze: odczyt stanu 1,42 ms zamiast 2,24 ms (mediana 7 serii po 500, pięć założonych przedmiotów). `loadMoveSpeedSources` nazywa się teraz `loadGearSources`.
Sprawdzone: limit równy liczonemu z pełnego snapshotu dla kreatora, rozwoju duchowego, przedmiotu, znaku, planu, zwoju, tytułu i setu; medale i seria nic nie dodają (medale nie mają takiego bonusu). Przed poprawką test pada (2 odczyty stanu).
Zostało: wartości w interfejsie bez zmian, przeglądarki nie uruchamiałem.
