# [M10] Retencja historii walk i status bez skanowania historii

Harness: engine-v3/test/battle-retention-db.integration.mjs
Nauka: status walki i start walki nie czytają `state` całej historii; nieodebrany łup znajdują po kolumnie `loot_pending`. Warunek indeksu częściowego nie może czytać `state` wprost: zapisy trwającej walki przestają być HOT (pomiar: 0 z 500 zamiast 500 z 500).

Zrobione: migracja 224 (kolumny wyliczane `loot_pending` i `finished_at`, indeks częściowy), trzy zapytania z `LIMIT 1` w statusie, retencja w sprzątaczu. Użytkownik wybrał okres: „wydaje mi sie ze po 30 dniach bedzie okej?”. Domyślnie 30 dni, `DBO_BATTLE_RETENTION_DAYS=N` albo `off`. Dni liczone od końca walki (`state.processedThrough`), a bez tego pola od `updated_at`. Zostają: walki trwające, z nieodebranym łupem i ostatnia walka każdej postaci.
Koszt: po 30 dniach znika `state.earnedGold` (po [H3] to jedyne miejsce z sumą złota z walki na mapie) i cała historia skasowanych walk. Ponowne żądanie odbioru łupu skasowanej walki dostaje `Battle missing`.

Sprawdzone: `npm test`, `test:db` (walki, świat, Wieża Mocy, boss), `verify-dbo-engine` (walka, sprzątacz z domyślnymi 30 dniami na postarzonych wierszach testowych, odbiór łupu sprzed 40 dni). Pomiar na 45 000 walk (mediana): status gracza z 5000 walk 41 ms przed, 0,16 ms po; start walki 41 ms i 0,013 ms; migracja 3,8 s (przepisuje tabelę); partia sprzątacza najwyżej 53 ms, przebieg bez pracy 2 ms.
Zostało: widok Wieży Mocy (`src/character/power-tower.mjs`) nadal przegląda historię postaci, może użyć `loot_pending`. `verify-dbo-races` nie uruchamiany: blokady i transakcja odbioru łupu bez zmian, a sprzątacz nie dotyka wierszy z nieodebranym łupem.
