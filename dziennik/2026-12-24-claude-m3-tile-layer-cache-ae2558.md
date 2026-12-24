# [M3] Warstwa kafli mapy bez przerysowania po każdym pobraniu świata
Harness: engine-v3/test/world-visual.test.mjs
Nauka: każde pobranie świata daje nowy obiekt tej samej mapy, więc cache rysowania po tożsamości obiektu nie trafia nigdy. Kluczem jest treść, która trafia na płótno; nowe pole mapy czytane przez renderer warstwy (dziś: width, height, sizeX, sizeY, spawn, terrain, editorOverlay) trzeba dopisać do klucza w `src/client/world-visual.mjs`.
Zrobione: porównanie klucza tylko przy nowym obiekcie mapy. Pomiar na Wyspie Nizin (42×60, pulpit): przed 1 pełne rysowanie na każde pobranie (12–16 ms JS, 31–37 ms z opróżnieniem canvasa), po 0; klucz ≤0,1 ms. Przerysowanie po zmianie mapy i po publikacji z kreatora zostaje (ok. 100–125 ms przy zimnym cache masek).
`hdCache` (limit 1024) bez zmian: największa opublikowana mapa ma 764 unikalne kafle przejściowe. Mapa z ponad 1024 przeliczy wszystkie maski przy każdym prawdziwym przerysowaniu.
