# [M10] Ustawienia DBO_* docierają do gry, testy sprzątacza walk
Harness: AGENTS.md, engine-v3/tools/harness.test.mjs, engine-v3/test/battle-retention-db.integration.mjs
Nauka: nowa zmienna DBO_* czytana przez grę musi trafić do obu plików Compose i .env.example, a ustawienie testuje się aż do skutku w bazie, nie po logu.
Test harnessu zbiera DBO_* z `src/`. Test sprzątacza pada przy `{days:30}` na sztywno, test odbioru łupu przy przesunięciu `finished_at`. Dumpy bazy są w `.gitignore`, a instrukcje startu odsyłają do kroków aktualizacji. `DBO_DB_POOL` i `DBO_PUBLIC_URL` nadal nie przechodzą przez Compose (świadomy wyjątek w teście, nigdzie nieopisane dla operatora).
