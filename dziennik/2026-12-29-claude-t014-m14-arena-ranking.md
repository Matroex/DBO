# [M14] Arena nie rankuje wszystkich postaci przy każdym wejściu

Harness: engine-v3/test/arena-ranking-db.integration.mjs

Kolejność rankingu jest trzymana w pamięci procesu przez 30 s, a sława i cooldown czytane są tylko dla pokazywanych postaci. Wybór przeciwników bez zmian.

Nieświeżość: miejsca pokazywanych postaci wobec siebie są liczone ze świeżych danych. Cudze walki, nowe i usunięte postacie spoza widoku przesuwają numer najpóźniej po 30 s, więc przez ten czas może różnić się od rankingu globalnego.

Pomiar (mediana, 60 wywołań, stary i nowy na przemian na tych samych danych, ms):

| Postacie | Przed | Po | Pierwsze po wygaśnięciu |
|---|---|---|---|
| 1000 | 15,3 | 14,4 | 20,1 |
| 10000 | 26,4 | 12,9 | 51,6 |
| 50000 | 99,6 | 12,4 | 305,8 |

Koszt: odczyt po wygaśnięciu jest około 3 razy droższy niż dawne pojedyncze wejście, ale jeden na 30 s na proces; równoległe żądania czekają na tę samą obietnicę.

Sprawdzone: `npm test`, `test:db` dla nowego testu i `arena-db`, pięć mutacji zabezpieczeń (każda czerwona), przeglądarka (walka z remisem, potem sława ustawiona wpisem w jednorazowej bazie i „Odśwież”: miejsca zgodne z SQL).

Zostało: losowanie nowych przeciwników nadal przegląda wszystkie postacie (poza zakresem). [M19] i [56] nietknięte.

Nauka: Pamięć podręczną rankingu sprawdzaj z pełnym zapytaniem SQL jako wzorcem, z remisami i polskimi imionami.
