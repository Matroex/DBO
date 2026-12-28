# [mapy-200] Mapy o szerokości do 200 kratek

Harness: engine-v3/test/world-map-width.test.mjs
Nauka: szerokość mapy (10–200) i wysokość (10–100) to osobne limity. Siedzą w kreatorze (terrain, renderer, canvas, lab), w walidacji serwera i we współrzędnej x punktów questów.
Zrobione: podniesione limity szerokości; `npm test` i 4 testy bazy przeszły. W przeglądarce na lokalnym stosie: mapa 100×15 poszerzona do 200 bez utraty kafelków, NPC, kolizji i portalu, 201 odrzucone, publikacja 27/27, postać doszła do x=6394 (ruch skryptem, trzymany klawisz).
Zostało: warstwa kafelków w grze dla mapy 200×82 i wyższej przekracza limit canvas w iOS Safari (ok. 16,7 mln px); przy 200×15 to 3,1 mln.
