# Niestabilne testy bazy w pełnym `npm run test:db`
Harness: engine-v3/test/guild-boss-queries-db.integration.mjs, engine-v3/test/guild-conquest-queries-db.integration.mjs, engine-v3/test/world-boss-db.integration.mjs, engine-v3/test/online-ready-cache-db.integration.mjs
Nauka: test nie może zależeć od tego, ile trwał krok przed nim. Licząc zapytania, wyzeruj przed każdym pomiarem pamięć z TTL (`resetMedalCache`); celując w ruchomy obiekt, zatrzymaj go; czekając na powrót po awarii, nie zakładaj, że nowe połączenie z bazą otworzy się w 3 s.
Przyczyny (wszystkie zależne od obciążenia komputera, kod gry bez zmian):
- `guild-boss-queries`, `guild-conquest-queries`: definicje medali żyją w pamięci 15 s. Gdy wygasały w środku pomiaru, dochodziło jedno zapytanie (8,1 i 8,05 przy limicie 8, albo „bezczynni nie kosztują zapytań”).
- `world-boss`: boss idzie 35 px/s, a test stawiał gracza w miejscu bossa i dopiero potem zaczynał walkę; po kilku sekundach zwłoki serwer zwracał 403 `encounter_access_denied`.
- `online-ready-cache`: po zdjęciu awarii test wymagał 200 od razu, a otwarcie nowego połączenia miało 3 s. Limit w puli testu to teraz 10 s. Błędu nie złapałem na żywo: wymuszone spóźnienie połączenia o 3,5 s daje dokładnie ten sam `503 !== 200` w tej samej linii.

Sprawdzone: trzy pierwsze błędy wymuszone i usunięte (te same komunikaty, co na recenzjach); po usunięciu `query_timeout` test gotowości nadal pada; pełne `npm run test:db` powtórzone, wyniki w opisie PR.
