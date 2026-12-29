# Limity poziomu w bazie pod testem

Harness: engine-v3/test/level-bounds-db.integration.mjs
Nauka: kopia poziomu postaci w bazie ma tylko `CHECK(level>=1)`; górny limit kolumny `level` musi być na liście z tym, co liczy.

- Zrobione: test czyta `CHECK` kolumn z „level” w nazwie z gotowego schematu i porównuje te z górnym limitem z listą (forma, duch, gildia, budynki gildii).
- Sprawdzone: bez migracji 228 pada na `tournament_entrants.level` (błąd z 082), z nią przechodzi.
- Nie łapie: kolumny bez „level” w nazwie i limitu poziomu zapisanego w kodzie zamiast w bazie.
