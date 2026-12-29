# 0008. Agenci OpenBota zamiast sesji w aplikacji Claude

Data: 2026-12-28. Status: przyjęte (decyzja użytkownika). Zastępuje [0005](0005-sesja-na-task-i-niezalezne-review.md).

## Kontekst

Pracę przejął zespół stałych agentów OpenBota z podziałem na role i działy. Zasady w repozytorium nadal kazały tworzyć sesje przez `start_session` w aplikacji Claude i pozwalały orkiestratorowi scalać.

## Decyzja

Role, kolejność i review są w [docs/agents/orchestration.md](../agents/orchestration.md). Z 0005 zostaje: orkiestrator nie implementuje, review robi ktoś, kto nie pisał kodu, w czystym kontekście, a merge idzie przez `merge-gate.mjs`. Nowe: implementacja idzie po jednym zadaniu naraz według pstack, a harness ma cotygodniowy przegląd. Limit jednego zadania zmienia [0010](0010-dwa-zadania-naraz.md). Decyzje użytkownika:

- Każdy PR scala niezależny Recenzent, gdy ocenia zmianę na co najmniej 8/10. Próg w `merge-gate.mjs` się nie zmienia.
- Zmiany harnessu mają bardzo szczegółową recenzję, bo harness to zestaw reguł poprawności agentów.

## Odrzucone

- Sesje w aplikacji Claude obok agentów OpenBota: dwa układy to dwa źródła prawdy.
- Scalanie przez orkiestratora albo użytkownika: ma to robić niezależny recenzent.

## Skutki

Skrypt sprawdza ocenę, CI i head, ale nie to, kto go uruchamia ani czy recenzja harnessu była szczegółowa: agenci działają na jednym koncie GitHub. Hook w `.claude/settings.json` odmawia tylko `gh pr merge` i tylko tam, gdzie działają hooki Claude Code. Reszty pilnują Recenzent i profile agentów.
