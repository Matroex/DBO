# Dwa zadania implementacyjne naraz

Harness: AGENTS.md, docs/agents/orchestration.md, docs/adr/0010-dwa-zadania-naraz.md, engine-v3/tools/merge-gate.mjs, engine-v3/tools/test-db.mjs

Nauka: Gałąź bez aktualnego Enginev3 nie przechodzi bramki scalania, bo GitHub bez ochrony gałęzi pokazuje ją jako CLEAN.

Limit dwóch zadań, `node --test` po 4 pliki naraz, porzucone bazy `test:db` usuwa następny przebieg.
