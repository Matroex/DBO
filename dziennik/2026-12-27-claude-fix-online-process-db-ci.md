# [CI] Czerwony online-process-db: klik w kreatorze ginął w trakcie odświeżenia w tle
Harness: engine-v3/test/online-process-db.integration.mjs
Nauka: `run` w kreatorze porzuca pracę, gdy trwa inna; klik użytkownika musi najpierw poczekać na `idle()`, a test wyścigu wymusza go opóźnioną odpowiedzią.

Po publikacji ramka kreatora map przeładowuje szkic i zleca to samo kreatorowi (`dboCreatorContentChanged` → `run`). Klik „Sprawdź i porównaj” w tym oknie znikał bez komunikatu, a raport zostawał na „Opublikowano wydanie”. To nie regresja z PR 95 (kod przeglądarki się nie zmienił): test z wymuszonym oknem pada tak samo na d33b9881.
Poprawka: `run` przekazywany do narzędzi kreatora czeka na `idle()`. Sprawdzone lokalnie: test czerwony bez poprawki, zielony z nią, `backup-restore`, `starter-journey` i `npm test` przechodzą.

Po review (6/10): samo czekanie kolejkowało też drugi klik, więc dwuklik w „Przywróć” przy wolnym sprawdzeniu przywracał starą wersję bez potwierdzenia, a „Wycofaj / przywróć” i „Kopiuj misję” szły dwa razy. `runNow` zwraca teraz obietnicę, a `toolBusy` trzyma do końca narzędzia. Przeładowanie w tle nie przestawia wybranej misji. Obie nowe asercje w teście padają bez swojej poprawki. Zostaje: po 10 s czekania `idle()` klik nadal przepada bez komunikatu.
