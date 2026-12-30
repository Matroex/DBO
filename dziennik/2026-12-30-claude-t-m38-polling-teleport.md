# [M38] Panele gildii nie odpytują serwera w ukrytej karcie

Harness: engine-v3/test/guild-poll.test.mjs

Nauka: odpytywanie w tle idzie przez `pollWhileVisible` (`public/guild-view.mjs`), nie przez goły `setInterval`: milczy w ukrytej karcie, nie nakłada żądań, po powrocie odpytuje od razu. Playwright udaje, że każda karta jest widoczna, więc ukrycie sprawdza się w zwykłym Chromium przez CDP.

Zrobione: Ekonomia co 10 s zamiast 2,5 s, Trening dalej co 5 s; jeden `Intl.DateTimeFormat` w `guild-planets.mjs`. Widoczne dla gracza: kto stanął na planecie albo zgłosił gotowość, pojawia się do 10 s później (było 2,5 s). Własne akcje w panelu odświeżają go od razu, jak dotąd.

Sprawdzone w przeglądarce (30 s na pomiar, przed → po): Ekonomia widoczna 12 → 3 żądania, ukryta 12 → 0; Trening ukryty 6 → 0. Przy odpowiedzi trwającej 25 s: 13 żądań i 11 naraz → 1 i 1.
