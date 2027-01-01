# [6jHjj4pj4rj4C8Cq] Publikacja limitu ulepszeń w trakcie walki i sesji
Harness: engine-v3/test/publication-during-activity-db.integration.mjs
Nauka: Walka i sesja trzymają reguły ze startu, a przedmioty postaci są bieżące. Reguła, która ogranicza stan postaci, musi uwzględniać publikację z `characterDefinitions`. Zmianę treści w trakcie aktywności testuj helperem `publish-during-activity`, który publikuje przez StudioPublication.
Zrobione: po podniesieniu limitu ulepszeń walka (mapa, worker, dungeon, Wieża Mocy, World Boss) i sesja ducha (odczyt, przerwanie, nowy start, rozliczenie grupy) liczą przedmiot z nowym limitem. Bez migracji i zmian danych. Testy bazy padają na starym kodzie. Zostało: obniżanie limitu (osobne zadanie).
