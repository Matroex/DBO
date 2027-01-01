# [L28] Dymek Smoczego Życzenia nie pobiera listy ulepszeń przy każdym przeciągnięciu
Harness: engine-v3/test/online-process-db.integration.mjs
Nauka: Odpowiedź dla dymka pamiętaj, dopóki nie zmieni się obiekt widoku (`view`), nie po liście pól. Każda zmiana widoku tworzy nowy obiekt. W Playwright przy przeciąganiu wejście na element daje samo `dragenter`, `dragover` dopiero z kolejnym ruchem.
Zrobione: 15 przeciągnięć w scenariuszu to 5 odczytów `/upgrades` zamiast 15, w Ulepszaniu 0. Test `test/wish-drag-browser.mjs` (CI). Serwer bez zmian. Znane ograniczenie: zmiana z innej karty nie odświeża dymka, dopóki widok się nie zmieni; POST i tak odrzuca starą wycenę (`quote_changed`).
