# 0006. Każdy plik testu bazy dostaje własną bazę

Data: 2026-12-27. Status: przyjęte.

## Kontekst

Testy bazy dzieliły jedną bazę, więc publikacja treści, blokady i dane jednego pliku psuły inne (PR 15, PR 35). Obejściem były osobne kroki w workflow z komentarzem „nie może biec obok innych” i reguła w `AGENTS.md`, której nic nie wymuszało. Lokalnie `npm run test:db` z wieloma plikami padał (11 ze 147 testów na bazie wspólnej, w tym `group-boss`, który sam przechodzi), więc kolejne sesje i recenzenci diagnozowali to od nowa.

## Decyzja

`tools/test-db.mjs` migruje szablon, a `tools/db-per-file.mjs` kopiuje go dla każdego pliku testu (`CREATE DATABASE … TEMPLATE`). CI i praca lokalna używają tego samego `npm run test:db`; bez argumentów uruchamia wszystkie testy bazy poza wymienionymi w `tools/db-tests.mjs` (potrzebują baz o stałych nazwach, zrzutu albo przeglądarki).

## Odrzucone

- Czyszczenie tabel w testach: każdy nowy test musiałby o tym pamiętać, a opublikowana treść jest niezmienna.
- `--test-concurrency=1` na wspólnej bazie: wolniej, a dane nadal przechodzą między plikami.

## Skutki

Nowy test bazy nie wymaga dopisywania nigdzie. Testy w jednym pliku nadal dzielą bazę.
