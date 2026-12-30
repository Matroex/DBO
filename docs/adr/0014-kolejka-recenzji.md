# 0014. Recenzja i merge po jednym PR

Data: 2026-12-29. Status: przyjęte (decyzja właściciela). Zmienia skutki [0010](0010-dwa-zadania-naraz.md) i zakres skrótów z [0011](0011-recenzja-bez-powtorek.md).

## Kontekst

PR dostawał ocenę, po czym inny merge robił ją nieaktualną i szła druga pełna runda: #129 po scaleniu #126 (ok. 16 min), #127 po aktualizacjach bazy (ok. 33 min). Rundę wymuszało to, że PR zmieniał istniejące testy, więc liczył się jako PR harnessu.

## Decyzja

Trzy zmiany, opisane w [orkiestracji](../agents/orchestration.md#kolejka-recenzji):

1. Recenzja zaczyna się dopiero, gdy `merge-gate.mjs --review` przepuszcza PR: aktualny `Enginev3` i zakończone, zielone CI.
2. Recenzja i merge idą po jednym PR; następny dociąga bazę po scaleniu poprzedniego. Implementacja zostaje przy dwóch zadaniach.
3. PR, który z harnessu zmienia tylko istniejące testy, po samym dociągnięciu bazy bez konfliktów i bez własnych commitów autora dostaje powtórkę zamiast pełnej rundy.

Próg 8/10, wymóg zielonego CI i oceny dla obecnego head oraz pełna pierwsza runda bez zmian.

## Odrzucone

- Skrót także dla zmian bramek, lintu, CI i `engine-v3/tools/`: tam baza może zmienić to, co bramka sprawdza.
- Blokada kolejki w skrypcie: osobne sesje właściciela scalają poza nią, a skrypt nie wie, który PR jest w recenzji.

## Skutki

Drugi gotowy PR czeka, zamiast być oceniany na zapas. Kolejki i zakresu powtórki skrypt nie widzi: pilnują Orkiestrator i Recenzent.
