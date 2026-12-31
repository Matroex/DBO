# [T-018] Ekwipunek: zakładki I–III bez materiałów, IV–VI tylko na materiały
Harness: docs/adr/0022-zakladki-na-materialy.md, GLOSSARY.md, engine-v3/test/bag-tabs-db.integration.mjs, engine-v3/test/inventory-stacks.test.mjs
Nauka: plecak ma 360 pól w dwóch częściach, więc nowa droga przyznawania przedmiotu to `grantItem` (klik gracza) albo `grantOrMail` (bez okna), a własny INSERT bierze pole z `nextBagCell`.

Zrobione: podział w `inventory-view.mjs` i `repository.mjs`, odmowy bez pobrania złota, nagrody bez okna pocztą bez terminu, migracja 240 przenosi rzeczy obecnych graczy (nadmiar i pola poza 360 na pocztę z tymi samymi wierszami).
Sprawdzone: `npm test`, pełne testy bazy (3 stare testy zakładające materiały w I–III poprawione i puszczone ponownie), przeglądarka na komputerze i telefonie (przeciąganie sprawdzone zdarzeniami ze skryptu, bo mysz sterowana nie wywołuje przeciągania HTML5).
Po uwadze właściciela: załączniki na poczcie pokazują polską nazwę i jakość (nazwa dochodzi przy odczycie, więc także w starych wiadomościach).
Po recenzji: skrzynia z postacią czekająca na poczcie blokuje usunięcie postaci (nowe miejsce trzymania przedmiotów trzeba dopisać do `holdsPackedBox`); tabela tymczasowa w migracji ma indeks i ANALYZE (300 postaci po 300 wierszy: 16 s).
Zostało: nic z zadania. Migracja nie była puszczona na kopii bazy produkcyjnej.
