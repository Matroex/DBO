# [46a] Raport balansu bonusów (do akceptacji)

Data: 2026-12-23, wersja 2 (po przeglądzie; poprzednia miała błędy w symulatorze). Gra nie została zmieniona. Liczby pochodzą z symulatora, który rozgrywa walki tym samym kodem co gra.

**Runda** w PvP to jeden ruch każdej ze stron. **Jednym ciosem** to walka, w której ktoś z pełnym życiem pada od jednego ciosu lub jednej tury przeciwnika.

## Wnioski w skrócie

1. **Dziś cel nie jest spełniony.** Na poziomie 500, w walkach buildów z bonusami: 47% walk kończy się przed 5. rundą, 20% to zabójstwo jednym ciosem, 45% to remis (limit 21 rund).
2. **Sama krzywa suma/(suma+100) nie wystarcza, a zabójstw jednym ciosem robi więcej** (29% zamiast 20%). Krzywa osłabia redukcje, a premie ataku i obrażeń zostają bez zmian.
3. **Pakiet „krzywa + dwie nowe zasady + limit 30” usuwa walki krótsze niż 5 rund i zabójstwa jednym ciosem** (0% i 0%), ale **nie spełnia reszty celu:**
   - dwie postacie z najlepszymi bonusami zbyt często dobijają do limitu (72% walk na poziomie 500, 100% na poziomie 100),
   - na poziomie 100 build „Redukcja i siła ataku” jest praktycznie nie do pokonania (wygrywa 75–100% walk z każdym innym buildem).
4. Buildy ofensywne (Atak, KI) są wyraźnie słabsze od obronnych.
5. **Walki z potworami krzywa zmienia niewiele.** Postać z pełnym ekwipunkiem zabija moby, a często i bossa poziomu 500, jednym ciosem. To osobny temat.

## Co się zmieniło od poprzedniej wersji

Poprawione błędy symulatora:

- w walkach z potworami przedmioty w ogóle nie działały (teraz postać ma przedmioty PvM),
- warianty „premie ×…” nie zmieniały podstawowych statystyk przedmiotów,
- krzywa obejmowała przez pomyłkę także krwawienie,
- energie w Kuli KI miały 7 bonusów zamiast 6,
- buildy miały niepełne zwoje, każdy inaczej,
- na poziomie 100 postać miała 70 punktów umiejętności zamiast 20,
- układ walki łamał odnowienia technik i pomijał falę uderzeniową,
- zabójstwo po wcześniejszym uniku nie liczyło się jako „jednym ciosem”,
- najwyższe sumy bonusów liczone bez jakości i +10.

| Co | Było w wersji 1 | Jest |
|---|---|---|
| Poziom 500 dziś: jednym ciosem | 24% | 20% |
| Poziom 500 sama krzywa: jednym ciosem | 31% | 29% |
| Pakiet: remisy dwóch „najlepszych” (500 / 100) | 56% / 64% | 72% / 100% |
| Pakiet, poziom 100: Redukcja wygrywa | 84% | 88% |
| Walki z bossem poziomu 100 | 7–13 ciosów, 80% wygranych | 3–14 ciosów, 100% wygranych (KI 80%) |
| Największa redukcja obrażeń na postaci | 226% | 363% |

## Dziś i po samej krzywej

Walki wszystkich buildów z bonusami, każdy z każdym, 5 ras.

| Poziom | Wariant | Średnio rund | Krótsze niż 5 | Jednym ciosem | Remisy |
|---|---|---|---|---|---|
| 500 | dziś | 11,2 | 46,5% | 20,1% | 44,8% |
| 500 | sama krzywa | 9,1 | 52,5% | 29,2% | 28,9% |
| 500 | pakiet | 13,3 | 0% | 0% | 7,2% |
| 100 | dziś | 16,4 | 9,2% | 2,7% | 59,7% |
| 100 | sama krzywa | 12,6 | 24,0% | 9,4% | 37,7% |
| 100 | pakiet | 14,4 | 0% | 0% | 5,9% |

Postacie bez żadnych bonusów: dziś 100% remisów po 21 rundach (obrona blokuje prawie wszystko i schodzi tylko minimum obrażeń). W pakiecie: 16–17 rund, 0% remisów.

## Kto wygrywa

Wygrane / przegrane / remisy (%) w walkach ze wszystkimi buildami.

| Build | Poziom 500 dziś | Poziom 500 sama krzywa | Poziom 500 pakiet | Poziom 100 pakiet |
|---|---|---|---|---|
| Atak | 21 / 79 / 0 | 23 / 76 / 1 | 25 / 75 / 0 | 36 / 64 / 0 |
| Wytrzymałość | 32 / 0 / 68 | 24 / 10 / 67 | 42 / 34 / 24 | 48 / 41 / 12 |
| KI i techniki | 12 / 87 / 1 | 30 / 70 / 0 | 21 / 79 / 0 | 17 / 83 / 0 |
| Redukcja i siła ataku | 33 / 0 / 67 | 55 / 11 / 34 | 79 / 21 / 0 | 88 / 9 / 3 |
| Szybkość i unik | 33 / 0 / 67 | 36 / 44 / 20 | 39 / 57 / 5 | 27 / 73 / 0 |
| Wszystkie najlepsze naraz | 33 / 0 / 67 | 45 / 2 / 53 | 73 / 12 / 15 | 68 / 13 / 20 |

Dziś cztery buildy obronne nie przegrywają. Powód: na jednej postaci da się zebrać ponad 200% redukcji statystyk i ponad 300% redukcji obrażeń, a dziś takie sumy kasują przeciwnika.

Dwie takie same postacie w pakiecie:

| Para | Poziom 500: rund / remisy | Poziom 100: rund / remisy |
|---|---|---|
| Atak | 6,2 / 0% | 7,5 / 0% |
| Wytrzymałość | 30,0 / 100% | 28,3 / 70% |
| KI i techniki | 7,4 / 0% | 10,3 / 0% |
| Redukcja i siła ataku | 10,2 / 0% | 18,7 / 0% |
| Szybkość i unik | 11,5 / 0% | 12,2 / 0% |
| Wszystkie najlepsze naraz | 28,2 / 72% | 30,0 / 100% |

Rasy (poziom 500): dziś wygrane od 26% do 30%, po samej krzywej od 32% (Demon Mrozu) do 41% (Majin). Żadna rasa nie odstaje mocno.

## Proponowany pakiet

1. **Krzywa suma/(suma+K), K = 100** na tym, co zabiera lub blokuje przeciwnika (ustalone w [46]).
2. **Krzywa obrażeń w turze (nowa zasada).** L to 25% maksymalnego życia ofiary, S to obrażenia zadane w jednej turze. Ofiara traci S × L / (S + L). Mały cios działa prawie jak dziś, ogromny zbliża się do 25% życia i nigdy go nie przekracza. Przykład dla życia 200 000: cios 10 000 zabiera 8 333, cios 200 000 zabiera 40 000.
3. **Zmęczenie (nowa zasada).** Od 6. rundy obrażenia ciosów rosną o 100% co rundę (runda 6: ×2, runda 7: ×3 i tak dalej), przed krzywą obrażeń w turze.
4. **Limit walki 30 rund zamiast 21** (ustawialne w kreatorze). Układ walki w grze ma 21 pól, więc w rundach 22–30 padają zwykłe ataki. Dłuższy układ (30 pól) sprawdzony: prawie nic nie zmienia.

**Cena punktu 2:** przy dużych obrażeniach każdy cios i tak zabiera około 25% życia, więc **premie ataku i technik powyżej pewnego poziomu przestają mieć znaczenie**. Liczy się wtedy obrona, redukcje i szybkość.

Punkt 2 działa jak miękki limit. W [46] zapisano „twardych limitów nie dodawać”, więc potrzebna jest Twoja wyraźna zgoda.

## Sprawdzone poprawki

Wszystkie z krzywą, 5 powtórzeń (tabele wyżej: 20). Ostatnia kolumna: procent wygranych, w kolejności Atak / Wytrzymałość / KI / Redukcja / Unik / Wszystkie.

### Poziom 500

| Wariant | Rund | Krótsze niż 5 | Jednym ciosem | Remisy | Wygrane |
|---|---|---|---|---|---|
| sama krzywa | 9,1 | 52% | 29% | 29% | 24 / 24 / 30 / 55 / 36 / 45 |
| życie w PvP ×3 | 12,8 | 30% | 10% | 43% | 20 / 16 / 38 / 40 / 22 / 35 |
| wszystkie redukcje na przedmiotach ×0,5 | 8,8 | 54% | 30% | 26% | 27 / 22 / 35 / 60 / 36 / 43 |
| tylko zmęczenie, limit 30 | 8,1 | 52% | 29% | 5% | 24 / 39 / 30 / 82 / 38 / 73 |
| tylko krzywa tury 25% | 14,0 | 0% | 0% | 35% | 22 / 26 / 17 / 53 / 34 / 43 |
| krzywa tury 35% + zmęczenie, limit 30 | 11,8 | 4% | 0% | 6% | 22 / 43 / 22 / 81 / 38 / 74 |
| **pakiet (25%)** | 13,3 | 0% | 0% | 7% | 25 / 41 / 21 / 79 / 39 / 73 |
| pakiet + życie ×2 | 15,2 | 0% | 0% | 13% | 24 / 37 / 18 / 82 / 38 / 60 |
| pakiet + słabszy pancerz (dzielnik 2 → 4) | 12,3 | 0% | 0% | 4% | 26 / 45 / 22 / 75 / 39 / 82 |
| pakiet + KI w technikach 1,25 → 3 | 12,7 | 0% | 0% | 6% | 27 / 43 / 20 / 75 / 42 / 75 |
| pakiet + premie ataku i technik ×1,5 | 12,8 | 0% | 0% | 6% | 26 / 41 / 21 / 77 / 40 / 75 |
| pakiet + wszystkie redukcje ×0,25 | 12,3 | 0% | 0% | 5% | 32 / 46 / 23 / 69 / 48 / 67 |
| bez krzywej tury: zmęczenie, premie ataku ×0,5, życie ×3 | 12,7 | 26% | 8% | 16% | 16 / 37 / 33 / 79 / 31 / 56 |
| bez krzywej tury: zmęczenie, premie ataku ×0,25, życie ×5 | 15,0 | 15% | 5% | 23% | 11 / 33 / 31 / 71 / 35 / 50 |

### Poziom 100

| Wariant | Rund | Krótsze niż 5 | Jednym ciosem | Remisy | Wygrane |
|---|---|---|---|---|---|
| sama krzywa | 12,6 | 24% | 9% | 38% | 31 / 18 / 49 / 41 / 6 / 41 |
| **pakiet (25%)** | 14,4 | 0% | 0% | 6% | 36 / 48 / 17 / 87 / 27 / 67 |
| pakiet + życie ×2 | 17,1 | 0% | 0% | 14% | 36 / 47 / 17 / 78 / 26 / 56 |
| pakiet + premie ataku i technik ×1,5 | 14,0 | 0% | 0% | 5% | 39 / 46 / 17 / 89 / 27 / 68 |
| pakiet + wszystkie redukcje ×0,25 | 13,5 | 0% | 0% | 4% | 49 / 50 / 21 / 83 / 28 / 60 |
| bez krzywej tury: zmęczenie, premie ataku ×0,5, życie ×3 | 16,2 | 4% | 0,3% | 17% | 29 / 47 / 27 / 71 / 22 / 53 |
| bez krzywej tury: zmęczenie, premie ataku ×0,25, życie ×5 | 19,6 | 0% | 0% | 24% | 29 / 36 / 20 / 66 / 27 / 50 |

Wnioski o poprawkach:

- **Na poziomie 500 samymi liczbami (życie, premie, redukcje) nie udało się usunąć zabójstw jednym ciosem.** Na poziomie 100 da się to bez krzywej tury (premie ataku ×0,25 i życie ×5: 0% i 0%), ale to bardzo duża zmiana i remisów jest 24%.
- **Redukcje na przedmiotach ×0,25** to najlepsza sprawdzona dźwignia na Atak i na przewagę Redukcji: Atak 25% → 32% (poziom 500) i 36% → 49% (poziom 100), Redukcja 79% → 69% i 87% → 83%. Nie wystarcza, żeby Redukcję na poziomie 100 dało się pokonać.

## Czy poprawiać premie

Pakiet załatwia „minimum 5 rund, bez jednego ciosu”, ale nie „walka kończy się przed limitem” ani „nikt nie jest nie do pokonania”. Proponuję wdrożyć pakiet, a potem w osobnym zadaniu zmniejszać redukcje na przedmiotach (punkt startowy ×0,25) i osobno zająć się KI.

## Walki z potworami (na swoim poziomie)

Liczba ciosów postaci do końca walki. Liczona jest tylko krzywa: krzywa tury i zmęczenie **nie są** sprawdzone w walkach z potworami.

| Przeciwnik | Bez bonusów | Z pełnym ekwipunkiem, dziś | Po krzywej |
|---|---|---|---|
| Mob poziom 100 (Najemnik) | 12 ciosów, wygrana | 1 cios | bez zmian |
| Boss poziom 100 (Strażnik kwatery) | ginie od 1 ciosu | 3–14 ciosów, wygrane 100% (KI 80%); w 20% walk Ataku i 60% walk KI ktoś pada od jednego ciosu | 4–15 ciosów, wygrane bez zmian |
| Mob poziom 500 (Członek gildii) | 4 ciosy, wygrana | 1 cios | bez zmian |
| Boss poziom 500 (Strażnik Lasu) | przegrana | 1–1,5 ciosu, w 80–100% walk pada od pierwszego | bez zmian |

## Pytania do akceptacji

1. Czy wdrażać **krzywą obrażeń w turze 25%**? Bez niej nie ma „zera zabójstw jednym ciosem” na poziomie 500. Ceną jest mniejsze znaczenie premii ataku. Rekomendacja: tak.
2. Czy wdrażać **zmęczenie od 6. rundy +100%** i **limit 30 rund**? Rekomendacja: tak.
3. Dwie „najlepsze” postacie nadal często remisują (72% i 100%). Czy przyjąć to na start, czy najpierw policzyć mocniejsze zmęczenie? Rekomendacja: policzyć przed [46b].
4. Czy zmniejszyć **redukcje na przedmiotach** (np. ×0,25) w osobnym zadaniu? Rekomendacja: tak, ze względu na poziom 100.
5. Każdy rodzaj (statystyki, obrażenia, przebicie, unik, ogłuszenie) ma **własną krzywą**, nie jedną wspólną pulę. Tak zostawić?
6. Unik z szybkości i unik z techniki lub formy są liczone **osobno**, nie sumowane. Tak zostawić?
7. Ogłuszenie z techniki też idzie przez krzywą (szansa 55% spada do 35%). Krwawienie nie. Tak zostawić?
8. Poza krzywą zostały: **Wchłonięcie** (zabiera statystyki), osłabienie ataku z technik, odporność na ogłuszenie, redukcja szansy krytyka, zamrożenie, garda i redukcja obrażeń technik z formy. Czy któreś mają wejść?
9. Czy założyć osobne zadania na **siłę mobów i bossów** oraz na **słabość KI**?

## Jak to policzone

- Symulator: `engine-v3/tools/balance-sim.mjs`. Uruchomienie w `engine-v3/`: `npm run build`, potem `node tools/balance-sim.mjs 20`. Ziarno losowania jest stałe, więc wynik się powtarza.
- „Dziś” to prawdziwy kod gry. „Po zmianie” to **tymczasowa kopia** skompilowanego kodu walki, w której w kilkunastu miejscach wstawiono krzywą (i nowe zasady). Redukcje statystyk i obrażeń od potworów są przeliczane na ekwipunku przed wejściem do gry. Pliki gry się nie zmieniają.
- Jeśli ktoś zmieni w grze któreś z tych miejsc, symulator i jego test w `npm test` zgłoszą błąd. Po [46b] listę miejsc trzeba usunąć lub poprawić.
- PvP: każdy build i rasa przeciw każdemu, w obu kolejnościach.

## Założenia

- Poziomy 100 i 500. Każda z pięciu statystyk to 20 × poziom, dwie główne buildu dostają wagę ×2 (suma bez zmian).
- Ekwipunek: w PvP przedmioty PvP, w walkach z potworami przedmioty PvM. Na każde miejsce najlepszy przedmiot dla buildu, najwyższa jakość, +10 (PvM: do limitu ulepszeń), 4 zwoje i 3 Zagubione Zwoje na maksimum (gdzie miejsce je przyjmuje), Kula KI z ośmioma mitycznymi energiami +7.
- **Medale na maksimum, gildia 50 ze wszystkimi budynkami 50 i duch 5 także na poziomie 100.** To postać „dopieszczona”; zwykła postać na 100 poziomie ma raczej dużo mniej.
- Umiejętności pasywne: tyle punktów, ile daje poziom (20 na poziomie 100, 100 na 500), z wymaganymi poprzednikami.
- Techniki: fala uderzeniowa i dwie rasowe na 5. poziomie, do tego forma, dostępne na obu poziomach. Układ zgodny z odnowieniami: najpierw przemiana, potem technika, gdy wolno, inaczej zwykły atak. Postać bez bonusów tylko atakuje.
- Kontrola wrażliwości: przy statystykach 2000 × poziom (poziom 500) obraz jest ten sam: dziś 36% jednym ciosem, po samej krzywej 41%.
- Przedmioty i zasady wzięte z migracji w repozytorium. **Zawartość poprawiona w kreatorze na serwerze może się różnić.**

## Czego symulator nie liczy

Zestawy przedmiotów, dziedziczenie z przekucia, znaki, symbole (poza zwykłymi zwojami przedmiotu), wyniesienie techniki na Boską, wzmocnienia +5, tytuły, serie, bonusy z questów, wieża mocy zenkai, aktywne ruchy bojowe (ogłuszenie, garda, krwawienie jako ruchy), fasolki w PvM, bossowie światowi i grupowi, lochy, Wieża. Walki z potworami są liczone tylko do pierwszego zabicia, z limitem 600 ciosów.
