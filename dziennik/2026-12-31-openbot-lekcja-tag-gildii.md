# Lekcja: unikalne tagi gildii w testach

Harness: engine-v3/test/guild-conquest-queries-db.integration.mjs, engine-v3/test/guild-boss-queries-db.integration.mjs
Nauka: wartość z unikalnym indeksem (tag gildii) bierzemy w teście z licznika, nie z kilku losowych znaków. Losowanie 4 znaków hex przy kilku wierszach w jednej bazie co jakiś czas daje duplikat i czerwone CI bez błędu w kodzie (run 52969089058, PR 205).

Zrobione: w obu testach, które zakładają w jednym pliku więcej niż jedną gildię z losowym tagiem, tag to licznik. Plik testowy ma własną bazę (ADR 0006).

Zostało: `character-box-db` i `premium-shop-db` też losują 4 znaki, ale zakładają po jednej gildii na bazę, więc nie mają z czym kolidować. Lintu nie dodałem: reguła nie odróżni bezpiecznego użycia od kolizyjnego.
