# [57l] Karty: zdania efektów jak w Duel Masters
Harness: engine-v3/test/card-text.test.mjs
Nauka: zdanie na karcie mówi, kto wybiera, czy „możesz” i których wojowników dotyczy, tak jak robi to src/cards/game.mjs. Nowy efekt w abilities.mjs potrzebuje wzorca w public/card-text.mjs, inaczej gracz zobaczy skrót.
Zrobione: zdania efektów zaklęć i zdolności przy wejściu, zgonie i ataku przepisane w wyświetlaniu; treść kart i silnik bez zmian. Sprawdzone: npm test, wszystkie opisy z lokalnego pliku kart przejrzane, zrzuty na dbo-verify-2; przy 300 px nic nie jest ucięte, przy 220 px więcej długich opisów się nie mieści (pełny opis pod kartą).
