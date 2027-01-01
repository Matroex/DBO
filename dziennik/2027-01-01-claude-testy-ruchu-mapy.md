# [T-076, L9] Testy ruchu i mapy: frameDue, pace.settled, event.repeat
Harness: engine-v3/test/online-process-db.integration.mjs, engine-v3/test/world-redraw.test.mjs
Nauka: w teście przeglądarkowym z podmienionym `requestAnimationFrame` czekaj przez `waitForFunction(…,{polling:50})`, bo domyślne odpytywanie Playwrighta idzie przez tę samą funkcję i może zawisnąć. Klatki podawane ręcznie z własnym czasem dają wynik niezależny od szybkości komputera.
Tylko testy, kod gry bez zmian. Sprawdzone usunięciem pilnowanego kodu: bez `frameDue` albo zapisu `worldStepDrawnAt` 24 rysowania zamiast 5–6; bez `pace.settled` drugi krok 21,75 px zamiast ok. 38,6; bez `event.repeat` powtórka wznawia ruch; próg 33 ms w `frameDue` daje 26,4 klatki/s przy rozrzucie zegara.
Zostało: na ekranach 50 i 75 Hz sami inni mają ok. 25 klatek/s (nie poprawiane: własny ruch rysuje każdą klatkę). `ownMoved` i `last` w `drawWorldStep` nadal nie mają testu podpięcia.
