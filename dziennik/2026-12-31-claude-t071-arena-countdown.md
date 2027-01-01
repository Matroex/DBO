# [T-071] Zegar areny nie przebudowuje tabeli (L17)
Harness: engine-v3/test/online-process-db.integration.mjs
Nauka: zegar co sekundę zmienia tylko istniejące elementy i zapisuje tylko różnice. Ten sam zegar areny ponownie wyłącza przyciski przy limicie, bo `render()` włącza wszystkie, więc nie zawężaj go do samych cooldownów.
Zrobione: `updateArenaButtons` w `play.mjs`; `renderArena` działa tylko po pobraniu danych, losowaniu i walce.
Sprawdzone: `npm test`; test przeglądarkowy online (nowy krok pada na starym `play.mjs`); lokalna gra: mutacje DOM areny w 10 s 330 → 0 bez cooldownu i 330 → 9 z jednym cooldownem (3 przebiegi na stronę), widok 375 px bez poziomego przewijania.
