# [M9] Pojedynek w wojnie gildii nie blokuje wojny na czas symulacji
Harness: engine-v3/test/pvp-war-db.integration.mjs
Nauka: nie bierz blokady wiersza wspólnego dla wielu graczy przed długim liczeniem; zapisz licznik atomowym `UPDATE` z warunkiem na końcu. Warunek musi pomijać wiersz, który rozlicza inna transakcja (`ends_at`), bo czekanie na rozliczenie z pocztą do walczących to zakleszczenie.

Zrobione: wojna czytana bez `FOR UPDATE`; punkt zapisuje `UPDATE ... AND status='active' AND ends_at>clock_timestamp()` po policzeniu walki i Zenkai Boost. Wojna skończona w trakcie walki nie daje punktu ani Zenkai, cooldown jest jak bez wojny.
Pomiar na PostgreSQL 17 (Docker lokalnie), pula 10, walki jednej wojny, mediana z 3 serii, przed → po: blokada wiersza wojny 27 → 6 ms na walkę; 10 / 20 równoległych 268 / 588 → 96 / 168 ms. Z opóźnieniem 5 ms na zapytanie (`setTimeout`): blokada 188 → 33 ms; 10 / 20 równoległych 2008 / 3880 → 572 / 954 ms. Kolejka na blokadzie nadal bywa 9 połączeń, ale trwa tylko od zapisu punktu do `COMMIT`.
Sprawdzone: test pada na starym kodzie i po usunięciu każdego z dwóch warunków; w przeglądarce wypowiedzenie wojny, wygrany pojedynek, wynik 1:0 i Zenkai Boost.
Zostało: rozliczenie skończonej wojny w `fightOnMap` (`settleEndedWars`) nadal trzyma ją przez całą jedną walkę.

Po review (2026-12-28): remis w wojnie skończonej w trakcie walki zakleszczał się z `settleGuildWars`, bo `INSERT ... war_id` blokuje wiersz wojny przez klucz obcy. Remis czyta wynik z tym samym warunkiem i `FOR KEY SHARE`; brak wiersza to brak wojny. Test w `pvp-war-db` pada bez poprawki (`40P01`).
Nauka: klucz obcy w `INSERT` to też blokada wiersza rodzica; warunek „pomiń rozliczaną wojnę" musi objąć każdą ścieżkę, która zapisuje `war_id`. Pilnuje test remisu z równoległym rozliczeniem.
Zostało (zaakceptowane): wojna może minąć między `UPDATE` a `COMMIT` i punkt się liczy (milisekundy); frag do Kuli Energii KI liczy się mimo końca wojny.
Przejście wszystkich kolejności zapytań (silnik z `verify-dbo-races`, scenariusz tymczasowy, wywłaszczenia ≤ 2): remis 501, wygrana 513, bez różnic względem wykonania po kolei, gdy atakujący ma mniejsze id.
Znalezione przy sprawdzaniu, starsze niż M9, nienaprawione: walka startująca w chwili, gdy rozliczenie rozsyła już pocztę, może się z nim zakleszczyć (walka blokuje obie postacie rosnąco po id, rozliczenie bierze je przez klucz obcy w kolejności gildii). Naprawa należy do `character/guild-wars.mjs`.
