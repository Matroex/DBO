# [46b] Redukcje w PvP mnożą się zamiast sumować
Harness: docs/adr/0007-redukcje-w-pvp-mnozone.md, engine-v3/test/pvp-stacking.test.mjs, engine-v3/tools/balance-sim.test.mjs
Nauka: redukcje w PvP łączy się tylko w `buildDuelParticipant`; nowe źródło ma być osobną mapą w `equipment`, a nie dosumowaną wartością. Walki z NPC i mobami nadal sumują.

Zrobione: łączenie multiplikatywne w PvP (bez migracji), energie Kuli KI jako osobne źródła, testy `pvp-stacking`, ADR 0007. Sprawdzone: `npm test`, `npm run test:db` (151 ze 152; jedyny błąd to stara suma 15% w `pvp-jewelry`, po poprawce na 14,5% ten plik przechodzi).

Symulator (`node tools/balance-sim.mjs 5`, obecne zasady walki, statystyki 20×poziom), przed → po:

| | poziom 500 | poziom 100 | poziom 500, statystyki 2000× |
|---|---|---|---|
| średnio rund | 11,6 → 11,5 | 16,8 → 15,6 | 10,8 → 10,6 |
| walki poniżej 5 rund | 46% → 46,2% | 6,7% → 10,5% | 52,4% → 51,9% |
| śmierć jednym ciosem | 20% → 23,3% | 2,5% → 3,9% | 37,7% → 38,3% |
| remisy | 45,8% → 44,9% | 61,6% → 57% | 43,8% → 41,4% |

Wygrane buildów na poziomie 500: atak 21,9 → 22,3%, wytrzymałość 29,2 → 28,2%, KI 11,5 → 11,3%, redukcja 33,3 → 34,1%, unik 33,3 → 36%, wszystko naraz 33,3 → 33,3%. Sekcje PvM raportu są identyczne przed i po.

Zostało: ekran Statystyki pokazuje przebicie pancerza i redukcję krytyków jako sumę (w PvP wynik jest niższy).

Po review: decyzją właściciela przebicie z techniki i z formy też mnoży się w PvP (wcześniej wyższe z dwóch), a test obrońcy NPC pilnuje, że tam redukcje się sumują.
