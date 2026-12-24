# [46a] Balans bonusów po nowym uniku (propozycja do akceptacji)

Data: 2026-12-24. Unik z [46c] jest policzony tak, jak w grze. Pozostałych propozycji w grze nie ma.
Wyniki dotyczą walk między graczami. Walk z potworami nie sprawdziłem.

**Wdrożone w [46b]** (punkty 1–3; bez punktu 4). `node tools/balance-bonuses.mjs` liczy teraz wprost z gry i w wierszu „gra” daje liczby z wiersza „PAKIET”. Wierszy „gra po [46c]”, „krzywa redukcji” i „malejące zyski z przedmiotów” nie da się już powtórzyć tym narzędziem; `balance-draws.mjs` usunięto. Po przeglądzie runda, w której utrata życia kończy walkę, też się liczy, więc średnia długość w wierszu „gra” to 11,9 rundy (poz. 500) i 14,1 (poz. 100) zamiast 11,4 i 13,4; pozostałe liczby bez zmian.

## Założenia (ważne: liczby dotyczą tylko takich postaci)

- **Poziomy:** tylko 100 i 500.
- **Statystyki:** 20 × poziom na statystykę średnio (dwie główne buildu podwójnie). Na poziomie 500 to ok. 10 000, a postać wzorcowa z samych treningów ma ok. 1,1 mln. Kontrola z takimi statystykami jest niżej.
- **Sprzęt:** najlepszy dostępny dla poziomu, na maksymalnej jakości i ulepszeniu, z maksymalnymi zwojami i pełnym kołem Kuli KI. Do tego wszystkie medale, umiejętności, gildia 50, Duch 5 (staty i atak). Bez Zenkai, questów, tytułów i serii dni.
- **Techniki i forma:** poziom 5, forma włączana w 1. turze.
- **Walki:** każda postać z każdą, 100 powtórzeń; tylko walki graczy (PvP).

### Kontrola ze statystykami wzorcowymi

Ta sama symulacja, tylko suma statystyk jak u postaci wzorcowej ([55]). Powtórzenie: `node tools/balance-bonuses.mjs 100 500 wzorcowe` (i `100 100 wzorcowe`).

| Poziom, wariant | Krótsze niż 5 | Jednym ciosem | Remisy | Najlepsza postać wygrywa | Cały cel |
|---|---|---|---|---|---|
| 500, gra po [46c] | 52,2% | 37,9% | 43,8% | 47,2% | nie |
| 500, PAKIET | 0% | 0% | 0% | 95,1% | TAK |
| 100, gra po [46c] | 32,5% | 5,8% | 41,8% | 48% | nie |
| 100, PAKIET | 0% | 0% | 0% | 96% | TAK |

| Wygrane %, PAKIET | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz |
|---|---|---|---|---|---|---|
| poziom 500 | 31 | 39 | 12 | 72 | 79 | 67 |
| poziom 100 | 33 | 36 | 11 | 66 | 76 | 78 |

Wniosek: przy statystykach z treningów dzisiejsza gra wypada **gorzej** (na 500 jednym ciosem 38% zamiast 20%, na 100 krótkich walk 33% zamiast 7%), a pakiet nadal spełnia cel i buildy są nadal nierówne. Pozostałych wariantów z tabel niżej przy tych statystykach nie liczyłem.

### Kiedy „cel spełniony”

Progi z `engine-v3/tools/balance-draws.mjs:54-60` (to propozycja do akceptacji): żadnej walki krótszej niż 5 rund i żadnej jednym ciosem (buildy i postacie „czyste”), w każdej parze buildów najwyżej 1% remisów, każda postać (build + rasa) przegrywa co najmniej 20% walk z jakąś postacią innego buildu.

## W skrócie

- **Sam nowy unik nie naprawia walk.** Na poziomie 500 prawie połowa walk kończy się przed 5. rundą, co piąta jednym ciosem, a 46% remisem. Przy statystykach wzorcowych jednym ciosem kończy się 38%.
- **Cel z [46] da się spełnić** (żadnej walki krótszej niż 5 rund, żadnej jednym ciosem, żadnych remisów, każdą postać ktoś czasem pokonuje).
- **Ale buildy nie są wyrównane.** „Redukcja” i „Szybkość” wygrywają 65–79% walk, „KI i techniki” 13–16%, „Atak” około 30%.
- **Nie znalazłem sposobu liczenia bonusów, który to wyrówna.** Sprawdziłem osłabianie bonusów z przedmiotów na kilka sposobów.

## Potwory po zmianach [55] i [46c]

- **Zwykłe moby** mają 50% szybkości wzorcowej (trenującej) postaci, więc taka postać unika 50% ich ciosów. Właściciel uznał, że to wystarczy.
- **Bossowie** mają 100% jej szybkości: wolniejsza postać chybia, nawet do 90% ciosów.
- **Bossowie grupowi z szybkością 0:** każda szybsza postać unika 90% ich ciosów.
- **Moby startowe i ręczna Wieża** nadal mają 2 szybkości na poziom, więc wytrenowana postać unika tam 90% ciosów.

## Co proponuję

1. **Sumowanie:** wszystko, co zabiera lub blokuje przeciwnika, sumować w obrębie rodzaju i liczyć jako suma/(suma+100) (tak ustalono w [46]). **Symulacja nie objęła tym wszystkiego.** Krzywą policzono dla: przebicia pancerza (ze sprzętu i technik), redukcji od rasy/obrażeń/broni (razem), redukcji technik, redukcji krytyków, ogłuszenia, obniżenia HP i obrony na start oraz redukcji statystyk i ataku wroga. **Bez krzywej zostały:** wszystkie uniki (w tym anielski i zręczność), redukcja z inteligencji i przebicie KI, redukcje i tarcze z technik i form, redukcja z umiejętności „obrona”, redukcja szansy na krytyk, redukcja przebicia (`armorBoostPct`), odporności na ogłuszenie i krwawienie, zniszczenie, zamrożenie, odbieranie HP/KI na starcie, osłabienie cukierkiem.
2. **Obrażenia w turze:** im więcej obrażeń w jednej turze, tym mniej wchodzi; tura nigdy nie zabiera 25% życia. To miękki limit.
3. **Koniec walki:** po 10. rundzie (czyli od 11. tury) obie strony naraz tracą 2%, 4%, 8%… życia. **To w praktyce twardy limit długości walki**, a w [46] zapisano „twardych limitów nie dodawać”. Utrata życia rozstrzyga około połowy walk na poziomie 500 i trzy czwarte na 100. Bez niej nie usunąłem remisów.
4. **Nameczanin:** Pakt Smoka bez regeneracji i kradzieży życia w walkach graczy. Nameczanin spada z 72–73% wygranych do 52–53%. Skutek uboczny na poziomie 500: „Szybkość i unik” rośnie z 76% do 81%.

## Dlaczego buildy są nierówne

- **Przedmioty.** Te same postacie bez żadnych przedmiotów: Atak, Wytrzymałość, Redukcja i Szybkość wygrywają po 49–60%. Uwaga: bez przedmiotów Wytrzymałość, Redukcja i „Wszystkie najlepsze” to **ta sama postać** (ten sam rozkład statystyk), stąd identyczne wyniki.
- **KI i techniki są słabe same z siebie:** 17–18% także bez przedmiotów. Przyczyny nie sprawdziłem. Możliwe, że technika pada za rzadko.
- **Rasy bez przedmiotów też są nierówne:** Nameczanin 85–86%, Demon Mrozu 31–33%, Majin 21%.

Sprawdzone i niewystarczające: redukcje z przedmiotów ×¼, premie ataku ×½, wszystkie premie z przedmiotów ×¼, malejące zyski z przedmiotów (statystyka rośnie najwyżej dwukrotnie).

## Pytania do właściciela

1. Czy wdrożyć punkty 2 i 3? Bez nich cel z [46] nie jest spełniony.
2. Czy wdrożyć punkt 4?
3. Czy założyć osobne zadania: (a) słaby build KI, (b) przegląd konkretnych przedmiotów dających redukcje i szybkość, (c) rasy?

„Cel spełniony” jest tu słabym warunkiem: najlepsza postać nadal wygrywa 91–97% walk z postaciami innych buildów.

## Liczby

100 powtórzeń na parę. „Najsilniejsza przegrywa” to odsetek porażek najmocniejszej postaci z najgorszym dla niej przeciwnikiem. „Pakiet” to punkty 1–3.
Powtórzenie: `npm run build`, potem `node tools/balance-bonuses.mjs 100` w `engine-v3/`. Zawartość gry z eksportu po migracji 204. Kod gry z `Enginev3` po PR 50 (razem z [55]); liczby dla walk graczy są takie same jak przed [55].

### Poziom 500

| Wariant | Krótsze niż 5 | Jednym ciosem | Remisy | Średnio rund | Rozstrzyga utrata życia | Najsilniejsza przegrywa najwyżej | Najlepsza postać wygrywa | Cały cel |
|---|---|---|---|---|---|---|---|---|
| gra po [46c], bonusy bez zmian | 46% | 20,1% | 45,8% | 11,6 | 0% | 0% | 40% (Redukcja i siła ataku, Saiyanin) | nie |
| krzywa redukcji [46] | 49,4% | 26,9% | 38,5% | 10,7 | 0% | 0% | 52,2% (Redukcja i siła ataku, Ziemianin) | nie |
| PAKIET: krzywa + limit tury + utrata życia | 0% | 0% | 0% | 11,4 | 51,3% | 49,5% | 95,4% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + redukcje z przedmiotów ×¼ | 0% | 0% | 0% | 11,2 | 48% | 51% | 94,7% (Szybkość i unik, Saiyanin) | TAK |
| pakiet + premie ataku z przedmiotów ×½ | 0% | 0% | 0% | 11,6 | 53,5% | 38% | 95,9% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + wszystkie premie z przedmiotów ×¼ | 0% | 0% | 0% | 11,6 | 51,9% | 20,5% | 97,6% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + malejące zyski z przedmiotów | 0% | 0% | 0% | 10,9 | 45,1% | 50% | 95,1% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + Pakt Smoka bez regeneracji i kradzieży życia | 0% | 0% | 0% | 10,9 | 49,2% | 43% | 90,9% (Szybkość i unik, Nameczanin) | TAK |
| pakiet, postacie bez żadnych przedmiotów (diagnoza) | 0% | 0% | 0% | 10,3 | 33,2% | 48,5% | 93,7% (Wszystkie najlepsze naraz, Nameczanin) | TAK |

| Wygrane % | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gra po [46c], bonusy bez zmian | 22 | 29 | 11 | 33 | 33 | 33 | 29 | 27 | 25 | 25 | 29 |
| krzywa redukcji [46] | 24 | 20 | 21 | 45 | 42 | 33 | 36 | 32 | 29 | 26 | 31 |
| PAKIET: krzywa + limit tury + utrata życia | 30 | 41 | 13 | 73 | 76 | 69 | 51 | 41 | 72 | 43 | 42 |
| pakiet + redukcje z przedmiotów ×¼ | 41 | 42 | 15 | 66 | 84 | 53 | 50 | 42 | 78 | 40 | 39 |
| pakiet + premie ataku z przedmiotów ×½ | 28 | 43 | 13 | 72 | 75 | 69 | 51 | 40 | 73 | 44 | 42 |
| pakiet + wszystkie premie z przedmiotów ×¼ | 34 | 43 | 15 | 71 | 78 | 59 | 49 | 41 | 80 | 41 | 39 |
| pakiet + malejące zyski z przedmiotów | 33 | 42 | 14 | 68 | 81 | 62 | 46 | 47 | 78 | 41 | 38 |
| pakiet + Pakt Smoka bez regeneracji i kradzieży życia | 29 | 38 | 10 | 73 | 81 | 70 | 58 | 46 | 53 | 48 | 46 |
| pakiet, postacie bez żadnych przedmiotów (diagnoza) | 55 | 57 | 18 | 57 | 57 | 57 | 57 | 52 | 86 | 33 | 21 |

### Poziom 100

| Wariant | Krótsze niż 5 | Jednym ciosem | Remisy | Średnio rund | Rozstrzyga utrata życia | Najsilniejsza przegrywa najwyżej | Najlepsza postać wygrywa | Cały cel |
|---|---|---|---|---|---|---|---|---|
| gra po [46c], bonusy bez zmian | 6,8% | 2,4% | 61,5% | 16,8 | 0% | 0% | 44% (Redukcja i siła ataku, Ziemianin) | nie |
| krzywa redukcji [46] | 15% | 6,1% | 51,1% | 14,7 | 0% | 0% | 43,3% (KI i techniki, Saiyanin) | nie |
| PAKIET: krzywa + limit tury + utrata życia | 0% | 0% | 0% | 13,4 | 74,7% | 42,5% | 97,1% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + redukcje z przedmiotów ×¼ | 0% | 0% | 0% | 13,4 | 75,1% | 47,5% | 94,3% (Szybkość i unik, Nameczanin) | TAK |
| pakiet + premie ataku z przedmiotów ×½ | 0% | 0% | 0% | 13,6 | 76,1% | 42,5% | 97% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + wszystkie premie z przedmiotów ×¼ | 0% | 0% | 0% | 13,6 | 78,1% | 29% | 95,9% (Redukcja i siła ataku, Nameczanin) | TAK |
| pakiet + malejące zyski z przedmiotów | 0% | 0% | 0% | 11,2 | 46,2% | 41% | 96,6% (Szybkość i unik, Ziemianin) | TAK |
| pakiet + Pakt Smoka bez regeneracji i kradzieży życia | 0% | 0% | 0% | 13,1 | 70,6% | 47% | 93,7% (Redukcja i siła ataku, Saiyanin) | TAK |
| pakiet, postacie bez żadnych przedmiotów (diagnoza) | 0% | 0% | 0% | 11 | 45,5% | 50% | 95,9% (Wytrzymałość, Nameczanin) | TAK |

| Wygrane % | Atak | Wytrzymałość | KI i techniki | Redukcja i siła ataku | Szybkość i unik | Wszystkie najlepsze naraz | Saiyanin | Ziemianin | Nameczanin | Demon Mrozu | Majin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gra po [46c], bonusy bez zmian | 17 | 9 | 17 | 31 | 13 | 29 | 25 | 27 | 16 | 15 | 14 |
| krzywa redukcji [46] | 22 | 10 | 24 | 31 | 29 | 30 | 34 | 30 | 20 | 18 | 19 |
| PAKIET: krzywa + limit tury + utrata życia | 32 | 35 | 16 | 79 | 65 | 73 | 56 | 43 | 73 | 41 | 37 |
| pakiet + redukcje z przedmiotów ×¼ | 45 | 40 | 22 | 63 | 78 | 51 | 58 | 49 | 83 | 33 | 27 |
| pakiet + premie ataku z przedmiotów ×½ | 29 | 39 | 15 | 79 | 65 | 72 | 55 | 43 | 74 | 41 | 37 |
| pakiet + wszystkie premie z przedmiotów ×¼ | 37 | 40 | 18 | 73 | 75 | 58 | 55 | 50 | 80 | 36 | 29 |
| pakiet + malejące zyski z przedmiotów | 34 | 41 | 13 | 67 | 82 | 64 | 51 | 52 | 76 | 38 | 32 |
| pakiet + Pakt Smoka bez regeneracji i kradzieży życia | 31 | 34 | 12 | 80 | 68 | 75 | 64 | 49 | 52 | 46 | 40 |
| pakiet, postacie bez żadnych przedmiotów (diagnoza) | 49 | 60 | 17 | 60 | 55 | 60 | 55 | 57 | 85 | 31 | 21 |

