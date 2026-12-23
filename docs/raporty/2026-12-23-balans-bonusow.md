# [46a] Raport balansu bonusów (do akceptacji)

Data: 2026-12-23, wersja 3 (po dwóch przeglądach). Gra nie została zmieniona. Liczby pochodzą z symulatora, który rozgrywa walki tym samym kodem co gra.

**Runda** w PvP to jeden ruch każdej ze stron. **Jednym ciosem** to walka, w której ktoś z pełnym życiem pada od jednego ciosu lub jednej tury przeciwnika.

## Wnioski w skrócie

**Punkty 3–5 liczone przy starym zmęczeniu (+100% od 6. rundy). Aktualna propozycja i liczby: sekcja „Remisy”.**

1. **Dziś cel nie jest spełniony.** Na poziomie 500, w walkach buildów z bonusami: 47% walk kończy się przed 5. rundą, 20% to zabójstwo jednym ciosem, 45% to remis (limit 21 rund).
2. **Sama krzywa suma/(suma+100) nie wystarcza, a zabójstw jednym ciosem robi więcej** (29% zamiast 20%). Krzywa osłabia redukcje, a premie ataku i obrażeń zostają bez zmian.
3. **Pakiet „krzywa + dwie nowe zasady + limit 30” usuwa walki krótsze niż 5 rund i zabójstwa jednym ciosem** (0% i 0%), ale **nie spełnia reszty celu:**
   - dwie takie same postacie często dobijają do limitu: dwie z najlepszymi bonusami w 72% walk na poziomie 500 i 100% na poziomie 100, dwie „Wytrzymałości” w 100% i 70%,
   - na poziomie 100 build „Redukcja i siła ataku” jest praktycznie nie do pokonania (wygrywa 75–100% walk z każdym innym buildem).
4. Na poziomie 500 buildy ofensywne (Atak, KI) są wyraźnie słabsze od obronnych. Na poziomie 100 KI też, ale Atak (36%) wygrywa częściej niż Szybkość i unik (27%).
5. **W pakiecie rasy przestają być równe.** Na poziomie 500 Nameczanin wygrywa 64% walk, pozostałe rasy 41–44%.
6. **Walki z potworami krzywa zmienia niewiele.** Postać z pełnym ekwipunkiem zabija moby, a często i bossa poziomu 500, jednym ciosem. To osobny temat.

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

### Od wersji 2 do 3

- Formy z pulą bonusów (Pakt Smoka, Ultra Instynkt) mają teraz pulę rozdaną na maksimum. Gra liczy ją tylko w walkach z potworami, więc PvP się nie zmienia, a z bossem poziomu 100 buildy wygrywają 100% walk w 1,6–5,4 ciosu (było 80–100% w 3–14).
- Warianty „redukcje ×…” skalują teraz wszystkie redukcje z przedmiotów (wcześniej bez części kluczy). Wyniki zmieniają się o 1–2 punkty.
- Dodane tabele ras dla pakietu. Poprzednie „żadna rasa nie odstaje” było dla pakietu nieprawdą.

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

**„Pakiet” i pary w tej sekcji liczone przy +100% od 6. rundy.**

Wygrane / przegrane / remisy (%) w walkach ze wszystkimi buildami.

| Build | Poziom 500 dziś | Poziom 500 sama krzywa | Poziom 500 pakiet | Poziom 100 pakiet |
|---|---|---|---|---|
| Atak | 21 / 79 / 0 | 23 / 76 / 1 | 25 / 75 / 0 | 36 / 64 / 0 |
| Wytrzymałość | 32 / 0 / 68 | 24 / 10 / 67 | 42 / 34 / 24 | 48 / 41 / 12 |
| KI i techniki | 12 / 87 / 1 | 30 / 70 / 0 | 21 / 79 / 0 | 17 / 83 / 0 |
| Redukcja i siła ataku | 33 / 0 / 67 | 55 / 11 / 34 | 79 / 21 / 0 | 88 / 9 / 3 |
| Szybkość i unik | 33 / 0 / 67 | 36 / 44 / 20 | 39 / 57 / 5 | 27 / 73 / 0 |
| Wszystkie najlepsze naraz | 33 / 0 / 67 | 45 / 2 / 53 | 73 / 12 / 15 | 68 / 13 / 20 |

Dziś cztery buildy obronne nie przegrywają. Powód: build „Wszystkie najlepsze naraz” na poziomie 500 ma **jednocześnie** 217% redukcji statystyk (a do siły 234%) i 303% redukcji obrażeń, a dziś takie sumy kasują przeciwnika.

Dwie takie same postacie w pakiecie:

| Para | Poziom 500: rund / remisy | Poziom 100: rund / remisy |
|---|---|---|
| Atak | 6,2 / 0% | 7,5 / 0% |
| Wytrzymałość | 30,0 / 100% | 28,3 / 70% |
| KI i techniki | 7,4 / 0% | 10,3 / 0% |
| Redukcja i siła ataku | 10,2 / 0% | 18,7 / 0% |
| Szybkość i unik | 11,5 / 0% | 12,2 / 0% |
| Wszystkie najlepsze naraz | 28,2 / 72% | 30,0 / 100% |

## Rasy

**Kolumny „pakiet” liczone przy +100% od 6. rundy.**

Wygrane / przegrane (%), wszystkie buildy z bonusami.

| Rasa | Poziom 500 dziś | Poziom 500 sama krzywa | Poziom 500 pakiet | Poziom 100 dziś | Poziom 100 sama krzywa | Poziom 100 pakiet |
|---|---|---|---|---|---|---|
| Saiyanin | 29 / 27 | 38 / 34 | 42 / 51 | 26 / 17 | 43 / 22 | 48 / 45 |
| Ziemianin | 27 / 28 | 34 / 40 | 44 / 53 | 26 / 27 | 39 / 34 | 53 / 43 |
| Nameczanin | 26 / 29 | 33 / 35 | **64 / 26** | 18 / 12 | 28 / 26 | **58 / 36** |
| Demon Mrozu | 26 / 30 | 32 / 39 | 42 / 51 | 16 / 22 | 23 / 38 | 39 / 55 |
| Majin | 30 / 25 | 41 / 30 | 41 / 51 | 14 / 23 | 24 / 36 | 37 / 57 |

Reszta procentów to remisy. Na poziomie 500 dziś rasy są do siebie zbliżone; na poziomie 100 już dziś nie (wygrane od 14% do 26%). W pakiecie walki rzadziej kończą się remisem i różnice wychodzą na wierzch: na poziomie 500 wyraźnie prowadzi Nameczanin, na poziomie 100 Nameczanin, Ziemianin i Saiyanin są przed Demonem Mrozu i Majinem. Przyczyny (technika, forma czy efekt formy) symulator nie rozdziela.

## Remisy: co je usuwa (pytanie 3)

**Dlaczego walki dobijają do limitu:** w remisach dwóch takich samych mocnych postaci pancerz jest zwykle 2–7,5 razy większy od ataku i 62–87% ciosów zadaje tylko „minimum obrażeń”, czyli 10% ataku, które wchodzi zawsze, nawet przez najmocniejszy pancerz. To ułamek procenta życia na cios.

**Uwaga na kolejność ruchu.** Przy równej szybkości pierwszy rusza się ten, kto zaczął walkę. Gdy zmęczenie mocno podbija ciosy, ten ruch rozstrzyga. Przy „×2 co rundę od 10.” dwie identyczne postacie na poziomie 100 wygrywa pierwsza w 85% walk („najlepsze” 99%, „Wytrzymałość” 100%). Dlatego poprzednia rekomendacja odpada.

**Rekomendacja: zamiast mocniejszych ciosów od 10. rundy obie strony naraz tracą życie.** Po rundzie 11 każda traci 2% maksymalnego życia, po 12. 4%, po 13. 8% i tak dalej. Kto wtedy zostaje z życiem (ma go procentowo więcej), wygrywa, a przy idealnie równym decyduje rzut monetą. Limit 30 i krzywa tury 25% bez zmian. Do tego, w osobnym zadaniu, redukcje na przedmiotach ×0,25.

| Poziom 500 / 100 | Pakiet dotąd | ×2 od 10. (poprzednio) | Utrata życia | Utrata życia + redukcje ×0,25 |
|---|---|---|---|---|
| Remisy dwóch „najlepszych” | 72% / 100% | 0% / 0% | 0% / 0% | 0% / 0% |
| Remisy dwóch „Wytrzymałości” | 100% / 70% | 0% / 0% | 0% / 0% | 0% / 0% |
| Krótsze niż 5 rund, jednym ciosem | 0% | 0% | 0% | 0% |
| Średnio rund | 13,3 / 14,4 | 12,5 / 13,9 | 11,2 / 13 | 10,8 / 12,9 |
| Z dwóch identycznych wygrywa pierwsza | 64% / 68% | 62% / 85% | 54% / 49% | 58% / 50% |
| „Redukcja” wygrywa | 79% / 87% | 71% / 87% | 78% / 82% | 73% / 76% |
| Nameczanin wygrywa | 64% / 58% | 73% / 62% | 81% / 79% | 88% / 87% |
| Najsilniejsza postać: tyle przegrywa z najgorszym dla niej przeciwnikiem | 27,5% / 0% | 50% / 7,5% | 15% / 27,5% | 30% / 32,5% |
| Cały cel z [46] | nie / nie | tak / nie | nie / tak | **tak / tak** |

„[46]” to zadanie „Zbalansować bonusy statystyk”. Jego cel: walka trwa co najmniej 5 rund, nikt nie ginie od jednego ciosu, nikt nie jest nie do pokonania, walka kończy się przed limitem.

**Ceny:** Nameczanin wygrywa wyraźnie częściej niż inne rasy (to wymaga osobnego zadania). Sama utrata życia bez zmiany redukcji zostawia na poziomie 500 jedną postać (Redukcja, Nameczanin), która z nikim nie przegrywa częściej niż w 15% walk. Atak i KI dalej są słabe.

**Dwa progi przyjąłem sam i są do akceptacji:**
- „kończy się przed limitem”: remisy najwyżej 1% w każdej parze buildów (rekomendacja ma 0%, pakiet dotąd do 100%),
- „nikt nie do pokonania”: każda postać (build i rasa) przegrywa co najmniej 20% walk z jakąś postacią innego buildu. Przy progu 10% sama utrata życia spełnia cel na obu poziomach (15% i 27,5%). Przy 30% spełnia go tylko wariant z redukcjami (30% i 32,5%).

Inne warianty i pełne liczby: [tabele](2026-12-23-balans-remisy-tabele.md). Nie sprawdzone: walki z potworami; utrata życia pomija wskrzeszenie i tarcze z form.

## Proponowany pakiet

1. **Krzywa suma/(suma+K), K = 100** na tym, co zabiera lub blokuje przeciwnika (ustalone w [46]).
2. **Krzywa obrażeń w turze (nowa zasada).** L to 25% maksymalnego życia ofiary, S to obrażenia zadane w jednej turze. Ofiara traci S × L / (S + L). Mały cios działa prawie jak dziś, ogromny zbliża się do 25% życia i nigdy go nie przekracza. Przykład dla życia 200 000: cios 10 000 zabiera 8 333, cios 200 000 zabiera 40 000.
3. **Koniec długich walk (nowa zasada).** Od 10. rundy obie strony naraz tracą coraz więcej życia (opis i liczby w sekcji „Remisy”). Wcześniejsza wersja, ciosy mocniejsze o 100% co rundę od 6., nie usuwała remisów; tabele poniżej są liczone właśnie z nią.
4. **Limit walki 30 rund zamiast 21** (ustawialne w kreatorze). Układ walki w grze ma 21 pól, więc w rundach 22–30 padają zwykłe ataki. Dłuższy układ (30 pól) sprawdzony: prawie nic nie zmienia.

**Cena punktu 2:** przy dużych obrażeniach każdy cios i tak zabiera około 25% życia, więc **premie ataku i technik powyżej pewnego poziomu przestają mieć znaczenie**. Liczy się wtedy obrona, redukcje i szybkość.

Punkt 2 działa jak miękki limit. W [46] zapisano „twardych limitów nie dodawać”, więc potrzebna jest Twoja wyraźna zgoda.

## Sprawdzone poprawki

**Liczone przy +100% od 6. rundy (stary pakiet).**

Wszystkie z krzywą, 5 powtórzeń (tabele wyżej: 20). Ostatnia kolumna: procent wygranych, w kolejności Atak / Wytrzymałość / KI / Redukcja / Unik / Wszystkie.

### Poziom 500

| Wariant | Rund | Krótsze niż 5 | Jednym ciosem | Remisy | Wygrane |
|---|---|---|---|---|---|
| sama krzywa | 9,1 | 52% | 29% | 29% | 24 / 24 / 30 / 55 / 36 / 45 |
| życie w PvP ×3 | 12,8 | 30% | 10% | 43% | 20 / 16 / 38 / 40 / 22 / 35 |
| wszystkie redukcje na przedmiotach ×0,5 | 8,7 | 55% | 31% | 26% | 27 / 22 / 33 / 61 / 37 / 43 |
| tylko zmęczenie, limit 30 | 8,1 | 52% | 29% | 5% | 24 / 39 / 30 / 82 / 38 / 73 |
| tylko krzywa tury 25% | 14,0 | 0% | 0% | 35% | 22 / 26 / 17 / 53 / 34 / 43 |
| krzywa tury 35% + zmęczenie, limit 30 | 11,8 | 4% | 0% | 6% | 22 / 43 / 22 / 81 / 38 / 74 |
| **pakiet (25%)** | 13,3 | 0% | 0% | 7% | 25 / 41 / 21 / 79 / 39 / 73 |
| pakiet + życie ×2 | 15,2 | 0% | 0% | 13% | 24 / 37 / 18 / 82 / 38 / 60 |
| pakiet + słabszy pancerz (dzielnik 2 → 4) | 12,3 | 0% | 0% | 4% | 26 / 45 / 22 / 75 / 39 / 82 |
| pakiet + KI w technikach 1,25 → 3 | 12,7 | 0% | 0% | 6% | 27 / 43 / 20 / 75 / 42 / 75 |
| pakiet + premie ataku i technik ×1,5 | 12,8 | 0% | 0% | 6% | 26 / 41 / 21 / 77 / 40 / 75 |
| pakiet + wszystkie redukcje ×0,5 | 12,8 | 0% | 0% | 8% | 28 / 43 / 23 / 74 / 43 / 67 |
| pakiet + wszystkie redukcje ×0,25 | 12,2 | 0% | 0% | 4% | 31 / 46 / 24 / 69 / 49 / 69 |
| bez krzywej tury: zmęczenie, premie ataku ×0,5, życie ×3 | 12,7 | 26% | 8% | 16% | 16 / 37 / 33 / 79 / 31 / 56 |
| bez krzywej tury: zmęczenie, premie ataku ×0,25, życie ×5 | 15,0 | 15% | 5% | 23% | 11 / 33 / 31 / 71 / 35 / 50 |

### Poziom 100

| Wariant | Rund | Krótsze niż 5 | Jednym ciosem | Remisy | Wygrane |
|---|---|---|---|---|---|
| sama krzywa | 12,6 | 24% | 9% | 38% | 31 / 18 / 49 / 41 / 6 / 41 |
| **pakiet (25%)** | 14,4 | 0% | 0% | 6% | 36 / 48 / 17 / 87 / 27 / 67 |
| pakiet + życie ×2 | 17,1 | 0% | 0% | 14% | 36 / 47 / 17 / 78 / 26 / 56 |
| pakiet + premie ataku i technik ×1,5 | 14,0 | 0% | 0% | 5% | 39 / 46 / 17 / 89 / 27 / 68 |
| pakiet + wszystkie redukcje ×0,5 | 13,8 | 0% | 0% | 7% | 37 / 46 / 18 / 90 / 27 / 62 |
| pakiet + wszystkie redukcje ×0,25 | 13,3 | 0% | 0% | 3% | 48 / 50 / 21 / 83 / 28 / 62 |
| bez krzywej tury: zmęczenie, premie ataku ×0,5, życie ×3 | 16,2 | 4% | 0,3% | 17% | 29 / 47 / 27 / 71 / 22 / 53 |
| bez krzywej tury: zmęczenie, premie ataku ×0,25, życie ×5 | 19,6 | 0% | 0% | 24% | 29 / 36 / 20 / 66 / 27 / 50 |

**Co dokładnie skalują warianty „redukcje ×…”** (podstawowe statystyki i zwoje przedmiotów): redukcja obrażeń, obrażeń technik (także dodatkowa), krytyków i krytyków technik, obrażeń od broni, od ras, od mobów i bossów, szansy na krytyk wroga, redukcje statystyk wroga (wszystkich, siły, szybkości, wytrzymałości, inteligencji, KI) oraz ataku i ataku technik wroga. **Nie** skalują Kuli KI (np. 44 punkty redukcji siły, technik i krytyków), medali ani gildii.

Wnioski o poprawkach:

- **Na poziomie 500 samymi liczbami (życie, premie, redukcje) nie udało się usunąć zabójstw jednym ciosem.** Na poziomie 100 da się to bez krzywej tury (premie ataku ×0,25 i życie ×5: 0% i 0%), ale to bardzo duża zmiana i remisów jest 24%.
- **Redukcje na przedmiotach ×0,25** to sprawdzona dźwignia na Atak: 25% → 31% wygranych (poziom 500) i 36% → 48% (poziom 100). Przewagę Redukcji zmniejszają mocno na poziomie 500 (79% → 69%), a na poziomie 100 prawie wcale (87% → 83%; samo życie ×2 daje tam 78%). Wariant ×0,5 na poziomie 100 jeszcze ją wzmacnia (90%).

## Czy poprawiać premie

Z utratą życia z sekcji „Remisy” cały cel spełnia się dopiero po zmniejszeniu redukcji na przedmiotach (×0,25). Proponuję to jako osobne zadanie, razem z KI i rasami.

**Poprzedni wniosek, liczony przy +100% od 6. rundy:**
Pakiet załatwia „minimum 5 rund, bez jednego ciosu”, ale nie „walka kończy się przed limitem” ani „nikt nie jest nie do pokonania”. Proponuję wdrożyć pakiet, a potem w osobnym zadaniu zmniejszać redukcje na przedmiotach (punkt startowy ×0,25) i osobno zająć się KI.

## Walki z potworami (na swoim poziomie)

Liczba ciosów postaci do końca walki. Liczona jest tylko krzywa: krzywa tury i zmęczenie **nie są** sprawdzone w walkach z potworami.

| Przeciwnik | Bez bonusów | Z pełnym ekwipunkiem, dziś | Po krzywej |
|---|---|---|---|
| Mob poziom 100 (Najemnik) | 12 ciosów, wygrana | 1 cios | bez zmian |
| Boss poziom 100 (Strażnik kwatery) | ginie od 1 ciosu | 1,6–5,4 ciosu, wygrane 100%; w części walk (Atak 40%, KI 60%, Unik 12%) ktoś pada od jednego ciosu | praktycznie bez zmian |
| Mob poziom 500 (Członek gildii) | 4 ciosy, wygrana | 1 cios | bez zmian |
| Boss poziom 500 (Strażnik Lasu) | przegrana | 1 cios: każdy build zabija go od razu | bez zmian |

Pula form daje w walkach z potworami do ×60 statystyk, a wyników z potworami nie rozbito na rasy.

## Pytania do akceptacji

1. Czy wdrażać **krzywą obrażeń w turze 25%**? Bez niej nie ma „zera zabójstw jednym ciosem” na poziomie 500. Ceną jest mniejsze znaczenie premii ataku. Rekomendacja: tak.
2. Czy wdrażać **utratę życia obu stron od 10. rundy** (2%, podwajaną) i **limit 30 rund**? Rekomendacja: tak.
3. Czy progi są dobre: remisy najwyżej 1%, a każda postać przegrywa z kimś co najmniej 20% walk? Liczby dla 10%, 20% i 30% są w sekcji „Remisy”. Rekomendacja: tak.
4. Czy zmniejszyć **redukcje na przedmiotach** (×0,25) w osobnym zadaniu? Rekomendacja: tak, bo bez tego na poziomie 500 jedna postać przegrywa z każdym najwyżej w 15% walk.
5. Każdy rodzaj (statystyki, obrażenia, przebicie, unik, ogłuszenie) ma **własną krzywą**, nie jedną wspólną pulę. Tak zostawić?
6. Unik z szybkości i unik z techniki lub formy są liczone **osobno**, nie sumowane. Tak zostawić?
7. Ogłuszenie z techniki też idzie przez krzywą (szansa 55% spada do 35%). Krwawienie nie. Tak zostawić?
8. Poza krzywą zostały: **Wchłonięcie** (zabiera statystyki), osłabienie ataku z technik, odporność na ogłuszenie, redukcja szansy krytyka, zamrożenie, garda i redukcja obrażeń technik z formy. Czy któreś mają wejść?
9. Czy założyć osobne zadania na **siłę mobów i bossów** oraz na **słabość KI**?
10. Po zmianie **Nameczanin** wygrywa dużo częściej niż inne rasy (81% na poziomie 500, z redukcjami ×0,25 88%). Czy przyjąć to na start, czy wyrównać rasy przed [46b] osobnym zadaniem? Rekomendacja: osobne zadanie przed [46b].

## Jak to policzone

- Symulator: `engine-v3/tools/balance-sim.mjs`. Uruchomienie w `engine-v3/`: `npm run build`, potem `node tools/balance-sim.mjs 20`. Ziarno losowania jest stałe, więc wynik się powtarza.
- „Dziś” to prawdziwy kod gry. „Po zmianie” to **tymczasowa kopia** skompilowanego kodu walki, w której w kilkunastu miejscach wstawiono krzywą (i nowe zasady). Redukcje statystyk i obrażeń od potworów są przeliczane na ekwipunku przed wejściem do gry. Pliki gry się nie zmieniają.
- Jeśli ktoś zmieni w grze któreś z tych miejsc, symulator i jego test w `npm test` zgłoszą błąd. Po [46b] listę miejsc trzeba usunąć lub poprawić.
- PvP: każdy build i rasa przeciw każdemu, w obu kolejnościach.
- Remisy: `engine-v3/tools/balance-draws.mjs` (`node tools/balance-draws.mjs 20`), te same walki w wariantach zmęczenia, limitu i minimum obrażeń.

## Założenia

- Poziomy 100 i 500. Każda z pięciu statystyk to 20 × poziom, dwie główne buildu dostają wagę ×2 (suma bez zmian).
- Ekwipunek: w PvP przedmioty PvP, w walkach z potworami przedmioty PvM. Na każde miejsce najlepszy przedmiot dla buildu, najwyższa jakość, +10 (PvM: do limitu ulepszeń), 4 zwoje i 3 Zagubione Zwoje na maksimum (gdzie miejsce je przyjmuje), Kula KI z ośmioma mitycznymi energiami +7.
- **Medale na maksimum, gildia 50 z budynkami na 50 i duch 5 także na poziomie 100.** To postać „dopieszczona”; zwykła postać na 100 poziomie ma raczej dużo mniej.
- Umiejętności pasywne: tyle punktów, ile daje poziom (20 na poziomie 100, 100 na 500), z wymaganymi poprzednikami.
- Techniki: fala uderzeniowa i dwie rasowe na 5. poziomie, do tego forma, dostępne na obu poziomach. Formy z pulą bonusów (Pakt Smoka, Ultra Instynkt) mają pulę na maksimum (działa w walkach z potworami, nie w PvP). Budynki gildii 50, „wars” do swojego limitu 5. Układ zgodny z odnowieniami: najpierw przemiana, potem technika, gdy wolno, inaczej zwykły atak. Postać bez bonusów tylko atakuje.
- Kontrola wrażliwości: przy statystykach 2000 × poziom (poziom 500) obraz jest ten sam: dziś 36% jednym ciosem, po samej krzywej 41%.
- Przedmioty i zasady wzięte z migracji w repozytorium. **Zawartość poprawiona w kreatorze na serwerze może się różnić.**

## Czego symulator nie liczy

Zestawy przedmiotów, dziedziczenie z przekucia, znaki, symbole (poza zwykłymi zwojami przedmiotu), wyniesienie techniki na Boską, wzmocnienia +5, tytuły, serie, bonusy z questów, wieża mocy zenkai, aktywne ruchy bojowe (ogłuszenie, garda, krwawienie jako ruchy), fasolki w PvM, bossowie światowi i grupowi, lochy, Wieża. Walki z potworami są liczone tylko do pierwszego zabicia, z limitem 600 ciosów.
