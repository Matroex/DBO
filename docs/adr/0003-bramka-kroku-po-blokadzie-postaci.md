# 0003. Krok chodzenia sprawdza zajętość jednym zapytaniem po blokadzie postaci

Data: 2026-12-24. Status: przyjęte.

## Kontekst

Krok idzie co 250 ms na gracza i kosztował 12 zapytań. Sprawdzenia „medytacja do rozliczenia”, „trwa walka lub trening” i „postać leci” to trzy osobne zapytania, a zegar czwarte.

## Decyzja

- Trzy sprawdzenia to jedno zapytanie (bramka). Rozliczenie medytacji i `settle_travel` wołamy tylko, gdy bramka mówi, że jest co robić.
- Bramka jest osobnym poleceniem **po** `SELECT … FOR UPDATE` postaci. W `READ COMMITTED` podzapytania wpisane w samo `FOR UPDATE` widzą stan sprzed czekania na blokadę, więc walka rozpoczęta przez równoległe żądanie byłaby niewidoczna.
- Czas przychodzi z odczytem lokacji. Wyjątek: krok z wierszem w `character_travel` czyta zegar po wczytaniu mapy, bo `position_at` powstaje wtedy w tej samej transakcji.
- Kolejność blokad bez zmian: postać, tabela lokacji, medytacja lub lot, lokacja.

## Odrzucone

- Dłuższy `worldStepInterval` (ok. 400 ms) z większym `maxElapsedMs`: zmienia to, co widzi gracz, więc to decyzja biznesowa.
- Blokada lokacji w tym samym zapytaniu co bramka: przy rozliczaniu medytacji lub lotu odwraca kolejność blokad.

## Skutki

Budżetu 9 zapytań i zabezpieczeń bramki pilnuje `engine-v3/test/world-step-queries-db.integration.mjs`.
