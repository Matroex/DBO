# 0016. Poziomy węzłów drzewka i ścieżka Energii KI

Data: 2026-12-29. Status: przyjęte (opis ścieżki od właściciela, T-009); punkty „do decyzji” czekają na właściciela. Zmienia w 0015 zapis drzewka.

## Decyzja

- Węzeł ma poziomy (`character_rebirth.tree_levels`). Siła na poziomie L to `value + step × L`; najwyżej `min(levels, 2 × liczba odrodzeń)` poziomów, łącznie, nie „2 nowe na cykl”. Następny węzeł otwiera 1. poziom poprzedniego. Gdy `tree_levels` jest puste, pierwsze `tree_nodes` węzłów ma poziom 1.
- Węzły 1–3 to zwykłe bonusy (`withTree`). Węzły walki trafiają na postać jako `kiTree`; liczby liczy jeden moduł `domain/ki-tree.ts` dla obu silników: turowego (`duel`/`turn`) i mapy (`world-attacks`). Bez kupionego węzła walki `kiTree` nie istnieje i silniki liczą jak przedtem.
- Bierne liczone są raz na starcie walki, wszystkie procenty od tego samego KI (po ewentualnym podwojeniu z węzła 14). Zapisane statystyki się nie zmieniają.
- Umiejętności (węzły 4, 10, 16) w walce turowej są ruchami układu (`tree:zap|drain|overload`) i zajmują turę; na mapie odpalają się same, gdy są odnowione i starcza KI. W wieży ręcznej nie zastępują wciśniętej techniki.

## Do decyzji (przyjęta najostrożniejsza wersja, wszystko edytowalne w kreatorze)

- Węzeł 15: reguła „maksimum = baza + 10 × przyrost” daje 6000 na 1. poziomie i 46 500 na 10.; wyliczenie właściciela „1500, 6000, 10500” zaczyna od 1500. Przewaga liczy się najwyżej do 100%.
- Węzeł 12 zabiera przeciwnikowi różnicę KI, najwyżej 50% statystyki.
- Dezintegracja i inne kontrole nie działają na World Bossów; na zwykłych bossów i wieżę działają.
- Węzeł 3: 10% na poziom (do 100%).

## Skutki

- Kolejna ścieżka: nowe efekty obok `kiEffects` i własny moduł liczb; zakup poziomów, układ walki i kreator już działają.
