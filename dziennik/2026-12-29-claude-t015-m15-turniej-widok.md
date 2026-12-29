# [M15] Widok turnieju nie wysyła logów wszystkich walk

Harness: engine-v3/test/tournament-db.integration.mjs, engine-v3/test/online-process-db.integration.mjs

`GET /tournament` zwraca dla kategorii tylko `finished` i `winner`. Drabinka wybranej kategorii idzie przez `?category=`, bez logów (wycina je PostgreSQL), a log jednej walki przez `?tournament=&round=&match=` po kliknięciu „Zobacz walkę”. Drabinka z historii (`/tournament/results/:id`) bez zmian. Bez migracji i bez zmian zasad.

Pojedyncza walka jest dostępna dla turnieju z dziś i z wczoraj, żeby strona otwarta przed północą nadal działała.

Pomiar (HTTP na tej samej maszynie, 12 rozstrzygniętych kategorii z prawdziwego symulatora, wszyscy gracze zapisani, mediana z 15 wywołań po 2 rozgrzewkowych, „przed” i „po” na tej samej bazie):

| Graczy w kategorii | Przed: lista | Po: lista | Po: drabinka | Po: jedna walka |
|---|---|---|---|---|
| 4 | 1 184 554 B, 60 ms | 8 909 B, 16 ms | 9 353 B, 8 ms | 7 178 B, 4 ms |
| 32 | 2 755 131 B, 87 ms | 35 344 B, 15 ms | 11 320 B, 7 ms | 7 268 B, 3 ms |

Wejście na stronę to lista i drabinka: około 18 kB (4 graczy) do 47 kB (32 graczy) w dwóch żądaniach zamiast 1,2–2,8 MB. Lista rośnie z liczbą zapisanych, bo niesie ich imiona. Gracze i ich statystyki są sztuczni, więc długość logów na produkcji może być inna. Do 32 zapisów powyżej 100 poziomu trzeba było zdjąć w jednorazowej bazie `tournament_entrants_level_check` (osobny, starszy błąd).

Sprawdzone: `npm test`, `test:db` dla `tournament-db` (pada na starym kodzie), przeglądarka: drabinka i tekst obu kategorii identyczne przed i po, pełny log finału zgodny z bazą, rozwinięte rundy po „Odśwież”, historia z powrotem, stan przed rozstrzygnięciem.

Po review: udane pobranie drabinki czyści stary błąd; po północy zmiana kategorii od razu odświeża listę (raz) zamiast czekać z „Wczytywaniem”; usunięty zbędny licznik przy „← Dzisiejsza drabinka” (z historii log otwiera się bez czekania, a otwarcie historii już porzuca oczekujący). Testy w `online-process-db` (Chromium) padają po usunięciu: porzucenia logu przy otwarciu historii, strażnika spóźnionej drabinki, czyszczenia błędu i odświeżenia po północy.

Zostało: historia turniejów [M16] i częstotliwość odpytywania [M17] bez zmian.

Nauka: Widok listy nie niesie logów walk; pilnuje tego test `tournament-db`.

Po QA: zmiana kategorii, powrót i otwarcie historii porzucają czekające „Zobacz walkę”; po błędzie pobrania drabinki znika „Wczytywanie drabinki…”. Obie pilnuje `checkTournamentLateResponses` w `test/online-process-db.integration.mjs` (Chromium, odpowiedzi turnieju udawane); pada na poprzednim `play.mjs`.
