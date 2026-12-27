# [harness] /correct: baza na plik testu, bramka merge, orkiestracja

Harness: engine-v3/tools/db-per-file.mjs, engine-v3/tools/merge-gate.mjs, engine-v3/tools/merge-gate.test.mjs, engine-v3/tools/harness.test.mjs, docs/adr/0006-baza-na-plik-testowy.md, AGENTS.md
Nauka: test bazy ma własną bazę i nie dopisuje się go nigdzie; agent scala wyłącznie przez `merge-gate.mjs`; sesja tasku to podczat w aplikacji, nie `claude --bg`.

Zrobione: `npm run test:db` uruchamia wszystkie testy bazy (CI i lokalnie tak samo), skrypt merge z hookiem, dokument orkiestracji i ADR 0005. Sprawdzone: na wspólnej bazie 11 ze 147 testów padało, na osobnych 151/151; `npm test`. Zostało dla użytkownika: ochrona gałęzi `Enginev3` na GitHubie.
