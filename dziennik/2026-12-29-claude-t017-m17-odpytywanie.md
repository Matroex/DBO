# Karta turnieju nie odpytuje w tle ani po rozstrzygnięciu

Harness: engine-v3/test/online-process-db.integration.mjs

Nauka: Sztuczny zegar przeglądarki sprawdza północ i ukrytą kartę bez czekania, a okno pomiaru musi być dłuższe niż okres odpytywania.

- Otwarta karta turnieju pobierała widok co 30 s także w tle i po rozstrzygnięciu (audyt F13-3).
- Teraz pomija pobranie przy `document.hidden` oraz gdy faza to `closed`, dzień zgadza się z datą w Warszawie i każda kategoria z uczestnikami ma wynik. Po powrocie na kartę odświeża od razu, jeśli jest po co.
- Nieudane pobranie drabinki wybranej kategorii zostawia odpytywanie włączone.
- Odświeżanie „co 30 s” bywa co 60 s: ta sama linia z `setInterval`, bo czas ostatniego pobrania zapisuje się po odpowiedzi i kolejne tyknięcie widzi mniej niż 30 s. Nie zmieniane w tym zadaniu.
- Sprawdzone testem przez stronę w `online-process-db.integration.mjs` (ukryta karta, rozstrzygnięte, północ); na starym kodzie pada.
