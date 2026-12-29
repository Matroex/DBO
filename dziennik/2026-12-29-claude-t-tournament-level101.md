# [T-101] Zapisy na turniej od poziomu 101

Harness: nowy test bazy `engine-v3/test/tournament-level-db.integration.mjs` (101 i 1 000 000: zapis i rozegranie).
Nauka: podniesienie limitu poziomu (219) nie objęło CHECK w `tournament_entrants`; wymusza to teraz ten test.

- Zrobione: migracja 228 zastępuje `CHECK(level BETWEEN 1 AND 100)` przez `CHECK(level>=1)`; dane bez zmian.
- Sprawdzone: test padał na `tournament_entrants_level_check`, po migracji przechodzi.
- Bez zmian: `199_form_bonus_pool.sql` (to poziom bonusu formy, nie postaci); kategorie 101+ są od migracji 141.
