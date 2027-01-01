# [L21] Zapisy na turniej nie czekają na siebie nawzajem (T-074)
Harness: engine-v3/test/tournament-enrollment-lock-db.integration.mjs
Nauka: blokada dnia `tournament:<dzień>` rozdziela tylko zapisy od rozliczenia: zapisy biorą ją współdzieloną, rozliczenie wyłączną. Limitu 32 miejsc pilnuje `FOR UPDATE` na wierszu `tournaments`, podwójnego zapisu `FOR UPDATE` na postaci. Bez blokady dnia rozliczenie nie widzi niezatwierdzonego, pierwszego zapisu w kategorii.

Zrobione: w `tournament-enrollment.mjs` `pg_advisory_xact_lock` dnia zmieniony na `_shared`. Limity, opłaty i zasady turnieju bez zmian.

Sprawdzone: nowy test na prawdziwym PostgreSQL (na starym kodzie pada przypadek różnych kategorii; po usunięciu blokady dnia, `FOR UPDATE` turnieju albo `FOR UPDATE` postaci pada odpowiedni przypadek), wszystkie testy `tournament*`, `npm test`. Jednorazowo (poza repo) eksplorator z `verify-dbo-races`, wszystkie przeploty: ostatnie miejsce (1 przełączenie, 48), biedny i bogaty tworzą turniej (489), dwie kategorie (1106), ta sama postać dwa razy (306), zapis i rozliczenie nowej kategorii (129).

Pomiar: 120 zapisów naraz (12 kategorii po 10, kategorie przeplecione), pula 10, `statement_timeout` 5 s jak w serwerze, lokalny PostgreSQL w Dockerze (20 CPU), 5 przebiegów na wariant na przemian, po rozgrzewce.

| mediana z 5 | przed | po |
|---|---|---|
| wszystkie zapisy | 2466 ms (2160–2502) | 336 ms (314–418) |
| p95 zapisu | 2374 ms | 326 ms |
| postronne `SELECT 1` z tej samej puli | 2264 ms | 296 ms |
| sesje czekające na advisory lock | 9 | 0 |

Gdy zapisy idą kategoriami (pierwsze 10 w jednej), czekają na wiersz turnieju i zysk spada do ok. 2,4× (ok. 1,9 s → 0,8 s): w obrębie kategorii kolejka zostaje, bo pilnuje limitu.

Nie sprawdzane: przeglądarka (brak zmiany w UI i HTTP), produkcja i sieć z opóźnieniem do bazy.
