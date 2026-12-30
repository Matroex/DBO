# [M26] Kupno u handlarza liczy rabat raz na żądanie
Harness: engine-v3/test/shop-discount-db.integration.mjs
Nauka: rabat z `buy` trafia do `view` razem z id wersji treści; po publikacji w trakcie kupna `view` liczy go od nowa. Kto doda do `buy` coś, co zmienia założone rzeczy, musi przestać go przekazywać.

Zrobione: `view` nie liczy drugi raz rabatu policzonego w `buy` i oddaje `merchantDiscount` już odczytane reguły. Ceny i odpowiedź bez zmian.

Pomiar lokalny (PostgreSQL w Dockerze, dane testowe, 9 przebiegów na stronę, 30 kupien w przebiegu, na przemian, mediana median): 30 → 29 zapytań na kupno, odczyt stanu postaci 2 → 1, 22,7 ms → 21,2 ms (zakresy 22,5–26,5 i 21,0–24,4 ms zachodzą na siebie, więc zysk czasu jest słabo potwierdzony). Reguły `item_scaling`/`sign_bonuses` były już brane z pamięci, więc ich przekazanie nie ubywa zapytań.

Sprawdzone: `npm test`; testy bazy sklepu, pamięci przedmiotów, koła KI i przedmiotów przypisanych; nowy test pada na starym kodzie (2 odczyty zamiast 1) i bez porównania id treści (90 zamiast 50). `verify-dbo-races` 16/16; osobno, bez dodawania do repo, 3 scenariusze sklepu (dwa zakupy, ponowienie, kupno obok założenia przedmiotu z rabatem) we wszystkich kolejnościach. Nie sprawdzano w przeglądarce: odpowiedź serwera się nie zmienia.
