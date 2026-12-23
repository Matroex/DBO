# [46a] Raport balansu bonusów (do akceptacji)

Data: 2026-12-23. Gra nie została zmieniona. Liczby pochodzą z symulatora, który rozgrywa walki tym samym kodem co gra.

**Runda** w PvP to jeden ruch każdej ze stron. **Jednym ciosem** to walka, w której ktoś z pełnym życiem pada po jednej turze przeciwnika.

## Wnioski w skrócie

1. **Dziś cel nie jest spełniony.** Na poziomie 500, w walkach buildów z bonusami: 48% walk kończy się przed 5. rundą, 24% to zabójstwo jednym ciosem, 45% to remis (limit 21 rund).
2. **Sama krzywa suma/(suma+100) nie wystarcza, a zabójstw jednym ciosem robi więcej** (31% zamiast 24%). Krzywa osłabia redukcje, a premie ataku i obrażeń zostają bez zmian.
3. **Pakiet „krzywa + dwie nowe zasady + limit 30” spełnia cel** „co najmniej 5 rund i nikt nie ginie od jednego ciosu”: 0% walk krótszych niż 5 rund i 0% jednym ciosem, remisów 5–7%.
4. **Nikt nie jest nie do pokonania**, ale buildy czysto ofensywne (Atak, KI) są wyraźnie słabsze od obronnych. Żadna sprawdzona poprawka tego nie wyrównała.
5. **Walki z potworami są prawie takie same przed i po.** Postać z pełnym ekwipunkiem zabija zwykłego moba jednym ciosem. To osobny temat.

## Dziś i po samej krzywej

Walki wszystkich buildów z bonusami, każdy z każdym, 5 ras.

| Poziom | Wariant | Średnio rund | Krótsze niż 5 | Jednym ciosem | Remisy |
|---|---|---|---|---|---|
| 500 | dziś | 11,1 | 48,1% | 23,7% | 44,7% |
| 500 | sama krzywa | 9,0 | 52,7% | 31,5% | 28,2% |
| 500 | pakiet | 13,1 | 0% | 0% | 6,7% |
| 100 | dziś | 16,1 | 6,1% | 1,7% | 54,7% |
| 100 | sama krzywa | 12,4 | 19,1% | 6,2% | 34,6% |
| 100 | pakiet | 13,9 | 0% | 0% | 4,9% |

Postacie bez żadnych bonusów: dziś 100% remisów po 21 rundach (obrona blokuje prawie wszystko i schodzi tylko minimum obrażeń). W pakiecie: 16–17 rund, 0% remisów.

## Kto wygrywa

Wygrane / przegrane / remisy (%) w walkach ze wszystkimi buildami.

| Build | Poziom 500 dziś | Poziom 500 sama krzywa | Poziom 500 pakiet | Poziom 100 pakiet |
|---|---|---|---|---|
| Atak | 22 / 78 / 1 | 24 / 75 / 1 | 25 / 75 / 0 | 32 / 68 / 0 |
| Wytrzymałość | 33 / 0 / 68 | 29 / 6 / 66 | 42 / 34 / 24 | 49 / 39 / 12 |
| KI i techniki | 12 / 88 / 0 | 22 / 78 / 0 | 17 / 83 / 0 | 16 / 84 / 0 |
| Redukcja i siła ataku | 33 / 0 / 67 | 57 / 11 / 33 | 80 / 20 / 1 | 84 / 13 / 3 |
| Szybkość i unik | 33 / 0 / 67 | 37 / 44 / 19 | 39 / 56 / 5 | 31 / 69 / 0 |
| Wszystkie najlepsze naraz | 33 / 0 / 67 | 47 / 1 / 51 | 77 / 12 / 11 | 75 / 12 / 14 |

Dziś cztery buildy obronne prawie nigdy nie przegrywają. Powód: na jednej postaci da się zebrać 197% redukcji statystyk i 226% redukcji obrażeń, a dziś takie sumy kasują przeciwnika.

Dwie postacie „Wszystkie najlepsze naraz” w pakiecie (poziom 500): średnio 27 rund, nic nie kończy się przed 5. rundą, nikt nie ginie od ciosu, ale **56% walk dobija do limitu 30 rund** (poziom 100: 64%). Dwie „Wytrzymałości”: 100% remisów (poziom 100: 73%).

Rasy (poziom 500, dziś): wygrane od 26% (Nameczanin) do 30% (Majin). Po samej krzywej od 33% (Demon Mrozu) do 41% (Majin). Żadna rasa nie odstaje mocno.

## Proponowany pakiet

1. **Krzywa suma/(suma+K), K = 100** na wszystkim, co zabiera lub blokuje przeciwnika (to już ustalone w [46]).
2. **Krzywa obrażeń w turze (nowa zasada).** L to 25% maksymalnego życia ofiary, S to wszystkie obrażenia zadane w jednej turze. Ofiara traci S × L / (S + L). Mały cios działa prawie jak dziś, ogromny zbliża się do 25% życia i nigdy go nie przekracza. Przykład dla życia 200 000: cios 10 000 zabiera 8 333, cios 200 000 zabiera 40 000.
3. **Zmęczenie (nowa zasada).** Od 6. rundy obrażenia ciosów rosną o 100% co rundę (runda 6: ×2, runda 7: ×3 i tak dalej), przed krzywą obrażeń w turze.
4. **Limit walki 30 rund zamiast 21** (ustawialne w kreatorze).

**Cena punktu 2:** przy dużych obrażeniach każdy cios i tak zabiera około 25% życia, więc **premie ataku i technik powyżej pewnego poziomu przestają mieć znaczenie**. Premie ataku i technik ×1,5 nie zmieniają prawie nic (Atak 25% → 27% wygranych). Liczy się wtedy obrona, redukcje i szybkość. To prawdopodobnie główny powód słabości Ataku i KI.

Punkt 2 działa jak miękki limit. W [46] zapisano „twardych limitów nie dodawać”, więc potrzebna jest Twoja wyraźna zgoda.

## Sprawdzone poprawki

Poziom 500, wszystkie z krzywą. Ostatnia kolumna: procent wygranych.

| Wariant | Rund | Krótsze niż 5 | Jednym ciosem | Remisy | Atak / Wytrz. / KI / Redukcja / Unik / Wszystkie |
|---|---|---|---|---|---|
| sama krzywa | 9,0 | 53% | 31% | 28% | 25 / 29 / 22 / 57 / 36 / 47 |
| życie w PvP ×3 | 12,3 | 34% | 10% | 43% | 22 / 22 / 23 / 42 / 25 / 38 |
| redukcje obrażeń z przedmiotów ×0,5 | 8,3 | 57% | 36% | 24% | 27 / 23 / 26 / 64 / 38 / 50 |
| tylko zmęczenie, limit 30 | 7,8 | 53% | 32% | 4% | 25 / 44 / 22 / 81 / 38 / 78 |
| tylko krzywa tury 25% | 13,8 | 0% | 0% | 35% | 22 / 27 / 15 / 52 / 34 / 45 |
| krzywa tury 35% + zmęczenie, limit 30 | 11,6 | 4% | 0% | 6% | 23 / 44 / 18 / 82 / 39 / 79 |
| **pakiet (25%)** | 13,2 | 0% | 0% | 6% | 25 / 43 / 18 / 79 / 39 / 78 |
| pakiet + życie ×2 | 15,0 | 0% | 0% | 12% | 23 / 38 / 16 / 80 / 39 / 70 |
| pakiet + słabszy pancerz (dzielnik 2 → 4) | 12,2 | 0% | 0% | 3% | 27 / 45 / 20 / 73 / 38 / 88 |
| pakiet + KI w technikach 1,25 → 3 | 12,8 | 0% | 0% | 6% | 26 / 44 / 17 / 78 / 40 / 78 |
| pakiet + premie ataku i technik ×1,5 | 13,0 | 0% | 0% | 6% | 27 / 41 / 18 / 78 / 39 / 79 |
| pakiet + wszystkie redukcje na przedmiotach ×0,25 | 12,4 | 0% | 0% | 5% | 35 / 45 / 19 / 67 / 47 / 71 |
| bez krzywej tury: zmęczenie, premie ataku ×0,5, życie ×3 | 11,9 | 32% | 9% | 13% | 21 / 38 / 21 / 81 / 36 / 66 |
| bez krzywej tury: zmęczenie, premie ataku ×0,25, życie ×5 | 13,9 | 20% | 5% | 20% | 15 / 36 / 23 / 72 / 38 / 56 |

(Liczby w tej tabeli są z 5 powtórzeń, w tabelach wyżej z 20, stąd drobne różnice.)

Wniosek o premiach: **samymi liczbami (życie, premie, redukcje) nie udało się na poziomie 500 usunąć zabójstw jednym ciosem.** Na poziomie 100 da się to prawie zrobić bez krzywej tury (premie ataku ×0,5 i życie ×3: 0,2% jednym ciosem, 1,5% walk krótszych niż 5 rund).

## Czy poprawiać premie

Na start proponuję **nie ruszać premii na przedmiotach**: pakiet sam spełnia cel „5 rund, bez jednego ciosu”. Jeśli Atak ma być mocniejszy, najlepsza sprawdzona dźwignia to **redukcje na przedmiotach ×0,25** (Atak: 25% → 35% wygranych na poziomie 500, 31% → 41% na poziomie 100; Redukcja: 79% → 67% i 83% → 79%). KI w żadnym wariancie pakietu nie przekroczyło 20% wygranych, więc wymaga osobnego zadania o technikach i ogłuszeniu.

## Walki z potworami (na swoim poziomie)

Liczba ciosów postaci do końca walki. Liczona jest tylko krzywa: nowe zasady (krzywa tury i zmęczenie) **nie są** sprawdzone w walkach z potworami.

| Przeciwnik | Bez bonusów | Z pełnym ekwipunkiem, dziś | Po krzywej |
|---|---|---|---|
| Mob poziom 100 (Najemnik) | 12 ciosów, wygrana | 1 cios | bez zmian |
| Boss poziom 100 (Strażnik kwatery) | ginie od 1 ciosu | 7–13 ciosów, wygrane 80% (Unik 60%) | do 3 ciosów mniej |
| Mob poziom 500 (Członek gildii) | 4 ciosy, wygrana | 1 cios | bez zmian |
| Boss poziom 500 (Strażnik Lasu) | przegrana | 1,4–2,3 ciosu, w 60–80% walk pada od pierwszego | bez zmian |

Silne postacie zabijają moby jednym ciosem. Krzywa tego nie zmienia, bo chodzi o życie potworów w porównaniu z atakiem postaci.

## Pytania do akceptacji

1. Czy wdrażać **krzywą obrażeń w turze 25%**? Bez niej nie ma „zera zabójstw jednym ciosem” na poziomie 500. Ceną jest mniejsze znaczenie premii ataku. Rekomendacja: tak.
2. Czy wdrażać **zmęczenie od 6. rundy +100%** i **limit 30 rund**? Rekomendacja: tak.
3. Czy 56% remisów w walce dwóch „najlepszych” postaci jest do przyjęcia? Jeśli nie, następne do policzenia jest mocniejsze zmęczenie.
4. Czy zmniejszyć **redukcje na przedmiotach do ×0,25**? Rekomendacja: na razie nie, najpierw zobaczyć pakiet w grze.
5. W raporcie każdy rodzaj (statystyki, obrażenia, przebicie, unik, ogłuszenie) ma **własną krzywą**, nie jedną wspólną pulę. Tak zostawić?
6. Unik z szybkości i unik z techniki lub formy są liczone **osobno**, nie sumowane. Tak zostawić?
7. Ogłuszenie z techniki też idzie przez krzywą (szansa 55% spada do 35%). Tak zostawić?
8. Poza krzywą zostały: odporność na ogłuszenie, redukcja szansy krytyka, zamrożenie, garda i redukcja obrażeń technik z formy. Czy któreś też mają wejść?
9. Czy założyć osobne zadania na **siłę mobów i bossów** oraz na **słabość KI i Ataku**?

## Jak to policzone

- Symulator: `engine-v3/tools/balance-sim.mjs`. Uruchomienie w `engine-v3/`: `npm run build`, potem `node tools/balance-sim.mjs 20`. Ziarno losowania jest stałe, więc wynik się powtarza.
- „Dziś” to prawdziwy kod gry. „Po zmianie” to **tymczasowa kopia** skompilowanego kodu walki, w której w kilkunastu miejscach wstawiono krzywą (i nowe zasady). Redukcje statystyk i obrażeń od potworów są przeliczane na ekwipunku przed wejściem do gry. Pliki gry się nie zmieniają.
- Jeśli ktoś zmieni w grze któreś z tych miejsc, symulator i jego test w `npm test` zgłoszą błąd. Po [46b] listę miejsc trzeba usunąć lub poprawić.
- PvP: każdy build i rasa przeciw każdemu, w obu kolejnościach, 20 powtórzeń (warianty: 5).

## Założenia

- Poziomy 100 i 500. Każda z pięciu statystyk to 20 × poziom, dwie główne buildu dostają wagę ×2 (suma bez zmian).
- Ekwipunek PvP: na każde miejsce najlepszy przedmiot dla buildu, najwyższa jakość, +10, 4 zwoje i 3 Zagubione Zwoje na maksimum, esencja bossa, Kula KI z ośmioma mitycznymi energiami +7.
- Wszystkie medale na maksimum, umiejętności pasywne 10, duch 5, gildia 50 ze wszystkimi budynkami 50.
- Techniki: fala uderzeniowa i dwie rasowe na 5. poziomie, do tego forma. Układ: najpierw przemiana, potem na zmianę technika i zwykły atak. Postać bez bonusów tylko atakuje.
- Kontrola wrażliwości: przy statystykach 2000 × poziom (poziom 500) obraz jest ten sam: dziś 36% jednym ciosem, po samej krzywej 40%.
- Przedmioty i zasady wzięte z migracji w repozytorium. **Zawartość poprawiona w kreatorze na serwerze może się różnić.**

## Czego symulator nie liczy

Zestawy przedmiotów, dziedziczenie z przekucia, znaki, symbole, wyniesienie techniki na Boską, wzmocnienia +5, tytuły, serie, bonusy z questów, wieża mocy zenkai, aktywne ruchy bojowe (ogłuszenie, garda, krwawienie jako ruchy), fasolki w PvM, bossowie światowi i grupowi, lochy, Wieża. Walki z potworami są liczone tylko do pierwszego zabicia, z limitem 600 ciosów.
