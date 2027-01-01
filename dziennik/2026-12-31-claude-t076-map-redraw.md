# [T-076] Sami inni gracze w ruchu: mapa 30 razy na sekundę zamiast 60
Harness: engine-v3/test/world-redraw.test.mjs
Nauka: pętla rAF mapy rysuje każdą klatkę tylko przy własnym ruchu i na swoim końcu; resztę (inni gracze, World Bossy) rzadziej przez `frameDue` z `public/world-redraw.mjs`. Nową płynną animację własnej postaci trzeba uwzględnić w `ownMoved`, inaczej dostanie 30 klatek. `checkBossContact` zostaje w każdej klatce, bo to reguła gry, nie rysunek.
Zrobione: ograniczenie w `drawWorldStep`; podwójne rysowanie z interwału usunął już T-063. Płótno `#worldOverview`, headless Chromium 60 Hz, dwóch graczy, mediana z 5 × 4 s: sami inni 60 → 30,7 klatek/s, własny ruch 64,9 → 65, oba 65 → 64,7, bezczynność 0,2 → 0,2.
Niesprawdzone: czas CPU i bateria na telefonie, ekran 120 Hz w przeglądarce (tylko test funkcji), World Boss i napis walki błyskawicznej w przeglądarce.
