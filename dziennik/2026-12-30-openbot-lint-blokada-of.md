# Lint blokady rewizji widzi też OF z aliasem
Harness: engine-v3/eslint.config.mjs, engine-v3/tools/revision-lock-rule.test.mjs
Nauka: wyjątek w regule lintu (`OF`) trzeba zawęzić do tego, co ma przepuszczać, i przetestować obie strony.
Recenzja #182: `FOR UPDATE OF r` na `content_revisions r` przechodziło przez lint. Test uruchamia konfigurację projektu i na starej regule pada.
Nadal nie widzi zapytań sklejanych z kilku napisów lub z `${}` przed `FOR UPDATE`; podzapytanie do rewizji przed `FOR UPDATE` innej tabeli bez `OF` daje fałszywy alarm.
