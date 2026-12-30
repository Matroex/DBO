# [T-018] Ekwipunek: zakładki I–III bez materiałów, IV–VI tylko na materiały
Harness: docs/adr/0022-zakladki-na-materialy.md, GLOSSARY.md, engine-v3/test/bag-tabs-db.integration.mjs, engine-v3/test/inventory-stacks.test.mjs
Nauka: plecak ma 360 pól w dwóch częściach, więc nowa droga przyznawania przedmiotu to `grantItem` (klik gracza) albo `grantOrMail` (bez okna), a własny INSERT bierze pole z `nextBagCell`.

Zrobione: podział w `inventory-view.mjs` i `repository.mjs`, odmowy bez pobrania złota, nagrody bez okna pocztą bez terminu, migracja 238 przenosi rzeczy obecnych graczy (nadmiar i pola poza 360 na pocztę z tymi samymi wierszami).
Sprawdzone: `npm test`, testy bazy (migracja na pełnym plecaku, powtórne uruchomienie, odbiór z poczty), przeglądarka na komputerze i telefonie.
Zostało: nic z zadania. Migracja nie była puszczona na kopii bazy produkcyjnej.
