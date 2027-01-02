# [6jHjj4vVm8QcWXJq] Niższy limit ulepszeń obniża przedmioty graczy
Harness: docs/adr/0024-nizszy-limit-ulepszen.md, engine-v3/test/upgrade-limit-publication-db.integration.mjs, engine-v3/test/quest-upgrade.test.mjs
Nauka: nowe miejsce przechowujące poziom przedmiotu trzeba dopisać do `lowerToUpgradeLimit`, a nową ścieżkę dającą poziom puścić przez `allowedUpgrade`.
Zrobione: obniżenie przy publikacji i sufit w ścieżkach GM, poczty, nagród i kowala. Sprawdzone: npm test, test:db, wyścigi (`RACE_PREEMPTIONS=1`), przeglądarka (publikacja, plecak, poczta, GM). Panel Twórcy nie ma pola `maxUpgrade`, więc w przeglądarce limit ustawiono w szkicu w lokalnej bazie.
