# [M9] Pojedynek w wojnie gildii nie blokuje wojny na czas symulacji
Harness: engine-v3/test/pvp-war-db.integration.mjs
Nauka: nie bierz blokady wiersza wspólnego dla wielu graczy przed długim liczeniem; zapisz licznik atomowym `UPDATE` z warunkiem na końcu. Warunek musi pomijać wiersz, który rozlicza inna transakcja (`ends_at`), bo czekanie na rozliczenie z pocztą do walczących to zakleszczenie.

Zrobione: wojna czytana bez `FOR UPDATE`; punkt zapisuje `UPDATE ... AND status='active' AND ends_at>clock_timestamp()` po policzeniu walki i Zenkai Boost. Wojna skończona w trakcie walki nie daje punktu ani Zenkai, cooldown jest jak bez wojny.
Pomiar na PostgreSQL 17 (Docker lokalnie), pula 10, walki jednej wojny, mediana z 3 serii, przed → po: blokada wiersza wojny 27 → 6 ms na walkę; 10 / 20 równoległych 268 / 588 → 96 / 168 ms. Z opóźnieniem 5 ms na zapytanie (`setTimeout`): blokada 188 → 33 ms; 10 / 20 równoległych 2008 / 3880 → 572 / 954 ms. Kolejka na blokadzie nadal bywa 9 połączeń, ale trwa tylko od zapisu punktu do `COMMIT`.
Sprawdzone: test pada na starym kodzie i po usunięciu każdego z dwóch warunków; w przeglądarce wypowiedzenie wojny, wygrany pojedynek, wynik 1:0 i Zenkai Boost.
Zostało: rozliczenie skończonej wojny w `fightOnMap` (`settleEndedWars`) nadal trzyma ją przez całą jedną walkę.
