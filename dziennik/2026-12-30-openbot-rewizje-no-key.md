# Wiersze rewizji treści blokujemy przez FOR NO KEY UPDATE
Harness: AGENTS.md, engine-v3/eslint.config.mjs, engine-v3/test/studio-publication-lock-db.integration.mjs
Nauka: zapis gracza z FK do rewizji trzyma już swoją tabelę, gdy czeka na `FOR UPDATE`; `LOCK TABLE ... NOWAIT` innej publikacji wtedy odmawia. Lint odrzuca `FOR UPDATE` na `content_revisions` w `src/`.
M44 poprawił aktywację, ale tworzenie szkicu nadal brało `FOR UPDATE` na opublikowanej rewizji: nowy test padał tam z `55P03`.
Poprawione w `studio-repository.mjs` (cztery miejsca). Zapytania budowane z kilku napisów reguła nie zobaczy. Przeglądarki nie sprawdzano.
