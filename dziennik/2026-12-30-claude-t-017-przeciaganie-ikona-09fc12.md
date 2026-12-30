# [T-017] Pod myszą sama grafika przeciąganego przedmiotu
Harness: engine-v3/test/drag-image.test.mjs
Nauka: każde przeciąganie przedmiotu woła `setItemDragImage` (`public/drag-image.mjs`); domyślny obrazek przeglądarki to zrzut całej kratki i bywa samym kwadratem. Nowy moduł w `public/` trzeba dopisać w `src/server.mjs` i preload w `play.html`.

Zrobione: ekwipunek, magazyn/kapsuła i kowal rysują wczytaną grafikę na płótnie w rozmiarze z kratki (bez ramki i poświaty) i podają je do `setDragImage`.
Przyczyna: nieodtworzona. Obrazka pod myszą nie da się zrzucić z automatu przeglądarki. Hipoteza: przeglądarka robi obrazek ze zrzutu kratki i po czasie zostaje z niego tło bez grafiki; `drawImage` dekoduje grafikę w chwili chwycenia.
Sprawdzone w Chromium: przeciąganie w ekwipunku, u kowala i w kapsule, a po dociągnięciu PR 161 także w samym magazynie Bulmy (w obie strony; Bulma dostawiona tymczasowo na lokalnej mapie), płótno z przezroczystymi rogami, upuszczanie działa, na ekranie telefonu dotknięcie nadal otwiera menu.
Zostało: właściciel potwierdza w Operze po dłuższej grze.
