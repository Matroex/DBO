# Orkiestrator, sesje tasków i review

Obowiązuje każdą zmianę w repozytorium. Dlaczego tak: [ADR 0005](../adr/0005-sesja-na-task-i-niezalezne-review.md). Tablica zadań: [issue-tracker.md](issue-tracker.md).

## Role

- **Orkiestrator** (główna sesja) nie implementuje. Przyjmuje zadania, nadaje Task ID, tworzy podczaty, daje im pełną specyfikację, monitoruje je, koordynuje poprawki i akceptację, scala i uruchamia cykl nauki.
- **Sesja tasku** implementuje dokładnie jeden task.
- **Recenzent** (agent w tle orkiestratora) ocenia dokładnie jeden PR i nic w nim nie zmienia.

## Sesja tasku

- Podczat w aplikacji Claude (`start_session`), z czystym kontekstem i własnym worktree. `claude --bg` nie wchodzi w grę (auto mode blokuje je orkiestratorowi); `/fork` i subagent go nie zastępują.
- Aplikacja pozwala go utworzyć tylko w turze rozpoczętej wiadomością użytkownika, nie po raporcie sesji ani innym zdarzeniu. Dlatego po jednym tasku naraz; następny po wiadomości użytkownika, a gdy tura jej nie ma, orkiestrator proponuje sesję (karta do kliknięcia).
- Pracuje według [AGENTS.md](../../AGENTS.md) i PStack.
- Nie pyta użytkownika: przyjmuje rozsądne założenia, trzyma się konwencji repozytorium i zapisuje decyzje w PR. Eskaluje do orkiestratora tylko wtedy, gdy zadania nie da się technicznie wykonać albo potrzebna jest krytyczna decyzja z zewnątrz.
- Zakończonej sesji nie używa się do innego zadania.

Orkiestrator śledzi dla każdego tasku: Task ID (`T-001`, `T-002`… — unikalne, nie wraca do puli), ID sesji, gałąź i status. Zapisuje je w komentarzu zadania w Todoist. W gałęzi, commicie i tytule PR jest numer użytkownika (`[15a]`), a Task ID tylko wtedy, gdy zadanie numeru nie ma.

Raport końcowy sesji: Task ID, ID sesji, status, opis implementacji, gałąź i PR, wyniki weryfikacji, otwarte problemy.

## Review

- Agent w tle wewnątrz orkiestratora, nie osobny czat (osobne czaty są tylko dla tasków z Todoist). Do każdej rundy nowy, z czystym kontekstem (nie `/fork`): nie pisał tego kodu i nie oceniał go wcześniej.
- Dostaje PR, kryteria akceptacji i zasady projektu. Nie dostaje rozumowania implementującego.
- Zwraca ocenę 0–10, ustalenia z poziomem (critical, high, medium, low) i rekomendację.

## Merge

Orkiestrator scala sam, tylko do `Enginev3` (nigdy do `main`, `master` ani `develop`), i tylko tak:

```
node engine-v3/tools/merge-gate.mjs <numer PR>
```

Skrypt scala dokładnie sprawdzony commit i odmawia, gdy baza, `mergeStateStatus`, przebiegi CI albo ocena się nie zgadzają. Komentarz recenzenta musi więc mieć `Niezależna ocena: X/10` i SHA ocenionego head. Warunki, w tym te, których skrypt nie widzi:

- ocena co najmniej 8/10 dotyczy obecnej zawartości PR,
- obowiązkowe CI i testy są zakończone i zielone (`gh pr checks`),
- nie ma nierozwiązanych ustaleń critical ani high ani obaw o bezpieczeństwo,
- PR nie ma zmian zakazanych ani niezwiązanych z zadaniem,
- PR jest mergowalny, a gałąź docelowa w nim aktualna.

Ocena nie przebija niezaliczonej bramki.

W przeciwnym razie nie ma merge: ustalenia wracają do tej samej sesji implementującej, po poprawkach ona weryfikuje je ponownie, a nowy recenzent robi review. Tak do akceptacji albo prawdziwej blokady. Jeden task to jedna sesja implementacji, a jeden PR to jeden proces review (wszystkie jego rundy).

## Cykl nauki

Po każdym zaakceptowanym tasku orkiestrator robi jedną ocenę, co poprawić w harnessie. Lekcje znane przed merge trafiają do tego samego PR (AGENTS.md, „Harness rośnie z każdą zmianą”); nowy task dostaje tylko to, co wyszło po akceptacji.
