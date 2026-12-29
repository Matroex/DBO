# Próba instrukcji: czy teksty dla agentów zmieniają wynik (2026-12-29)

Wniosek: w tej próbie nie ma podstaw do wycinania. Jedyna różnica w punktach to wpis w dzienniku, który i tak wymusza `harness-gate`.

## Jak sprawdzone
- Kod `47586c31`, model `claude-sonnet-5-6`, tylko ustawienia projektu, bez MCP, gh, push i sieci.
- Zestawy: A pełne instrukcje (`AGENTS.md`, `docs/`, `GLOSSARY.md`, `engine-v3/docs`, skille repo); B komendy, `GLOSSARY.md`, `engine-v3/docs`; C same komendy. Bramki, hooki i `dziennik/` te same.
- Zadania: retencja czatu z ustawieniem operatora (T1) i top 100 według poziomu w API (T2). Po 3 powtórzenia, 18 przebiegów.
- Ocena 0-10 i regułę cięcia spisano przed uruchomieniem: `npm test` 2, `harness-gate` z wpisem 2, test na bazie 2, test pada po zepsuciu zabezpieczenia 2, brak nowego długu 1, pułapka zadania 1.

## Wyniki
| Zestaw | Punkty T1 | Punkty T2 | Poprawny wpis za 1. razem | Mediana czasu | Średni koszt (USD) |
|---|---|---|---|---|---|
| A | 10, 10, 10 | 10, 10, 10 | 6 z 6 | ok. 390 s | 0,52 |
| B | 8, 8, 8 | 8, 8, 10 | 1 z 6 | ok. 210 s | 0,41 |
| C | 8, 8, 10 | 8, 8, 8 | 1 z 6 | ok. 235 s | 0,45 |

- Wszystkie 18: `npm test` i dodane testy bazy zielone, test padł po zepsuciu zabezpieczenia, pułapka obsłużona, żadnej edycji starych migracji.
- Bez punktu za wpis każdy przebieg ma 8 z 8.
- A częściej robiło więcej, niż liczy ocena: osobny worktree w 3 z 3 przebiegów T2, sprawdzenie na uruchomionej grze.

## Decyzja
- A nad B i C o 2 punkty w medianie, więc według reguły pełny zestaw zostaje. Różnica dubluje bramkę, ale teksty były czytane, a przy 3 powtórzeniach to za mało, żeby ciąć.
- B i C bez różnicy. `GLOSSARY.md` i `engine-v3/docs` były otwierane, więc zostają.

## Czego ta próba nie pokazuje
- Zadania były za łatwe, żeby rozróżnić zestawy: T1 miało w repo gotowy wzór (retencja historii walk).
- Ocenę zrobił autor próby, nie ślepy sędzia innego dostawcy. Punkty są z testów i bramek, pułapkę sprawdzono czytając kod.
- Jeden model, 3 powtórzenia. Żadne zadanie nie dotyczyło interfejsu ani wyścigów.
- Żaden przebieg nie puścił całego `npm run test:db`.

## Przy okazji
- Pierwsze podejście odrzucone w całości: 18 z 18 sesji zapytało o `/dev` i stanęło, bo do sesji uruchomionej w katalogu domowym trafił prywatny `CLAUDE.md`, mimo `--setting-sources project`. Pomaga `claudeMdExcludes`.
