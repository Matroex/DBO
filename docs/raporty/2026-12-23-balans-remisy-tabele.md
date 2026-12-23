# [46a] Remisy: pełne tabele

Wynik `node tools/balance-draws.mjs 100` (w `engine-v3/`). Omówienie: [raport](2026-12-23-balans-bonusow.md).

### Remisy, poziom 500

| Wariant | Remisy ogółem | Para „najlepsze” | Para „Wytrzymałość” | Najgorsza para | Krótsze niż 5 (bonusy / czyste) | Jednym ciosem | Średnio rund | Rozstrzyga utrata życia | Najsilniejsza postać przegrywa najwyżej | Lustra: wygrywa pierwszy | w tym „najlepsze” | w tym „Wytrzymałość” | Nie do pokonania | Cały cel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 7,1% | 70,3% | 100% | 100% | 0% / 0% | 0% | 13,3 | 0% | 28,5% | 62,6% | 55,4% | — | nikt | nie |
| zmęczenie od 4. rundy +100% | 6,1% | 66,2% | 99,3% | 99,3% | 0% / 0% | 0% | 12,4 | 0% | 28% | 62,7% | 55,4% | 41,2% | nikt | nie |
| zmęczenie od 6. rundy +300% | 2,5% | 21,4% | 62,7% | 62,7% | 0% / 0% | 0% | 11,8 | 0% | 33,5% | 61,5% | 49,4% | 50,4% | nikt | nie |
| zmęczenie od 6. rundy +1000% | 0% | 0% | 0,2% | 0,2% | 0% / 0% | 0% | 10,4 | 0% | 55,5% | 60,2% | 49,8% | 54,6% | nikt | TAK |
| zmęczenie od 10. rundy +500% | 2% | 15,6% | 51,6% | 51,6% | 0% / 0% | 0% | 12,9 | 0% | 37% | 60,4% | 50,5% | 51,3% | nikt | nie |
| zmęczenie od 6. rundy +500% | 0,4% | 1,3% | 11,8% | 11,8% | 0% / 0% | 0% | 11,1 | 0% | 35,5% | 61,3% | 50,2% | 53,5% | nikt | nie |
| limit 50 | 2,2% | 13,6% | 67% | 67% | 0% / 0% | 0% | 14,2 | 0% | 30% | 60,2% | 48,2% | 51,3% | nikt | nie |
| zmęczenie od 6. rundy +300%, limit 50 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,9 | 0% | 33,5% | 59,9% | 48,8% | 54% | nikt | TAK |
| zmęczenie ×1,5 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,8 | 0% | 45% | 60,8% | 55,8% | 56,8% | nikt | TAK |
| zmęczenie ×2 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 0% | 37,5% | 60,5% | 52% | 51,8% | nikt | TAK |
| zmęczenie ×2 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,5 | 0% | 49% | 61,5% | 56% | 57,8% | nikt | TAK |
| zmęczenie ×1,5 co rundę od 10. | 0% | 0% | 0,3% | 0,3% | 0% / 0% | 0% | 13,5 | 0% | 49% | 60,1% | 52,3% | 57,5% | nikt | TAK |
| zmęczenie ×2 co rundę od 6., limit 40 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 0% | 37,5% | 60,5% | 52% | 51,8% | nikt | TAK |
| krzywa tury 20% | 8% | 74% | 100% | 100% | 0% / 0% | 0% | 14,5 | 0% | 29,5% | 63% | 58% | — | nikt | nie |
| krzywa tury 35% | 6,2% | 67,5% | 99,8% | 99,8% | 3,4% / 0% | 0% | 11,8 | 0% | 24,5% | 63,3% | 54,5% | 50% | nikt | nie |
| krzywa tury rośnie co rundę o 10% od 10. | 5,6% | 65,8% | 99,4% | 99,4% | 0% / 0% | 0% | 12,8 | 0% | 25,5% | 63,7% | 54,5% | 37,5% | nikt | nie |
| bez leczenia od 6. rundy | 6,4% | 67,9% | 100% | 100% | 0% / 0% | 0% | 12,7 | 0% | 41,5% | 62,4% | 55,4% | — | nikt | nie |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 29,5% | 14,5% | 56,4% | 45,6% | 46,6% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10 | 35,4% | 16% | 55,8% | 49,4% | 49,6% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 9,2 | 43% | 41,5% | 58,4% | 50,2% | 52,4% | nikt | TAK |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,2 | 47,3% | 15,5% | 53,6% | 49,8% | 54% | Redukcja i siła ataku (Nameczanin) | nie |
| utrata życia od 10. po 2% + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 46,5% | 18,5% | 54% | 50,4% | 53,2% | Redukcja i siła ataku (Nameczanin) | nie |
| utrata życia od 10. po 2% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,8 | 43,5% | 22,5% | 56,8% | 49,8% | 53,6% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,8 | 42,5% | 43% | 57% | 49,8% | 53% | nikt | TAK |
| minimum obrażeń 30% zamiast 10% | 3,9% | 37,3% | 73,9% | 73,9% | 0% / 0% | 0% | 12,7 | 0% | 27% | 62,3% | 51% | 54,4% | nikt | nie |
| minimum obrażeń 60% | 0,5% | 1,4% | 7,8% | 7,8% | 0% / 0% | 0% | 11,8 | 0% | 11,5% | 61,1% | 53,8% | 56,3% | Wszystkie najlepsze naraz (Nameczanin) | nie |
| pancerz słabszy (dzielnik 2→8) | 2,1% | 0,6% | 69,7% | 69,7% | 0% / 0% | 0% | 11,7 | 0% | 19% | 62% | 56,3% | 56% | Wszystkie najlepsze naraz (Nameczanin) | nie |
| ×2 od 6. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,3 | 0% | 38,5% | 60,3% | 51% | 51% | nikt | TAK |
| ×2 od 8. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,3 | 0% | 35,5% | 61% | 54,6% | 54,8% | nikt | TAK |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10 | 0% | 40,5% | 61% | 52,2% | 51,6% | nikt | TAK |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 9,7 | 0% | 47,5% | 61,7% | 54,2% | 53,8% | nikt | TAK |

#### Buildy, poziom 500 (wygrane / przegrane, %)

| Wariant | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz |
|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 25 / 75 | 42 / 34 | 21 / 79 | 79 / 21 | 39 / 57 | 73 / 13 |
| zmęczenie od 4. rundy +100% | 25 / 75 | 43 / 36 | 22 / 78 | 77 / 23 | 40 / 57 | 74 / 13 |
| zmęczenie od 6. rundy +300% | 26 / 74 | 47 / 42 | 23 / 77 | 73 / 27 | 43 / 56 | 80 / 16 |
| zmęczenie od 6. rundy +1000% | 26 / 74 | 53 / 47 | 26 / 74 | 66 / 34 | 48 / 52 | 81 / 19 |
| zmęczenie od 10. rundy +500% | 26 / 74 | 48 / 43 | 21 / 79 | 74 / 26 | 44 / 56 | 81 / 16 |
| zmęczenie od 6. rundy +500% | 26 / 74 | 52 / 46 | 24 / 76 | 70 / 30 | 45 / 55 | 82 / 18 |
| limit 50 | 25 / 75 | 48 / 41 | 21 / 79 | 79 / 21 | 41 / 59 | 80 / 17 |
| zmęczenie od 6. rundy +300%, limit 50 | 26 / 74 | 52 / 48 | 23 / 77 | 73 / 27 | 44 / 56 | 82 / 18 |
| zmęczenie ×1,5 co rundę od 6. | 25 / 75 | 53 / 47 | 22 / 78 | 72 / 28 | 46 / 54 | 81 / 19 |
| zmęczenie ×2 co rundę od 6. | 26 / 74 | 55 / 45 | 25 / 75 | 64 / 36 | 50 / 50 | 79 / 21 |
| zmęczenie ×2 co rundę od 10. | 25 / 75 | 55 / 45 | 21 / 79 | 71 / 29 | 47 / 53 | 81 / 19 |
| zmęczenie ×1,5 co rundę od 10. | 24 / 76 | 54 / 46 | 19 / 81 | 76 / 24 | 44 / 56 | 82 / 18 |
| zmęczenie ×2 co rundę od 6., limit 40 | 26 / 74 | 55 / 45 | 25 / 75 | 64 / 36 | 50 / 50 | 79 / 21 |
| krzywa tury 20% | 26 / 74 | 41 / 33 | 21 / 79 | 77 / 22 | 39 / 56 | 72 / 12 |
| krzywa tury 35% | 22 / 78 | 43 / 35 | 21 / 79 | 82 / 18 | 39 / 58 | 74 / 13 |
| krzywa tury rośnie co rundę o 10% od 10. | 24 / 76 | 44 / 36 | 20 / 80 | 80 / 20 | 40 / 58 | 75 / 13 |
| bez leczenia od 6. rundy | 20 / 80 | 46 / 33 | 18 / 82 | 83 / 16 | 40 / 56 | 74 / 13 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 25 / 75 | 54 / 46 | 23 / 77 | 78 / 22 | 42 / 58 | 78 / 22 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 25 / 75 | 54 / 46 | 23 / 77 | 77 / 23 | 44 / 57 | 77 / 23 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 25 / 75 | 55 / 45 | 24 / 76 | 76 / 24 | 44 / 56 | 76 / 24 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 25 / 75 | 55 / 45 | 23 / 77 | 78 / 22 | 44 / 56 | 75 / 25 |
| utrata życia od 10. po 2% + minimum 30% | 27 / 73 | 55 / 45 | 24 / 76 | 69 / 31 | 44 / 56 | 80 / 20 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 31 / 69 | 57 / 43 | 25 / 75 | 73 / 27 | 48 / 52 | 65 / 35 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 33 / 67 | 59 / 41 | 26 / 74 | 64 / 36 | 50 / 50 | 68 / 32 |
| minimum obrażeń 30% zamiast 10% | 26 / 74 | 48 / 37 | 23 / 77 | 66 / 34 | 43 / 57 | 82 / 9 |
| minimum obrażeń 60% | 27 / 73 | 56 / 42 | 26 / 74 | 56 / 44 | 46 / 54 | 86 / 13 |
| pancerz słabszy (dzielnik 2→8) | 27 / 73 | 45 / 43 | 24 / 76 | 69 / 31 | 42 / 58 | 87 / 12 |
| ×2 od 6. + minimum 30% | 27 / 73 | 57 / 43 | 28 / 72 | 56 / 44 | 53 / 47 | 78 / 22 |
| ×2 od 8. + minimum 30% | 27 / 73 | 58 / 42 | 25 / 75 | 59 / 41 | 51 / 49 | 80 / 20 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 32 / 68 | 58 / 42 | 28 / 72 | 57 / 43 | 57 / 43 | 68 / 32 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 34 / 66 | 59 / 41 | 32 / 68 | 49 / 51 | 61 / 39 | 67 / 33 |

#### Rasy, poziom 500 (wygrane / przegrane, %)

| Wariant | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 42 / 51 | 43 / 53 | 65 / 26 | 41 / 51 | 41 / 51 |
| zmęczenie od 4. rundy +100% | 42 / 52 | 42 / 55 | 67 / 25 | 42 / 51 | 42 / 52 |
| zmęczenie od 6. rundy +300% | 43 / 54 | 43 / 57 | 73 / 25 | 43 / 54 | 42 / 55 |
| zmęczenie od 6. rundy +1000% | 44 / 56 | 40 / 60 | 78 / 22 | 44 / 56 | 44 / 56 |
| zmęczenie od 10. rundy +500% | 44 / 54 | 45 / 55 | 71 / 27 | 43 / 54 | 43 / 55 |
| zmęczenie od 6. rundy +500% | 44 / 55 | 42 / 58 | 76 / 24 | 44 / 56 | 43 / 56 |
| limit 50 | 44 / 53 | 45 / 54 | 69 / 29 | 44 / 54 | 43 / 54 |
| zmęczenie od 6. rundy +300%, limit 50 | 45 / 55 | 43 / 57 | 74 / 26 | 44 / 56 | 44 / 56 |
| zmęczenie ×1,5 co rundę od 6. | 44 / 56 | 43 / 57 | 74 / 26 | 45 / 55 | 44 / 56 |
| zmęczenie ×2 co rundę od 6. | 44 / 56 | 39 / 61 | 79 / 21 | 44 / 56 | 43 / 57 |
| zmęczenie ×2 co rundę od 10. | 45 / 55 | 43 / 57 | 73 / 27 | 46 / 54 | 44 / 56 |
| zmęczenie ×1,5 co rundę od 10. | 45 / 55 | 45 / 55 | 69 / 31 | 46 / 54 | 45 / 55 |
| zmęczenie ×2 co rundę od 6., limit 40 | 44 / 56 | 39 / 61 | 79 / 21 | 44 / 56 | 43 / 57 |
| krzywa tury 20% | 41 / 52 | 43 / 53 | 66 / 24 | 41 / 50 | 40 / 51 |
| krzywa tury 35% | 42 / 51 | 44 / 53 | 62 / 31 | 42 / 51 | 44 / 49 |
| krzywa tury rośnie co rundę o 10% od 10. | 43 / 51 | 45 / 53 | 64 / 29 | 42 / 51 | 42 / 52 |
| bez leczenia od 6. rundy | 45 / 48 | 46 / 51 | 55 / 37 | 44 / 48 | 44 / 49 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 45 / 55 | 43 / 57 | 77 / 23 | 43 / 57 | 42 / 58 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 45 / 55 | 41 / 59 | 79 / 21 | 43 / 57 | 42 / 58 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 46 / 54 | 39 / 61 | 81 / 19 | 43 / 57 | 42 / 58 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 47 / 53 | 39 / 61 | 81 / 19 | 42 / 58 | 41 / 59 |
| utrata życia od 10. po 2% + minimum 30% | 45 / 55 | 38 / 62 | 84 / 16 | 42 / 58 | 40 / 60 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 45 / 55 | 39 / 61 | 88 / 12 | 41 / 59 | 38 / 62 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 45 / 55 | 37 / 63 | 88 / 12 | 42 / 58 | 38 / 62 |
| minimum obrażeń 30% zamiast 10% | 42 / 54 | 43 / 56 | 72 / 22 | 42 / 53 | 41 / 55 |
| minimum obrażeń 60% | 44 / 56 | 41 / 59 | 78 / 21 | 44 / 56 | 43 / 57 |
| pancerz słabszy (dzielnik 2→8) | 44 / 54 | 41 / 58 | 72 / 25 | 44 / 53 | 44 / 54 |
| ×2 od 6. + minimum 30% | 44 / 56 | 38 / 62 | 81 / 19 | 44 / 56 | 43 / 57 |
| ×2 od 8. + minimum 30% | 44 / 56 | 40 / 60 | 79 / 21 | 44 / 56 | 43 / 57 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 44 / 56 | 37 / 63 | 83 / 17 | 43 / 57 | 42 / 58 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 45 / 55 | 35 / 65 | 84 / 16 | 43 / 57 | 42 / 58 |

### Remisy, poziom 100

| Wariant | Remisy ogółem | Para „najlepsze” | Para „Wytrzymałość” | Najgorsza para | Krótsze niż 5 (bonusy / czyste) | Jednym ciosem | Średnio rund | Rozstrzyga utrata życia | Najsilniejsza postać przegrywa najwyżej | Lustra: wygrywa pierwszy | w tym „najlepsze” | w tym „Wytrzymałość” | Nie do pokonania | Cały cel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 5,9% | 100% | 70,6% | 100% | 0% / 0% | 0% | 14,4 | 0% | 0% | 67,7% | — | 77% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 4. rundy +100% | 4,7% | 99,8% | 64% | 99,8% | 0% / 0% | 0% | 13,2 | 0% | 0% | 66,5% | — | 73% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +300% | 1,8% | 64% | 0% | 64% | 0% / 0% | 0% | 12,1 | 0% | 1,5% | 73,2% | 56% | 80,4% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +1000% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,4 | 0% | 5% | 74,5% | 68,2% | 79% | Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 10. rundy +500% | 1,8% | 64% | 0% | 64% | 0% / 0% | 0% | 14 | 0% | 2,5% | 73,8% | 53% | 84,8% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie od 6. rundy +500% | 0,4% | 12,7% | 0% | 12,7% | 0% / 0% | 0% | 11,4 | 0% | 1% | 69,8% | 62,4% | 76,2% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Nameczanin) | nie |
| limit 50 | 2% | 73% | 0% | 73% | 0% / 0% | 0% | 15,1 | 0% | 0% | 68,2% | 48,1% | 75,4% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie od 6. rundy +300%, limit 50 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,2 | 0% | 1,5% | 71% | 56,6% | 80,4% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie ×1,5 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,6 | 0% | 2% | 74,2% | 74,2% | 83,6% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×2 co rundę od 6. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 0% | 6% | 78,5% | 81,2% | 84,8% | Redukcja i siła ataku (Nameczanin) | nie |
| zmęczenie ×2 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13,9 | 0% | 6,5% | 84,6% | 99,8% | 99,8% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×1,5 co rundę od 10. | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 15,3 | 0% | 0,5% | 75,3% | 77,4% | 86,6% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin) | nie |
| zmęczenie ×2 co rundę od 6., limit 40 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,1 | 0% | 6% | 78,5% | 81,2% | 84,8% | Redukcja i siła ataku (Nameczanin) | nie |
| krzywa tury 20% | 6,6% | 100% | 72% | 100% | 0% / 0% | 0% | 15,3 | 0% | 0% | 66,2% | — | 84% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin), Redukcja i siła ataku (Demon Mrozu), Redukcja i siła ataku (Majin) | nie |
| krzywa tury 35% | 5,2% | 100% | 64% | 100% | 0,2% / 0% | 0% | 13,3 | 0% | 0% | 70,7% | — | 70% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| krzywa tury rośnie co rundę o 10% od 10. | 5% | 100% | 64% | 100% | 0% / 0% | 0% | 14 | 0% | 0% | 69,3% | — | 73% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| bez leczenia od 6. rundy | 5,6% | 100% | 70,6% | 100% | 0% / 0% | 0% | 13,8 | 0% | 0% | 71,6% | — | 77% | Redukcja i siła ataku (Saiyanin), Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11,9 | 30,6% | 0% | 55,7% | 46,2% | 44% | Redukcja i siła ataku (Ziemianin), Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 11 | 42,3% | 12,5% | 53,6% | 46,2% | 44% | Redukcja i siła ataku (Nameczanin) | nie |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,1 | 52,3% | 8,5% | 57,6% | 46,4% | 44,8% | Redukcja i siła ataku (Nameczanin) | nie |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13 | 68,5% | 27% | 49% | 44,4% | 40,6% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 13 | 67,4% | 32,5% | 50,4% | 46,2% | 40,2% | nikt | TAK |
| utrata życia od 10. po 2% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,9 | 67,6% | 28,5% | 50,4% | 47,2% | 43,4% | nikt | TAK |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,8 | 67,2% | 57,5% | 50,7% | 48% | 39% | nikt | TAK |
| minimum obrażeń 30% zamiast 10% | 2,6% | 94,1% | 0% | 94,1% | 0% / 0% | 0% | 13,8 | 0% | 35,5% | 69,1% | 50% | 78,2% | nikt | nie |
| minimum obrażeń 60% | 0% | 0,4% | 0% | 0,4% | 0% / 0% | 0% | 12,8 | 0% | 0,5% | 70,7% | 63% | 83,2% | Wszystkie najlepsze naraz (Nameczanin) | nie |
| pancerz słabszy (dzielnik 2→8) | 0% | 0,1% | 0% | 0,1% | 0% / 0% | 0% | 12,2 | 0% | 1,5% | 69,6% | 64,3% | 67,8% | Wszystkie najlepsze naraz (Ziemianin), Wszystkie najlepsze naraz (Nameczanin) | nie |
| ×2 od 6. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,9 | 0% | 39% | 78,5% | 78,2% | 89,8% | nikt | TAK |
| ×2 od 8. + minimum 30% | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 12,3 | 0% | 72,5% | 79,1% | 88,8% | 92,6% | nikt | TAK |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,7 | 0% | 26% | 78,9% | 89,6% | 91,2% | nikt | TAK |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 0% | 0% | 0% | 0% | 0% / 0% | 0% | 10,4 | 0% | 45,5% | 74,4% | 75,8% | 78% | nikt | TAK |

#### Buildy, poziom 100 (wygrane / przegrane, %)

| Wariant | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz |
|---|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 36 / 64 | 48 / 40 | 17 / 83 | 87 / 9 | 27 / 73 | 68 / 12 |
| zmęczenie od 4. rundy +100% | 35 / 65 | 47 / 42 | 18 / 82 | 89 / 10 | 27 / 73 | 69 / 14 |
| zmęczenie od 6. rundy +300% | 36 / 64 | 52 / 48 | 18 / 82 | 89 / 11 | 28 / 72 | 72 / 17 |
| zmęczenie od 6. rundy +1000% | 39 / 61 | 46 / 54 | 24 / 76 | 84 / 16 | 29 / 71 | 78 / 22 |
| zmęczenie od 10. rundy +500% | 37 / 63 | 53 / 47 | 17 / 83 | 89 / 11 | 26 / 74 | 73 / 17 |
| zmęczenie od 6. rundy +500% | 37 / 63 | 50 / 50 | 19 / 81 | 87 / 13 | 28 / 72 | 77 / 20 |
| limit 50 | 36 / 64 | 54 / 46 | 17 / 83 | 90 / 10 | 27 / 73 | 71 / 17 |
| zmęczenie od 6. rundy +300%, limit 50 | 36 / 64 | 52 / 48 | 18 / 82 | 89 / 11 | 28 / 72 | 77 / 23 |
| zmęczenie ×1,5 co rundę od 6. | 37 / 63 | 52 / 48 | 18 / 82 | 88 / 12 | 27 / 73 | 78 / 22 |
| zmęczenie ×2 co rundę od 6. | 39 / 61 | 47 / 53 | 22 / 78 | 84 / 16 | 30 / 70 | 78 / 22 |
| zmęczenie ×2 co rundę od 10. | 37 / 63 | 52 / 48 | 18 / 82 | 87 / 13 | 26 / 74 | 79 / 21 |
| zmęczenie ×1,5 co rundę od 10. | 36 / 64 | 55 / 45 | 17 / 83 | 88 / 12 | 26 / 74 | 79 / 21 |
| zmęczenie ×2 co rundę od 6., limit 40 | 39 / 61 | 47 / 53 | 22 / 78 | 84 / 16 | 30 / 70 | 78 / 22 |
| krzywa tury 20% | 36 / 64 | 48 / 40 | 16 / 84 | 86 / 9 | 28 / 72 | 67 / 11 |
| krzywa tury 35% | 35 / 65 | 48 / 41 | 19 / 81 | 88 / 10 | 26 / 74 | 68 / 13 |
| krzywa tury rośnie co rundę o 10% od 10. | 36 / 64 | 48 / 41 | 17 / 83 | 89 / 10 | 27 / 73 | 68 / 14 |
| bez leczenia od 6. rundy | 35 / 65 | 49 / 39 | 17 / 84 | 88 / 9 | 27 / 73 | 68 / 13 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 37 / 63 | 51 / 49 | 20 / 80 | 88 / 12 | 27 / 73 | 79 / 21 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 37 / 63 | 50 / 50 | 22 / 78 | 85 / 15 | 27 / 73 | 78 / 22 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 38 / 62 | 53 / 47 | 24 / 76 | 83 / 17 | 26 / 74 | 76 / 24 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 39 / 61 | 51 / 49 | 30 / 70 | 82 / 18 | 23 / 77 | 75 / 25 |
| utrata życia od 10. po 2% + minimum 30% | 41 / 59 | 51 / 49 | 31 / 69 | 73 / 27 | 22 / 78 | 81 / 19 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 49 / 51 | 55 / 45 | 32 / 68 | 76 / 24 | 27 / 73 | 61 / 39 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 55 / 45 | 52 / 48 | 35 / 65 | 69 / 31 | 28 / 72 | 62 / 38 |
| minimum obrażeń 30% zamiast 10% | 40 / 60 | 51 / 49 | 19 / 81 | 77 / 23 | 25 / 75 | 80 / 4 |
| minimum obrażeń 60% | 43 / 57 | 49 / 51 | 25 / 75 | 70 / 30 | 24 / 76 | 89 / 11 |
| pancerz słabszy (dzielnik 2→8) | 41 / 59 | 47 / 53 | 23 / 77 | 77 / 23 | 26 / 74 | 87 / 13 |
| ×2 od 6. + minimum 30% | 44 / 56 | 46 / 54 | 27 / 73 | 71 / 29 | 31 / 69 | 80 / 20 |
| ×2 od 8. + minimum 30% | 43 / 57 | 46 / 54 | 24 / 76 | 74 / 26 | 28 / 72 | 85 / 15 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 51 / 49 | 50 / 50 | 27 / 73 | 73 / 27 | 37 / 63 | 61 / 39 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 58 / 42 | 44 / 56 | 31 / 69 | 66 / 34 | 39 / 61 | 61 / 39 |

#### Rasy, poziom 100 (wygrane / przegrane, %)

| Wariant | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|
| pakiet (od 6. rundy +100%, limit 30) | 48 / 45 | 53 / 43 | 58 / 36 | 39 / 55 | 37 / 57 |
| zmęczenie od 4. rundy +100% | 49 / 46 | 53 / 44 | 60 / 35 | 39 / 56 | 38 / 57 |
| zmęczenie od 6. rundy +300% | 50 / 47 | 55 / 45 | 63 / 35 | 40 / 58 | 38 / 60 |
| zmęczenie od 6. rundy +1000% | 52 / 48 | 51 / 49 | 73 / 27 | 38 / 62 | 36 / 64 |
| zmęczenie od 10. rundy +500% | 50 / 47 | 58 / 42 | 60 / 38 | 39 / 58 | 38 / 60 |
| zmęczenie od 6. rundy +500% | 52 / 47 | 54 / 46 | 67 / 33 | 39 / 60 | 37 / 63 |
| limit 50 | 50 / 47 | 56 / 43 | 60 / 37 | 40 / 58 | 38 / 59 |
| zmęczenie od 6. rundy +300%, limit 50 | 52 / 48 | 55 / 45 | 64 / 36 | 40 / 60 | 38 / 62 |
| zmęczenie ×1,5 co rundę od 6. | 52 / 48 | 56 / 44 | 63 / 37 | 40 / 60 | 38 / 62 |
| zmęczenie ×2 co rundę od 6. | 51 / 49 | 53 / 47 | 73 / 27 | 37 / 63 | 35 / 65 |
| zmęczenie ×2 co rundę od 10. | 52 / 48 | 58 / 42 | 62 / 38 | 40 / 60 | 38 / 62 |
| zmęczenie ×1,5 co rundę od 10. | 52 / 48 | 59 / 41 | 59 / 41 | 41 / 59 | 39 / 61 |
| zmęczenie ×2 co rundę od 6., limit 40 | 51 / 49 | 53 / 47 | 73 / 27 | 37 / 63 | 35 / 65 |
| krzywa tury 20% | 48 / 44 | 53 / 43 | 57 / 35 | 39 / 55 | 37 / 56 |
| krzywa tury 35% | 49 / 44 | 55 / 43 | 58 / 37 | 38 / 56 | 37 / 57 |
| krzywa tury rośnie co rundę o 10% od 10. | 48 / 45 | 54 / 43 | 58 / 37 | 39 / 55 | 37 / 57 |
| bez leczenia od 6. rundy | 50 / 43 | 54 / 42 | 54 / 40 | 40 / 54 | 38 / 56 |
| na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia | 51 / 49 | 54 / 46 | 68 / 32 | 40 / 60 | 37 / 63 |
| na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia | 51 / 49 | 51 / 49 | 74 / 26 | 39 / 61 | 36 / 64 |
| na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia | 51 / 49 | 49 / 51 | 78 / 22 | 38 / 62 | 34 / 66 |
| bez mocniejszych ciosów, tylko utrata życia od 10. po 2% | 51 / 49 | 47 / 53 | 79 / 21 | 39 / 61 | 34 / 66 |
| utrata życia od 10. po 2% + minimum 30% | 50 / 50 | 47 / 53 | 82 / 18 | 38 / 62 | 33 / 67 |
| utrata życia od 10. po 2% + redukcje ×0,25 | 53 / 47 | 52 / 48 | 87 / 13 | 33 / 67 | 25 / 75 |
| utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25 | 55 / 45 | 49 / 51 | 89 / 11 | 33 / 67 | 24 / 76 |
| minimum obrażeń 30% zamiast 10% | 50 / 47 | 54 / 44 | 64 / 34 | 39 / 58 | 37 / 61 |
| minimum obrażeń 60% | 52 / 48 | 50 / 50 | 74 / 26 | 39 / 61 | 36 / 64 |
| pancerz słabszy (dzielnik 2→8) | 53 / 47 | 50 / 50 | 71 / 29 | 39 / 61 | 37 / 63 |
| ×2 od 6. + minimum 30% | 49 / 51 | 48 / 52 | 84 / 16 | 35 / 65 | 33 / 67 |
| ×2 od 8. + minimum 30% | 50 / 50 | 52 / 48 | 75 / 25 | 38 / 62 | 36 / 64 |
| ×2 od 6. + redukcje na przedmiotach ×0,25 | 50 / 50 | 51 / 49 | 89 / 11 | 32 / 68 | 28 / 72 |
| ×2 od 6. + minimum 30% + redukcje ×0,25 | 56 / 44 | 45 / 55 | 90 / 10 | 33 / 67 | 26 / 74 |

