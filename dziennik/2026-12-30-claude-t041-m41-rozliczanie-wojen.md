# [M41] Rozliczanie wojen poza pojedynkiem PvP, poczta wojenna jednym INSERT
Harness: engine-v3/test/guild-war-mail-db.integration.mjs
Nauka: pojedynek PvP nie rozlicza wojen (robi to timer co 30 s i GET/wypowiedzenie wojny), a wysyłka do wielu adresatów jednym `INSERT` musi mieć `ORDER BY` po id postaci. Klucz obcy blokuje adresatów w kolejności wstawiania, a walka blokuje ich po id; bez sortowania wraca 40P01. Pilnuje koniec nowego testu.

Zrobione: usunięte `settleEndedWars` z `fightOnMap`, `notifyGuild` to jeden `INSERT ... SELECT`. Treści i adresaci bez zmian (test przeszedł też na starym `notifyGuild`).

Pomiar (300 adresatów, mediana z 7, lokalny PostgreSQL 17): rozliczenie 237 ms i 307 zapytań → 11 ms i 7 zapytań; walka trafiająca na wygasłą wojnę 263 ms → 31 ms i 0 maili.

Zostaje (zadanie 6jGp89Rr3MxFp7vq): 40P01 przy walce między obiema gildiami wojny równoległej z timerem, bo gildie są wstawiane po kolei. Stres 60 prób po 6 walk: przed 56 walk i 15 rozliczeń z 40P01, po 2 i 0 przy tym samym rozrzucie startów (260 ms), 30 i 4 przy walkach ściśniętych do 40 ms.
