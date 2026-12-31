# [T-064] Medal o id `constructor` przerywał przyrost licznika
Harness: engine-v3/test/medals-progress-db.integration.mjs
Nauka: `obiekt?.[id]??0` przy id z danych sięga do prototypu, gdy brak własnego klucza. Porównanie progu nie może być jedyną ochroną przed stopniem 0: `addMedalProgress` najpierw odrzuca `!tier`.

Zrobione: poniżej pierwszego progu medal jest pomijany także przy id `constructor` (było: błąd 23514 postaci, która miała już inny medal; regresja z [L5], PR #199).
Sprawdzone: nowy test bazy pada bez poprawki (23514) i przechodzi z nią, razem z resztą pliku; testy bazy medali; `npm test`.
Zostało: walidacja id bez zmian. Interfejs bez zmian, przeglądarki nie uruchamiałem.
