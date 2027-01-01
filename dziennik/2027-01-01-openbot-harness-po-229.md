## 2027-01-01 — OpenBot — Poprawki harnessu po recenzji #229

Harness: engine-v3/tools/merge-gate.mjs, engine-v3/tools/own-key-rule.mjs, engine-v3/test/tower-dialogs.test.mjs, engine-v3/eslint.config.mjs
Nauka: bramka oparta na liście plików musi czytać całą listę i odmawiać, gdy jest niepełna.

- Zrobione: `merge-gate.mjs` czyta pliki PR stronami (PR #184: 774 pliki, `gh pr view` pokazywał 100) i odmawia przy niepełnej liście; widzi przeniesienie testu z `test/`; dług lintu, dług typów i `package.json` to zmiana harnessu; pusty szablon `interrogate:` i „nie uruchomiono” nie przechodzą. `local/own-key` łapie `held[id]`, `String(m.id)`, `??=` i `||=`. Test okien wieży i Kaio pada bez limitu nadrabiania 100 ms. Z `towerPace` zniknęła martwa połowa o `runManualTowerPulse` (puls 25 ms pilnuje `tower-cadence.test.mjs`).
- Zostało: 17 starych odczytów po id zamrożonych w `eslint-suppressions.json` (kod gry, osobne zadanie). Własny `setInterval` w `play.mjs` lub zamiast `autoSend` z tym samym okresem nadal przechodzi.
