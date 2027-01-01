# 0023. Pakiet małych pokrewnych zadań w jednym PR

Data: 2027-01-01. Status: przyjęte (decyzja właściciela). Zmienia „jeden task = jeden PR”.

## Decyzja

2–3 małe pokrewne taski z tej samej części gry idą jedną gałęzią i jednym PR, każdy task osobnym commitem. Zasady w [orkiestracji](../agents/orchestration.md#zadanie-implementacyjne).

## Skutki

Recenzja, ocena i merge dotyczą całego PR, więc ustalenie blokujące w jednym tasku wstrzymuje pozostałe. Rozmiaru zadań i podziału na części gry skrypt nie sprawdza: pilnuje Orkiestrator.
