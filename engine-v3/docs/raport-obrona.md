# Raport: obrona i nowe wzory statystyk

Obrona NIE została zmieniona. Ten raport pokazuje, jak działa dziś, jak działałaby ze wzorem z listy poprawek, oraz co robią nowe wzory statystyk (zadanie 2), które już są wprowadzone.
Liczby poniżej są policzone prawdziwym kodem gry (bez trafień krytycznych i uników, atak bez sprzętu, przy równych statystykach postaci). „S" oznacza, że Siła, Wytrzymałość, KI i Inteligencja postaci mają tę samą wartość.

## 1. Co się zmieniło w statystykach (wprowadzone)

| Co | Było | Jest teraz |
|---|---|---|
| Atak (z Siły) | Siła × 0,5 | Siła × 0,25 |
| Maks. HP | 300 + Wytrzymałość × 0,1 | 300 + Wytrzymałość × 1,25 |
| Obrona | Wytrzymałość × 0,1 | Wytrzymałość × 0,5 |
| Atak techniki | baza + KI × 0,01 | baza + KI × 1,25 |
| Maks. KI | 500 + Inteligencja × 0,01 | 500 + KI × 0,75 |
| Redukcja obrażeń technik od Inteligencji | (Inteligencja obrońcy − KI atakującego) × 0,001%, maks. 50% | 1% za każde 1% więcej Inteligencji obrońcy niż atakującego, maks. 50% |

Decyzje, które podjąłem sam:
- „KI × 0,75 = Maks. KI" czytam dosłownie: Maks. KI zależy teraz od statystyki KI, a nie od Inteligencji (Inteligencja służy już tylko do redukcji obrażeń technik).
- Redukcja z Inteligencji liczy się jako Inteligencja obrońcy do Inteligencji atakującego (wcześniej porównywała się z KI atakującego). Inteligencja 0 u atakującego daje od razu maksimum (50%), jeśli obrońca ma jakąkolwiek.
- Limit 80%: redukcja z Inteligencji (maks. 50%) plus bonusy zewnętrzne (np. Szept w butach PvP: +1 p.p. ponad limit Inteligencji) razem nie przekroczą 80%. Bonusy ChatGPT działają nadal.
- Moby i bossowie mają własną regułę statystyk (`world_mob_stats`: atak = 0,5 × Siła, obrona = 0,1 × Wytrzymałość) i jej NIE ruszałem. Bossowie mają ustawione atak, obronę i HP na sztywno. To jest główne źródło nierównowagi opisanej niżej.

### Przed i po dla typowych postaci

| S | Atak przed → po | Obrona przed → po | Maks. HP przed → po | Maks. KI przed → po | Atak techniki (Fala) przed → po |
|---|---|---|---|---|---|
| 100 | 50 → 25 | 10 → 50 | 310 → 425 | 501 → 575 | 51 → 175 |
| 1 000 | 500 → 250 | 100 → 500 | 400 → 1 550 | 510 → 1 250 | 60 → 1 300 |
| 10 000 | 5 000 → 2 500 | 1 000 → 5 000 | 1 300 → 12 800 | 600 → 8 000 | 150 → 12 550 |
| 100 000 | 50 000 → 25 000 | 10 000 → 50 000 | 10 300 → 125 300 | 1 500 → 75 500 | 1 050 → 125 050 |

Co z tego wynika: atak zwykłych uderzeń spadł o połowę, ale HP urosło 12-krotnie przy dużych statystykach, a atak technik urósł ponad 100-krotnie.

## 2. Jak działa obrona dziś

Obrażenia = Atak × większa z dwóch liczb: 10% albo (1 − Obrona ÷ (2 × Atak)).
- Obrona równa dwukrotności ataku i więcej daje już tylko minimum, czyli 10% obrażeń. Dalsza obrona nic nie daje („podłoga 10%").
- Techniki liczą tylko 20% obrony przeciwnika.

## 3. Jak działałaby obrona ze wzorem z listy

K = Atak, mnożnik = K ÷ (K + Obrona), obrażenia = Atak × mnożnik. Obrona równa atakowi blokuje 50%. Nie ma podłogi 10%, więc obrona zawsze coś daje, ale nigdy nie daje 100%. Dla ujemnej obrony: mnożnik = 2 − K ÷ (K − Obrona). Dla technik użyłem tej samej reguły 20% obrony.

## 4. Gracz kontra moby (zwykłe uderzenia, nowe statystyki)

Moby według reguły gry: atak = 2 × poziom, obrona = 0,3 × poziom, HP = 5 × poziom (od poziomu 100 + 5000). „Uderzeń" to liczba uderzeń potrzebna do zabicia przeciwnika.

| S gracza | Mob (poziom) | Teraz: gracz bije za | uderzeń na mobie | mob bije za | uderzeń na graczu | Wzór z listy: gracz bije | uderzeń | mob bije | uderzeń |
|---|---|---|---|---|---|---|---|---|---|
| 1 000 | 50 | 243 | 2 | 10 | 155 | 236 | 2 | 17 | 93 |
| 1 000 | 100 | 235 | 24 | 20 | 78 | 223 | 25 | 57 | 28 |
| 1 000 | 150 | 228 | 26 | 50 | 32 | 212 | 28 | 113 | 14 |
| 10 000 | 100 | 2 485 | 3 | 20 | 640 | 2 470 | 3 | 7,7 | 1 664 |
| 100 000 | 100 | 24 985 | 1 | 20 | 6 265 | 24 970 | 1 | 0,8 | 157 252 |

Dla porównania, przed nowymi statystykami (obecna obrona): gracz S = 10 000 uderzał moba poziomu 100 za 4 985 (2 uderzenia), a mob gracza za 20 (65 uderzeń na graczu). Teraz gracz S = 10 000 potrzebuje 3 uderzeń na moba, a mob potrzebuje 640 uderzeń na gracza: gracz jest około 10 razy bardziej odporny, a mob prawie nie zagraża. Wniosek: moby po zmianie są za słabe wobec średnich i silnych graczy. Reguła mobów (atak 0,5 × Siła, obrona 0,1 × Wytrzymałość) nie nadąża za nowymi wzorami gracza.

## 5. Gracz kontra bossowie (zwykłe uderzenia, nowe statystyki)

Bossowie z bazy gry (atak / obrona / HP / Inteligencja): Leśny Wojownik (poziom 120) 650 / 220 / 6 000 / 450; Strażnik Lasu (poziom 500) 2 000 / 30 000 / 100 000 / 10 000; Strażnik kwatery (poziom 100) 25 000 / 30 000 / 1 000 000 / 50 000.

| Boss | S gracza | Przed zmianą statystyk: gracz bije / uderzeń; boss bije / uderzeń | Teraz: gracz bije / uderzeń; boss bije / uderzeń | Wzór z listy: gracz bije / uderzeń; boss bije / uderzeń |
|---|---|---|---|---|
| Leśny Wojownik | 1 000 | 390 / 16; 600 / 1 | 140 / 43; 400 / 4 | 133 / 46; 367 / 5 |
| Leśny Wojownik | 10 000 | 4 890 / 2; 150 / 9 | 2 390 / 3; 65 / 197 | 2 298 / 3; 75 / 172 |
| Strażnik Lasu | 10 000 | 500 / 200; 1 500 / 1 | 250 / 400; 200 / 64 | 192 / 520; 571 / 23 |
| Strażnik Lasu | 100 000 | 35 000 / 3; 200 / 52 | 10 000 / 10; 200 / 627 | 11 364 / 9; 77 / 1 629 |
| Strażnik kwatery | 10 000 | 500 / 2 000; 24 500 / 1 | 250 / 4 000; 22 500 / 1 | 192 / 5 200; 20 833 / 1 |
| Strażnik kwatery | 100 000 | 35 000 / 29; 20 000 / 1 | 10 000 / 100; 2 500 / 51 | 11 364 / 88; 8 333 / 16 |

Wniosek: bossowie z wysoką obroną (Strażnik Lasu, Strażnik kwatery) są dla słabszych graczy nadal nie do ruszenia (obrona boss > dwukrotność ataku gracza daje podłogę 10%), a dla silnych graczy (S = 100 000) stali się łatwiejsi, bo gracz ma 12 razy więcej HP. Boss z wysokim atakiem bije słabszych w jedno uderzenie jak dawniej. Bossowie mają sztywne liczby, więc trzeba je przestrawić ręcznie w Studiu, jeśli właściciel chce zachować dawną trudność.

Redukcja Inteligencji w PvM: moby mają Inteligencję 0, więc nie redukują technik. Bossowie z Inteligencją większą od gracza (Strażnik kwatery 50 000 kontra gracz 10 000) obcinają techniki o maksimum, czyli 50%.

## 6. PvP: dwóch graczy o równych statystykach

Liczby uderzeń potrzebnych do zabicia drugiego. Limit pojedynku w grze to 21 rund.

| S | Przed zmianą statystyk: uderzenie, uderzeń; technika, technik | Teraz: uderzenie, uderzeń; technika, technik | Wzór z listy (nowe statystyki): uderzenie, uderzeń; technika, technik |
|---|---|---|---|
| 100 | 45, 7; 50, 7 | 2,5, 170; 170, 3 | 8,3, 51; 166, 3 |
| 1 000 | 450, 1; 50, 8 | 25, 62; 1 250, 2 | 83, 19; 1 207, 2 |
| 10 000 | 4 500, 1; 50, 26 | 250, 52; 12 050, 2 | 833, 16; 11 624, 2 |
| 100 000 | 45 000, 1; 105, 99 | 2 500, 51; 120 050, 2 | 8 333, 16; 115 790, 2 |

To jest najważniejsze ustalenie raportu:
1. Przy nowych statystykach i obecnym wzorze obrony zwykłe uderzenia w PvP trafiają w podłogę 10% (obrona 0,5 × S = dokładnie 2 × atak 0,25 × S). Potrzeba 50 do 170 uderzeń przy limicie 21 rund, więc pojedynki bez technik kończą się remisem.
2. Techniki ignorują 80% obrony, a atak techniki to 1,25 × KI (zwykły atak to 0,25 × Siła). Dwie techniki zabijają przeciwnika o takich samych statystykach (cooldown techniki to 13 rund). PvP zamienia się więc w wyścig, kto pierwszy użyje technik, a zwykłe uderzenia i obrona przestają mieć znaczenie.
3. Redukcja z Inteligencji (maks. 50%) to jedyna obrona przed techniką. Przy równej Inteligencji wynosi 0, więc wystarczą 2 techniki. Nawet z limitem 80% (bonusy zewnętrzne) pojedyncza technika zabiera jeszcze około 20% HP przeciwnika o równych statystykach.
4. Wzór z listy poprawia sytuację zwykłych uderzeń (16 do 51 uderzeń zamiast 51 do 170), ale sam nie rozwiązuje problemu technik.

## 7. Rekomendacja

1. Wzór obrony z listy (K ÷ (K + Obrona)) jest lepszy niż obecny przy nowych statystykach, bo usuwa podłogę 10%: obrona zawsze coś daje, a duży atak i duża obrona dalej się liczą. Obecny wzór przy nowych liczbach nasyca się natychmiast. Zalecam go wprowadzić, ale dopiero razem z poniższymi poprawkami, inaczej gra się rozjedzie w drugą stronę.
2. Przestawić moby i bossów pod nowe wzory gracza: reguła `world_mob_stats` na atak 0,25 × Siła i obrona 0,5 × Wytrzymałość (żeby moby liczyły się tak samo jak gracz), oraz przeliczyć sztywne statystyki bossów (szczególnie HP i obronę Strażnika Lasu i kwatery) w Studiu.
3. Przy zmianie obrony przemyśleć atak technik: współczynnik KI 1,25 daje technikom około 5-krotnie większe obrażenia niż zwykłym uderzeniom przy równych statystykach, w PvP kończy to walkę po 2 trafieniach. Warto wydłużyć cooldown technik w PvP albo zmniejszyć współczynnik (np. 0,5).
4. Długość walk PvP: przy wzorze z listy HP 1,25 × Wytrzymałość przy równych statystykach daje około 16 uderzeń, czyli mieści się w 21 rundach. Przed wdrożeniem warto sprawdzić pojedynki na kopii bazy.
5. Do czasu decyzji: obrona zostaje bez zmian, a właściciel może zdecydować, czy wycofać zadanie 2 (atak 0,25 / obrona 0,5) do czasu przestrojenia mobów, bo w PvM statystyki gracza są teraz zdecydowanie za mocne wobec reguł mobów.

## 8. Trening (zadanie 3) w liczbach

Wartość bazowa = 5 × poziom + 50 za każde pełne 25 poziomów. Dłuższy trening = baza × godziny^1,2 (zaokrąglone w górę). Premie z butów PvP dolicza się po zaokrągleniu, jak wcześniej.

| Poziom | 1 h przed → po | 2 h | 6 h | 12 h |
|---|---|---|---|---|
| 10 | 50 → 50 | 150 → 115 | 350 → 430 | 650 → 987 |
| 50 | 250 → 350 | 750 → 805 | 1 750 → 3 006 | 3 250 → 6 904 |
| 100 | 600 → 700 | 1 800 → 1 609 | 4 200 → 6 011 | 7 800 → 13 808 |
| 200 | 1 200 → 1 400 | 3 600 → 3 217 | 8 400 → 12 021 | 15 600 → 27 616 |

Krótkie treningi (2 h i 3 h) wychodzą nieco gorzej niż dawniej (do 11%), a 4 h i dłuższe lepiej. Trening 6 h daje o 23-72% więcej niż dawniej, a 12 h (po podniesieniu limitu przez bonus) o 52-112% więcej niż dawny 12 h.
