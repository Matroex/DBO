# 0016. Poziomy węzłów drzewka i ścieżka Energii KI

Data: 2026-12-29. Status: przyjęte (opis ścieżki od właściciela, T-009); punkty „do decyzji” czekają na właściciela. Zmienia w 0015 zapis drzewka.

## Decyzja

- Węzeł ma poziomy (`character_rebirth.tree_levels`). Siła na poziomie L to `value + step × L`; najwyżej `min(levels, 2 × liczba odrodzeń)` poziomów, łącznie, nie „2 nowe na cykl”. Liczbę 2 ustawia `tree.levelsPerRebirth`. Następny węzeł otwiera 1. poziom poprzedniego. Gdy `tree_levels` jest puste, pierwsze `tree_nodes` węzłów ma poziom 1.
- Węzły 1–3 to zwykłe bonusy (`withTree`). Węzły walki trafiają na postać jako `kiTree`; liczby liczy jeden moduł `domain/ki-tree.ts` dla obu silników: turowego (`duel`/`turn`) i mapy (`world-attacks`). Bez kupionego węzła walki `kiTree` nie istnieje i silniki liczą jak przedtem.
- Bierne liczone są raz na starcie walki, wszystkie procenty od tego samego KI (po ewentualnym podwojeniu z węzła 14). Zapisane statystyki się nie zmieniają.
- Umiejętności (węzły 4, 10, 16) w walce turowej są ruchami układu (`tree:zap|drain|overload`) i zajmują turę; na mapie odpalają się same, gdy są odnowione i starcza KI. W wieży ręcznej nie zastępują wciśniętej techniki.

## Decyzje właściciela (po pierwszej wersji PR)

- Węzeł 15: 1. poziom = `value` (1500), każdy następny +`step` (4500), więc 10. = 42 000. Nie obowiązuje tu „baza + 10 × przyrost”. Przewaga liczy się najwyżej do `extra` (100%).
- Węzeł 12: przeciwnik traci różnicę KI (najwyżej `extra` = 50% statystyki), a właściciel dostaje dokładnie tyle, ile przeciwnik stracił (razem z atakiem z siły i pancerzem z wytrzymałości).
- Węzeł 13 i inne kontrole nie działają na World Bossów.
- Gracz może wyłączyć samoczynne umiejętności na mapie (`character_rebirth.tree_auto`, przycisk w drzewku).
- Siły ścieżki na razie nie zmieniamy.
- Każda liczba umiejętności i efektów jest polem w kreatorze, w tym limit poziomów na odrodzenie (`tree.levelsPerRebirth`) i mnożnik z węzła 14 (`extra`). Stałe w kodzie zostały tylko reguły kształtu: podział węzła 6 na cztery statystyki i kolejność statystyk węzła 12.

## Do decyzji

- Węzeł 3: 10% na poziom (do 100%).

## Skutki

- Kolejna ścieżka: nowe efekty obok `kiEffects` i własny moduł liczb; zakup poziomów, układ walki i kreator już działają.
