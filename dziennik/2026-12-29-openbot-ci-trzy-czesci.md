# [harness] CI bazy w trzech równoległych częściach
Harness: .github/workflows/engine-v3-db.yml, engine-v3/tools/harness.test.mjs, AGENTS.md
Nauka: wymagany check po podziale musi czekać na każdą część i mieć always(), bo pominięty job merge-gate liczy jako zielony.
Decyzja właściciela: joby `suite`, `stack`, `online` obok siebie, `schema` tylko zbiera ich wyniki. Kroki te same; `stack` i `online` budują `dist/` same, bo wcześniej robił to `npm test` w tym samym jobie.
