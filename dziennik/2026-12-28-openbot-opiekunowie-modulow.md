# Każdy folder i luźny moduł w src/ ma dział
Harness: AGENTS.md, engine-v3/tools/owners.test.mjs
Nauka: nowy folder albo luźny moduł w engine-v3/src dostaje dział w engine-v3/tools/owners.json w tym samym PR.
Zlecenie właściciela. Bramka bez modeli w `npm test`. Sprawdzone: pada po dodaniu folderu i pliku bez opiekuna, po wpisie do nieistniejącej pozycji i po nieznanym dziale. Przypisanie jest na poziomie najwyższego folderu; `character/` zawiera też gildie, łowienie i karty innych działów.
