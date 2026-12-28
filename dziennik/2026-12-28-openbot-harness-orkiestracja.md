# [harness] Orkiestracja na agentach OpenBota

Harness: AGENTS.md, docs/agents/orchestration.md, docs/agents/issue-tracker.md, docs/adr/0008-agenci-openbota.md
Nauka: zadania przydziela się agentom OpenBota, nie sesjom `start_session`; scala tylko niezależny Recenzent, od oceny 8/10, a zmiany harnessu recenzuje bardzo szczegółowo.

Zrobione: role agentów, jedno zadanie implementacyjne naraz według pstack, cotygodniowy przegląd harnessu, ADR 0008 zastępuje 0005. `merge-gate.mjs` i jego testy bez zmian. Sprawdzone: `npm test`, `npm run test:db`, `harness-gate`. Zostało: recenzja i merge przez Recenzenta.
