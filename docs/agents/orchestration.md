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
- Orkiestrator dołącza do przydziału wynik `node engine-v3/tools/lessons.mjs <pliki z planu>`, czyli lekcje z wcześniejszych PR-ów o tych plikach.
- Czerwone CI na `Enginev3` (`gh run list --branch Enginev3`) wstrzymuje nowe przydziały, aż naprawa albo cofnięcie da zielony przebieg. Samą naprawę można przydzielić.
- Komputer jest wspólny: każde zadanie uruchamia `verify-dbo-engine` z własnym `DBO_VERIFY_PROJECT` i własnymi portami ([skill](../../.claude/skills/verify-dbo-engine/SKILL.md#isolation-read-first)). Nie łączy się z kontenerem gry ani ze wspólną bazą.
- Jeden task to jeden worker w nowym wątku, jedna gałąź i jeden PR. Wyjątek: 2–3 małe pokrewne taski z tej samej części gry idą jako pakiet: jeden worker, jedna gałąź i jeden PR ([ADR 0023](../adr/0023-pakiet-malych-zadan.md)). Każdy task ma osobny commit z jego numerem albo Task ID, a tytuł, opis PR i wpis w `dziennik/` wymieniają wszystkie. Pakiet zajmuje jeden slot. Poprawki wracają do tego samego wątku.
- Playbook pstack według rodzaju zadania: `bug-fix` (najpierw test albo repro, które pada), `feature`, `perf-issue` (pomiar przed i po, na danych, które mierzona odpowiedź naprawdę niesie, np. z zapisanymi graczami), `refactoring`.
- Worker nie pyta użytkownika: przyjmuje rozsądne założenia, trzyma się konwencji repozytorium i zapisuje decyzje w PR. Eskaluje do Orkiestratora tylko wtedy, gdy zadania nie da się technicznie wykonać albo potrzebna jest krytyczna decyzja z zewnątrz.

Orkiestrator zapisuje dla każdego tasku w komentarzu zadania w Todoist: Task ID (`T-001`, `T-002`… — unikalne, nie wraca do puli), agenta, gałąź i status. W gałęzi, commicie i tytule PR jest numer użytkownika (`[15a]`), a Task ID tylko wtedy, gdy zadanie numeru nie ma.

Raport końcowy workera: Task ID, status, opis implementacji, gałąź i PR, wyniki weryfikacji (z playbookiem i tym, czego nie sprawdzono), otwarte problemy.

Wpis w `dziennik/` i inne commity trafiają do gałęzi przed review: nowy commit unieważnia ocenę.

## Review

- Recenzent, każda runda w nowym wątku z czystym kontekstem. Nie pisał tego kodu.
- Przy zmianie widocznej w grze dowód z QA przeglądarkowego jest w PR przed oceną.
- Dostaje PR, kryteria akceptacji i zasady projektu. Nie dostaje rozumowania implementującego.
- Zwraca ocenę 0–10, ustalenia z poziomem (critical, high, medium, low) i rekomendację.

## Kolejka recenzji

[ADR 0014](../adr/0014-kolejka-recenzji.md). Implementują nadal najwyżej dwa zadania naraz, ale recenzja i merge idą po jednym PR.

- Kolejność ustala Orkiestrator. Następny PR czeka: nie dociąga `Enginev3` i nie idzie do Recenzenta, aż poprzedni zostanie scalony. PR, który wraca do poprawek, wypada z kolejki i nie blokuje następnych.
- Gdy przychodzi jego kolej, worker dociąga `Enginev3`, czeka na zielone CI i dopiero wtedy zgłasza head.
- Recenzent zaczyna każdą rundę i powtórkę od bramki, z aktualnego `Enginev3`:

  ```
  node engine-v3/tools/merge-gate.mjs --review <numer PR>
  ```

  Gdy odmawia, niczego nie ocenia i odsyła PR z jej komunikatem.
- Osobne sesje właściciela scalają poza kolejką. Gdy baza urośnie w trakcie recenzji, PR nie traci miejsca: worker dociąga `Enginev3`, a Recenzent robi powtórkę według [Bez powtórek](#bez-powtórek).

## Merge

Każdy PR, bez wyjątków, scala niezależny Recenzent (nie autor zmiany), tylko do `Enginev3` (nigdy do `main`, `master` ani `develop`). Żaden inny agent nie scala. Recenzent scala tylko tak:

```
node engine-v3/tools/merge-gate.mjs <numer PR>
```

Skrypt uruchamia z aktualnego `Enginev3` (inaczej sam odmawia) i scala po jednym PR. Gdy gałąź nie zawiera aktualnego `Enginev3`, worker ją dociąga w swojej [kolejce](#kolejka-recenzji), czeka na nowe CI i dostaje nową ocenę (zakres: [Bez powtórek](#bez-powtórek)).

Skrypt odmawia, gdy baza, aktualność gałęzi, `mergeStateStatus`, przebiegi CI albo ocena się nie zgadzają. Komentarz Recenzenta musi więc mieć `Niezależna ocena: X/10` i SHA ocenionego head. PR jest gotowy do merge, gdy spełnia też warunki, których skrypt nie widzi:

- ocena co najmniej 8/10 dotyczy obecnej zawartości PR,
- obowiązkowe CI i testy są zakończone i zielone (`gh pr checks`),
- nie ma nierozwiązanych ustaleń critical ani high ani obaw o bezpieczeństwo,
- PR nie ma zmian zakazanych ani niezwiązanych z zadaniem,
- PR jest mergowalny.

Ocena nie przebija niezaliczonej bramki.

W przeciwnym razie ustalenia wracają do tego samego workera, po poprawkach weryfikuje je ponownie, a Recenzent robi nową rundę. Tak do akceptacji albo prawdziwej blokady.

## Bez powtórek

Dwa skróty ([ADR 0011](../adr/0011-recenzja-bez-powtorek.md), [ADR 0014](../adr/0014-kolejka-recenzji.md)). PR harnessu to taki, który zmienia reguły, bramki (także test wymieniony w tabeli `AGENTS.md`), lint (także zamrożony dług lintu i typów), `engine-v3/package.json`, CI, skille weryfikacji, cokolwiek w `engine-v3/tools/` albo zmienia, przenosi lub usuwa istniejący plik testu. Same nowe pliki testów i wpis w `dziennik/` nie robią z PR-a harnessu. Pierwsza runda PR-a harnessu jest zawsze pełna, z [własnym uruchomieniem testów](#recenzja-zmian-harnessu), i żaden skrót jej nie dotyczy.

| Co zmienia PR | Pierwsza runda | Po samym dociągnięciu `Enginev3` |
|---|---|---|
| reguły, bramki, lint, CI, skille weryfikacji, `engine-v3/tools/` | pełna | pełna |
| istniejący test, a nic z wiersza wyżej | pełna | powtórka, gdy bez konfliktów (`--remerge-diff` pusty) i bez własnych commitów autora; inaczej pełna |
| reszta | skrót „Zielone CI” | powtórka; własne commity autora ocenia |

**Zielone CI zamiast powtórki.** Recenzent nie powtarza lokalnie `npm test` (check `test`) ani `npm run test:db` (check `schema`), gdy przebieg tego checku jest zakończony i zielony na dokładnie ocenianym head. Gdy przebiegu nie ma, nie skończył się, jest czerwony, anulowany, pominięty albo dotyczy innego head, uruchamia ten zestaw sam. Pojedyncze testy, repro i mutacje nadal uruchamia, gdy tego wymaga ocena. Komentarz z oceną podaje head i linki do przebiegów CI, na które się powołuje.

**Sama aktualizacja o `Enginev3`.** Gdy PR ma już ocenę dla head `STARY`, a gałąź tylko dociągnięto, Recenzent nie robi rundy od nowa, tylko sprawdza różnicę i CI nowego head `NOWY`:

```
git merge-base --is-ancestor STARY NOWY                      # musi się udać: bez rebase i force-push
git log --no-merges STARY..NOWY --not origin/Enginev3        # własne commity autora
git log --merges STARY..NOWY --not origin/Enginev3           # każde scalenie z tej listy: git show --remerge-diff <sha>
git diff STARY...origin/Enginev3                             # co doszło w bazie
```

Oceny wymaga zakres, w którym:

- doszły własne commity autora (ocenia te commity),
- scalenie rozwiązywało konflikty albo ma ręczne zmiany (`--remerge-diff` niepusty),
- nowa baza rusza te same pliki co PR albo to samo zachowanie: kod, który PR woła lub który woła PR, te same tabele, blokady lub reguły gry (ocenia ich działanie razem).

W powtórce Recenzent nie uruchamia lokalnie pełnych testów, także gdy PR zmienia istniejące testy. Nieudane pierwsze polecenie albo scalenie z inną gałęzią niż `Enginev3` to pełna runda. Gdy nie da się rozstrzygnąć, czy zachowanie się styka, też. Wszystkie checki muszą być zielone na `NOWY`; dopiero wtedy idzie nowy komentarz z `Niezależna ocena: X/10`, SHA `NOWY`, SHA `STARY`, wynikiem każdego z czterech sprawdzeń i linkami do CI. Ocena bez nowego SHA nie przechodzi `merge-gate.mjs`. Ustalenia z poprzedniej rundy zostają w mocy.

## Recenzja zmian harnessu

Dotyczy każdej pełnej rundy; po samym dociągnięciu bazy obowiązuje tabela w [Bez powtórek](#bez-powtórek).

Harness to zestaw reguł poprawności agentów: `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `docs/adr/`, `docs/agents/`, bramki CI, lint, testy i skille weryfikacji. PR, który coś z tego zmienia, Recenzent sprawdza bardzo szczegółowo:

- czyta cały diff linia po linii,
- potwierdza, że żadna bramka ani test nie słabnie,
- dla nowej bramki uruchamia ją na prawdziwym dawnym błędzie i widzi, że pada,
- uruchamia `npm test` i `npm run test:db`, a gdy zmiana dotyczy gry w przeglądarce, także `verify-dbo-engine`,
- próbuje zepsuć zmianę (pstack `interrogate`),
- w komentarzu z oceną wypisuje, co sprawdził i z jakim wynikiem, w tym osobną linię `interrogate: <kto atakował i wynik>`.

Bez tej linii `merge-gate.mjs` nie scali PR-a harnessu. W powtórce linia wskazuje head, z którego pochodzi przebieg. Skrypt widzi tylko ten zapis, nie sam przebieg.

Bez któregoś z tych punktów ocena to najwyżej 7, czyli PR nie przejdzie bramki.

## Cykl nauki

- Po każdym zaakceptowanym tasku Orkiestrator ocenia raz, co poprawić w harnessie. Lekcje znane przed merge trafiają do tego samego PR (AGENTS.md, „Harness rośnie z każdą zmianą”), późniejsze dostaje Strażnik harnessu.
- Raz w tygodniu Strażnik harnessu przegląda PR-y, review i czerwone CI, szuka regresji i słabych testów i przycina zbędny tekst. Sprawdza też, czy lekcje z poprzedniego przeglądu zadziałały: gdy ten sam błąd wrócił, przenosi zabezpieczenie na wyższy poziom. Poprawki użytkownika i ustalenia review liczy razem; co zdarzyło się dwa razy, dostaje bramkę. Zmiany oddaje jako jeden PR do `Enginev3`.
