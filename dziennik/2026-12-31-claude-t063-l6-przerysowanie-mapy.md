# [T-063] Mapa przerysowuje się tylko, gdy coś się na niej rusza
Harness: engine-v3/test/world-redraw.test.mjs
Nauka: `map.terrain` to dane mapy, nie znak animacji; na terenie poza kaflami ruszają się tylko woda (`DBIEditorTerrain.hasWater`), wykrzyknik misji i napis „GM”. Nową animację mapy trzeba dopisać do `moving` albo `terrainMoving` w interwale w `play.mjs`, inaczej stanie w miejscu.
Zrobione: decyzja o rytmie w `public/world-redraw.mjs`. Interwał nie rysuje, gdy działa pętla rAF; portal co ok. 100 ms zamiast 50. Płótno `#worldOverview`, headless Chrome, postać stoi, 5 × 4 s: portal 20,2 → 10,2 klatek/s, teren bez wody 7 → 0,2, woda 7 → 7.
Niesprawdzone: czas CPU i bateria na prawdziwym urządzeniu; wykrzyknik misji, napis „GM” i przemiana diabelska w przeglądarce (rytm sprawdzony tylko testem funkcji).
