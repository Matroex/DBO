# [46c] Unik z szybkości według tabeli przewagi
Harness: engine-v3/test/combat.test.mjs, engine-v3/test/speed-dodge-table-db.integration.mjs
Nauka: z [46] wraca tylko tabela uniku (100% → 50% … 500% → 90%); malejące redukcje, limit tury i utrata życia zostają odrzucone. Rewizje sprzed migracji 223 (próg i dzielnik) wczytują się z domyślną tabelą, więc trwające walki kończą się na nowym uniku.
Zrobione: wzór, progi w kreatorze, migracja 223, testy progów, raport docs/raporty/2026-12-28-unik-z-szybkosci.md. Sprawdzone lokalnie: `npm test`. Testy bazy i przeglądarki: CI (lokalnie Docker nie działał).
