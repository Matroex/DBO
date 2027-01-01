# [L20] Reguły turniejowe czytane raz na rewizję
Harness: engine-v3/test/tournament-rules-db.integration.mjs
Nauka: `tournamentView` czyta `competitive_rules` raz na rewizję w obrębie żądania, a każda kategoria nadal pokazuje zasady rewizji ze swojego wiersza. Bez pamięci między żądaniami. `Promise.all` na jednym kliencie `pg` nie zrównolegla zapytań.

Zrobione: `Map` po `revisionId` i zwykła pętla w `src/battle/tournament-http.mjs` (audyt F13-5).

Sprawdzone: test na PostgreSQL z trzema rewizjami (na starym kodzie pada: 5 odczytów zamiast 3). Jednorazowe porównanie starego i nowego modułu na tej samej bazie dało identyczny JSON odpowiedzi, a liczba odczytów zasad spadła: bez wierszy turniejów 1 → 1, trzy rewizje 5 → 3, 12 kategorii na opublikowanej 13 → 1. Czasu odpowiedzi nie mierzono.
