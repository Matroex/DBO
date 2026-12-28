# 0005. Osobna sesja na task, niezależny recenzent na review, orkiestrator nie implementuje

Data: 2026-12-27. Status: zastąpione przez [0008](0008-agenci-openbota.md).

## Kontekst

Przy wielu zadaniach naraz jedna sesja miesza konteksty, a autor oceniający własną zmianę powtarza swoje założenia. Zasady były tylko częściowo zapisane (kroki w `issue-tracker.md`), reszta żyła w rozmowach.

## Decyzja

Zasady są w [docs/agents/orchestration.md](../agents/orchestration.md).

## Odrzucone

- Subagent jako wykonawca albo `/fork` jako wykonawca lub recenzent: dzieli kontekst i założenia sesji, która go tworzy.
- Osobny czat na każde review: użytkownik chce czatów tylko dla tasków z Todoist. Recenzentem jest nowy agent w tle z czystym kontekstem.
- Merge na samej ocenie: ocena nie widzi czerwonego CI ani konfliktu.

## Skutki

Więcej sesji i tokenów na task. Subagenci nadal pomagają wewnątrz sesji (rozpoznanie, dokumentacja, wstępny przegląd), ale nie zastępują recenzenta. Merge sprawdza bramka (niżej); reszty pilnuje orkiestrator.

## Uzupełnienie 2026-12-27: jak powstaje sesja i jak się scala

- Sesja tasku to podczat w aplikacji (`start_session`), nie `claude --bg`: auto mode blokuje je orkiestratorowi, a użytkownik chce widzieć czaty w aplikacji. Podczat powstaje tylko w turze rozpoczętej wiadomością użytkownika, więc taski idą po jednym.
- Warunki merge sprawdzane ręcznie zawiodły (PR 90 scalony, gdy jedyna ocena to 5/10 dla starszego commita), więc scala `engine-v3/tools/merge-gate.mjs`, a hook odmawia `gh pr merge`. Ochrona gałęzi na GitHubie byłaby silniejsza, ale to ustawienie repozytorium i należy do użytkownika; sam `gh` i przycisk na stronie bramkę omijają.
