# [M15] Widok turnieju nie wysyła logów wszystkich walk

Harness: engine-v3/test/tournament-db.integration.mjs, engine-v3/test/online-process-db.integration.mjs

`GET /tournament` zwraca dla kategorii tylko `finished` i `winner`. Drabinka wybranej kategorii idzie przez `?category=`, bez logów (wycina je PostgreSQL), a log jednej walki przez `?tournament=&round=&match=` po kliknięciu „Zobacz walkę”. Drabinka z historii (`/tournament/results/:id`) bez zmian. Bez migracji i bez zmian zasad.

Pojedyncza walka jest dostępna dla turnieju z dziś i z wczoraj, żeby strona otwarta przed północą nadal działała.

Pomiar (HTTP na tej samej maszynie, 12 rozstrzygniętych kategorii z prawdziwego symulatora, mediana z 15 wywołań po 2 rozgrzewkowych, najpierw całe „przed”, potem „po”):

| Graczy w kategorii | Przed: lista | Po: lista | Po: drabinka | Po: jedna walka |
|---|---|---|---|---|
| 4 | 1 182 965 B, 62 ms | 5 405 B, 14 ms | 9 424 B, 8 ms | 7 183 B, 4 ms |
| 32 | 2 733 338 B, 96 ms | 5 423 B, 20 ms | 11 777 B, 11 ms | 7 278 B, 4 ms |

Wejście na stronę to lista i drabinka: około 15–17 kB w dwóch żądaniach zamiast 1,2–2,7 MB. Gracze w danych pomiarowych są sztuczni, więc długość logów na produkcji może być inna.

Sprawdzone: `npm test`, `test:db` dla `tournament-db` (pada na starym kodzie), przeglądarka: drabinka i tekst obu kategorii identyczne przed i po, pełny log finału zgodny z bazą, rozwinięte rundy po „Odśwież”, historia z powrotem, stan przed rozstrzygnięciem.

Zostało: historia turniejów [M16] i częstotliwość odpytywania [M17] bez zmian.

Nauka: Widok listy nie niesie logów walk; pilnuje tego test `tournament-db`.

Po QA: zmiana kategorii, powrót i otwarcie historii porzucają czekające „Zobacz walkę”; po błędzie pobrania drabinki znika „Wczytywanie drabinki…”. Obie pilnuje `checkTournamentLateResponses` w `test/online-process-db.integration.mjs` (Chromium, odpowiedzi turnieju udawane); pada na poprzednim `play.mjs`.
