# [M10] Retencja historii walk i status bez skanowania historii

Harness: engine-v3/test/battle-retention-db.integration.mjs, engine-v3/test/battle-retention-config.test.mjs
Nauka: status walki i start walki nie czytają `state` całej historii; nieodebrany łup znajdują po kolumnie `loot_pending`. Warunek indeksu częściowego nie może czytać `state` wprost: zapisy trwającej walki przestają być HOT (pomiar: 0 z 500 zamiast 500 z 500).

Zrobione: migracja 224 (kolumna wyliczana `loot_pending`, zwykła `finished_at`, indeks częściowy), trzy zapytania z `LIMIT 1` w statusie, retencja w sprzątaczu. Użytkownik wybrał okres: „wydaje mi sie ze po 30 dniach bedzie okej?”. Domyślnie 30 dni, `DBO_BATTLE_RETENTION_DAYS=N` albo `off`. Dni liczone od zapisania końca walki (`finished_at`), dla starszych walk od `updated_at`. Zostają: walki trwające, z nieodebranym łupem i ostatnia walka każdej postaci.
Koszt: po 30 dniach znika `state.earnedGold` (po [H3] to jedyne miejsce z sumą złota z walki na mapie) i cała historia skasowanych walk. Ponowne żądanie odbioru łupu skasowanej walki dostaje `Battle missing`.

Sprawdzone: `npm test`, `test:db` (walki, świat, Wieża Mocy, boss), `verify-dbo-engine` (walka, sprzątacz z domyślnymi 30 dniami na postarzonych wierszach testowych, odbiór łupu sprzed 40 dni). Pomiar na 45 000 walk (mediana): status gracza z 5000 walk 41 ms przed, 0,16 ms po; start walki 41 ms i 0,013 ms; migracja 3,8 s (przepisuje tabelę); partia sprzątacza najwyżej 53 ms, przebieg bez pracy 2 ms.
Zostało: widok Wieży Mocy (`src/character/power-tower.mjs`) nadal przegląda historię postaci, może użyć `loot_pending`. `verify-dbo-races` nie uruchamiany: blokady i transakcja odbioru łupu bez zmian, a sprzątacz nie dotyka wierszy z nieodebranym łupem.

Po recenzji (7/10): `compose.yaml` nie przekazywał zmiennej, więc lokalne `off` kasowało po 30 dniach. `processedThrough` w ręcznej Wieży to czas ostatniego ruchu, nie koniec: porzucona walka znikała zaraz po przerwaniu. `off`/`0`/`false` w dowolnej wielkości liter wyłącza, błędna wartość też nic nie kasuje (ostrzeżenie w logu). Migrację uruchamia się przy zatrzymanej grze (`engine-v3/docs/online.md`).
Nauka: nowa zmienna środowiskowa musi trafić do obu plików Compose i mieć test przez uruchomiony serwer (`battle-retention-config.test.mjs`).
Sprawdzone po poprawkach: `npm test`, pełny `test:db` 159/159, prawdziwy Compose (`OFF`: stara walka zostaje po 75 s, puste: znika), pięć celowych zepsuć wykrytych. Indeksu pod wiek nie ma: przy milionie walk bezczynny przebieg sprzątacza 0,32 s (limit 5 s), a indeks na `updated_at` odebrałby zapisom walki HOT.
