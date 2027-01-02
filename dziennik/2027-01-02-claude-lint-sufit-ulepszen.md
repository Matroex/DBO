# [lekcja z #247] Cel ulepszenia z questa zawsze z sufitem
Harness: AGENTS.md, engine-v3/eslint.config.mjs, engine-v3/eslint-suppressions.json, engine-v3/tools/upgrade-ceiling-rule.test.mjs
Nauka: domyślny sufit 10 w `questUpgradeDestination` pomija opublikowany limit; lint wymaga czwartego argumentu.
Zrobione: reguła pada na `studio-audit.mjs` i `studio-quest-objectives.mjs`; oba są zapisane jako stary dług, bo poprawia je 6jHm4JpCpJF8Fg6q. Po poprawce: `npm run lint -- --prune-suppressions`.
