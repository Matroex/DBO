# 0004. Osobna sesja na task i na review, orkiestrator nie implementuje

Data: 2026-12-27. Status: przyjęte (decyzja użytkownika).

## Kontekst

Przy wielu zadaniach naraz jedna sesja miesza konteksty, a autor oceniający własną zmianę powtarza swoje założenia. Zasady były tylko częściowo zapisane (kroki w `issue-tracker.md`), reszta żyła w rozmowach.

## Decyzja

Zasady są w [docs/agents/orchestration.md](../agents/orchestration.md).

## Odrzucone

- Subagent albo `/fork` jako wykonawca lub recenzent: dzieli kontekst i założenia sesji, która go tworzy.
- Merge na samej ocenie: ocena nie widzi czerwonego CI ani konfliktu.

## Skutki

Więcej sesji i tokenów na task. Subagenci nadal pomagają wewnątrz sesji (rozpoznanie, dokumentacja, wstępny przegląd), ale nie zastępują sesji review. Zasad nie wymusza żadna bramka: pilnuje ich orkiestrator.
