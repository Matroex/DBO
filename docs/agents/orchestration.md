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
| Recenzent | ocenia jeden PR | poprawek, merge |
| Skryba | pilnuje wpisu w `dziennik/` i komentarzy w Todoist | |
| Strażnik harnessu | cotygodniowy przegląd harnessu (niżej) | merge, osłabiania bramek i testów, zmian zasad gry |

## Zadanie implementacyjne

- Naraz jedno: Orkiestrator przydziela następne, gdy poprzedni PR przeszedł review i CI albo zadanie jest zablokowane. Czekanie na merge użytkownika nie wstrzymuje kolejki.
- Jeden task to jeden worker w nowym wątku, jedna gałąź i jeden PR. Poprawki wracają do tego samego wątku.
- Playbook pstack według rodzaju zadania: `bug-fix` (najpierw test albo repro, które pada), `feature`, `perf-issue` (pomiar przed i po), `refactoring`.
- Worker nie pyta użytkownika: przyjmuje rozsądne założenia, trzyma się konwencji repozytorium i zapisuje decyzje w PR. Eskaluje do Orkiestratora tylko wtedy, gdy zadania nie da się technicznie wykonać albo potrzebna jest krytyczna decyzja z zewnątrz.

Orkiestrator zapisuje dla każdego tasku w komentarzu zadania w Todoist: Task ID (`T-001`, `T-002`… — unikalne, nie wraca do puli), agenta, gałąź i status. W gałęzi, commicie i tytule PR jest numer użytkownika (`[15a]`), a Task ID tylko wtedy, gdy zadanie numeru nie ma.

Raport końcowy workera: Task ID, status, opis implementacji, gałąź i PR, wyniki weryfikacji (z playbookiem i tym, czego nie sprawdzono), otwarte problemy.

Wpis w `dziennik/` i inne commity trafiają do gałęzi przed review: nowy commit unieważnia ocenę.

## Review

- Recenzent, każda runda w nowym wątku z czystym kontekstem. Nie pisał tego kodu.
- Dostaje PR, kryteria akceptacji i zasady projektu. Nie dostaje rozumowania implementującego.
- Zwraca ocenę 0–10, ustalenia z poziomem (critical, high, medium, low) i rekomendację.

## Merge

Scala wyłącznie użytkownik, tylko do `Enginev3` (nigdy do `main`, `master` ani `develop`). Agenci nie scalają. Warunki sprawdza i scala dokładnie sprawdzony commit:

```
node engine-v3/tools/merge-gate.mjs <numer PR>
```

Skrypt odmawia, gdy baza, `mergeStateStatus`, przebiegi CI albo ocena się nie zgadzają. Komentarz Recenzenta musi więc mieć `Niezależna ocena: X/10` i SHA ocenionego head. PR jest gotowy do merge, gdy spełnia też warunki, których skrypt nie widzi:

- ocena co najmniej 8/10 dotyczy obecnej zawartości PR,
- obowiązkowe CI i testy są zakończone i zielone (`gh pr checks`),
- nie ma nierozwiązanych ustaleń critical ani high ani obaw o bezpieczeństwo,
- PR nie ma zmian zakazanych ani niezwiązanych z zadaniem,
- PR jest mergowalny, a gałąź docelowa w nim aktualna.

Ocena nie przebija niezaliczonej bramki.

W przeciwnym razie ustalenia wracają do tego samego workera, po poprawkach weryfikuje je ponownie, a Recenzent robi nową rundę. Tak do akceptacji albo prawdziwej blokady.

## Cykl nauki

- Po każdym zaakceptowanym tasku Orkiestrator ocenia raz, co poprawić w harnessie. Lekcje znane przed merge trafiają do tego samego PR (AGENTS.md, „Harness rośnie z każdą zmianą”), późniejsze dostaje Strażnik harnessu.
- Raz w tygodniu Strażnik harnessu przegląda PR-y, review i czerwone CI, szuka regresji i słabych testów i przycina zbędny tekst. Zmiany oddaje jako jeden PR do `Enginev3`.
