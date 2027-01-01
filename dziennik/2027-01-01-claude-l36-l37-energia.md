# 2027-01-01 — [L36] [L37] [L38] Energia i kula bez zbędnych zapisów (gałąź claude/l36-l37-energia)

- [L36] (6jFJ47jhJQMC2w8q): `tickKiEnergy` bez energii z limitem czasu (puste koło, same energie bez limitu) kończy na jednym `SELECT` bez blokady. Było 5 zapytań (transakcja, `FOR UPDATE`, `UPDATE`), jest 1. Przy faktycznym odliczaniu bez zmian: blokada, ponowny odczyt, zapis.
- `wheelAt` nie jest wtedy odświeżany. Energię z limitem wkłada tylko `kiInsert`, który ustawia `wheelAt`, więc stary znacznik nie zabiera jej czasu (test).
- [L37] (6jFJ47rC8M78vC9q): `collectOrbProgress` i `recordOrbDuel` nie zapisują kuli, gdy `addOrbProgress` nic nie zmienił (słabsza walka: 2 zapytania → 1). Blokada wiersza i dzienny licznik przeciwnika bez zmian.
- [L38] (6jFJ47qvQQPh4hRH): sprzątanie co minutę kasuje z `character_ki_orb_opponents` wiersze starsze niż wczoraj (decyzja właściciela 2027-01-01: odzysk tylko z kopii, więc **kopia bazy przed wdrożeniem**). Doba liczona tym samym wyrażeniem co w pojedynku (`orbDaySql`, czas polski). Bez migracji; partia 500 wierszy na przebieg.

Harness: engine-v3/test/ki-tick-db.integration.mjs, engine-v3/test/ki-orb-db.integration.mjs, engine-v3/test/history-retention-db.integration.mjs
Nauka: Pominięcie okresowego zapisu wymaga sprawdzenia, kto później czyta pomijany znacznik czasu.
