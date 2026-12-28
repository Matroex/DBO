# [46c] Unik z szybkości: symulator po przywróceniu tabeli

Data: 2026-12-28. Zmienia się tylko unik z szybkości (migracja 223). Reszta balansu z [46] nie wraca i nic tu nie proponuję do wdrożenia.

Przewaga to o ile procent szybkość broniącego przewyższa szybkość atakującego: 0% → 0%, 100% → 50%, 200% → 75%, 300% → 80%, 400% → 85%, 500% i więcej → 90%. Między progami liniowo.

## Postać wzorcowa przeciw mobom z [55]

Postać wzorcowa: statystyki startowe i jeden 6-godzinny trening na poziom, bez sprzętu i przemian. Zwykły mob ma 50% jej szybkości, boss 100%.

| Poziom | Szybkość postaci | Szybkość moba | Przewaga | Unik teraz | Unik przed zmianą | Unik przed bossem |
|---|---|---|---|---|---|---|
| 50 | 10 050 | 5 025 | 100% | 50% | 0,5% | 0% |
| 200 | 176 685 | 88 343 | 100% | 50% | 8,8% | 0% |
| 500 | 1 124 205 | 562 103 | 100% | 50% | 56,2% | 0% |
| 1000 | 4 523 405 | 2 261 703 | 100% | 50% | 100% | 0% |

- Przewaga to 100% na każdym poziomie, więc postać wzorcowa unika połowy ciosów zwykłych mobów.
- Przed bossem nie unika wcale. Żeby unikać 50%, musi być od niego dwa razy szybsza, a 90% wymaga sześciokrotnej szybkości.
- Mapy startowe i ręczna Wieża liczą moby po staremu (2 szybkości na poziom): tam unik wynosi 90%.

## Symulator [46a]

`npm run build`, potem `node tools/balance-sim.mjs` w `engine-v3/` (domyślna liczba powtórzeń), raz na `Enginev3` przed zmianą i raz po niej. Czytałem tylko tabele „DZIŚ” (gra bez propozycji z [46a]). Zawartość gry to eksport `tools/balance-content.json`, nie bieżąca baza serwera.

| PvP, buildy z bonusami | Krótsze niż 5 rund | Jednym ciosem | Remisy | Średnio rund |
|---|---|---|---|---|
| poziom 500, statystyki 20×poziom: przed → po | 46,5% → 46,1% | 20,1% → 20,0% | 44,8% → 45,8% | 11,2 → 11,6 |
| poziom 100, statystyki 20×poziom: przed → po | 9,2% → 6,8% | 2,7% → 2,4% | 59,7% → 61,4% | 16,4 → 16,8 |
| poziom 500, statystyki 2000×poziom: przed → po | 49,8% → 52,4% | 36,3% → 37,8% | 48,3% → 43,7% | 11,5 → 10,8 |

PvM w symulatorze (moby i boss na poziomie 100 i 500, postacie ze sprzętem): odsetek wygranych bez zmian. Na poziomie 100 build „KI i techniki” potrzebuje przeciw bossowi 2,5 ciosu zamiast 2,0, a „Wytrzymałość” 5,9 zamiast 5,4.

Sama tabela uniku prawie nie zmienia walk między graczami: nadal dużo jest walk krótszych niż 5 rund i remisów.
