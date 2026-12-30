# [M47] Małe kopie WebP ikon przedmiotów

Harness: engine-v3/test/asset-webp-copies.test.mjs
Nauka: ikona w `assets/items` powyżej 30 KB ma kopię `NAZWA.png.webp` o dłuższym boku do 256 px (384 px dla pionowej grafiki), chyba że kopia waży najwyżej 30 KB. Próg 300 KB przepuszczał 423 ikony bez kopii (58 MB).

Zrobione: 423 nowe kopie (58,5 MB źródeł -> 10,5 MB), 349 istniejących kopii przeskalowanych (19,9 -> 8,6 MB). Oryginały PNG bez zmian. `preferWebp` podaje kopie bez zmian w serwerze.
Sprawdzone: `npm test`; nowe testy padają na stanie sprzed zmiany; w grze (desktop 2x, telefon 3x) te same widoki pobierają 78 ikon: 7,67 MB -> 2,03 MB, rozmiary na ekranie bez zmian; porównanie wizualne 7 ikon w 2x.
Zostało: na telefonie 3x duży podgląd w Bazie wiedzy (do 487 px) i kuźni jest lekko powiększany; wysoka grafika 400x768 w tym podglądzie może mieć ok. 476 px także na 2x (z CSS, nie zmierzone). `biale-skorzane-buty` (269 px w slocie) ma kopię 288 px.
