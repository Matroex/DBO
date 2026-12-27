# [T-001] Polityka orkiestratora, sesji tasków i review

Harness: AGENTS.md, docs/agents/orchestration.md, docs/agents/issue-tracker.md, docs/adr/0005-sesja-na-task-i-niezalezne-review.md
Nauka: orkiestrator nie implementuje, każdy task to osobna sesja, review robi nowy agent w tle, a ocena nie przebija niezaliczonej bramki.

Zapisane: orchestration.md, ADR 0005, odwołanie w AGENTS.md, kroki tablicy w issue-tracker.md bez powtarzania warunków merge, subagenci ECC tylko jako pomoc wewnątrz sesji. Sprawdzone: `npm test`, bramka harnessu. Zostało do decyzji użytkownika: ochrona gałęzi w ustawieniach GitHuba.
