# Orkiestrator, sesje tasków i review

Obowiązuje każdą zmianę w repozytorium. Dlaczego tak: [ADR 0004](../adr/0004-sesja-na-task-i-niezalezne-review.md). Tablica zadań: [issue-tracker.md](issue-tracker.md).

## Role

- **Orkiestrator** (główna sesja) nie implementuje. Przyjmuje zadania, nadaje Task ID, tworzy sesje, daje im pełną specyfikację, monitoruje je, koordynuje poprawki i akceptację, scala i uruchamia cykl nauki.
- **Sesja tasku** implementuje dokładnie jeden task.
- **Sesja review** ocenia dokładnie jeden PR i nic w nim nie zmienia.

## Sesja tasku

- Nowa, niezależna sesja Claude Code w tle (np. `claude --bg`) z czystym kontekstem i własnym worktree. `/fork` i subagent jej nie zastępują.
- Pracuje według [AGENTS.md](../../AGENTS.md) i PStack.
- Nie pyta użytkownika: przyjmuje rozsądne założenia, trzyma się konwencji repozytorium i zapisuje decyzje w PR. Eskaluje do orkiestratora tylko wtedy, gdy zadania nie da się technicznie wykonać albo potrzebna jest krytyczna decyzja z zewnątrz.
- Zakończonej sesji nie używa się do innego zadania.

Orkiestrator śledzi dla każdego tasku: Task ID (`T-001`, `T-002`… — unikalne, nie wraca do puli), ID sesji, gałąź i status. Zapisuje je w komentarzu zadania w Todoist.

Raport końcowy sesji: Task ID, ID sesji, status, opis implementacji, gałąź i PR, wyniki weryfikacji, otwarte problemy.

## Review

- Nowa, niezależna sesja w tle: nie pisała tego kodu i nie oceniała go wcześniej.
- Dostaje PR, kryteria akceptacji i zasady projektu. Nie dostaje rozumowania implementującego.
- Zwraca ocenę 0–10, ustalenia z poziomem (critical, high, medium, low) i rekomendację.

## Merge

Orkiestrator scala sam, tylko do `Enginev3` (nigdy do `main`, `master` ani `develop`) i tylko gdy wszystko naraz:

- ocena co najmniej 8/10 dotyczy obecnej zawartości PR,
- obowiązkowe CI i testy są zakończone i zielone (`gh pr checks`),
- nie ma nierozwiązanych ustaleń critical ani high ani obaw o bezpieczeństwo,
- PR nie ma zmian zakazanych ani niezwiązanych z zadaniem,
- PR jest mergowalny, a gałąź docelowa w nim aktualna.

Ocena nie przebija niezaliczonej bramki.

W przeciwnym razie nie ma merge: ustalenia wracają do tej samej sesji implementującej, po poprawkach ona weryfikuje je ponownie, a nowa sesja robi review. Tak do akceptacji albo prawdziwej blokady. Jeden task to jedna sesja implementacji, a jeden PR to jeden proces review (wszystkie jego rundy).

## Cykl nauki

Po każdym zaakceptowanym tasku orkiestrator ocenia, co poprawić w harnessie. Poprawka to nowy task (AGENTS.md, „Harness rośnie z każdą zmianą”).
