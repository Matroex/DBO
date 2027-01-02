# [6jHjj4xWHFwVP8Cq] Rejestr aktywności i bramka „publikacja w trakcie”
Harness: engine-v3/test/activity-publication-db.integration.mjs
Nauka: Nowa aktywność, która czeka na rozliczenie, dostaje scenariusz w rejestrze `activity-publication-db` (start, publikacja, zakończenie); bramka w tym pliku pada na nową tabelę z `revision_id` lub `jsonb`.
Zrobione: rejestr scenariuszy (walki świata, boss grupowy, sesja ducha, trening, łowienie, kucie, zadania fabularne i ich wieża, zadania dzienne, Łowca głów, turniej, karty, rynek, poczta). Bez migracji i zmian zasad gry. Zostało: bramka nie widzi aktywności trzymanej w zwykłych kolumnach ani nowego rodzaju zadania czy trybu walki w istniejącej tabeli; każdy scenariusz sprawdza jedną zmianę treści.
