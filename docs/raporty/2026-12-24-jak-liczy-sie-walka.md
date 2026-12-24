# Jak liczy się walka (stan po [46b], 2026-12-24)

Raport opisuje to, co gra **liczy teraz**, razem z pakietem balansu z [46b]: malejącymi redukcjami, limitem obrażeń w turze i utratą życia od 11. rundy.
Numery linii w odsyłaczach `plik:linia` pochodzą sprzed [46b] i mogą być przesunięte o kilkanaście linii.
Ścieżki `plik:linia` są względem `engine-v3/`.

## Najważniejsze w skrócie

- Są **dwa silniki walki**. Turowy (PvP, arena, turnieje, pojedynki na mapie, wojny gildii, walki fabularne) i mapowy (moby, bossowie, World Bossy, Światowe World Bossy, obie Wieże); boss kwatery gildii liczy się turowo. Mają wspólny wzór na jedno trafienie, ale nie wszystko działa w obu.
- Pancerz może zabrać najwyżej 90% ciosu. **Redukcje, przebicie pancerza i ogłuszenie działają malejąco:** najpierw suma ze wszystkich źródeł, a działa `suma / (suma + 100)`, więc nigdy 100% (punkt 1.0).
- **W walkach turowych jedna tura nigdy nie zabiera 25% życia**, a od 11. rundy obie strony tracą naraz 2%, 4%, 8%… życia, więc walka kończy się najpóźniej w 16. rundzie.
- Postacie z samych treningów trafiają się w PvP za ok. 10% ataku (ok. 2% życia na turę), a jedna technika zabiera ok. 20% życia. W walkach turowych o wyniku długiej walki decyduje to, komu zostało więcej życia.
- **Obrażenia % z gildii** wzmacniają tylko zwykłe ciosy w walkach turowych. Na techniki i na mapie nie działają.
- Kilka bonusów i efektów działa tylko w jednym z silników. Lista jest w punkcie 2.5.

## 1. Kolejność liczenia jednego ciosu

### 1.0. Malejące redukcje (oba silniki)

`działa = 100 × suma / (suma + K)`, K = 100, zmienne w kreatorze (reguły „hit”, `reductionCurveK`). Suma 50 daje 33%, 100 daje 50%, 300 daje 75% (`src/domain/combat.ts`).

| Co idzie przez krzywą | Gdzie |
|---|---|
| redukcje statystyk wroga (każda z pięciu osobno, „statystyki przeciwnika” doliczane do każdej), wartości ataku wroga, obrażeń od mobów i od bossów | przy wczytaniu postaci (`src/battle/player-snapshot.mjs`, `curveReductions`) |
| redukcje od rasy, od obrażeń i od broni (razem), redukcja technik (z redukcją ataku technik), dodatkowa redukcja technik, redukcja krytyków | w trafieniu (`src/domain/hit.ts`) |
| przebicie pancerza ze sprzętu oraz z technik i form | `combat.ts`, `turn.ts`, `world-attacks.ts` |
| szansa na ogłuszenie (ze sprzętu, umiejętności, techniki) | `turn.ts`, `world-attacks.ts` |
| obniżenie HP i obrony wroga na start walki (PvP) | `src/domain/duel.ts` |

**Bez krzywej zostały:** wszystkie uniki (z szybkości, technik, form, anielski, zręczność), redukcja z inteligencji i przebicie KI, redukcje i tarcze z technik i form, umiejętność „obrona”, redukcja szansy na krytyk, „redukcja przebicia”, odporności na ogłuszenie i krwawienie, zniszczenie, zamrożenie, odbieranie HP/KI na start, osłabienie cukierkiem. Tak liczył zaakceptowany pakiet; [46] wymienia też unik, ale pakiet go nie objął.

### 1.1. Zanim padnie cios (tura w walce turowej)

1. Kto pierwszy: szybsza postać, przy remisie atakujący (`src/domain/duel.ts:57`). Walka ma najwyżej 21 rund. Od 11. rundy przed ruchami obie strony tracą 2%, 4%, 8%, 16%, 32%, 64% maks. HP (tarcze i powrót do życia tego nie zatrzymują); gdy życie kończy się obu, wygrywa ten, komu zostało go więcej, a przy równym rzut monetą (`src/domain/duel.ts`). Gracz widzi to w przebiegu walki jako „Utrata życia (długa walka)”. Remis zostaje tylko, gdy kreator ustawi limit 10 rund lub mniej.
2. Na początku tury: krwawienie, koszt KI formy, regeneracja, wygaszanie tarcz i efektów, oddanie skumulowanych obrażeń (`src/domain/turn.ts:199-210`, `:131-153`). Ogłuszona postać traci turę (`:212`).
3. Ruch z układu: zbieranie energii, przemiana, umiejętność albo technika. Technika wymaga KI i minionego odnowienia (`:218-249`, `src/domain/techniques.ts:10`). Technika z ładowaniem strzela dopiero po N turach, a w turze startu postać bije zwykle (`turn.ts:246-248`).

### 1.2. Siła ciosu (atak)

- Zwykły cios: atak postaci (z Wchłonięciem). Technika: `(baza z poziomu + stały atak techniki + KI × 1,25) × (1 + % wartości techniki) × (1 + % obrażeń technik)` (`src/domain/techniques.ts:29`, współczynnik z reguł `techniques`; Działo KI ma 0,5, `techniques.ts:14-17`). Po Zbieraniu energii technika ma jeszcze × (1 + zebrany bonus %) (`src/domain/turn.ts:251`, `:270`; mapa: `src/domain/world-attacks.ts:54`).
- Potem mnożone po kolei: premia formy (`damagePct` przemiany w walce), premia rosnąca, osłabienie cukierkiem, wzmocnienie formy, dobicie (technika i forma mnożą się osobno), premia techniki, Boska KI (`turn.ts:270-272`).
- Przebicie obrony z techniki i z formy **nie dodaje się**, liczy się większe (`turn.ts:273`).

### 1.3. Unik, blokady i trafienie

Kolejność w walce turowej:

Technika „nie do uniknięcia” omija **wszystkie uniki**: z kroków 1, 3 i 4 (nie omija blokady z kroku 2).

1. Tylko PvP: „zręczność” to **szansa** losowana na start walki; jeśli wejdzie, co 5. przychodzący atak chybia (`src/domain/duel.ts:42`, `turn.ts:282`). Potem „anielski unik”: szansa na ochronę do końca następnej rundy (`turn.ts:283-284`).
2. Blokada nieboskich ataków (Perfect SSB) (`turn.ts:286`, `:183`).
3. **Unik z technik i form** (nie z szybkości): większy z uniku techniki i uniku formy (`turn.ts:287`). Seria losuje go osobno dla każdego ciosu; salwa Działa KI i pojedynczy cios raz (`:289-297`).
4. **Unik z szybkości** (osobny rzut, już we wzorze trafienia, `src/domain/hit.ts:20`). Zależy od tego, o ile obrońca jest szybszy: 0% szybszy → 0, 100% → 50, 200% → 75, 300% → 80, 400% → 85, 500% i więcej → 90; między progami liniowo (`src/domain/combat.ts:3`, `:13-19`).

Oba uniki są niezależne: 90% z formy i 50% z szybkości dają razem 95%.

### 1.4. Obrażenia trafienia (wspólny wzór obu silników, `src/domain/hit.ts:20-33`)

1. PvP, pierwsze trafienie w obrońcę z bonusem: szansa na atak × 0,75 (`hit.ts:21`).
2. PvP „krytyczny atak”: szansa, że wszystkie redukcje procentowe z kroków 5 i 7 znikają (`hit.ts:22`).
3. **Pancerz skuteczny** = obrona × (technika ? 20% : 100%) × (1 − przebicie z ekwipunku po krzywej) (`combat.ts:23-25`). Wcześniej obrona jest już zmniejszona o przebicie z techniki/formy, a w serii podzielona przez liczbę ciosów (`turn.ts:302`; salwa Działa KI: każdy pocisk przeciw całej obronie).
4. **Po pancerzu** = atak × max(10%, 1 − pancerz / (2 × atak)) (`combat.ts:26-29`). Czyli minimum to 10% ataku.
5. Mnożniki, każdy osobno (`hit.ts:24-27`):
   - × (1 + średnie obrażenia %),
   - × (1 − redukcja z inteligencji − dodatkowa redukcja technik), razem najwyżej 80% (`hit.ts:13`, `:25`); sama inteligencja najwyżej 50%: 1 punkt za każdy 1%, o który obrońca jest inteligentniejszy (`techniques.ts:34-38`),
   - × (1 + obrażenia przeciw rasie %),
   - × (1 − redukcje od rasy, od obrażeń i od broni, **zsumowane**, `src/battle/duel-participants.mjs:24`),
   - × (1 − redukcja obrażeń technik, tylko technika).
6. **Krytyk**: losowany z szansy (100% i więcej = zawsze). Mnożnik = (120% dla zwykłego, 200% dla techniki + bonus obrażeń krytycznych) / 100 (`combat.ts:20-22`), albo większy mnożnik z techniki (`hit.ts:30`). Krytyk mnożony przez (1 − redukcja obrażeń krytycznych) (`hit.ts:31`).
7. × (1 − redukcja z umiejętności „obrona”) (`hit.ts:31`).

Osobnego „minimum 1 punkt” nie ma. Mnożniki z kroków 5–7 mogą zejść poniżej 10% i do zera.

### 1.5. Po trafieniu: tarcze i limity (`src/domain/turn.ts:109-123`)

1. Obrażenia × (1 − redukcja z techniki) × (1 − redukcja formy) × (1 + „większe obrażenia otrzymywane” formy).
2. Na mapie: nie mniej niż minimum procentowe maks. HP (moby 1%, bossowie 3%), jeśli cios nie został uniknięty (`src/domain/world-attacks.ts:154`, `src/battle/enemy-stats.mjs:44`). Turowo takiego minimum nie ma.
3. Najpierw tarcza z techniki, potem tarcza z formy (to minimum też mogą pochłonąć).
4. **Tylko walki turowe: limit tury.** Wszystkie obrażenia S, które postać przyjmie w jednej turze, działają jak `S × L / (S + L)`, L = 25% maks. HP. Tura nigdy nie zabiera całego L.
5. Nie więcej niż zostało HP. Raz na walkę „powrót do życia”, jeśli forma go daje.

W walce turowej postać po „zniszczeniu” (bonus PvP) zadaje 90% (`turn.ts:305`).

### 1.6. Po ciosach: kradzież życia, ogłuszenie, krwawienie

- Kradzież życia = % zadanych obrażeń, do maks. HP (`turn.ts:165`). Technika i forma liczą się osobno (obie, `turn.ts:319-322`).
- Wyssanie KI, ogłuszenie (szansa × (1 − odporność), `hit.ts:35-39`), krwawienie z techniki: % zadanych obrażeń na turę, słabsze nie nadpisuje mocniejszego (`turn.ts:166-176`).
- Krwawienie ze sprzętu w PvP: 10% obrażeń ciosu przez 3 tury (`turn.ts:4`, `:314-315`). Na mapie: 1% obecnego HP moba co sekundę, 10 razy (`src/domain/world-effects.ts:30-37`). Ogłuszenie na mapie trwa 3 sekundy.
- Regeneracja z technik i form: % maks. HP/KI na początku tury (`turn.ts:133-135`). Na mapie dodatkowo co 5 s, gdzie m = 1 + (poziom / 100 w dół): HP = (m + punkty z gildii) × (1 + regeneracja HP %), KI = m × 0,5 × (1 + regeneracja KI %), bez gildii (`world-effects.ts:10-15`). Fasolki: czerwona 10% HP (kwatera gildii może dodać), niebieska 100% KI, zielona dodaje +100% szybkości ataku.

### 1.7. Czego nie ma w silniku mapowym

Nie ma układu 21 ruchów, umiejętności bojowych (ogłuszenie, obrona, uderzenie KI, krwawe) ani efektów czysto PvP (w tym zręczności i anielskiego uniku). Uniki z szybkości, technik i form działają (`world-attacks.ts:144`). Postać bije zwykle, a gdy technika jest włączona, minął jej czas odnowienia i starcza KI, strzela nią; technika ze zbieraniem najpierw zbiera energię (`world-attacks.ts:29-47`). Tempo: odstęp = max(1,5 s, 3 s − szybkość × 0,01 s); u postaci dzielony przez (1 + szybkość ataku %) (`src/domain/world-clock.ts:12-19`). Moby osiągają minimum 1,5 s od szybkości 150 000, bossowie (baza 2 s) od 50 000; postać z bonusem szybkości ataku albo po zielonej fasolce bije częściej niż co 1,5 s.

**Podział na grupę:** na mapie i w automatycznej Wieży zwykły cios na każdego moba jest dzielony przez liczbę żywych na początku tury (nie mniej niż 1); technika bije każdego w pełni (Działo KI tylko jednego). Mapy startowe i tryb ręczny Wieży nie dzielą (`world-attacks.ts:62`, `:75`, `:99`; `src/battle/world-adapters.mjs:49`).

## 2. Źródła bonusów

Zasada: wartości **tego samego klucza z różnych przedmiotów zawsze się dodają** (`src/domain/equipment-bonuses.ts:14-17`). Mnożą się dopiero różne „piętra” wzorów poniżej.

### 2.1. Pięć statystyk (`src/battle/player-snapshot.mjs:118-153`)

1. Statystyki z treningu + bonusy z questów + Zenkai Power z Wieży Mocy (dodawane, `:118-123`).
2. + punkty siły/szybkości/wytrzymałości/inteligencji z przedmiotów; KI jako statystykę dają tylko tytuły, medale i seria (`:131`).
3. × (1 + (wszystkie staty % + % tej statystyki + mityczne KI %)/100) — te procenty się dodają (`equipment-bonuses.ts:22-24`).
4. × (1 + Duch %), 1% za poziom, najwyżej 5.
5. + „wszystkie staty” z przedmiotów (punkty) + umiejętność medytacja + gildia (punkty).
6. × (1 + staty % gildii). Kroki 3–6: `src/domain/attributes.ts:11`, wywołanie `player-snapshot.mjs:139`.
7. Kula Energii KI: jej atrybut × 1,2 (`:140`, `src/inventory/ki-orb.mjs:6`).
8. Tylko PvM (mapa, Wieża, fabuła): przemiana × mnożnik formy (Kaioken 5, zwykłe formy 8–35; formy z pulą bonusów mają mnożnik z puli, co najmniej 1) × (1 + premie formy %) (`:143-153`). W walkach gildyjnych nie.

### 2.2. Atak, obrona, HP, KI

- **Atak** = siła × 0,25 × (1 + (atak % ze sprzętu i statów + w PvM „atak PvM %” + Duch 0,5% za poziom)/100), w górę do całości, **plus** stałe: atak z przedmiotów, tytułów, umiejętności i gildii (`attributes.ts:15-20` PvM z losowym rozrzutem min–max, `:32-34` PvP stała wartość).
- **Obrona** = (wytrzymałość × 0,5 + umiejętność + sprzęt + quest) × (1 + obrona % sprzętu) × (1 + obrona % gildii) (`attributes.ts:21-23`).
- **HP** = (300 + wytrzymałość × 1,25 + płaskie) × (1 + HP % sprzętu) × (1 + HP % gildii) + płaskie HP gildii; **KI** analogicznie od 500 + KI × 0,75 (`attributes.ts:24-30`, `player-snapshot.mjs:158-161`).

### 2.3. Skąd biorą się klucze bonusów

| Źródło | Jak działa | Gdzie |
|---|---|---|
| Przedmioty | baza × jakość (1 / 1,1 / 1,25 / 1,5 / 2, mityczna najwyższa 2,5), ulepszenie, dziedziczenie z przekuć | `player-snapshot.mjs:73-78`, `src/domain/item-scaling.ts:56-80` |
| Zwoje (4 bonusy + 3 z Zagubionego Zwoju) | zwykłe klucze, dodają się | `player-snapshot.mjs:78` |
| Znaki na sprzęcie | % wg poziomu znaku, pęknięte nie działają | `src/inventory/marks.mjs:16-18` |
| Kula Energii KI (koło) | suma bonusów energii, w PvM i PvP | `src/inventory/ki-energy.mjs:76-86` |
| Sety | od 2 elementów w zestawie **PvP**; każdy element dokłada swój bonus tam, gdzie ustawił kreator | `src/client/item-sets.mjs:29-35` |
| Tytuły, medale, seria dni | jak dodatkowy przedmiot, w obu zestawach; seria: 7 dni +10% na bossy i +1% ataku, 14 dni +1% obrony | `player-snapshot.mjs:56-69`, `src/character/streak.mjs:24-25` |
| Umiejętności pasywne | stałe punkty staty, ataku, HP, obrony, krytyków | `src/battle/passive-skills.mjs:11-26` |
| Gildia | staty, atak, HP, KI (punkty i %), obrona %, poziom mobów; obrażenia % tylko na zwykłe ciosy w walce turowej | `src/character/guild-bonuses.mjs:3-23` |
| Zestaw PvP w walkach PvM | tylko 5 bonusów pozabojowych (trening, ulepszanie, regeneracja) | `player-snapshot.mjs:90`, `:133-137` |
| Redukcje statystyk wroga („enemy…”) | osłabiają przeciwnika: w PvP siłę, szybkość, wytrzymałość, inteligencję, KI i atak; na mapie też pancerz i tempo | `duel-participants.mjs:15-16`, `:29`; `src/battle/world-hit-input.mjs:12-18` |
| Przeciw krytykom i przebiciu wroga | „redukcja przebicia obrony” (`armorBoostPct`) odejmuje punkty od przebicia wroga; „redukcja szansy na krytyk” i „…na krytyk techniki” odejmują od szansy wroga; „redukcja krytycznych techniki” tylko PvP | `duel-participants.mjs:21-23`, `world-hit-input.mjs:28` |
| Przeciw mobom i bossom | redukcja obrażeń od mobów / od bossów mnoży już policzony cios (tylko silnik mapowy); „obrażenia w bossów” zwiększa cios postaci (tylko mapa) | `src/domain/world-attacks.ts:98`, `:149-151` |
| Przebicie KI | tylko PvP: odejmuje punkty od redukcji z inteligencji obrońcy | `src/domain/turn.ts:302` |
| Rasa | decyduje o technikach i formach; w walce liczą się bonusy „przeciw rasie” i „redukcja od rasy”. Własnego mnożnika rasy w kodzie walki nie znalazłem | `duel-participants.mjs:20-24` |

Krytyki, przebicie, ogłuszenie, krwawienie i redukcje: suma ze statystyk postaci, przedmiotów i umiejętności (`equipment-bonuses.ts:25-28`). Limity: przebicie 100%, szansa 100%, redukcja krytyka 100%. Pula bonusów form finalnych dokłada obrażenia krytyczne i poziom mobów (`player-snapshot.mjs:145-152`, `:168`).

### 2.4. Przemiany, formy finalne, techniki

- **W PvM** włączona przemiana: mnożnik statystyk + efekty PvM przez cały czas (`player-snapshot.mjs:153`, `world-player.mjs:9-15`). Jej `+% obrażeń` i koszt HP nie są używane. **Wyjątek: ręczna Wysoka Wieża**, gdzie gracz może dodatkowo włączyć formę jako ruch: płaci KI i % HP i dostaje `+% obrażeń` na N tur (`src/battle/manual-high-tower.mjs:101-117`, `src/battle/manual-tower-session.mjs:24-36`).
- **W PvP** przemiana to ruch w układzie: koszt KI i % HP, przez N tur `+% obrażeń` i efekty (premie % do statystyk, większe HP, tarcza itd.). **Mnożnik statystyk formy (×8–×35) w PvP nie działa** (`src/battle/duel-techniques.mjs:18-22`, `turn.ts:225-237`). Kolejne użycie mnoży koszt i premię przez „odbicie” (`turn.ts:227-228`).
- Premie % formy liczą się od statystyk bazowych; siła to atak, wytrzymałość to obrona (`turn.ts:50-53`, `:260-261`).
- Technika: poziom 1–5 zmienia bazę, koszt KI, odnowienie i efekty (tabela w punkcie 4). Bonus sprzętu „bazowy atak technik %” mnoży bazę, a w Boskiej technice dodatkowo Boska KI (`duel-participants.mjs:16-19`). Tak jest w walce turowej; dla mapy osobnej ścieżki tych dwóch mnożników nie sprawdziłem liczbowo.

### 2.5. Co jest w treści gry, a nie działa (albo działa tylko gdzieś)

| Rzecz | Stan |
|---|---|
| Szansa na połączenie przedmiotu, na osadzenie runy, na ukończenie przygody | oznaczone w grze „jeszcze nie działa” (`src/client/bonus-labels.mjs:40`, `:73`) |
| **Obrażenia % z gildii** | **tylko zwykłe ciosy w walce turowej**. Na techniki nie działają nigdzie, na mapie i w Wieżach w ogóle (`duel-participants.mjs:23`, `world-hit-input.mjs:27`) |
| „Obrażenia przeciw wszystkim rasom” | tylko walka turowa; mapa bierze tylko obrażenia przeciw konkretnej rasie (`duel-participants.mjs:24`, `world-hit-input.mjs:27`) |
| Redukcja obrażeń od broni, dodatkowa redukcja technik, redukcja krytycznych techniki | tylko walka turowa (`duel-participants.mjs:23-25`, `world-hit-input.mjs:28`) |
| Redukcja szansy na krytyk techniki, odporność na ogłuszenie i na krwawienie | tylko walka turowa (na mapie przeciwnicy nie ogłuszają i nie krwawią; technika bossa Wieży używa zwykłej redukcji szansy) |
| Redukcja obrażeń od mobów i bossów, „obrażenia w bossów”, szybkość ataku | tylko silnik mapowy (w tym: nie działają na bossa kwatery gildii) |
| Seria 7 dni: +10% na bossy | tylko silnik mapowy |
| Bonusy PvP: zamrożenie, podwojenia, anielski unik, zniszczenie, podwójny atak, przebicie KI, „krytyczny atak/obrona”, odbieranie HP/KI na starcie i podobne | tylko walka turowa PvP (`duel-participants.mjs:31`) |
| Redukcja wartości ataku technik wroga | tylko walka turowa; technika bossa Wieży Mocy bierze tylko zwykłą redukcję technik (`duel-participants.mjs:26`, `src/battle/power-tower.mjs:43`) |
| Efekty form „tylko PvP”: koszt KI na turę, premia rosnąca, oddanie obrażeń | walka turowa i ręczna Wysoka Wieża (`src/battle/manual-high-tower.mjs:47-58`); na mapie pomijane |
| Blokada przemian, blokada nieboskich ataków | tylko walka turowa (`src/client/technique-effects.mjs:49-51`) |
| Cukierek, seria ciosów, kumulacja | kod istnieje, żadna technika ani forma w eksporcie treści ich nie ma |
| Zenkai Boost | nie działa w trakcie walki: to szansa na przyrost statystyk po wygranym pojedynku na mapie **w czasie wojny gildii** (`src/battle/pvp-map.mjs:71-80`) |

## 3. Różnice między trybami

| Tryb | Silnik i statystyki przeciwnika | Szczególne zasady |
|---|---|---|
| PvP na mapie, arena, turniej | turowy, obie postacie z zestawu PvP | 21 rund; limit tury i utrata życia od 11. rundy; bonusy PvP; przemiany jako ruchy (`src/battle/duel-service.mjs:21-23`) |
| Wojny gildii o planety | turowy, strona = **suma** statystyk, ataku, obrony, HP członków; bonusy i układ lidera | `src/battle/guild-squad.mjs:19-33` |
| Fabuła | turowy w trybie PvM | przemiana mnoży statystyki, efekty formy stałe |
| Boss kwatery gildii | turowy w trybie PvM; strona gildii = suma statystyk, ataku, obrony i HP wszystkich członków (bonusy i układ lidera), przeciw bossowi o statystykach „baza × liczba członków” (`src/character/guild-hq.mjs:105-112`, `src/character/guild-hq-rules.mjs:32`) | bez przemian; atak bierze dolną granicę rozrzutu (`duel-participants.mjs:29`); raz dziennie |
| Moby na mapie | mapowy; mob = 50% postaci wzorcowej z jego poziomu, HP = 3 jej zwykłe trafienia (`src/domain/world-mob.ts:19-23`) | dzielenie ciosu na grupę; minimum trafienia 1% HP; mapy Laguna i Wyspa po staremu (`enemy-stats.mjs:33-43`) |
| Bossowie na mapie | 100% wzorcowej, HP z kreatora (`world-mob.ts:25-28`) | minimum 3% HP; bonus „obrażenia w bossów” mnoży zwykłe i techniki (`world-attacks.ts:98`); redukcje od potworów i bossów razem zostawiają co najmniej 50% obrażeń (`:149-151`); niektórzy leczą się; niektórzy po spadku do połowy HP zadają jeden dodatkowy, mocniejszy cios (`src/domain/world-battle.ts:39`, `:76-83`) |
| World Boss (na mapie) | kopia atakującej postaci × 1,5 (ustawienie 50%); bije tylko zwykłymi atakami, w tempie postaci (`src/battle/world-boss.mjs:115-130`) | nie da się go ogłuszyć, zamienić w cukierka ani wchłonąć (`world-attacks.ts:58`) |
| Światowe World Bossy (wspólne dla graczy) | jedna runda co ustalony czas: każda postać zadaje jeden cios i dostaje jeden od bossa; statystyki i HP bossa z kreatora (`src/battle/group-boss.mjs:47-50`, `:77-109`) | silnik mapowy, liczone jako boss; bez ogłuszenia, cukierka, wchłonięcia i efektów ogłuszenia/krwawienia ze sprzętu; bez minimum trafienia i zielonej fasolki; łup wg udziału w obrażeniach. W treści z repozytorium nie ma żadnego |
| Wieża Mocy (automatyczna) | statystyki pięter z kreatora (`src/battle/power-tower.mjs:19-35`) | bossowie pięter leczą się i mają techniki: (atak + KI × współczynnik) × moc % (`:37-46`) |
| Wysoka Wieża (podziemie) | strażnicy wg wzoru mobów od poziomu 50 + piętro×5; tryb ręczny: od poziomu postaci, stary wzór (`src/battle/high-tower-dungeon.mjs:67-78`) | tryb ręczny nie dzieli ciosu na grupę, nie ma minimum trafienia i pozwala włączać formę z `+% obrażeń` i kosztem HP |

Na mapie przeciwnik nie losuje redukcji z inteligencji (moby nie mają inteligencji), a postać ma ją tylko przy technikach bossów Wieży.

## 4. Liczby

Limit tury i utrata życia dotyczą **wszystkich walk turowych** (PvP, fabuła, boss kwatery, wojny gildii); silnik mapowy nie ma żadnego z nich.

### 4.1. Założenia

- Liczone **prawdziwym kodem gry** (`resolveTurn` dla PvP, `heroWorldAttack` dla mapy) na treści z `tools/balance-content.json` (eksport po migracji 204) z ręcznie dołożonymi ustawieniami z migracji 212 (moby) i 213 (unik).
- **Postać wzorcowa**: statystyki startowe + jeden 6-godzinny trening na każdy poziom, po równo na pięć statystyk. Bez sprzętu, gildii, umiejętności i przemian (`src/battle/enemy-stats.mjs:17-22`).
- Techniki na poziomie 5, przed wzniesieniem. Liczby w tabelach są bez krytyka i bez uniku (unik przy równej szybkości to 0). Same postacie nie mają szansy na krytyk, ale **Galick Gun (30%) i Uderzenie Novy (25%) dają ją same**; ich krytyk to × 2, więc średnio wychodzi ok. 1,30 i 1,25 raza więcej niż w tabeli. Zbieranie energii i czas ładowania pominięte: liczba to jedno wystrzelenie. Dobicie nie jest doliczone.
- Poziomy 50–1000 dla technik to tylko rachunek; nie sprawdzałem, od którego poziomu technikę można zdobyć.
- „Obrona” = druga taka sama postać (PvP). „Mob” = mob tego samego poziomu.

### 4.2. Postać wzorcowa i zwykły atak

| Poziom | Statystyka (każda ok.) | Atak | Obrona | HP | KI | Cios w obronę (po limicie tury) | Tur do zabicia bez utraty życia | Cios w moba | HP moba | Ciosów w moba |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | 10 050 | 2 513 | 5 026 | 12 864 | 8 035 | 233 | 56 | 1 257 | 3 769 | 3 |
| 200 | 176 685 | 44 171 | 88 343 | 221 158 | 133 012 | 4 090 | 55 | 22 085 | 66 255 | 3 |
| 500 | 1 124 205 | 281 051 | 562 103 | 1 405 558 | 843 652 | 26 024 | 55 | 140 525 | 421 575 | 3 |
| 1000 | 4 523 405 | 1 130 851 | 2 261 703 | 5 654 558 | 3 393 052 | 104 709 | 55 | 565 425 | 1 696 275 | 3 |

Tylu tur walka nie trwa: bez technik kończy ją utrata życia w 15.–16. rundzie (przy równych postaciach rzut monetą).

**Mob bije postać wzorcową** za ok. 1% jej maks. HP (poziom 50: 129; poziom 200: 2 212), bo pancerz zostawia 10% ataku, a to mniej niż minimum procentowe. Potrzebuje ok. 100 trafień, a przy 50% uniku ok. 200 ataków.

**Boss poziomu postaci** (100%): cios postaci jak „w obronę”; boss bije za 3% HP, czyli ok. 34 trafienia. HP bossa ustawia kreator, więc liczby ciosów dla bossów nie liczyłem.

### 4.3. Przykład krok po kroku (poziom 200)

Zwykły atak 44 171 w postać z obroną 88 343:
1. Pancerz = 88 343 (brak przebicia).
2. 1 − 88 343 / (2 × 44 171) = 0, więc działa minimum 10%: **4 417**.
3. Limit tury (tylko walki turowe): L = 55 290, więc wchodzi 4 417 × 55 290 / 59 707 = **4 090**.

Ten sam atak w moba (obrona 44 172): 1 − 44 172 / 88 342 = 0,5 → **22 085**; HP moba 66 255 → 3 ciosy.

Big Bang (baza 1 950, KI postaci 176 682) w moba:
1. Atak techniki = 1 950 + 176 682 × 1,25 = 222 803.
2. Pancerz = 44 172 × 20% = 8 834.
3. 222 803 − 8 834 / 2 = **218 385** → mob pada od jednego strzału (3,3 raza więcej niż ma HP).

Big Bang w postać: pancerz 17 669 → 213 968, a po limicie tury **43 939** z 221 158 HP (20%). Na mapie limitu nie ma.

### 4.4. Techniki (obrażenia w obronę / w moba)

Liczby przed limitem tury: w walce turowej w postać wejdzie z nich `S × L / (S + L)`.

Gwiazdka przy koszcie: więcej KI, niż postać wzorcowa poziomu 50 ma w ogóle (8 035).

| Technika | Rasa | Baza / KI poz. 5 | Dodatki | poz. 50 (obrona / mob) | poz. 200 (obrona / mob) | poz. 500 (obrona / mob) | poz. 1000 (obrona / mob) |
|---|---|---|---|---|---|---|---|
| Atak Zagłady Ludzkości | Majin | 1500 / 10 000* | 8 poc. | 13 556 / 13 807 | 213 518 / 217 935 | 1 350 542 / 1 378 647 | 5 429 582 / 5 542 667 |
| Big Bang Attack | Saiyanin | 1950 / 7500 | ogłuszenie | 14 006 / 14 257 | 213 968 / 218 385 | 1 350 992 / 1 379 097 | 5 430 032 / 5 543 117 |
| Cukierkowy Laser Przemiany | Majin | 750 / 15 000* | ogłuszenie | 12 806 / 13 057 | 212 768 / 217 185 | 1 349 792 / 1 377 897 | 5 428 832 / 5 541 917 |
| Death Ball | Demon Mrozu | 2700 / 12 500* | krwawienie, ładowanie | 14 756 / 15 007 | 214 718 / 219 135 | 1 351 742 / 1 379 847 | 5 430 782 / 5 543 867 |
| Działo KI | Demon Mrozu | 1500 / 5000 | 7 poc. | 30 515 / 32 274 | 406 863 / 437 783 | 2 546 852 / 2 743 588 | 10 223 998 / 11 015 594 |
| Eksplozja KI | Majin | 2850 / 10 000* | koszt HP, tarcza | 14 906 / 15 157 | 214 868 / 219 285 | 1 351 892 / 1 379 997 | 5 430 932 / 5 544 017 |
| Fala uderzeniowa | każda | 500 / 100 | – | 12 556 / 12 807 | 212 518 / 216 935 | 1 349 542 / 1 377 647 | 5 428 582 / 5 541 667 |
| Final Flash | Saiyanin | 2700 / 12 500* | ładowanie, przebicie | 14 923 / 15 091 | 217 663 / 220 608 | 1 370 479 / 1 389 216 | 5 506 172 / 5 581 562 |
| Galick Gun | Saiyanin | 1650 / 5000 | krytyk | 13 706 / 13 957 | 213 668 / 218 085 | 1 350 692 / 1 378 797 | 5 429 732 / 5 542 817 |
| Genki Dama | Saiyanin | 2250 / 5000 | zbieranie | 14 306 / 14 557 | 214 268 / 218 685 | 1 351 292 / 1 379 397 | 5 430 332 / 5 543 417 |
| Granat Światła | Nameczanin | 1800 / 6000 | ogłuszenie, regen. KI | 13 856 / 14 107 | 213 818 / 218 235 | 1 350 842 / 1 378 947 | 5 429 882 / 5 542 967 |
| Hakai | Saiyanin | 2400 / 15 000* | dobicie | 14 456 / 14 707 | 214 418 / 218 835 | 1 351 442 / 1 379 547 | 5 430 482 / 5 543 567 |
| KiKo | Ziemianin | 3000 / 5000 | koszt HP, przebicie | 15 172 / 15 366 | 217 056 / 220 454 | 1 365 014 / 1 386 633 | 5 483 275 / 5 570 264 |
| Masenko | Nameczanin | 1650 / 4500 | kradzież życia | 13 706 / 13 957 | 213 668 / 218 085 | 1 350 692 / 1 378 797 | 5 429 732 / 5 542 817 |
| Planet Burst | Demon Mrozu | 3300 / 20 000* | ładowanie, dobicie | 15 356 / 15 607 | 215 318 / 219 735 | 1 352 342 / 1 380 447 | 5 431 382 / 5 544 467 |
| Pochłanianie KI | Majin | 900 / 2500 | wyssanie KI | 12 956 / 13 207 | 212 918 / 217 335 | 1 349 942 / 1 378 047 | 5 428 982 / 5 542 067 |
| Regeneracja Nameczańska | Nameczanin | 0 / 10 000* | regen. HP | bez obrażeń | bez obrażeń | bez obrażeń | bez obrażeń |
| Rozproszone KI | Ziemianin | 1350 / 4500 | 7 poc. | 13 406 / 13 657 | 213 368 / 217 785 | 1 350 392 / 1 378 497 | 5 429 432 / 5 542 517 |
| Special Beam Cannon | Nameczanin | 3750 / 10 000* | ładowanie, przebicie | 16 013 / 16 161 | 219 406 / 222 004 | 1 375 937 / 1 392 470 | 5 524 961 / 5 591 482 |
| Solar Kamehameha | Ziemianin | 2100 / 7500 | ogłuszenie | 14 156 / 14 407 | 214 118 / 218 535 | 1 351 142 / 1 379 247 | 5 430 182 / 5 543 267 |
| Stardust Breaker | Saiyanin | 1500 / 6000 | 4 poc., premia serii | 18 979 / 19 330 | 298 925 / 305 109 | 1 890 759 / 1 930 106 | 7 601 415 / 7 759 734 |
| Sterowana Kula | Ziemianin | 1800 / 5500 | premia, bez uniku | 19 600 / 19 851 | 302 879 / 307 296 | 1 913 663 / 1 941 768 | 7 692 303 / 7 805 388 |
| Super Nova | Demon Mrozu | 3000 / 15 000* | przebicie | 15 200 / 15 379 | 217 542 / 220 697 | 1 368 102 / 1 388 177 | 5 495 702 / 5 576 477 |
| Telekinetyczny Uścisk | Demon Mrozu | 1050 / 7500 | ogłuszenie | 13 106 / 13 357 | 213 068 / 217 485 | 1 350 092 / 1 378 197 | 5 429 132 / 5 542 217 |
| Tnący Dysk | Ziemianin | 1500 / 4000 | krwawienie | 13 556 / 13 807 | 213 518 / 217 935 | 1 350 542 / 1 378 647 | 5 429 582 / 5 542 667 |
| Uderzenie Novy | Demon Mrozu | 1800 / 6000 | krytyk | 13 856 / 14 107 | 213 818 / 218 235 | 1 350 842 / 1 378 947 | 5 429 882 / 5 542 967 |
| Rozciągliwy Uścisk | Nameczanin | 1200 / 4000 | ogłuszenie, kradzież życia | 13 256 / 13 507 | 213 218 / 217 635 | 1 350 242 / 1 378 347 | 5 429 282 / 5 542 367 |
| Vaporize | Majin | 2100 / 7500 | kradzież życia | 14 156 / 14 407 | 214 118 / 218 535 | 1 351 142 / 1 379 247 | 5 430 182 / 5 543 267 |
| Wchłonięcie | Majin | 0 / 15 000* | wchłonięcie | bez obrażeń | bez obrażeń | bez obrażeń | bez obrażeń |
| Pięść Wilczego Kła | Ziemianin | 1650 / 3000 | 3 poc., unik | 13 706 / 13 957 | 213 668 / 218 085 | 1 350 692 / 1 378 797 | 5 429 732 / 5 542 817 |
| Wyssanie Życia | Nameczanin | 1350 / 7500 | kradzież życia | 13 406 / 13 657 | 213 368 / 217 785 | 1 350 392 / 1 378 497 | 5 429 432 / 5 542 517 |

Ile strzałów zabija drugą postać wzorcową: w walce turowej jedna technika zabiera ok. 20% życia (poziom 200), więc żadna nie zabija sama; długą walkę rozstrzyga utrata życia. Moba tego samego poziomu każda technika z obrażeniami zabija jednym strzałem (mapa nie ma limitu).

### 4.5. Postacie z pełnym wyposażeniem

Ich cios bywa wielokrotnie większy niż całe życie przeciwnika, więc w walce turowej decyduje limit tury: z pełnego życia nie da się zabić w mniej niż 5 turach. Liczby po [46b] drukuje `node tools/balance-bonuses.mjs` (po `npm run build`); są zgodne z wierszami „PAKIET” w [raporcie o balansie](2026-12-24-balans-po-nowym-uniku.md): 0% walk krótszych niż 5 rund, jednym ciosem i remisów na poziomach 100 i 500.

### 4.6. Czego nie policzono

- Średnich po wielu walkach z losowaniem (to jest w raportach `2026-12-23-balans-bonusow.md` i `2026-12-24-balans-po-nowym-uniku.md`).
- Bossów (HP z kreatora), World Bossa, pięter obu Wież.
- Wpływu przemian na liczby, technik poziomów 1–4 i po wzniesieniu.
- Treści zmienionej przez właściciela w kreatorze na serwerze: raport zakłada ustawienia z repozytorium.
