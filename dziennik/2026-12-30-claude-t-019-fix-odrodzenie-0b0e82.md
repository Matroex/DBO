# [T-019] Przycisk odrodzenia nie działał po wspinaczce lub minigrze z questa
Harness: engine-v3/test/rebirth-db.integration.mjs
Nauka: wiersz, którego nic nie kasuje (`character_tower_sessions`), nie może znaczyć „postać zajęta”. Blokadą może być tylko stan, który gracz umie sam zamknąć, a odmowa ma nazwać który.
Zrobione: sesje wspinaczek i minigier z questów nie blokują odrodzenia, także trwające: serwer nie odróżni ich od porzuconych, nie zależą od poziomu ani statystyk, a po odrodzeniu postać jest na mapie startowej, więc stara sesja i tak nie przyjmie ruchu. Zaplanowany trening bez trwającego też nie blokuje (trwający blokuje sam). Trening, rozwój duchowy, lot, walka, Wieża Mocy i łup mają osobne kody i komunikaty.
Sprawdzone: test bazy padał przed poprawką (oba kliknięcia odrzucone), po niej 5/5; `npm test`; w przeglądarce odmowa przy treningu i udane odrodzenie z porzuconą sesją w bazie.
