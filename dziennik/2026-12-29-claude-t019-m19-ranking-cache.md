# [M19] Ranking nie liczy się od zera przy każdym żądaniu

Harness: engine-v3/test/ranking-cache-db.integration.mjs

`/api/v1/community/ranking` trzyma w pamięci procesu odpowiedź na (kategoria, szukany tekst, strona) przez 30 s, najwyżej 200 wpisów. Równoległe żądania czekają na tę samą obietnicę, błąd nie zostaje w pamięci, błędne żądania nie zajmują miejsca. Odpowiedź nie zależy od pytającego; logowanie jest sprawdzane przy każdym żądaniu.

Bez unieważniania przy usunięciu i zmianie nazwy: stara nazwa lub usunięta postać widać w rankingu najwyżej 30 s, a profil czytany jest na świeżo (dla usuniętej: `not_found`).

Pomiar lokalny (handler z zaślepionym logowaniem, pula 10, 10 000 postaci, 200 000 walk, jeden przebieg):

| Przypadek | Przed | Po |
|---|---|---|
| exp, mediana z 39 kolejnych | 18,4 ms, 40 transakcji | 0,03 ms, 1 transakcja |
| bosses, mediana z 39 kolejnych | 48,0 ms, 40 transakcji | 0,02 ms, 1 transakcja |
| exp, 100 równoległych | 251 ms, 100 transakcji | 23 ms, 1 transakcja |
| bosses, 100 równoległych | 762 ms, 100 transakcji | 49 ms, 1 transakcja |

Pierwszy odczyt po wygaśnięciu kosztuje tyle co przed zmianą (ok. 21 i 50 ms).

Sprawdzone: `npm test`, `test:db` dla nowego testu i `ranking-db`, siedem mutacji (każda czerwona), przeglądarka (zmiana nazwy wpisem w jednorazowej bazie: przed upływem TTL stara, po nim nowa; szukanie, brak wyników, profil).

Zostało: liczniki wygranych i bossów ([56]) nietknięte. Przy wielu różnych szukanych tekstach pamięć nie pomaga. Każdy proces ma osobną.

Nauka: pamięć odpowiedzi rankingu siedzi w `rankingHandler`; `characterRanking` zawsze czyta bazę, więc testy kolejności sprawdzają ją bezpośrednio.
