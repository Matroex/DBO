# [mapy-200] Mapy o szerokości do 200 kratek

Harness: engine-v3/test/world-map-width.test.mjs, engine-v3/test/world-connectivity-review.test.mjs
Nauka: szerokość mapy (10–200) i wysokość (10–100) to osobne limity. Siedzą w kreatorze (terrain, renderer, canvas, lab), w walidacji serwera i we współrzędnej x punktów questów.
Zrobione: podniesione limity szerokości; `npm test` i 4 testy bazy przeszły. W przeglądarce na lokalnym stosie: mapa 100×15 poszerzona do 200 bez utraty kafelków, NPC, kolizji i portalu, 201 odrzucone, publikacja 27/27, postać doszła do x=6394 (ruch skryptem, trzymany klawisz).
Po review: kontrola przechodniości pomijała mapy od ok. 200×52 (próg próbek) i kończyła budżet przy gęstych kolizjach. Próg obejmuje 200×100, budżet mapy 25 mln (ok. 600 prostokątów, ok. 2 s), świata 60 mln; liczy się synchronicznie w żądaniu GM, więc w najgorszym razie wstrzymuje serwer na kilka sekund. Nauka: większy limit mapy sprawdzaj też w przeglądach publikacji, nie tylko w walidacji.
Zostało: warstwa kafelków w grze dla mapy 200×82 i wyższej przekracza limit canvas w iOS Safari (ok. 16,7 mln px); przy 200×15 to 3,1 mln.
