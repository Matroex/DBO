# [M18] Logi walk i zapisy uczestników turniejów znikają po 7 dniach

Harness: engine-v3/test/tournament-retention-db.integration.mjs, engine-v3/test/online-process-db.integration.mjs
Nauka: właściciel postanowił (2026-12-29) kasować po 7 dniach logi walk i zapisy uczestników; skasowanych danych nie da się odzyskać. Zwycięzca i drabinka zostają. Nic więcej nie kasujemy.
Nauka: w teście przeglądarki czekaj na skutek odpowiedzi, nie na treść, którą strona może mieć zapamiętaną.

- Zrobione: `src/db/tournament-retention.mjs` (partia do 100 turniejów, jedna instrukcja SQL), wywołanie w workerze turniejów po rozliczeniu, migracja 231 (`tournaments.pruned_at` i indeks częściowy), w historii brak przycisku „Zobacz walkę” i krótka informacja.
- Granica: `day` wcześniejszy niż dzisiejsza data w Polsce minus 7 dni. Turniej z 22.12 znika 30.12, nie 29.12.
- Znika klucz `log` w każdej walce `result.rounds`; `participant` = `{}`. Pusty `winner` dopełnia się w tej samej instrukcji. Nierozliczone turnieje zostają nietknięte.
- Turniej rozliczony z opóźnieniem, już starszy niż 7 dni, traci logi od razu po rozliczeniu.
- Sprawdzone: testy bazy turniejów; test pada po zmianie `<` na `<=`, usunięciu warunku `finished_at` lub `pruned_at` i dopełniania `winner`. W przeglądarce na lokalnej bazie: stara drabinka bez przycisków walk, nowsza z przyciskami i działającą powtórką.
- Nie sprawdzone: czas pierwszego przebiegu na danych serwera. Miejsce na dysku PostgreSQL odzyskuje do ponownego użycia, pliki nie muszą się zmniejszyć.

Czerwone CI (`online`): test czekał na drabinkę, a ta z pamięci strony pojawia się przed odpowiedzią, więc błąd jeszcze wisiał. Czekaj na skutek odpowiedzi, nie na treść, którą strona może mieć zapamiętaną. Wyścig odtworzony opóźnieniem 1,5 s; po poprawce przechodzi, a po usunięciu czyszczenia błędu w `play.mjs` pada.
