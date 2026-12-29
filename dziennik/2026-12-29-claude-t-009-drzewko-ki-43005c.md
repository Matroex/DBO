# [T-009] Ścieżka Energii KI: efekty węzłów 1–16 i poziomy węzłów
Harness: engine-v3/test/ki-tree.test.mjs, engine-v3/test/rebirth-db.integration.mjs, docs/adr/0016-poziomy-wezlow-i-energia-ki.md, GLOSSARY.md
Nauka: efekt walki z drzewka liczy się w `domain/ki-tree.ts` i trzeba go podpiąć w obu silnikach (turowy i mapa). Testy bazy w jednym pliku dzielą bazę, więc rewizja opublikowana przez wcześniejszy test przechodzi do następnych.
Zrobione: poziomy węzłów (migracja 233), 16 efektów, ikony, umiejętności w układzie PvP, pola w kreatorze. Sprawdzone: `npm test`, testy bazy walk/odrodzeń lokalnie, przeglądarka (kreator, zakup, układ, pojedynek na arenie). Nie sprawdzone w przeglądarce: walka na mapie. Zostało: odpowiedzi właściciela na punkty „do decyzji” z ADR 0016.
