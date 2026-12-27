# [CI] Czerwony online-process-db: klik w kreatorze ginął w trakcie odświeżenia w tle
Harness: engine-v3/test/online-process-db.integration.mjs
Nauka: `run` w kreatorze porzuca pracę, gdy trwa inna; klik użytkownika musi najpierw poczekać na `idle()`, a test wyścigu wymusza go opóźnioną odpowiedzią.

Po publikacji ramka kreatora map przeładowuje szkic i zleca to samo kreatorowi (`dboCreatorContentChanged` → `run`). Klik „Sprawdź i porównaj” w tym oknie znikał bez komunikatu, a raport zostawał na „Opublikowano wydanie”. To nie regresja z PR 95 (kod przeglądarki się nie zmienił): test z wymuszonym oknem pada tak samo na d33b9881.
Poprawka: `run` przekazywany do narzędzi kreatora czeka na `idle()`. Sprawdzone lokalnie: test czerwony bez poprawki, zielony z nią, `backup-restore`, `starter-journey` i `npm test` przechodzą.
