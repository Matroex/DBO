# [46a] Raport balansu bonusów (do akceptacji)

> Liczby w tym raporcie są sprzed nowego uniku [46c] i nowych statystyk potworów [55]. Aktualna propozycja: [balans po nowym uniku](2026-12-24-balans-po-nowym-uniku.md).

Data: 2026-12-23, wersja 4. Gra nie została zmieniona. Liczby pochodzą z symulatora, który rozgrywa walki tym samym kodem co gra.

## W skrócie dla właściciela

**Co proponuję:** ograniczyć obrażenia zadawane w jednej turze, od 10. rundy zabierać obu stronom naraz coraz więcej życia, a w osobnym zadaniu zmniejszyć redukcje na przedmiotach do jednej czwartej. **Co to daje w walkach między graczami:** walka trwa co najmniej 5 rund, prawie zawsze do 15 (najpóźniej po 16), nikt nie ginie od jednego ciosu i nie ma remisów. W walkach z potworami nadal zdarzają się zabójstwa jednym ciosem, w obie strony. **Czego nie daje:** Nameczanin z buildem „Redukcja” nadal wygrywa ok. 97–99% walk z pozostałymi postaciami. Każda postać ma wprawdzie jednego przeciwnika, z którym przegrywa co najmniej 20% walk, więc cel „nikt nie jest nie do pokonania” jest spełniony tylko w tym słabym sensie. **Cena:** to w praktyce twardy koniec walki, który rozstrzyga ok. 44% walk na poziomie 500 i 68% na poziomie 100. **Druga cena:** rasy się rozjeżdżają (Nameczanin wygrywa 87–88% walk), a premie ataku powyżej pewnego poziomu przestają się liczyć. **Twoja decyzja:** pytania 1–5 poniżej; pozostałe to szczegóły.

**Runda** to jeden ruch każdej ze stron. **Jednym ciosem** to walka, w której ktoś z pełnym życiem pada od jednego ciosu lub jednej tury przeciwnika.

## Pytania do akceptacji

1. Czy wdrażać **ograniczenie obrażeń w jednej turze** (krzywa tury 25%)? To miękki limit, a w zadaniu [46] zapisano „twardych limitów nie dodawać”. Bez niego zostają zabójstwa jednym ciosem. Rekomendacja: tak.
2. Czy zgadzasz się na **utratę życia od 10. rundy**? To działa jak twardy limit: walka kończy się prawie zawsze do 15. rundy, a najpóźniej po 16., a ok. 44% (poziom 500) i 68% (poziom 100) walk rozstrzyga utrata życia, nie ostatni cios. Rekomendacja: tak.
3. Czy w osobnym zadaniu zmniejszyć **redukcje na przedmiotach do ¼**? Bez tego na poziomie 500 jedna postać (Redukcja, Nameczanin) przegrywa z każdym najwyżej w 15,5% walk. Ze zmniejszeniem przegrywa z najgorszym dla niej przeciwnikiem w 22,5% walk, ale z pozostałymi postaciami razem i tak wygrywa ok. 98%. Cena na poziomie 100: Majin spada z 34% do 25% wygranych, Demon Mrozu z 39% do 33%, a Nameczanin rośnie z 79% do 87%. Rekomendacja: tak.
4. Czy **progi** są dobre: remisy najwyżej 1%, a każda postać przegrywa z kimś co najmniej 20% walk? To słaby warunek: przechodzi go także postać, która z resztą wygrywa ok. 98% walk (Nameczanin, „Redukcja”). Rekomendacja: tak na start, a tę postać poprawić razem z rasami.
5. **Rasy:** po zmianie Nameczanin wygrywa 87–88% walk (bez zmniejszenia redukcji 79–81%). Przyjąć na start czy wyrównać przed [46b] osobnym zadaniem? Rekomendacja: osobne zadanie przed [46b].
6. Każdy rodzaj (statystyki, obrażenia, przebicie, unik, ogłuszenie) ma **własną krzywą**, nie jedną wspólną pulę. Tak zostawić?
7. Unik z szybkości i unik z techniki lub formy są liczone **osobno**, nie sumowane. Tak zostawić?
8. Ogłuszenie z techniki też idzie przez krzywą (szansa 55% spada do 35%). Krwawienie nie. Tak zostawić?
9. Poza krzywą zostały: **Wchłonięcie** (zabiera statystyki), osłabienie ataku z technik, odporność na ogłuszenie, redukcja szansy krytyka, zamrożenie, garda i redukcja obrażeń technik z formy. Czy któreś mają wejść?
10. Czy założyć osobne zadania na **siłę mobów i bossów** oraz na **słabość KI**?

## Proponowany pakiet

Nowe zasady (punkty 2 i 3) dotyczą walk między graczami. W walkach z potworami nie są sprawdzone.

1. **Krzywa suma/(suma+K), K = 100** na tym, co zabiera lub blokuje przeciwnika (ustalone w [46]).
2. **Ograniczenie obrażeń w turze (nowa zasada).** L to 25% maksymalnego życia ofiary, S to obrażenia zadane w jednej turze. Ofiara traci S × L / (S + L). Mały cios działa prawie jak dziś, ogromny zbliża się do 25% życia i nigdy go nie przekracza. Przykład dla życia 200 000: cios 10 000 zabiera 8 333, cios 200 000 zabiera 40 000.
3. **Utrata życia (nowa zasada).** Po 10. rundzie obie strony naraz tracą 2% maksymalnego życia, po 11. 4%, po 12. 8%, i tak dalej, co rundę dwa razy więcej. Łącznie po 15. rundzie to 126%, więc walka prawie zawsze się wtedy kończy; leczenie może ją w rzadkich przypadkach przeciągnąć do 16. rundy, nigdy dalej. Komu zostaje procentowo więcej życia, wygrywa; przy idealnie równym decyduje rzut monetą.
4. **Osobne zadanie:** redukcje na przedmiotach ×0,25.

Limit rund w grze (21) może zostać bez zmian: walka i tak kończy się najpóźniej po 16.

**Cena punktu 2:** przy dużych obrażeniach każdy cios i tak zabiera około 25% życia, więc **premie ataku i technik powyżej pewnego poziomu przestają mieć znaczenie**. Liczy się wtedy obrona, redukcje i szybkość.

## Remisy i koniec walki

Liczone na 100 powtórzeniach. Kolumny: pakiet z pierwszej wersji (ciosy mocniejsze o 100% co rundę od 6.), ciosy ×2 co rundę od 10., utrata życia, utrata życia ze zmniejszonymi redukcjami (rekomendacja).

| Poziom 500 / 100 | Stary pakiet | Ciosy ×2 od 10. | Utrata życia | **Utrata życia + redukcje ¼** |
|---|---|---|---|---|
| Remisy dwóch „najlepszych” | 70% / 100% | 0% / 0% | 0% / 0% | 0% / 0% |
| Remisy dwóch „Wytrzymałości” | 100% / 71% | 0% / 0% | 0% / 0% | 0% / 0% |
| Krótsze niż 5 rund, jednym ciosem | 0% | 0% | 0% | 0% |
| Średnio rund | 13,3 / 14,4 | 12,5 / 13,9 | 11,2 / 13 | 10,8 / 12,9 |
| Walki rozstrzygnięte utratą życia | — | — | 47% / 69% | 44% / 68% |
| Z dwóch identycznych wygrywa pierwsza (wszystkie) | 63% / 68% | 62% / 85% | 54% / 49% | 57% / 50% |
| to samo, dwie „Wytrzymałości” | same remisy / 77% | 58% / 100% | 54% / 41% | 54% / 43% |
| „Redukcja” wygrywa | 79% / 87% | 71% / 87% | 78% / 82% | 73% / 76% |
| Nameczanin wygrywa | 65% / 58% | 73% / 62% | 81% / 79% | 88% / 87% |
| Demon Mrozu wygrywa | 41% / 39% | 46% / 40% | 42% / 39% | 41% / 33% |
| Majin wygrywa | 41% / 37% | 44% / 38% | 41% / 34% | 38% / 25% |
| Najsilniejsza postać: tyle przegrywa z najgorszym dla niej przeciwnikiem | 28,5% / 0% | 49% / 6,5% | 15,5% / 27% | 22,5% / 28,5% |
| Cały cel z [46] | nie / nie | tak / nie | nie / tak | **tak / tak** |

„[46]” to zadanie „Zbalansować bonusy statystyk”. Jego cel: walka trwa co najmniej 5 rund, nikt nie ginie od jednego ciosu, nikt nie jest nie do pokonania, walka kończy się przed limitem.

**Dlaczego bez nowej zasady są remisy:** w walkach dwóch takich samych mocnych postaci pancerz bywa od ok. 1 do 8 razy większy od ataku. Wtedy przez pancerz przechodzi tylko „minimum obrażeń” (10% ataku, które wchodzi zawsze). Zależnie od buildu i poziomu to od 28% do 93% ciosów, najczęściej ponad trzy czwarte, a każdy zabiera ułamek procenta życia.

**Dlaczego nie same mocniejsze ciosy:** przy równej szybkości pierwszy rusza się ten, kto zaczął walkę, i mocne ciosy sprawiają, że ten ruch rozstrzyga (85% na poziomie 100 przy „×2 od 10.”). Utrata życia spada na obie strony naraz. Przy dwóch „Wytrzymałościach” na poziomie 100 pierwsza wygrywa wtedy nawet rzadziej niż w połowie (41–43%).

**Warianty, które spełniają cel bez zadania o redukcjach:** ciosy ×2 od 6. albo od 8. razem z wyższym minimum obrażeń (30% zamiast 10%, ustawiane w kreatorze). Odrzucam je, bo na poziomie 100 pierwsza z dwóch identycznych postaci wygrywa w 78–80% walk.

**Progi są moją propozycją.** Przy progu 10% („każda postać przegrywa z kimś co najmniej 10%”) sama utrata życia spełnia cel na obu poziomach (15,5% i 27%). Przy 20% potrzebne są też mniejsze redukcje (22,5% i 28,5%; zapas na poziomie 500 jest mały). Przy 30% rekomendacja nie przechodzi; przeszedłby np. wariant z utratą życia, redukcjami ¼ i minimum obrażeń 30% (43% i 57,5%).

Pełne liczby: [tabele](2026-12-23-balans-remisy-tabele.md). Nie sprawdzone: walki z potworami; utrata życia w symulatorze pomija wskrzeszenie i tarcze z form.

## Walki z potworami (na swoim poziomie)

Liczba ciosów postaci do końca walki. Liczona jest tylko krzywa: krzywa tury i utrata życia **nie są** sprawdzone w walkach z potworami.

| Przeciwnik | Bez bonusów | Z pełnym ekwipunkiem, dziś | Po krzywej |
|---|---|---|---|
| Mob poziom 100 (Najemnik) | 12 ciosów, wygrana | 1 cios | bez zmian |
| Boss poziom 100 (Strażnik kwatery) | ginie od 1 ciosu | 1,6–5,4 ciosu, wygrane 100%; w części walk (Atak 40%, KI 60%, Unik 12%) ktoś pada od jednego ciosu | praktycznie bez zmian |
| Mob poziom 500 (Członek gildii) | 4 ciosy, wygrana | 1 cios | bez zmian |
| Boss poziom 500 (Strażnik Lasu) | przegrana | 1 cios: każdy build zabija go od razu | bez zmian |

Pula form daje w walkach z potworami do ×60 statystyk, a wyników z potworami nie rozbito na rasy.

## Jak to policzone

- Symulator: `engine-v3/tools/balance-sim.mjs`. Uruchomienie w `engine-v3/`: `npm run build`, potem `node tools/balance-sim.mjs 20`. Ziarno losowania jest stałe, więc wynik się powtarza.
- „Dziś” to prawdziwy kod gry. „Po zmianie” to **tymczasowa kopia** skompilowanego kodu walki, w której w kilkunastu miejscach wstawiono krzywą (i nowe zasady). Redukcje statystyk i obrażeń od potworów są przeliczane na ekwipunku przed wejściem do gry. Pliki gry się nie zmieniają.
- Jeśli ktoś zmieni w grze któreś z tych miejsc, symulator i jego test w `npm test` zgłoszą błąd. Po [46b] listę miejsc trzeba usunąć lub poprawić.
- PvP: każdy build i rasa przeciw każdemu, w obu kolejnościach.
- Remisy: `engine-v3/tools/balance-draws.mjs` (`node tools/balance-draws.mjs 100`), te same walki w wariantach zmęczenia, utraty życia, limitu i minimum obrażeń.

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

## Załącznik: liczby starego pakietu i historia

Wszystko poniżej, gdzie mowa o „pakiecie”, liczone jest przy starym zmęczeniu (ciosy +100% od 6. rundy, limit 30), na 20 powtórzeniach. Wnioski z załącznika nie są aktualną rekomendacją.

### Wnioski w skrócie

**Punkty 3–5 liczone przy starym zmęczeniu (+100% od 6. rundy). Aktualna propozycja i liczby: sekcja „Remisy”.**

1. **Dziś cel nie jest spełniony.** Na poziomie 500, w walkach buildów z bonusami: 47% walk kończy się przed 5. rundą, 20% to zabójstwo jednym ciosem, 45% to remis (limit 21 rund).
2. **Sama krzywa suma/(suma+100) nie wystarcza, a zabójstw jednym ciosem robi więcej** (29% zamiast 20%). Krzywa osłabia redukcje, a premie ataku i obrażeń zostają bez zmian.
3. **Pakiet „krzywa + dwie nowe zasady + limit 30” usuwa walki krótsze niż 5 rund i zabójstwa jednym ciosem** (0% i 0%), ale **nie spełnia reszty celu:**
   - dwie takie same postacie często dobijają do limitu: dwie z najlepszymi bonusami w 72% walk na poziomie 500 i 100% na poziomie 100, dwie „Wytrzymałości” w 100% i 70%,
   - na poziomie 100 build „Redukcja i siła ataku” jest praktycznie nie do pokonania (wygrywa 75–100% walk z każdym innym buildem).
4. Na poziomie 500 buildy ofensywne (Atak, KI) są wyraźnie słabsze od obronnych. Na poziomie 100 KI też, ale Atak (36%) wygrywa częściej niż Szybkość i unik (27%).
5. **W pakiecie rasy przestają być równe.** Na poziomie 500 Nameczanin wygrywa 64% walk, pozostałe rasy 41–44%.
6. **Walki z potworami krzywa zmienia niewiele.** Postać z pełnym ekwipunkiem zabija moby, a często i bossa poziomu 500, jednym ciosem. To osobny temat.

### Co się zmieniło od poprzedniej wersji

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

#### Od wersji 2 do 3

- Formy z pulą bonusów (Pakt Smoka, Ultra Instynkt) mają teraz pulę rozdaną na maksimum. Gra liczy ją tylko w walkach z potworami, więc PvP się nie zmienia, a z bossem poziomu 100 buildy wygrywają 100% walk w 1,6–5,4 ciosu (było 80–100% w 3–14).
- Warianty „redukcje ×…” skalują teraz wszystkie redukcje z przedmiotów (wcześniej bez części kluczy). Wyniki zmieniają się o 1–2 punkty.
- Dodane tabele ras dla pakietu. Poprzednie „żadna rasa nie odstaje” było dla pakietu nieprawdą.

### Dziś i po samej krzywej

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

### Kto wygrywa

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

### Rasy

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

### Sprawdzone poprawki

**Liczone przy +100% od 6. rundy (stary pakiet).**

Wszystkie z krzywą, 5 powtórzeń (tabele wyżej: 20). Ostatnia kolumna: procent wygranych, w kolejności Atak / Wytrzymałość / KI / Redukcja / Unik / Wszystkie.

#### Poziom 500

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

#### Poziom 100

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

### Czy poprawiać premie

Z utratą życia z sekcji „Remisy” cały cel spełnia się dopiero po zmniejszeniu redukcji na przedmiotach (×0,25). Proponuję to jako osobne zadanie, razem z KI i rasami.

**Poprzedni wniosek, liczony przy +100% od 6. rundy:**
Pakiet załatwia „minimum 5 rund, bez jednego ciosu”, ale nie „walka kończy się przed limitem” ani „nikt nie jest nie do pokonania”. Proponuję wdrożyć pakiet, a potem w osobnym zadaniu zmniejszać redukcje na przedmiotach (punkt startowy ×0,25) i osobno zająć się KI.
