# [M28] Limit 100 otwartych ofert na targu na postać
Harness: engine-v3/test/market-db.integration.mjs
Nauka: licznik otwartych ofert i nowa oferta idą w jednej transakcji pod istniejącą blokadą wiersza postaci (`FOR UPDATE`), więc równoległe wystawienia od 99 ofert dają najwyżej 100. Limit obejmuje `list` i `listCard`; istniejące oferty ponad limit zostają i można je wycofać, a nowa oferta jest odrzucana z `market_listing_limit`, dopóki otwartych jest 100 lub więcej. Powtórzenie już zapisanej operacji zwraca poprzedni wynik przed sprawdzeniem limitu.

Zrobione: w `src/character/market.mjs` przy wystawianiu oferty liczę otwarte oferty sprzedawcy w tej samej transakcji co `INSERT`; przy 100 lub więcej rzucam `market_listing_limit` (HTTP 409 już mapowane). Bez wygasania ofert, bez zmian cen, prowizji i widoku.

Sprawdzone: `npm test`; `npm run test:db -- test/market-db.integration.mjs` (2/2: 100. oferta przechodzi, kolejna odrzucona bez zabrania przedmiotu, powtórzenie operacji, wycofanie i ponowne wystawienie, równoległe wystawienie od 99, istniejące 105 zostają i da się je wycofać, limit dla oferty karty, HTTP 409). Nie sprawdzano w przeglądarce: brak zmian w `public/`.
