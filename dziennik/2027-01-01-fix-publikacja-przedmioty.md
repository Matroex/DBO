# [6jHjj4rc7w5JqQPq] Publikacja zachowuje opublikowane przedmioty
Harness: engine-v3/test/studio-published-items-db.integration.mjs
Nauka: raz opublikowanego przedmiotu nie usuwa się z treści, tylko wycofuje. Pilnują tego `auditPublishedItems` (publikacja), `remove()` (szkic) i przywracanie, które przenosi brakujące przedmioty jako wycofane.
Zrobione: odmowa z polskim powodem w szkicu i przy sprawdzeniu wydania, przywracanie starej wersji z historii. Sprawdzone: npm test, test:db, Panel Twórcy w przeglądarce. Zostało: audyt wycofanych przedmiotów nie obejmuje sklepów ani łowienia.
