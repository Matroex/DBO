# [57p] Rasa „Żołnierz Freezera” w opisach kart
Harness: engine-v3/test/card-game.test.mjs
Nauka: nowa rasa na kartach wymaga wpisu w `races` (`src/cards/abilities.mjs`); bez niego publikacja całej listy jest odrzucana.
Parser czyta „Żołnierz/Żołnierze/Żołnierza/Żołnierzy Freezera”, także w „Twoi/Twoje …” (mają +N, mają SA, +N do końca gry, kosztują N mniej). „Ginyu Force” zostaje rozpoznawane. Zniżka Kapitana Ginyu obejmuje wszystkich żołnierzy Freezera (decyzja właściciela). Lokalna lista 289 kart przechodzi `validateCardRules` i losowe gry (`CARD_LIST`). Nie sprawdzone w przeglądarce.
