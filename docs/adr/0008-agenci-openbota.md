# 0008. Agenci OpenBota zamiast sesji w aplikacji Claude

Data: 2026-12-28. Status: przyjęte (decyzja użytkownika). Zastępuje [0005](0005-sesja-na-task-i-niezalezne-review.md).

## Kontekst

Pracę przejął zespół stałych agentów OpenBota z podziałem na role i działy. Zasady w repozytorium nadal kazały tworzyć sesje przez `start_session` w aplikacji Claude i pozwalały orkiestratorowi scalać.

## Decyzja

Role, kolejność i review są w [docs/agents/orchestration.md](../agents/orchestration.md). Z 0005 zostaje: orkiestrator nie implementuje, review robi ktoś, kto nie pisał kodu, w czystym kontekście, a warunki merge się nie zmieniają. Nowe: implementacja idzie po jednym zadaniu naraz według pstack, scala wyłącznie użytkownik, a harness ma cotygodniowy przegląd.

## Odrzucone

- Sesje w aplikacji Claude obok agentów OpenBota: dwa układy to dwa źródła prawdy.

## Skutki

Zakazu scalania przez agentów nic w repozytorium w pełni nie wymusza: hook w `.claude/settings.json` odmawia tylko `gh pr merge` i tylko tam, gdzie działają hooki Claude Code. Reszty pilnują profile agentów.
