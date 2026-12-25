# [15g] Ikony Skrzyni Postaci: pusta i zapakowana
Harness: engine-v3/test/character-box-db.integration.mjs
Nauka: ikona zależna od stanu pojedynczego przedmiotu nie może siedzieć w definicji. Definicja trzyma ikonę pustej, a zapakowaną dokleja `describeBoxes` (plecak, magazyn, targ), więc nowe miejsce pokazujące skrzynię musi przez nią przejść.
Dodane ikony 256×256 z `.webp`, migracja 218 (nie rusza grafiki zmienionej w kreatorze), sklep Premium pokazuje pustą. Sprawdzone testem bazy skrzyni (pada bez podmiany), `npm test` i w przeglądarce: plecak, dymek, targ. Poczta pokazuje załącznik samym tekstem. Magazynu nie klikałem.
