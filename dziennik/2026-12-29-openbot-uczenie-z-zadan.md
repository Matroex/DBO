# Uczenie z zadań: lekcje dla następnego agenta, limity CI, bramka scalania z aktualnej bazy

Harness: engine-v3/tools/lessons.test.mjs, engine-v3/tools/harness.test.mjs, engine-v3/tools/merge-gate.mjs, .github/workflows/engine-v3.yml, AGENTS.md, docs/agents/orchestration.md

Nauka: przed zmianą plików czytasz lekcje wcześniejszych PR-ów o tych plikach (`lessons.mjs`); zwis CI kończy się limitem czasu, a stara bramka scalania sama odmawia.

- `lessons.mjs` czyta linie „Nauka:” z dziennika przez merge, który je przyniósł; dotąd były zapisywane, ale żadne zadanie ich nie dostawało. Pomysł z [poradnika o uczących się zespołach](https://x.com/0xRafy/status/2133971218634035204).
- CI 2026-12-29: checkout wisiał 64, 19 i 5 minut (przebiegi 52464085880, 52421923737, 52426471304). Limity: test 10, harness 5, części bazy 20 minut.
- #121 scaliła bramka ze wspólnego klonu bez warunku aktualności. Skrypt porównuje się teraz z wersją na `Enginev3`.
- Próba instrukcji (18 przebiegów) nie dała podstaw do cięcia: `docs/raporty/2026-12-29-proba-instrukcji.md`.
- Z tabeli w `AGENTS.md` usunięte trzy wiersze, których test sam mówi, co poprawić (składnia, porty proxy, skrypty skilli). Bramki zostają.
