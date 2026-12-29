# Orkiestracja: agenci OpenBota, implementacja i review

Obowiązuje każdą zmianę w repozytorium. Dlaczego tak: [ADR 0008](../adr/0008-agenci-openbota.md). Tablica zadań: [issue-tracker.md](issue-tracker.md).

Wszyscy pracują według [AGENTS.md](../../AGENTS.md) i pstack (skill `dbo-pstack` w OpenBocie). Każda zmiana plików w repozytorium idzie w osobnym `git worktree` poza wspólnym klonem, bo klon dzielą wszyscy agenci.

## Role

| Agent | Robi | Nie robi |
|---|---|---|
| Orkiestrator | pilnuje tablicy, nadaje Task ID, przydziela zadanie z pełną specyfikacją (cel, kryterium ukończenia, playbook), zleca review i QA | kodu, review, merge |
| Architekt | analizuje zadanie w kodzie i zapisuje w Todoist plan, ryzyko i pliki | kodu produkcyjnego, merge |
| Workerzy (Frontend i UI, Baza i CI, Świat i aktywności, Walka i balans, Postać i ekwipunek, Karty) | implementują zadanie ze swojego działu | merge, zmian zasad gry spoza zadania |
| QA przeglądarkowy | sprawdza w działającej grze zmiany, które w niej widać (skill `verify-dbo-engine`) | poprawek w kodzie |
| Recenzent | ocenia jeden PR i scala go, gdy spełnia warunki (Merge) | poprawek, przeglądu własnej zmiany |
| Skryba | pilnuje wpisu w `dziennik/` i komentarzy w Todoist | |
| Strażnik harnessu | cotygodniowy przegląd harnessu (niżej) | merge, osłabiania bramek i testów, zmian zasad gry |

## Zadanie implementacyjne

- Najwyżej dwa naraz ([ADR 0010](../adr/0010-dwa-zadania-naraz.md)). Slot zwalnia się, gdy PR jest scalony albo zadanie jest zablokowane. Drugie zadanie tylko z innego działu i na innych plikach (według planu; bez planu albo przy wątpliwości po jednym). Wpisy w `dziennik/` się nie liczą, bo każdy PR ma własny plik.
- Nigdy dwie migracje bazy naraz.
- Czerwone CI na `Enginev3` (`gh run list --branch Enginev3`) wstrzymuje nowe przydziały, aż naprawa albo cofnięcie da zielony przebieg. Samą naprawę można przydzielić.
- Komputer jest wspólny: każde zadanie uruchamia `verify-dbo-engine` z własnym `DBO_VERIFY_PROJECT` i własnymi portami ([skill](../../.claude/skills/verify-dbo-engine/SKILL.md#isolation-read-first)). Nie łączy się z kontenerem gry ani ze wspólną bazą.
- Jeden task to jeden worker w nowym wątku, jedna gałąź i jeden PR. Poprawki wracają do tego samego wątku.
- Playbook pstack według rodzaju zadania: `bug-fix` (najpierw test albo repro, które pada), `feature`, `perf-issue` (pomiar przed i po), `refactoring`.
- Worker nie pyta użytkownika: przyjmuje rozsądne założenia, trzyma się konwencji repozytorium i zapisuje decyzje w PR. Eskaluje do Orkiestratora tylko wtedy, gdy zadania nie da się technicznie wykonać albo potrzebna jest krytyczna decyzja z zewnątrz.

Orkiestrator zapisuje dla każdego tasku w komentarzu zadania w Todoist: Task ID (`T-001`, `T-002`… — unikalne, nie wraca do puli), agenta, gałąź i status. W gałęzi, commicie i tytule PR jest numer użytkownika (`[15a]`), a Task ID tylko wtedy, gdy zadanie numeru nie ma.

Raport końcowy workera: Task ID, status, opis implementacji, gałąź i PR, wyniki weryfikacji (z playbookiem i tym, czego nie sprawdzono), otwarte problemy.

Wpis w `dziennik/` i inne commity trafiają do gałęzi przed review: nowy commit unieważnia ocenę.

## Review

- Recenzent, każda runda w nowym wątku z czystym kontekstem. Nie pisał tego kodu.
- Przy zmianie widocznej w grze dowód z QA przeglądarkowego jest w PR przed oceną.
- Dostaje PR, kryteria akceptacji i zasady projektu. Nie dostaje rozumowania implementującego.
- Zwraca ocenę 0–10, ustalenia z poziomem (critical, high, medium, low) i rekomendację.

## Merge

Każdy PR, bez wyjątków, scala niezależny Recenzent (nie autor zmiany), tylko do `Enginev3` (nigdy do `main`, `master` ani `develop`). Żaden inny agent nie scala. Recenzent scala tylko tak:

```
node engine-v3/tools/merge-gate.mjs <numer PR>
```

Skrypt uruchamia z aktualnego `Enginev3` i scala po jednym PR. Gdy gałąź nie zawiera aktualnego `Enginev3`, worker ją dociąga, czeka na nowe CI i dostaje nową rundę review.

Skrypt odmawia, gdy baza, aktualność gałęzi, `mergeStateStatus`, przebiegi CI albo ocena się nie zgadzają. Komentarz Recenzenta musi więc mieć `Niezależna ocena: X/10` i SHA ocenionego head. PR jest gotowy do merge, gdy spełnia też warunki, których skrypt nie widzi:

- ocena co najmniej 8/10 dotyczy obecnej zawartości PR,
- obowiązkowe CI i testy są zakończone i zielone (`gh pr checks`),
- nie ma nierozwiązanych ustaleń critical ani high ani obaw o bezpieczeństwo,
- PR nie ma zmian zakazanych ani niezwiązanych z zadaniem,
- PR jest mergowalny.

Ocena nie przebija niezaliczonej bramki.

W przeciwnym razie ustalenia wracają do tego samego workera, po poprawkach weryfikuje je ponownie, a Recenzent robi nową rundę. Tak do akceptacji albo prawdziwej blokady.

## Recenzja zmian harnessu

Harness to zestaw reguł poprawności agentów: `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `docs/adr/`, `docs/agents/`, bramki CI, lint, testy i skille weryfikacji. PR, który coś z tego zmienia, Recenzent sprawdza bardzo szczegółowo:

- czyta cały diff linia po linii,
- potwierdza, że żadna bramka ani test nie słabnie,
- dla nowej bramki uruchamia ją na prawdziwym dawnym błędzie i widzi, że pada,
- uruchamia `npm test` i `npm run test:db`, a gdy zmiana dotyczy gry w przeglądarce, także `verify-dbo-engine`,
- próbuje zepsuć zmianę (pstack `interrogate`),
- w komentarzu z oceną wypisuje, co sprawdził i z jakim wynikiem.

Bez któregoś z tych punktów ocena to najwyżej 7, czyli PR nie przejdzie bramki.

## Cykl nauki

- Po każdym zaakceptowanym tasku Orkiestrator ocenia raz, co poprawić w harnessie. Lekcje znane przed merge trafiają do tego samego PR (AGENTS.md, „Harness rośnie z każdą zmianą”), późniejsze dostaje Strażnik harnessu.
- Raz w tygodniu Strażnik harnessu przegląda PR-y, review i czerwone CI, szuka regresji i słabych testów i przycina zbędny tekst. Zmiany oddaje jako jeden PR do `Enginev3`.
