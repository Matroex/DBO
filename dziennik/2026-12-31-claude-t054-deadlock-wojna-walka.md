# [T-054] Zakleszczenie 40P01: walka w trakcie rozliczania wojny gildii
Harness: engine-v3/test/guild-war-settle-fight-db.integration.mjs
Nauka: transakcja, która pisze pocztę do wielu postaci, blokuje wszystkich adresatów naraz po id (`FOR KEY SHARE`), zanim cokolwiek zapisze, a czekając na nich nie trzyma wspólnego wiersza. `ORDER BY` w samym INSERT z [M41] nie wystarczał: kolejność szła po gildiach i po wojnach, a walka blokuje postacie po id.

Zrobione: `settleEndedWars` po wzięciu wierszy wojen (`SKIP LOCKED`) blokuje adresatów wszystkich tych wojen przez `NOWAIT`; gdy któryś jest zajęty, cofa do savepointu (oddaje wojny), czeka na postacie i bierze wojny od nowa. Reguły gry, nagrody i poczta bez zmian, bez migracji.

Pomiar na jednorazowym PostgreSQL, ten sam test: przed `40P01 deadlock detected`, po przechodzi. Trzy przeploty: walka trzyma postacie, gdy wojna mija; walka startuje po pierwszym raporcie; to samo przy dwóch wojnach mijających naraz (na tym padała też pierwsza wersja poprawki, blokująca wojna po wojnie). Każdy sprawdza, że nagroda i poczta są rozliczone raz.

Przejrzane ścieżki walki: pojedynek PvP, arena i sława, boss grupowy, planeta (wiele postaci jednym zapytaniem po id); świat i turniej (`FOR UPDATE` na jednej postaci).

Co zostało: członek przyjęty do gildii w trakcie samego rozliczania nie jest w tej blokadzie (bardzo wąskie okno). Kolejność gildia/postać w akcjach innych niż walka nie była częścią zadania.
