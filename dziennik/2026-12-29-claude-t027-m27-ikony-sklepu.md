# [M27] Sklep Premium pobiera mniejsze ikony
Harness: engine-v3/test/shop-icons.test.mjs
Nauka: ikona przedmiotu ma najwyżej 192 px po dłuższym boku i kopię `.png.webp`; sklep pokazuje ją w 64 px.

Zrobione: 21 ikon z oferty sklepu Premium w `assets/items` zmniejszone (Pillow, LANCZOS, WebP q90), dodane brakujące kopie WebP dla `smocza-kula-4` i obu zagubionych przedmiotów. Ikony widoczne w sklepie: około 2,7 MB przed, 0,31 MB po (WebP).

Sprawdzone: porównanie starych i nowych w 128 px, sklep w przeglądarce na lokalnym stosie (obie zakładki), `npm test`.

Zostaje: `smocze-zyczenie` nie ma obrazka w definicji, więc karta w sklepie Premium jest pusta (tak było przed tą zmianą; sklep za smocze monety ma w kodzie zastępczy adres). Poprawka leży po stronie serwera.
