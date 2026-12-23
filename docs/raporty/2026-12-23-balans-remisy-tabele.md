# [46a] Remisy: pełne tabele

Wynik `node tools/balance-draws.mjs 20` (w `engine-v3/`). Omówienie: [raport](2026-12-23-balans-bonusow.md).

### Remisy, poziom 500

| Wariant | Remisy ogółem | Para „najlepsze” | Para „Wytrzymałość” | Najgorsza para | Krótsze niż 5 (bonusy / czyste) | Jednym ciosem | Średnio rund | Lustra: wygrywa pierwszy | w tym „najlepsze” | w tym „Wytrzymałość” | Nie do pokonania | Cały cel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 7,2% | 71,8% | 100% | 100% | 0% / 0% | 0% | 13,3 | 63,8% | 45% | — | nikt | nie |
| zmęczenie od 4. rundy +100% | 6,1% | 66,8% | 99,2% | 99,2% | 0% / 0% | 0% | 12,5 | 62,3% | 40% | 50% | nikt | nie |
| zmęczenie od 6. rundy +300% | 2,4% | 22% | 60,6% | 60,6% | 0% / 0% | 0% | 11,8 | 60,8% | 49,2% | 34,6% | nikt | nie |
| zmęczenie od 6. rundy +1000% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,4 | 60% | 53% | 52% | nikt | TAK |
| zmęczenie od 10. rundy +500% | 2% | 15% | 51,6% | 51,6% | 0% / 0% | 0% | 12,9 | 59,4% | 51,4% | 41,9% | nikt | nie |
| zmęczenie od 6. rundy +500% | 0,5% | 1,8% | 13,2% | 13,2% | 0% / 0% | 0% | 11,2 | 60,6% | 50% | 47,6% | nikt | nie |
| limit 50 | 2,2% | 14,4% | 65,2% | 65,2% | 0% / 0% | 0% | 14,2 | 61% | 43,2% | 52,2% | nikt | nie |
| zmęczenie od 6. rundy +300%, limit 50 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,9 | 59,2% | 48% | 50% | nikt | TAK |
| zmęczenie ×1,5 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,8 | 62,7% | 59% | 56% | nikt | TAK |
| zmęczenie ×2 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 60,5% | 53% | 52% | nikt | TAK |
| zmęczenie ×2 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,5 | 61,5% | 59% | 60% | nikt | TAK |
| zmęczenie ×1,5 co rundę od 10. | 0% | 0% | 0,4% | 0,4% | 0% / 0% | 0% | 13,5 | 58,6% | 50% | 57,6% | nikt | TAK |
| zmęczenie ×2 co rundę od 6., limit 40 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 60,5% | 53% | 52% | nikt | TAK |
| krzywa tury 20% | 8% | 75,8% | 100% | 100% | 0% / 0% | 0% | 14,5 | 60,7% | 45% | — | nikt | nie |
| krzywa tury 35% | 6,3% | 68,2% | 100% | 100% | 3,5% / 0% | 0% | 11,9 | 64,8% | 50% | — | nikt | nie |
| krzywa tury rośnie co rundę o 10% od 10. | 5,7% | 66,2% | 99,2% | 99,2% | 0% / 0% | 0% | 12,8 | 64,4% | 50% | 50% | Redukcja i siła ataku (Nameczanin) | nie |
| bez leczenia od 6. rundy | 6,5% | 69% | 100% | 100% | 0% / 0% | 0% | 12,7 | 64% | 45% | — | nikt | nie |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 56,8% | 43% | 44% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10 | 58,2% | 53% | 49% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 9,2 | 61,3% | 54% | 56% | nikt | TAK |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,2 | 53,7% | 54% | 53% | Redukcja i siła ataku (Nameczanin) | nie |
| utrata życia od 10. po 2% + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 54,8% | 56% | 54% | Redukcja i siła ataku (Nameczanin) | nie |
| utrata życia od 10. po 2% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,8 | 58,2% | 54% | 57% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,8 | 58,5% | 56% | 53% | nikt | TAK |
| minimum obrażeń 30% zamiast 10% | 3,9% | 36,8% | 73,4% | 73,4% | 0% / 0% | 0% | 12,7 | 64,2% | 48,9% | 60% | nikt | nie |
| minimum obrażeń 60% | 0,5% | 1,6% | 9,2% | 9,2% | 0% / 0% | 0% | 11,8 | 60,5% | 51,1% | 48,8% | Wszystkie najlepsze naraz (Nameczanin) | nie |
| pancerz słabszy (dzielnik 2→8) | 2,1% | 0,6% | 69,2% | 69,2% | 0% / 0% | 0% | 11,7 | 63,3% | 55,1% | 50% | nikt | nie |
| ×2 od 6. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,3 | 60% | 46% | 54% | nikt | TAK |
| ×2 od 8. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,3 | 60,3% | 53% | 51% | nikt | TAK |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,1 | 62,5% | 56% | 57% | nikt | TAK |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 9,7 | 62,7% | 59% | 55% | nikt | TAK |

#### Buildy, poziom 500 (wygrane / przegrane, %)

| Wariant | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz |
|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 25 / 75 | 42 / 34 | 21 / 79 | 79 / 21 | 39 / 57 | 73 / 12 |
| zmęczenie od 4. rundy +100% | 25 / 75 | 43 / 36 | 22 / 78 | 77 / 23 | 40 / 57 | 75 / 12 |
| zmęczenie od 6. rundy +300% | 25 / 75 | 47 / 42 | 23 / 77 | 73 / 27 | 44 / 56 | 80 / 16 |
| zmęczenie od 6. rundy +1000% | 26 / 74 | 53 / 47 | 26 / 74 | 65 / 35 | 48 / 52 | 81 / 19 |
| zmęczenie od 10. rundy +500% | 26 / 74 | 48 / 43 | 21 / 79 | 74 / 26 | 44 / 56 | 81 / 16 |
| zmęczenie od 6. rundy +500% | 25 / 75 | 52 / 46 | 24 / 76 | 70 / 30 | 46 / 54 | 82 / 18 |
| limit 50 | 25 / 75 | 48 / 41 | 21 / 79 | 79 / 21 | 40 / 60 | 80 / 17 |
| zmęczenie od 6. rundy +300%, limit 50 | 25 / 75 | 52 / 48 | 23 / 77 | 73 / 27 | 44 / 56 | 83 / 17 |
| zmęczenie ×1,5 co rundę od 6. | 25 / 75 | 53 / 47 | 22 / 78 | 72 / 28 | 46 / 54 | 82 / 18 |
| zmęczenie ×2 co rundę od 6. | 26 / 74 | 55 / 45 | 25 / 75 | 64 / 36 | 51 / 49 | 79 / 21 |
| zmęczenie ×2 co rundę od 10. | 25 / 75 | 55 / 45 | 22 / 78 | 71 / 29 | 48 / 52 | 80 / 20 |
| zmęczenie ×1,5 co rundę od 10. | 23 / 77 | 54 / 46 | 20 / 80 | 77 / 23 | 44 / 56 | 82 / 18 |
| zmęczenie ×2 co rundę od 6., limit 40 | 26 / 74 | 55 / 45 | 25 / 75 | 64 / 36 | 51 / 49 | 79 / 21 |
| krzywa tury 20% | 25 / 75 | 41 / 33 | 21 / 79 | 78 / 22 | 39 / 56 | 72 / 12 |
| krzywa tury 35% | 22 / 78 | 43 / 35 | 22 / 78 | 82 / 18 | 39 / 58 | 74 / 13 |
| krzywa tury rośnie co rundę o 10% od 10. | 24 / 76 | 44 / 36 | 20 / 80 | 80 / 20 | 40 / 58 | 75 / 13 |
| bez leczenia od 6. rundy | 19 / 81 | 46 / 32 | 18 / 82 | 83 / 17 | 40 / 56 | 74 / 13 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 25 / 75 | 54 / 46 | 23 / 77 | 78 / 22 | 42 / 58 | 78 / 22 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 25 / 75 | 54 / 46 | 24 / 77 | 77 / 23 | 44 / 56 | 77 / 23 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 25 / 75 | 55 / 45 | 24 / 76 | 76 / 24 | 44 / 56 | 76 / 24 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 25 / 75 | 55 / 45 | 24 / 76 | 78 / 22 | 44 / 56 | 75 / 25 |
| utrata życia od 10. po 2% + minimum 30% | 27 / 73 | 56 / 44 | 24 / 76 | 69 / 31 | 44 / 56 | 80 / 20 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 31 / 69 | 57 / 43 | 25 / 75 | 73 / 27 | 48 / 52 | 65 / 35 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 33 / 67 | 59 / 41 | 27 / 73 | 63 / 37 | 50 / 50 | 69 / 31 |
| minimum obrażeń 30% zamiast 10% | 26 / 74 | 48 / 38 | 24 / 76 | 65 / 35 | 44 / 56 | 82 / 9 |
| minimum obrażeń 60% | 27 / 73 | 56 / 42 | 26 / 74 | 57 / 43 | 46 / 54 | 87 / 12 |
| pancerz słabszy (dzielnik 2→8) | 26 / 74 | 45 / 43 | 24 / 76 | 69 / 31 | 42 / 58 | 87 / 12 |
| ×2 od 6. + minimum 30% | 27 / 73 | 57 / 43 | 29 / 71 | 56 / 44 | 53 / 47 | 79 / 21 |
| ×2 od 8. + minimum 30% | 27 / 73 | 57 / 43 | 25 / 75 | 59 / 41 | 51 / 49 | 80 / 20 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 32 / 68 | 57 / 43 | 29 / 71 | 57 / 43 | 57 / 43 | 68 / 32 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 33 / 67 | 58 / 42 | 32 / 68 | 48 / 52 | 61 / 39 | 67 / 33 |

#### Rasy, poziom 500 (wygrane / przegrane, %)

| Wariant | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 42 / 51 | 43 / 53 | 64 / 26 | 42 / 51 | 41 / 51 |
| zmęczenie od 4. rundy +100% | 42 / 52 | 41 / 56 | 67 / 25 | 42 / 51 | 42 / 51 |
| zmęczenie od 6. rundy +300% | 43 / 54 | 43 / 57 | 72 / 25 | 43 / 54 | 42 / 54 |
| zmęczenie od 6. rundy +1000% | 44 / 56 | 40 / 60 | 78 / 22 | 44 / 56 | 44 / 56 |
| zmęczenie od 10. rundy +500% | 43 / 54 | 44 / 55 | 71 / 27 | 44 / 54 | 43 / 55 |
| zmęczenie od 6. rundy +500% | 44 / 55 | 42 / 58 | 75 / 24 | 44 / 55 | 43 / 56 |
| limit 50 | 44 / 53 | 45 / 54 | 68 / 29 | 44 / 53 | 43 / 54 |
| zmęczenie od 6. rundy +300%, limit 50 | 45 / 55 | 43 / 57 | 74 / 26 | 44 / 56 | 44 / 56 |
| zmęczenie ×1,5 co rundę od 6. | 44 / 56 | 43 / 57 | 74 / 26 | 45 / 55 | 44 / 56 |
| zmęczenie ×2 co rundę od 6. | 44 / 56 | 39 / 61 | 79 / 21 | 44 / 56 | 44 / 56 |
| zmęczenie ×2 co rundę od 10. | 45 / 55 | 43 / 57 | 73 / 27 | 46 / 54 | 44 / 56 |
| zmęczenie ×1,5 co rundę od 10. | 45 / 55 | 45 / 55 | 69 / 31 | 46 / 54 | 45 / 55 |
| zmęczenie ×2 co rundę od 6., limit 40 | 44 / 56 | 39 / 61 | 79 / 21 | 44 / 56 | 44 / 56 |
| krzywa tury 20% | 40 / 52 | 43 / 53 | 65 / 24 | 41 / 50 | 40 / 51 |
| krzywa tury 35% | 42 / 51 | 44 / 53 | 61 / 31 | 42 / 51 | 44 / 49 |
| krzywa tury rośnie co rundę o 10% od 10. | 42 / 52 | 45 / 52 | 64 / 29 | 43 / 51 | 42 / 52 |
| bez leczenia od 6. rundy | 45 / 49 | 46 / 51 | 55 / 37 | 44 / 48 | 44 / 49 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 45 / 55 | 43 / 57 | 77 / 23 | 43 / 57 | 42 / 58 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 45 / 55 | 41 / 59 | 80 / 20 | 43 / 57 | 42 / 58 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 45 / 55 | 39 / 61 | 81 / 19 | 43 / 57 | 42 / 58 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 47 / 53 | 39 / 61 | 81 / 19 | 43 / 58 | 41 / 59 |
| utrata życia od 10. po 2% + minimum 30% | 45 / 55 | 38 / 62 | 84 / 16 | 42 / 58 | 41 / 59 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 45 / 55 | 39 / 61 | 88 / 12 | 41 / 59 | 38 / 62 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 45 / 55 | 37 / 63 | 88 / 12 | 42 / 58 | 38 / 62 |
| minimum obrażeń 30% zamiast 10% | 42 / 54 | 43 / 56 | 73 / 22 | 42 / 54 | 41 / 55 |
| minimum obrażeń 60% | 44 / 56 | 41 / 59 | 77 / 21 | 44 / 56 | 43 / 56 |
| pancerz słabszy (dzielnik 2→8) | 43 / 54 | 42 / 58 | 72 / 25 | 44 / 54 | 44 / 54 |
| ×2 od 6. + minimum 30% | 44 / 56 | 38 / 62 | 81 / 19 | 44 / 56 | 44 / 56 |
| ×2 od 8. + minimum 30% | 43 / 57 | 40 / 60 | 79 / 21 | 44 / 56 | 44 / 56 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 44 / 56 | 37 / 63 | 83 / 17 | 44 / 56 | 42 / 58 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 45 / 55 | 35 / 65 | 84 / 16 | 44 / 56 | 43 / 57 |

### Remisy, poziom 100

| Wariant | Remisy ogółem | Para „najlepsze” | Para „Wytrzymałość” | Najgorsza para | Krótsze niż 5 (bonusy / czyste) | Jednym ciosem | Średnio rund | Lustra: wygrywa pierwszy | w tym „najlepsze” | w tym „Wytrzymałość” | Nie do pokonania | Cały cel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 5,9% | 100% | 70,4% | 100% | 0% / 0% | 0% | 14,4 | 68,3% | — | 75% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 4. rundy +100% | 4,8% | 100% | 64% | 100% | 0% / 0% | 0% | 13,2 | 65,2% | — | 80% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +300% | 1,8% | 64% | 0% | 64% | 0% / 0% | 0% | 12,1 | 71,9% | 65% | 75% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +1000% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,4 | 72,8% | 64% | 76% | Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 10. rundy +500% | 1,8% | 64% | 0% | 64% | 0% / 0% | 0% | 14 | 73,8% | 50% | 83% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie od 6. rundy +500% | 0,3% | 12,2% | 0% | 12,2% | 0% / 0% | 0% | 11,3 | 67,4% | 63,3% | 70% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Nameczanin) | nie |
| limit 50 | 2% | 72,8% | 0% | 72,8% | 0% / 0% | 0% | 15,1 | 67,8% | 50% | 70% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +300%, limit 50 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,2 | 69,7% | 57% | 75% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie ×1,5 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,6 | 72,2% | 70% | 77% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×2 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 77% | 80% | 83% | Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie ×2 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13,9 | 85% | 99% | 100% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×1,5 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 15,3 | 74,2% | 76% | 83% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×2 co rundę od 6., limit 40 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 77% | 80% | 83% | Redukcja i siła ataku (Nameczanin) | nie |
| krzywa tury 20% | 6,6% | 100% | 72% | 100% | 0% / 0% | 0% | 15,3 | 65,2% | — | 75% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin), Redukcja i siła ataku (Demon Mrozu), Redukcja i siła ataku (Majin) | nie |
| krzywa tury 35% | 5,2% | 100% | 64% | 100% | 0,2% / 0% | 0% | 13,3 | 70% | — | 85% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| krzywa tury rośnie co rundę o 10% od 10. | 5,1% | 100% | 64% | 100% | 0% / 0% | 0% | 14 | 69,3% | — | 85% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| bez leczenia od 6. rundy | 5,7% | 100% | 70,4% | 100% | 0% / 0% | 0% | 13,8 | 71,7% | — | 75% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,9 | 55,8% | 50% | 37% | Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11 | 53,5% | 50% | 41% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,1 | 56,7% | 50% | 41% | Redukcja i siła ataku (Nameczanin) | nie |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13 | 49,2% | 47% | 38% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13 | 50,8% | 49% | 39% | nikt | TAK |
| utrata życia od 10. po 2% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,9 | 49,5% | 51% | 40% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,8 | 48,7% | 51% | 34% | nikt | TAK |
| minimum obrażeń 30% zamiast 10% | 2,6% | 94,8% | 0% | 94,8% | 0% / 0% | 0% | 13,9 | 68,4% | 57,1% | 74% | nikt | nie |
| minimum obrażeń 60% | 0% | 0,4% | 0% | 0,4% | 0% / 0% | 0% | 12,8 | 69,8% | 61,6% | 81% | Wszystkie najlepsze naraz (Nameczanin) | nie |
| pancerz słabszy (dzielnik 2→8) | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,2 | 68,2% | 62% | 60% | Wszystkie najlepsze naraz (Ziemianin), Wszystkie najlepsze naraz (Nameczanin) | nie |
| ×2 od 6. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,9 | 78% | 79% | 89% | nikt | TAK |
| ×2 od 8. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,3 | 80,2% | 85% | 95% | nikt | TAK |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 77,7% | 89% | 90% | nikt | TAK |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,4 | 74,3% | 76% | 81% | nikt | TAK |

#### Buildy, poziom 100 (wygrane / przegrane, %)

| Wariant | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz |
|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 36 / 64 | 48 / 40 | 17 / 83 | 87 / 9 | 27 / 73 | 67 / 12 |
| zmęczenie od 4. rundy +100% | 35 / 65 | 47 / 42 | 18 / 82 | 89 / 10 | 27 / 73 | 69 / 14 |
| zmęczenie od 6. rundy +300% | 36 / 64 | 52 / 48 | 18 / 82 | 89 / 11 | 28 / 72 | 72 / 17 |
| zmęczenie od 6. rundy +1000% | 39 / 61 | 46 / 54 | 24 / 76 | 84 / 16 | 29 / 71 | 78 / 22 |
| zmęczenie od 10. rundy +500% | 37 / 63 | 53 / 47 | 18 / 82 | 89 / 11 | 26 / 74 | 73 / 17 |
| zmęczenie od 6. rundy +500% | 37 / 63 | 50 / 50 | 19 / 81 | 87 / 13 | 28 / 72 | 77 / 21 |
| limit 50 | 36 / 64 | 54 / 46 | 17 / 83 | 90 / 10 | 27 / 73 | 71 / 17 |
| zmęczenie od 6. rundy +300%, limit 50 | 36 / 64 | 52 / 48 | 18 / 82 | 89 / 11 | 28 / 72 | 77 / 23 |
| zmęczenie ×1,5 co rundę od 6. | 37 / 63 | 51 / 49 | 18 / 82 | 88 / 12 | 27 / 73 | 78 / 22 |
| zmęczenie ×2 co rundę od 6. | 39 / 61 | 47 / 53 | 22 / 78 | 84 / 16 | 30 / 70 | 78 / 22 |
| zmęczenie ×2 co rundę od 10. | 38 / 62 | 52 / 48 | 19 / 81 | 87 / 13 | 26 / 74 | 79 / 21 |
| zmęczenie ×1,5 co rundę od 10. | 36 / 64 | 55 / 45 | 17 / 83 | 88 / 12 | 25 / 75 | 79 / 21 |
| zmęczenie ×2 co rundę od 6., limit 40 | 39 / 61 | 47 / 53 | 22 / 78 | 84 / 16 | 30 / 70 | 78 / 22 |
| krzywa tury 20% | 36 / 64 | 48 / 40 | 16 / 84 | 86 / 8 | 28 / 72 | 67 / 11 |
| krzywa tury 35% | 35 / 65 | 48 / 41 | 19 / 81 | 89 / 10 | 26 / 74 | 68 / 14 |
| krzywa tury rośnie co rundę o 10% od 10. | 36 / 64 | 48 / 41 | 17 / 83 | 89 / 10 | 27 / 73 | 68 / 14 |
| bez leczenia od 6. rundy | 35 / 65 | 49 / 39 | 17 / 84 | 88 / 9 | 27 / 73 | 67 / 13 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 37 / 63 | 51 / 49 | 20 / 80 | 88 / 12 | 27 / 73 | 78 / 22 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 37 / 63 | 50 / 50 | 22 / 78 | 85 / 15 | 27 / 73 | 79 / 21 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 38 / 62 | 53 / 47 | 24 / 76 | 83 / 17 | 26 / 74 | 76 / 24 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 39 / 61 | 51 / 49 | 30 / 70 | 82 / 18 | 23 / 77 | 75 / 25 |
| utrata życia od 10. po 2% + minimum 30% | 41 / 59 | 51 / 49 | 31 / 69 | 73 / 27 | 22 / 78 | 81 / 19 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 49 / 51 | 55 / 45 | 33 / 67 | 76 / 24 | 27 / 73 | 61 / 39 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 55 / 45 | 51 / 49 | 35 / 65 | 69 / 31 | 28 / 72 | 62 / 38 |
| minimum obrażeń 30% zamiast 10% | 40 / 60 | 51 / 49 | 19 / 81 | 77 / 23 | 25 / 75 | 80 / 4 |
| minimum obrażeń 60% | 43 / 57 | 49 / 51 | 25 / 75 | 70 / 30 | 24 / 76 | 89 / 11 |
| pancerz słabszy (dzielnik 2→8) | 41 / 60 | 47 / 53 | 23 / 77 | 77 / 23 | 26 / 74 | 87 / 13 |
| ×2 od 6. + minimum 30% | 44 / 56 | 46 / 54 | 27 / 73 | 71 / 29 | 31 / 69 | 80 / 20 |
| ×2 od 8. + minimum 30% | 43 / 57 | 46 / 54 | 24 / 76 | 74 / 26 | 28 / 72 | 85 / 15 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 51 / 49 | 50 / 50 | 28 / 72 | 73 / 27 | 37 / 63 | 61 / 39 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 58 / 42 | 44 / 56 | 31 / 69 | 66 / 34 | 39 / 61 | 61 / 39 |

#### Rasy, poziom 100 (wygrane / przegrane, %)

| Wariant | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 48 / 45 | 53 / 43 | 58 / 36 | 39 / 55 | 37 / 57 |
| zmęczenie od 4. rundy +100% | 49 / 46 | 54 / 44 | 60 / 35 | 39 / 56 | 37 / 57 |
| zmęczenie od 6. rundy +300% | 50 / 48 | 55 / 45 | 63 / 35 | 40 / 58 | 38 / 60 |
| zmęczenie od 6. rundy +1000% | 52 / 48 | 51 / 49 | 73 / 27 | 38 / 62 | 36 / 64 |
| zmęczenie od 10. rundy +500% | 51 / 47 | 58 / 42 | 60 / 38 | 39 / 58 | 38 / 60 |
| zmęczenie od 6. rundy +500% | 52 / 47 | 54 / 46 | 67 / 33 | 40 / 60 | 37 / 63 |
| limit 50 | 50 / 47 | 56 / 43 | 60 / 37 | 40 / 57 | 38 / 60 |
| zmęczenie od 6. rundy +300%, limit 50 | 52 / 48 | 55 / 45 | 64 / 36 | 41 / 59 | 38 / 62 |
| zmęczenie ×1,5 co rundę od 6. | 52 / 48 | 57 / 43 | 63 / 37 | 40 / 60 | 38 / 62 |
| zmęczenie ×2 co rundę od 6. | 51 / 49 | 53 / 47 | 73 / 27 | 37 / 63 | 35 / 65 |
| zmęczenie ×2 co rundę od 10. | 52 / 48 | 58 / 42 | 62 / 38 | 40 / 60 | 38 / 62 |
| zmęczenie ×1,5 co rundę od 10. | 51 / 49 | 59 / 41 | 60 / 40 | 41 / 59 | 39 / 61 |
| zmęczenie ×2 co rundę od 6., limit 40 | 51 / 49 | 53 / 47 | 73 / 27 | 37 / 63 | 35 / 65 |
| krzywa tury 20% | 48 / 45 | 53 / 43 | 57 / 35 | 39 / 55 | 37 / 57 |
| krzywa tury 35% | 49 / 44 | 55 / 43 | 58 / 37 | 38 / 56 | 37 / 57 |
| krzywa tury rośnie co rundę o 10% od 10. | 48 / 45 | 54 / 43 | 58 / 37 | 39 / 55 | 37 / 57 |
| bez leczenia od 6. rundy | 49 / 43 | 54 / 42 | 54 / 40 | 40 / 54 | 38 / 56 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 51 / 49 | 54 / 46 | 68 / 32 | 40 / 60 | 37 / 63 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 51 / 49 | 51 / 49 | 73 / 27 | 39 / 61 | 35 / 65 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 51 / 49 | 49 / 51 | 78 / 22 | 38 / 62 | 34 / 66 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 51 / 49 | 47 / 53 | 79 / 21 | 39 / 61 | 34 / 66 |
| utrata życia od 10. po 2% + minimum 30% | 50 / 50 | 47 / 53 | 82 / 18 | 38 / 62 | 33 / 67 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 53 / 47 | 52 / 48 | 87 / 13 | 32 / 68 | 25 / 75 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 55 / 45 | 49 / 51 | 90 / 10 | 33 / 67 | 24 / 76 |
| minimum obrażeń 30% zamiast 10% | 50 / 48 | 54 / 44 | 64 / 34 | 40 / 58 | 37 / 61 |
| minimum obrażeń 60% | 52 / 48 | 50 / 50 | 74 / 26 | 39 / 61 | 36 / 64 |
| pancerz słabszy (dzielnik 2→8) | 53 / 47 | 50 / 50 | 71 / 29 | 39 / 61 | 37 / 63 |
| ×2 od 6. + minimum 30% | 49 / 51 | 48 / 52 | 84 / 16 | 35 / 65 | 33 / 67 |
| ×2 od 8. + minimum 30% | 50 / 50 | 52 / 48 | 75 / 25 | 38 / 62 | 36 / 64 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 50 / 50 | 52 / 48 | 89 / 11 | 32 / 68 | 28 / 72 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 56 / 44 | 45 / 55 | 90 / 10 | 33 / 67 | 27 / 73 |

