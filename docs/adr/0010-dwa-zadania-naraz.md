# 0010. Dwa zadania implementacyjne naraz

Data: 2026-12-29. Status: przyjęte (decyzja użytkownika). Zmienia limit z [0008](0008-agenci-openbota.md).

## Kontekst

Po jednym zadaniu zespół czekał na każde review i CI. `Enginev3` nie ma ochrony gałęzi, więc `mergeStateStatus=CLEAN` nie mówi, czy CI i review widziały to, co scalono w międzyczasie: #106, #108 i #109 scalono z gałęziami bez 3, 2 i 4 commitów bazy.

## Decyzja

Najwyżej dwa zadania naraz, na warunkach z [orkiestracji](../agents/orchestration.md#zadanie-implementacyjne). `merge-gate.mjs` odmawia, gdy head nie zawiera aktualnego `Enginev3`.

## Odrzucone

- Ochrona gałęzi w ustawieniach GitHuba: to ustawienie poza repozytorium, którego żaden test nie pilnuje.
- Wspólna baza albo kontener gry dla obu zadań: jedno psułoby dowody drugiego.

## Skutki

Drugi z dwóch gotowych PR-ów trzeba dociągnąć i ocenić od nowa. Między sprawdzeniem a scaleniem mija kilka sekund, więc scalenia idą po jednym.
