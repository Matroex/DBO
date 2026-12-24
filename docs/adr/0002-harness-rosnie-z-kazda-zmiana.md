# 0002. Harness rośnie z każdą zmianą

Data: 2026-12-24. Status: przyjęte.

## Kontekst

Reguła „popraw harness, gdy użytkownik poprawia Cię drugi raz” była samym tekstem. Przy równoległych PR-ach ten sam błąd wracał: konflikty w `DZIENNIK.md` (dwa razy w PR 44), testy, które przechodzą po usunięciu zabezpieczenia (PR 30, 35, 44), dane jednego testu bazy widoczne w innym (PR 35).

## Decyzja

Każdy PR z kodem dodaje własny plik w `dziennik/`, który wskazuje zmieniony w tym PR element harnessu i mówi w zdaniu, czego uczy. Sprawdza to `engine-v3/tools/harness-gate.mjs`. `DZIENNIK.md` jest zamkniętym archiwum.

## Odrzucone

- Wymóg zmiany w `AGENTS.md` w każdym PR: plik puchnie, a czyta go każdy agent.
- Dowolny diff w plikach harnessu, bez wpisu: każdy test przechodzi bramkę i nikt nie nazywa lekcji.
- Deklaracja w opisie PR: nie zostaje w repozytorium.
- `merge=union` dla `DZIENNIK.md`: według zgłoszeń społeczności GitHub nie stosuje go przy scalaniu PR (w dokumentacji GitHuba potwierdzenia nie ma).

## Skutki

Bramka sprawdza formę, nie sens: test z samym dopisanym komentarzem ją przejdzie, to ocenia review. Test przy feature liczy się jako aktualizacja, bo od tej pory pilnuje zachowania.
