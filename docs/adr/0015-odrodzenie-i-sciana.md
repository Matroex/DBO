# 0015. Odrodzenie, ściana poziomu i Boska presja

Data: 2026-12-29. Status: przyjęte (zakres od właściciela, T-008); liczby oznaczone „do decyzji” czekają na właściciela.

## Decyzja

- Jedna definicja `combat_rules/rebirth` z wyłącznikiem `enabled` (domyślnie `false`). Wyłączona albo brakująca = gra liczy jak przedtem.
- Kara ściany i premie EXP nakładają się w jednym miejscu, przy przyznaniu EXP (`character/progression.mjs`), więc obejmują też EXP z zadań. Inaczej zadania omijałyby ścianę.
- Presję nakłada migawka postaci tylko dla wywołań `pve`. Pula HP i KI zostaje bez zmian, żeby pasek nie skakał poza walką.
- Próg kary EXP z mobów (`mobPenaltyLevel`) przesuwa się razem ze ścianą.
- Cele liczą się z liczników, które gra już ma (medale, pulpit), a brakujące dopisują wyzwalacze bazy i `character/rebirth-counters.mjs`. Po odrodzeniu zapisujemy stan liczników i liczymy od niego.
- Jedno odrodzenie naraz pilnuje blokada wiersza postaci i `expectedCount`; klucz `(character_id, number)` jest ostatnią zaporą.
- Punkty odrodzenia są tylko liczone i zapisane. Drzewko czeka na opisy od właściciela, a całość ma wejść razem z nim.

## Skutki

- Włączenie działa po publikacji w kreatorze; liczniki liczą się także przy wyłączonym systemie.
- Domyślne progi kary (14/80/96/99,2%) zakładają ok. 5 s na zabicie. Zmierzone tempo zależy od sprzętu o dwa rzędy wielkości, więc przed włączeniem trzeba je potwierdzić na serwerze.
