# [M37] Boss gildyjny czyta skład zbiorczo
Harness: engine-v3/test/guild-boss-queries-db.integration.mjs, engine-v3/test/guild-boss-batch-parity-db.integration.mjs
Nauka: stan wielu postaci czytaj przez `readCharacterStates` lub `loadPlayerSnapshots`, nie w pętli; przy zbiorczym rozliczeniu Treningu Ducha najpierw blokady sesji, potem odczyt ekwipunku i bonusów.
Boss gildii przy 150 członkach, zapytania w transakcji (przed → po) dla 0 / 50 / 149 medytujących: 320 → 22, 1019 → 423, 2405 → 1215. Reszta to zapisy rozliczenia, ok. 8 na medytującego. Czasy z pojedynczych przebiegów, tylko orientacyjnie: 327 → 30, 764 → 338, 1652 → 986 ms.
Test parzystości porównuje bonusy, snapshoty i rozliczone wiersze ze starą drogą po jednej postaci; pada po usunięciu `FOR UPDATE`. Z `loadSquad` korzystają też bitwy o planety.
Zostało: `guild-conquest.mjs` i `guild-economy.mjs` nadal rozliczają sesje po kolei.
