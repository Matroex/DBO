# [M20] Katalog questów czyta tylko to, co pokazuje
Harness: engine-v3/test/quest-catalog-db.integration.mjs
Nauka: warunek `OR` po dwóch tabelach nie użyje klucza `(revision_id,kind,definition_id)` i skanuje definicje ze wszystkich rewizji. Rozbij na `UNION ALL`, każda gałąź po kluczu. Filtr mapy w SQL odcina też wiersze, z których JS brał nazwę wymaganego questa (`requiredQuestName`), więc nazwa przychodzi teraz osobną kolumną.
Zrobione: nierozpoczęte questy z opublikowanej rewizji i przypięte z postępu, tylko bieżący etap (Krillin dodatkowo pierwszy, dla przeciwnika), inne mapy i ukończone odcięte w SQL. Bez migracji.
Pomiar (baza jednorazowa, 30 przebiegów na stronę na przemian, mediana czasu wykonania w EXPLAIN ANALYZE): 128 rewizji 6,29 ms -> 0,27 ms, 600 rewizji 31,70 ms -> 0,25 ms (547 875 definicji). Do Node: 21 wierszy i 62 429 B -> 2 wiersze i 2130 B. Całe `catalog()` przy 600 rewizjach: 40,12 ms -> 8,97 ms. Odpowiedź dla gracza identyczna.
Sprawdzone: `npm test`; nowy test bazy przechodzi na starym i nowym kodzie; testy questów; w przeglądarce przyjęcie questa u Opiekuna Laguny i etap 2 z licznikiem.
