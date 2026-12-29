# [M23] Postęp questów czyta tylko bieżący etap
Harness: engine-v3/test/quest-step-db.integration.mjs
Nauka: w ścieżce walki pobieraj z definicji questa tylko bieżący etap (`d.data->'steps'->p.step_index`), nie całe `d.data`.
`recordQuestKill`, `advanceLootQuests` i `recordQuestTraining` pobierają jeden etap zamiast całej definicji; zapisy, nagrody i blokady bez zmian.
21 aktywnych questów (wszystkie opublikowane), PostgreSQL 17 w Dockerze, mediana z 7 naprzemiennych rund po 200 wywołań bez zapisów:
zabicie 62117 → 12674 B, 1,66 → 1,19 ms; trening 58799 → 9356 B, 1,76 → 1,33 ms; łup 62117 → 12813 B, 1,94 → 1,59 ms.
Sprawdzone: ten sam stan przed i po na 12 etapach zabicia i bossa z opublikowanej treści (w tym 1 ostatni); trening i łup, których ta treść nie ma, w nowym teście bazy, który przechodzi też na starym kodzie. Czasy z produkcji niezmierzone.
