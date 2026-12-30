# [M35] Start lotu nie liczy widoku drugi raz, a szybkość ruchu nie czyta snapshotu walki
Harness: engine-v3/test/travel-speed-db.integration.mjs
Nauka: nowe źródło `moveSpeedPct` musi iść przez `character_stats`, questy albo `resolveEquipment`; premię liczoną poza nimi dodaj też w `loadMoveSpeedSources`. Akcja, która zmienia jedno pole widoku, nie liczy całego widoku drugi raz.

- `TravelService.start` po INSERT uzupełnia tylko `travel` (czas z `RETURNING`, zegar bazy).
- `loadMoveSpeedSources` czyta z postaci tylko statystyki, questy, założone przedmioty, tytuły, medale i serię; ekwipunek rozlicza ta sama funkcja co w snapshocie. Liczy tak też szybkość chodzenia po mapie.
- Zmierzone na lokalnej bazie, ciepła pamięć treści: start lotu 33 → 22 zapytania (audyt szacował ponad 60), odczyt 16 → 16; odczyt źródeł szybkości 1,9–2,5 ms → 1,1–1,4 ms (4 serie po 500, na przemian, jedna postać).
- Sprawdzone: test porównuje wynik ze snapshotem dla statystyki, ubranych przedmiotów (ulepszenie, przekucia, plan, ujemna wartość), tytułu, setu PvP, przedmiotu PvP bez działania, fioletowego zenu i butów; `npm test`; wybrane testy bazy.
- Nie sprawdzone w przeglądarce: świat lokalny nie ma zatwierdzonej geometrii celów lotu, więc startu nie da się tam kliknąć. Kształt odpowiedzi startu test porównuje z GET /travel.
