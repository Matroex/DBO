# Dziennik prac — Claude i ChatGPT

Wspólny plik dla obu asystentów pracujących nad tym repozytorium.

## Zasady

1. Przed rozpoczęciem pracy przeczytaj ostatnie wpisy w `dziennik/`, a w tym pliku szukaj tego, czego dotyczy zadanie.
2. **Ten plik jest zamkniętym archiwum.** Nowy wpis to osobny plik w `dziennik/` (wzór w `AGENTS.md`).
3. Nie poprawiaj ani nie usuwaj cudzych wpisów. Jeśli coś jest nieaktualne, napisz o tym w nowym wpisie.
4. Pisz po polsku i krótko. Nie wpisuj haseł, tokenów ani danych kont.

## 2026-12-24 — Claude — [57f] poprawki po review PR 62
- Gałąź: claude/57f-karty-stol-14774e
- Zrobione: własne ruchy się animują (po udanym ruchu stół rysuje się raz), rękę na telefonie można przewijać, drugi palec nie przejmuje przeciągania, przewinięcie ręki zostaje po zmianie stanu
- Sprawdzone: npm test (w tym nowy test/card-table.test.mjs); przeglądarka 1280×800 i 375×812
- Zostało / uwagi: gesty dotykiem na prawdziwym telefonie niesprawdzone

## 2026-12-24 — Claude — [57f] karty: interaktywny stół i animacje gry
- Gałąź i commit: claude/57f-karty-stol-14774e (commit „[57f] …”)
- Zrobione: wymiana kart startowych 0–5 (30 s, pilnuje serwer), zdarzenia partii jako dane bez ukrytych kart przeciwnika, stół z przeciąganiem i strzałką ataku (klikanie działa dalej), animacje (kliknięcie pomija, `prefers-reduced-motion` wyłącza), okno szukania z „Anuluj”, tło `pole-bitwy` z mechanizmu [57g] (`/engine-art/cards/pole-bitwy.webp`, bez pliku gradient), strefy w ramkach grafiki, a na telefonie w pionie środek grafiki pod polami bitwy
- Pliki: src/cards/game.mjs, public/card-table.mjs, nowe public/card-fx.mjs i public/card-table.css (style stołu wyjęte z cards.css); wygląd karty (.dbo-card) bez zmian
- Sprawdzone: npm test, testy bazy card-play, cards, card-decks (pojedynczo); przeglądarka: dwóch graczy, cała partia, przeciąganie do many, na pole i ataku, odświeżenie, 375×812 i 812×375
- Zostało / uwagi: dotyk na prawdziwym telefonie i tryb ograniczonego ruchu niesprawdzone; grafika pojawi się po zmergowaniu PR 60 i wgraniu `assets/cards` na serwer; PR 60 i PR 62 mają konflikty w cards.css, game.mjs, card-game.test.mjs i DZIENNIK.md (w tmp: zostawić obie strony, z cards.css usunąć blok stołu, w createGame dodać `holo:[]`); system kart nadal wyłączony

## 2026-12-24 — Claude — [51] ograniczenia Wieży Mocy
- Gałąź i commit: claude/51-wieza-mocy-limit-65f408 (commit „[51] …”)
- Zrobione: wspinaczka najwyżej 12 h (nowe pole `maxHours` 1–24 w zasadach wieży, zamiast limitu `world_clock`); trening, rozwój duchowy i łowienie równolegle ze wspinaczką w obie strony; pozostałe blokady walk bez zmian
- Pliki: migracja 217, blokady w world-repository, training-service, spirit-session, fishing; play.mjs
- Sprawdzone: npm test; testy bazy power-tower, guild-planets, fishing, spirit-settlement, training-hours; przeglądarka: trening w trakcie wspinaczki
- Zostało / uwagi: ruch po mapie w trakcie wspinaczki nadal zablokowany, więc łowić zacznie tylko postać stojąca już na łowisku; górny pasek pokazuje trening zamiast wspinaczki, gdy trwają oba; cień na planecie łowiącego znika po końcu wspinaczki

## 2026-12-24 — Claude — [57e] poprawki po przeglądzie PR 57
- Gałąź i commit: claude/57e-poprawki (commit „[57e] Poprawki…”)
- Zrobione: potwierdzenie niszczenia nadmiaru podaje liczbę niszczonych Holo; aria-label kafelka talii ma licznik i „niegotowa”; test talii ponad limit
- Sprawdzone: npm test, test bazy card-decks (bez oglądania w przeglądarce)

## 2026-12-24 — Claude — [57e] karty: album, talie, edytor i ramka ewolucji
- Gałąź i commit: claude/57e-karty-panele-90b9bb (commit „[57e] …”)
- Zrobione: album jako otwarta księga z całym katalogiem (telefon: jedna strona po 3 karty), „Kategoria”, niszczenie kopii ponad 4 (najpierw zwykłe), kafelki talii i limit 5, edytor z paskami talii i pytaniem przy „Anuluj”, tymczasowa ramka ewolucji
- Sprawdzone: npm test, testy bazy card-decks, cards, card-play; przeglądarka 1366×900 i 375×812 na osobnej bazie
- Zostało / uwagi: tło księgi i ramki czekają na grafiki [57d]; system kart nadal wyłączony

## 2026-12-24 — Claude — [57c] akceptacja sekcji B i C
- Gałąź i commit: claude/57c-karty-gra (commit „[57c] Cofanie bez dopisku…”)
- Zrobione: właściciel zaakceptował sekcje B i C; kod sprawdzony z nimi, jedyna poprawka: cofanie na rękę bez dopisku może wskazać też kartę, która je wywołała
- Sprawdzone: npm test, lokalna lista 289 kart
- Zostało / uwagi: przypisania ras i postaci (karty-postacie-rasy.md) mają nadal dopisek „do akceptacji”

## 2026-12-24 — Claude — [57c] odpowiedzi właściciela A1–A8
- Gałąź i commit: claude/57c-karty-gra (commit „[57c] Decyzje właściciela…”)
- Zrobione: „NG przy wejściu” atakuje w turze wejścia tylko wojowników; nowy opis Enma Daio (przy wejściu do 3 wojowników przeciwnika do jego many), poprawiony też w lokalnych docs/karty; remis (obu graczy nie ma 3 min) daje obu −1
- Sprawdzone: npm test, test bazy card-play, lokalna lista 289 kart
- Zostało / uwagi: sekcje B i C niezaakceptowane; serwer potrzebuje zaimportować nową listę kart, stary opis Enma Daio nie jest już obsługiwany

## 2026-12-24 — Claude — [57c] poprawki po przeglądzie PR 56
- Gałąź i commit: claude/57c-karty-gra (commit „[57c] Poprawki…”)
- Zrobione: UUID wielkimi literami nie pokazuje widoku przeciwnika; parowanie i przyjęcia po kolei (blokada doradcza); błąd jednej partii nie zatrzymuje workera; przy wyłączonych kartach nie ma nagród; ewolucja na przejętym wojowniku wraca do właściciela karty; testy silnika bez opisów i nazw prawdziwych kart
- Sprawdzone: npm test, test bazy card-play, lokalna lista 289 kart kompiluje się tak samo jak przed zmianą
- Zostało / uwagi: opisy z pierwszego commita [57c] są nadal w historii publicznej gałęzi (decyzja właściciela); nabijanie rankingu drugim kontem bez zmian (decyzja właściciela)

## 2026-12-24 — Claude — [57c] karty: gra na żywo, ranking i nagrody
- Gałąź i commit: claude/57c-karty-gra, PR do Enginev3 (commit „[57c]”)
- Zrobione: zakładki Graj i Ranking; kolejka i zaproszenia; zasady liczy serwer (90 s tura, 20 s reakcja, 3 min nieobecności); ranking tygodnia i miesiąca z nagrodami pocztą raz za okres; migracja 216. System kart nadal wyłączony.
- Pliki: src/cards/, src/character/card-play.mjs i cards-http.mjs, public/card-table.mjs, migracja, testy, GLOSSARY, CI
- Sprawdzone: npm test, testy bazy card-play i card-decks, przeglądarka (dwóch graczy: zaproszenie, mana, wystawienie, atak, blok, poddanie, ranking); wszystkie 289 kart z lokalnej listy kompiluje się (CARD_LIST=… node --test test/card-game.test.mjs)
- Zostało / uwagi: właściciel ma rozstrzygnąć niejasne karty (docs/karty/57c-niejasne-karty.md, punkty A1–A8); w grze są na razie propozycje z tego pliku. Zaklęcia, ewolucje i limity czasu sprawdzone testami, nie klikane w przeglądarce.

## 2026-12-24 — Claude — [57b] poprawki po przeglądzie PR 54
- Gałąź i commit: claude/57b-talie-poprawki, PR do Enginev3 (commit „[57b]”)
- Zrobione: przypisanej karty nie da się sprzedać kosztem startowej; talia startowa liczy się do limitu 10; test talii wyłącza karty po sobie; NUL w nazwie talii daje 400
- Pliki: src/character/cards*.mjs, public/cards-panel.mjs, test/card-decks-db.integration.mjs
- Sprawdzone: npm test, testy bazy card-decks i cards

## 2026-12-24 — Claude — [57b] karty: talie i talia startowa
- Gałąź i commit: claude/57b-karty-talie, PR do Enginev3 (commit „[57b]”)
- Zrobione: Karty DBOIdle → zakładka Talie (do 10 talii; 40 kart, maks. 4 kopie, tylko z albumu); darmowa talia startowa w kolorze rasy raz na postać, jej sztuk nie da się sprzedać ani zniszczyć; migracja 215. System kart nadal wyłączony.
- Pliki: migrations/215_card_decks.sql, src/character/cards*.mjs, src/content/card-rules.mjs, public (cards-panel, cards.css, play.html), testy, GLOSSARY, CI
- Sprawdzone: npm test 935/935, testy bazy cards i card-decks (osobne bazy), przeglądarka
- Zostało / uwagi: [57c] ma brać do gry tylko talie z `legal` (deckLegal); talia po utracie kopii zostaje zapisana, ale jest „niegotowa”

## 2026-12-24 — Claude — [46b] pakiet balansu walki
- Gałąź i commit: claude/46b-pakiet-balansu-4df11a, PR do Enginev3 (commit „[46b]”)
- Zrobione: malejące redukcje suma/(suma+K), K=100 edytowalne w kreatorze („Krytyki, uniki i pancerz”), w obu silnikach; w walkach turowych tura nie zabiera 25% życia i od 11. rundy obie strony tracą 2%, 4%, 8%…; „działa X%” w statystykach i dopisek w dymku; symulator liczy kodem gry (balance-draws.mjs usunięty); raporty zaktualizowane
- Pliki: engine-v3/src/domain (combat, hit, turn, duel, world-attacks), player-snapshot.mjs, combat-stats-http.mjs, public (play, legacy-ui, content-studio), tools/balance-*, testy, docs/raporty
- Sprawdzone: npm test (924/924), testy bazy walk/aren/gildii/wież/świata/statystyk, przeglądarka (dymek, statystyki, powtórka walki, K w kreatorze)
- Po przeglądzie PR: „działa X%” także dla krytyków technik, zestawu PvP i kart technik; World Boss kopiujący gracza bez limitów 90/100 na przebiciu i redukcjach; runda z utratą życia liczy się; remis życia z tolerancją
- Zostało / uwagi: boss kwatery na 100 poz. trudniejszy dla najlepszego buildu (redukcja 98% → 24% wygranych), na 500 łatwiejszy; fabuła nadal do przejścia; Pakt Smoka bez zmian

Wzór wpisu:

```
## RRRR-MM-DD — Claude | ChatGPT — krótki tytuł
- Gałąź i commit: Enginev3, abc1234 (albo „niezacommitowane”)
- Zrobione: …
- Pliki: …
- Sprawdzone: …
- Zostało / uwagi dla drugiego: …
```

## Wpisy

## 2026-12-24 — Claude — [57a] Scalenie z [46b] (PR 52)
- Gałąź: claude/57a-karty-kolekcja-8b0dae
- Zrobione: scalony origin/Enginev3 (PR 53); oferta karty usuniętej z listy znika z targu, a u wystawcy ma nazwę „Karta usunięta z listy” i da się ją wycofać.
- Sprawdzone: npm test 933/933; testy bazy kart, targu, przedmiotów, wiedzy i walk (17 plików).

## 2026-12-24 — Claude — [57a] Poprawki po przeglądzie PR 52
- Gałąź: claude/57a-karty-kolekcja-8b0dae
- Zrobione: karty z przypisanych przedmiotów nie idą na targ (liczniki bound_* w migracji 214); nie da się kupić karty usuniętej z listy; Baza wiedzy ukrywa przedmioty kart przy wyłączonym systemie; drop w trwających walkach kończy się od razu po wyłączeniu; import zachowuje ilustracje; menu kart po pierwszym wejściu; walidacja ścieżek grafik; docs/karty/ w .gitignore.
- Sprawdzone: npm test 930/930; testy bazy cards, market, usable-items, chests, studio-runtime, knowledge, group-boss, boss-chests, world-boss, world-service; przeglądarka: publikacja w kreatorze i menu kart od razu po wejściu.

## 2026-12-24 — Claude — [57a] Karty DBOIdle: kolekcja
- Gałąź: claude/57a-karty-kolekcja-8b0dae, PR do Enginev3
- Zrobione: przedmioty Karta/Booster/Booster Holo, ukryty drop 0,1%, album, Pył, Holo, targ kart, sekcja w kreatorze (włącznik, szanse, Pył, import i edycja kart). System startuje **wyłączony** i z pustą listą kart.
- Pliki: migracja 214_cards, src/content/card-rules.mjs, src/character/cards*.mjs, market*.mjs, public/cards-panel.mjs, card-view.mjs, card-form.mjs, cards.css, słownik.
- Sprawdzone: npm test 929/929; testy bazy cards, market, usable-items, chests, studio-runtime; przeglądarka: kreator → publikacja → Booster → album → zniszczenie → Holo → oferta na targu.
- Zostało / uwagi: lista kart nie jest w repo — w kreatorze wgrywa się lokalny docs/karty/karty-import.json. Postacie i rasy (docs/karty/karty-postacie-rasy.md) czekają na akceptację właściciela. Karta z przedmiotu przypisanego do postaci trafia do albumu i da się ją sprzedać. Grafiki tymczasowe ([57d]).

## 2026-12-24 — Claude — [46a] Poprawki po przeglądzie PR 51
- Gałąź: claude/46a-bonusy
- Zrobione: założenia i kontrola ze statystykami wzorcowymi w raporcie balansu (`balance-bonuses.mjs ... wzorcowe`); poprawione reguły w raporcie o walce (gildia, World Bossy, boss kwatery, brakujące bonusy); usunięty zdublowany wpis [46c].
- Sprawdzone: npm test 925/925; symulacja kontrolna 100 powtórzeń na poziomach 100 i 500.

## 2026-12-24 — Claude — [46a] Raport: jak liczy się walka
- Gałąź: claude/46a-bonusy
- Zrobione: docs/raporty/2026-12-24-jak-liczy-sie-walka.md (kolejność liczenia ciosu, źródła bonusów, tryby, liczby). Gra bez zmian.
- Znalezione przy okazji: obrażenia % z gildii nie działają na mapie ani w Wieży.
- Sprawdzone: npm test.

## 2026-12-24 — Claude — [46a] Scalenie Enginev3 (PR 49 i 50)
- Gałąź: claude/46a-bonusy
- Zrobione: raport opisuje potwory po [55]; liczby walk graczy bez zmian.
- Sprawdzone: npm test; symulator na 100 powtórzeniach (poziom 100) i 1 powtórzeniu (poziom 500) daje te same tabele.

## 2026-12-24 — Claude — [46a] Propozycja naliczania bonusów po nowym uniku
- Gałąź: claude/46a-bonusy
- Zrobione: raport docs/raporty/2026-12-24-balans-po-nowym-uniku.md i tools/balance-bonuses.mjs. Gry nie zmieniałem.
- Sprawdzone: npm test; porównanie na 100 powtórzeniach, poziomy 500 i 100, tylko walki graczy.
- Zostało: decyzja właściciela; słaby build KI i rasy to osobne sprawy.

## 2026-12-24 — Claude — [46c] Nowy unik z szybkości
- Gałąź i commit: claude/46c-unik
- Zrobione: tabela przewagi szybkości (100%→50 … 500%+→90) w PvP i PvM, progi w kreatorze (Parametry gry, walka), migracja 213.
- Sprawdzone: npm test; test bazy race-techniques-db (z migracją 213). Kreatora nie klikałem w przeglądarce.
- Uwaga: moby mają 2 szybkości na poziom, więc postać z 12 i więcej na poziom unika 90% ich ciosów. Testy bazy bossa grupowego i rozliczeń poprawione pod nowy unik.
- Zostało: przeliczenie symulatora [46a]; jeśli PR z migracją 211/212 wejdzie po tym, trzeba mu podnieść numer.

## 2026-12-24 — Claude — [55] CI `starter-journey`: `Earn level 60`
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, commit z tym wpisem
- Zrobione: pętla do poziomu 60 w Górskim Miasteczku nie miała zapasu (60 z 60 polowań); bohater testu trenuje tam trzy tury zamiast jednej, próg pada na 43. polowaniu.
- Sprawdzone: 4 przebiegi lokalne (43 polowania, 27 śmierci).

## 2026-12-24 — Claude — [55] scalenie PR 48 i przycinanie poziomu
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, commit z tym wpisem
- Zrobione: scalony Enginev3 (PR 48); poziom do 1 000 000 przycinany w `enemyStats` (także podgląd mapy).
- Sprawdzone: `npm test`, testy bazy `world-http-db` i `starter-journey`.

## 2026-12-24 — Claude — [55] uwagi z ponownego review PR 49
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, commit z tym wpisem
- Zrobione: `world-http-db` cofa czas walki przed pierwszym krokiem (flake z PR 47); `starter-journey` ma limit 35 śmierci (pomiary 29 i 30); walidacja wymaga pól starego wzoru; moby startowe bez podziału ataku; poziom przeciwnika przycięty do 1 000 000.
- Zostało / uwagi: PR 48 nie był jeszcze w Enginev3; po jego merge scalić (ten sam test).

## 2026-12-24 — Claude — [55] flake ręcznej Wieży w CI i scalenie Enginev3
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, bd51fabc
- Zrobione: scalony Enginev3 (PR 45); `world-http-db` czeka na pierwszy takt przed sprawdzeniem loadoutu (takt 25 ms, wcześniej 409 `dungeon_tick_conflict`).
- Zostało / uwagi: po merge PR 48 trzeba scalić jeszcze raz (ten sam test).

## 2026-12-24 — Claude — [55] moby startowe po staremu
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, commit z tym wpisem
- Zrobione: decyzja właściciela — moby (nie bossowie) z map `laguna` i `island` mają dotychczasowe statystyki i HP, bez minimalnych obrażeń; reszta po nowemu. Ręczne statystyki mobów zostają i nadpisują wzór.
- Zostało / uwagi: pola starego wzoru (`strengthPerLevel` itd.) nadal sterują mobami startowymi, ale kreator ich nie pokazuje.

## 2026-12-24 — Claude — [55] poprawki po review PR 49 i scalenie [52a]
- Gałąź i commit: claude/55-statystyki-mobow-6296aa, commit z tym wpisem
- Zrobione: unik nie zabiera minimum 1%/3%; podział ataku nie zwiększa obrażeń; poziom moba i bossa w kreatorze do 1 000 000; walki na wersji sprzed [55] liczą się po staremu; tryb ręczny Wieży zostaje na starym wzorze (`legacy:true`, pola `strengthPerLevel` itd. zostają w `world_mob_stats`, ale kreator ich już nie pokazuje). Migracja przenumerowana na 212 (211 ma PR 48).
- Zostało / uwagi: decyzja właściciela o mobach startowych (nowy gracz bije je dużo dłużej, CI `starter-journey`) i o ręcznych statystykach mobów.

## 2026-12-24 — Claude — [55] statystyki mobów i bossów od wzorcowej postaci
- Gałąź i commit: claude/55-statystyki-mobow-6296aa (z Enginev3), commit z tym wpisem
- Zrobione: wzorcowa postać (start + jeden 6 h trening na poziom, podzielony na 5 statystyk); mob = HP na 3 ciosy, atak/obrona/szybkość 50%; boss = 100% i ręczne HP; minimum trafienia 1%/3% maks. HP; zwykły atak dzielony na żywych przeciwników, techniki nie; parametry w kreatorze (`world_mob_stats`). Migracja 211 usuwa bossom stare statystyki poza HP.
- Pliki: engine-v3/{migrations/211_reference_enemy_stats.sql,src/battle/enemy-stats.mjs,src/domain/{world-mob,world-attacks,world-battle,turn}.ts,src/battle/{world-enemy,world-adapters,world-map-http,high-tower-dungeon}.mjs,public/content-studio.mjs}
- Zostało / uwagi: unik z samej szybkości (bez zmian, [46]) przy mobach od ok. 700. poziomu daje wzorcowej postaci 100% uniku. PR 47 ([52a]) liczy ręczną Wieżę przez `loadDungeonWaves`, więc po scaleniu dostanie nowe statystyki mobów.

## 2026-12-23 — Claude — [43a] Formy finalne: pula bonusów
- Gałąź i commit: claude/43a-pula-bonusow, PR do Enginev3 z `[43a]` w tytule
- Zrobione: migracja 199 (tabela `character_form_bonuses`, `activated_at` przemiany, parametr `form_pool` z 16 bonusami, ceny 10/20/30, maks. 30). Przemiana może mieć walutę puli (`poolCurrency`); w oknie formy zakup i ulepszanie, w Kreatorze edytor puli i wybór waluty. Forma z pulą nie ma własnego mnożnika PvM. „Szansa na Zenkai Power” i „Szansa połączenia przedmiotów” są widoczne, ale niekupowalne (nie ma takich mechanik).
- Pliki: engine-v3/src/client/form-pool.mjs, src/character/technique-upgrade.mjs, src/battle/{player-snapshot,world-rewards,pvp-map}.mjs, public/{play,content-studio,creator-techniques}.mjs, test/form-bonuses-db.integration.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: `npm test` 857/857, `npm run test:db -- test/form-bonuses-db.integration.mjs`, w przeglądarce (jednorazowa baza): edytor puli, publikacja formy, zakup, podwójne kliknięcie bez podwójnego pobrania, włączenie formy.
- Zostało / uwagi dla drugiego: 8 form i działanie w PvP to [43b]. Do decyzji właściciela: dwie brakujące mechaniki; „Krytyki technik” liczone jako obrażenia krytyczne technik; „Szansa na Zenkai Boost” dodaje punkty procentowe.

## 2026-12-24 — Claude — [50] Blokada walki i cień przy teleporcie gildii
- Gałąź i commit: claude/50-blokady-walki-cien-6443c0 (z Enginev3), commit z tym wpisem
- Zrobione: wspólna blokada `assertFreeToFight` (trening, rozwój duchowy, lot, trwająca walka) w `world-repository.mjs`; doszedł do niej atakujący w PvP na mapie (obie Wysokie Wieże już przez nią szły, doszedł test). Teleport gildii wysyła i odwołuje trenujących; walczący zostawia na planecie cień, który po końcu walki zamienia się w postać (trigger z migracji 211).
- Pliki: engine-v3/{migrations/211_planet_shadow.sql,src/battle/{world-repository,pvp-map}.mjs,src/character/guild-planets.mjs,public/play.mjs}, testy {guild-planets,pvp-war,power-tower}-db
- Sprawdzone: npm test, test/{guild-planets,pvp-war,power-tower}-db.integration.mjs, wysłanie cienia i wejście po walce w przeglądarce na jednorazowej bazie (walkę wstawioną i kończoną SQL-em).
- Zostało / uwagi: postać fizycznie stojąca na planecie i walcząca (Wieża Mocy) po „Odwołaj” wraca od razu na miejsce wysłania (inaczej utknęłaby na planecie bez obecności).

## 2026-12-24 — Claude — [46a] Scalenie i dwa zdania w raporcie
- Gałąź i commit: claude/46a-remisy (PR 45)
- Zrobione: scalony Enginev3, doprecyzowany zakres nowych zasad i walki z potworami.
- Sprawdzone: npm test.

## 2026-12-24 — Claude — [46a] Uściślenia skrótu raportu
- Gałąź i commit: claude/46a-remisy (PR 45)
- Zrobione: poprawione obietnice w skrócie i pytaniach, nazwa testu; scalony Enginev3.
- Sprawdzone: npm test.

## 2026-12-23 — Claude — [46a] Remisy po drugim przeglądzie
- Gałąź i commit: claude/46a-remisy (PR 45)
- Zrobione: ocena na 100 powtórzeniach, udział walk rozstrzyganych utratą życia, test rundy i ilości, raport przebudowany dla właściciela (stare liczby w załączniku).
- Sprawdzone: npm test.
- Zostało: decyzje właściciela (pytania 1–5).

## 2026-12-23 — Claude — [46a] Remisy po przeglądzie
- Gałąź i commit: claude/46a-remisy (PR 45)
- Zrobione: pomiar przewagi pierwszego ruchu, warianty symetryczne, ocena po postaciach, poprawiony raport; nowa rekomendacja (utrata życia obu stron od 10. rundy).
- Sprawdzone: npm test.
- Zostało: decyzja właściciela o progach i redukcjach; rasy (Nameczanin) do osobnego zadania.

## 2026-12-23 — Claude — [46a] Policzone remisy
- Gałąź i commit: claude/46a-remisy
- Zrobione: tools/balance-draws.mjs, sekcja o remisach w raporcie i tabele; gra bez zmian.
- Sprawdzone: npm test.
- Zostało: decyzja właściciela; nie sprawdzony wpływ kolejności ruchu.

## 2026-12-24 — Claude — [52a] poprawki po review PR 47
- Gałąź i commit: claude/52a-wieza-tryb-reczny-660b11 (scalone Enginev3 z PR 46), commit z tym wpisem
- Zrobione: bez duplikatów technik; Przemiana z kosztami z walk turowych (wspólne reguły w turn.ts) i nie osłabia formy PvM; przerwanie nie leczy; 0 wejść = brak wejścia; stara walka ręczna kończy się sama; jedno ładowanie naraz; wróg podchodzi; przyciski działają z klawiatury.
- Sprawdzone: npm test (909), testy bazy world-http, dungeon-entries, boss-chests, chests, usable-items (każdy osobno).
- Zostało / uwagi: zmian interfejsu po review nie klikałem w przeglądarce.

## 2026-12-24 — Claude — [52a] Wieża: tryb ręczny na silniku walki i zasady w kreatorze
- Gałąź i commit: claude/52a-wieza-tryb-reczny-660b11 (z Enginev3), commit z tym wpisem
- Zrobione: tryb ręczny liczy walkę tym samym kodem co mapa (world-attacks), sterowanie 1–4 (Techniki), 5 (Przemiana), atak, odskok, zapowiadany cios, przyciski dotykowe; ręcznie 2 skrzynie, automatycznie 1; zasady „Wysoka Wieża” w kreatorze (poziom, piętra, fale, wejścia, skrzynie, zawartość). Skrzynia losuje z puli, domyślnie pustej (nie da się otworzyć i nie przepada).
- Pliki: engine-v3/{src/battle/{manual-high-tower,manual-tower-session,high-tower-dungeon,world-battle-rules,world-adapters,world-rewards}.mjs,src/content/high-tower-rules.mjs,src/inventory/usable-items.mjs,public/{play.mjs,play.html}} i kreator.
- Sprawdzone: npm test (902), testy bazy (w tym równoległe kroki i odbiór nagrody), przeglądarka na komputerze i w widoku telefonu. Bez migracji.
- Zostało / uwagi: grafiki i animacje to [52b]–[52e]; zawartość skrzyni trzeba ustawić i opublikować na serwerze.

## 2026-12-23 — Claude — [53a] 31 skrzyń bossów
- Gałąź i commit: claude/53a-skrzynie-bossow-e4d007 (z Enginev3), commit z tym wpisem
- Zrobione: 31 przedmiotów `skrzynia-boss-*`, lista `bossChests` w `chest_rules` (bossowie, szansa 100%, pula; bez klucza, pusta pula = nie otwiera się). Drop z bossów mapy, World Bossów i bossów grupowych; kreator w „Szkatułki i klucze”. Przypięte od razu: Szatan Serduszko, Vegeta, Freezer, Komórczak (World Bossy); „Wielki Król Piccolo” i „Buu” zostają do przypięcia ręcznie.
- Pliki: engine-v3/{migrations/210_boss_chests.sql,src/content/chest-rules.mjs,src/battle/{world-rewards,group-boss}.mjs,public/chest-form.mjs}, assets/items/skrzynia-boss-*.png (zaślepki dla [53b])
- Sprawdzone: npm test, test/{boss-chests,chests}-db.integration.mjs, kreator i otwarcie pustej skrzyni w przeglądarce na jednorazowej bazie.
- Zostało / uwagi: [53b] ikony pod tymi samymi nazwami plików. Pule i resztę bossów ustawia właściciel.

## 2026-12-23 — Claude — [H8] [M43] [L2] lekkie liczniki czatu i poczty
- Gałąź i commit: claude/h8-chat-mail-counters-528c1e (z Enginev3), commit z tym wpisem
- Zrobione: GET `…/chat/unread` (liczby cudzych wiadomości, do 100 na kanał) i `…/mail/counts` (listy, znajomi, gildia) zamiast pobierania historii czatu i trzech list; indeks `chat_messages(created_at)`.
- Pliki: engine-v3/{src/character/{chat,mail,mail-http}.mjs,src/client/player-api.mjs,public/{chat,hud}.mjs,migrations/209_chat_created_at_index.sql}
- Sprawdzone: npm test, test/{chat,mail}-db.integration.mjs, przeglądarka na dwóch kontach, pomiar żądań w PR.
- Zostało / uwagi: odświeżanie otwartego czatu co 4 s to osobne [M42].

## 2026-12-23 — Claude — [46a] Poprawki tekstu raportu
- Gałąź i commit: claude/46a-symulator-balansu-1f6875 (PR 36)
- Zrobione: cztery uściślenia w raporcie balansu (bez zmian w symulatorze), scalony Enginev3.
- Sprawdzone: npm test.

## 2026-12-23 — Claude — [46a] Druga poprawka po przeglądzie
- Gałąź i commit: claude/46a-symulator-balansu-1f6875 (PR 36)
- Zrobione: pula form rozdana na maksimum (PvM), warianty redukcji skalują wszystkie klucze z przedmiotów, tabele ras dla pakietu, sumy redukcji z prawdziwych buildów, budynki gildii do swojego limitu; scalony Enginev3 (PR 37, migracja 204).
- Sprawdzone: npm test; pełny przebieg symulatora.
- Zostało / uwagi dla drugiego: w pakiecie Nameczanin odstaje; raport czeka na akceptację.

## 2026-12-23 — Claude — [46a] Poprawki symulatora po przeglądzie, raport od nowa
- Gałąź i commit: claude/46a-symulator-balansu-1f6875 (PR 36)
- Zrobione: przedmioty PvM w eksporcie i w walkach z potworami, osobna rewizja na zestaw mnożników, krzywa tylko na ogłuszeniu (nie na krwawieniu), 6 bonusów na energię, pełne zwoje, punkty umiejętności według poziomu, układ walki z odnowieniami, „jednym ciosem” po uniku, maxSums przez scaleItem.
- Pliki: engine-v3/tools/balance-{sim,export}.mjs, balance-sim.test.mjs, balance-content.json, docs/raporty/2026-12-23-balans-bonusow.md
- Sprawdzone: npm test; pełny przebieg symulatora.
- Zostało / uwagi dla drugiego: pakiet nie spełnia całego celu (remisy dwóch najlepszych, przewaga Redukcji na poziomie 100); raport czeka na akceptację.

## 2026-12-23 — Claude — [46a] Symulator walk i raport balansu bonusów
- Gałąź i commit: claude/46a-symulator-balansu-1f6875 (PR do Enginev3)
- Zrobione: symulator PvP i PvM na prawdziwych funkcjach walki, „po zmianie” liczone na tymczasowej kopii dist/domain z krzywą; raport [balans bonusów](docs/raporty/2026-12-23-balans-bonusow.md). Gra bez zmian.
- Pliki: engine-v3/tools/balance-{sim,export}.mjs, balance-content.json, balance-sim.test.mjs, docs/raporty/2026-12-23-balans-bonusow.md
- Sprawdzone: npm test (w tym test symulatora); zrzut danych powtórzony na czystej bazie, identyczny.
- Zostało / uwagi dla drugiego: [46b] czeka na akceptację raportu. Zmiana w combat/hit/turn/duel/world-attacks w liniach, które symulator podmienia, wywróci test balance-sim — popraw listę `patches`.

## 2026-12-23 — Claude — [c] Zapomnienie wyniesienia i NPC Starszy Kai
- Gałąź i commit: claude/boska-ki-c-zapomnienie (PR do Enginev3).
- Zrobione: przedmiot „Zapomnienie wyniesienia” („Użyj” z potwierdzeniem; bez wyniesienia się nie zużywa), NPC „Starszy Kai” (rola w edytorze mapy, zaślepka), ponowne wyniesienie tym samym oknem co w [b], dopiero po pierwszym wyniesieniu (wiersz w character_ascensions zostaje z pustą techniką).
- Pliki: engine-v3/migrations/208_forget_ascension.sql, src/character/elder-kai.mjs, src/character/ascension.mjs, src/inventory/usable-items.mjs, public/elder-kai-panel.mjs, test/ascension-db.integration.mjs.
- Sprawdzone: npm test, test bazy ascension-db, w przeglądarce kreator (postawienie NPC, publikacja), odmowa przed pierwszym wyniesieniem, użycie przedmiotu z potwierdzeniem i bez wyniesienia, wybór techniki u Kaia. Pierwsze wyniesienie i punkty Boskiej KI ustawiłem w jednorazowej bazie SQL-em.
- Zostało / uwagi: sklep za Zeni ma ofertę w kodzie, więc z kreatora przedmiot da się dodać tylko do handlarzy (złoto), dropu i nagród. tools/generate-editor-placeholders.mjs jest nieaktualny: uruchomiony kasuje ręczne wpisy z public/world-editor-extra.mjs (realmProps, realmNpcs), więc wpis Kaia dodałem ręcznie.

## 2026-12-23 — Claude — [48] Otwieranie po kilka i menu przedmiotu
- Gałąź i commit: claude/48-wiele-przedmiotow-menu (PR do Enginev3).
- Zrobione: menu (prawy klik, na telefonie dotknięcie): Załóż/Zdejmij, Ulepsz, Podgląd, Otwórz 1/5/10, Sprzedaj, Zniszcz. Otwieranie po 5/10 z częściowym wynikiem przy pełnym plecaku lub braku kluczy, okno z grafikami wypadu, niszczenie podanej ilości („Max”), szczątki znaków za każdą sztukę.
- Pliki: engine-v3/src/inventory/{usable-items,repository,inventory-http,marks}.mjs, src/character/market.mjs, src/client/player-api.mjs, public/{play.mjs,legacy-ui.mjs,play.html,legacy-runtime.css}, test/chests-db.integration.mjs.
- Sprawdzone: npm test, test:db (skrzynie, przedmioty, znaki, nagrody przypisane, skrzynia postaci, ekwipunek), przeglądarka na jednorazowej bazie (komputer i widok telefonu).
- Po review (7,5/10): scalone z księgami [49]; Sakwa znaków i Uśpiona cząstka sprawdzają miejsce przed losowaniem (plecak / wszystkie karty energii KI), osobny komunikat o pełnej karcie KI; readAction bez wyciszania typów.

## 2026-12-23 — Claude — [H7] Fragi na liście członków gildii bez skanu historii PvP
- Gałąź i commit: claude/h7-guild-frags-index-64b8b6 (z Enginev3), commit z tym wpisem
- Zrobione: indeksy atakującego i obrońcy po czasie (migracja 207), Fragi liczone dwoma zapytaniami od północy czasu polskiego, okno cooldownów po now(). Liczby bez zmian.
- Pliki: engine-v3/{migrations/207_pvp_map_fights_frags.sql,src/character/guild-http.mjs,src/battle/world-presence.mjs,test/guild-frags-db.integration.mjs}, .github/workflows/engine-v3-db.yml
- Sprawdzone: npm test, testy bazy (guild-frags, guild-art, pvp-war, guild-hq), pomiar na 1 mln walk, przeglądarka na jednorazowej bazie.
- Zostało / uwagi: #41 (206) już scalony; otwarty #40 ma migrację 205 i po tym PR potrzebuje numeru wyższego niż 207.

## 2026-12-23 — Claude — [49] Księga techniki i Księga rozwoju techniki
- Gałąź: claude/49-ksiegi-technik-97e441 (PR do Enginev3). Migracja 206.
- Zrobione: księgi każdej techniki bojowej, czytanie z limitem dziennym na technikę, szanse 90→40% w Kreator → Parametry gry → Księgi technik, Miniaturowy cofacz czasu, zablokowane techniki w oknie Techniki. Technika z ksiąg działa niezależnie od rasy (`character_techniques.from_book`). Księga = przedmiot o ID `ksiega-techniki-<id techniki>` lub `ksiega-rozwoju-<id techniki>`; dla nowej techniki z kreatora trzeba dodać takie przedmioty.
- Sprawdzone: npm test, testy bazy, przeglądarka na jednorazowej instancji.
- Zostało: grafiki to zaślepki (podtask ChatGPT). Uwaga: `tools/generate-editor-placeholders.mjs` uruchomiony teraz kasuje ręczne dopiski w `world-editor-extra.mjs` (błąd sprzed tej zmiany).

## 2026-12-23 — Claude — [47a] Szkatułki i klucze
- Gałąź i commit: claude/47a-szkatulki-klucze-dc6e79 (z Enginev3), commit z tym wpisem
- Zrobione: 8 przedmiotów (migracja 204), otwieranie szkatułka+klucz z losowaniem z wag, ukryty drop ze wszystkich mobów i bossów (tylko Precyzyjny Radar ×2), kreator „Szkatułki i klucze”, zaślepki grafik dla [47b].
- Pliki: engine-v3/{src/content/chest-rules.mjs,src/inventory/usable-items.mjs,src/battle/{world-rewards,group-boss}.mjs,public/chest-form.mjs,migrations/204_chests_and_keys.sql}, assets/items/{szkatulka,klucz}-*.png
- Sprawdzone: npm test, test/chests-db.integration.mjs, przeglądarka na jednorazowej bazie (kreator, publikacja, drop w Wieży, otwarcie).
- Zostało / uwagi: szanse startowe do akceptacji właściciela (tabela w PR). [47b]: podmień 8 plików PNG pod tymi samymi nazwami.
- Po review: migracja 204 (203 zajęta), pełny plecak odmawia otwarcia przed losowaniem, wycofane przedmioty zgłaszane w chest_rules i pomijane w puli.

## 2026-12-23 — ChatGPT — [44c] Chód i przemiany Nameczanina i Majina, łuki Saiyanów
- Gałąź codex/44c-walk, PR do Enginev3.
- Po 5 form na rasę, 8 arkuszy po 20 klatek (trzy białe Pakty dzielą sylwetkę), 42 ikony technik z WebP. Wspólne wyładowania według wzoru Ziemianina dla SSJ2, SSJ3, Ultra Ego i elektrycznych form obu ras. Podpis nad większą postacią wyżej, szybsze odświeżanie przy wejściu i błysku. Stan formy nadal z serwera.
- Pliki w assets/forms, assets/techniques, engine-v3/public/{world-forms,play}.mjs i test/race-sprites.test.mjs.
- Sprawdzone npm test 878/878, testy bazy race-transformations i final-forms 3/3, Edge na izolowanym serwerze (1200 prób rysowania w module klienta, 42 ikony). Kreator pokazuje obie rasy jako „Wkrótce”, więc ruch sprawdzony z testowym wyborem formy. Bez odblokowania ras, zmian zasad ani wdrożenia na serwer graczy.

## 2026-12-23 — Claude — [b] Wyniesienie techniki na Boską (Whis)
- Gałąź i commit: claude/boska-ki-b-wyniesienie (PR do Enginev3).
- Zrobione: nagroda questa „Wyniesienie technik (Boska)” z oknem wyboru grafikami, jedno wyniesienie na postać, Boska technika w PvM i PvP (procent bazy za punkt Boskiej KI, premie form SSJ God i wyżej, przechodzi przez blok Perfect SSB), dopisek „Boska” i złota ramka, NPC Whis (zaślepka) w kreatorze, pole procentu w „Wyniesienie technik”, słownik.
- Pliki: engine-v3/migrations/203_technique_ascension.sql, src/character/ascension.mjs, src/content/ascension-rules.mjs, src/content/quest-service.mjs, src/domain/turn.ts, src/domain/world-attacks.ts, public/ascension-picker.mjs, test/ascension*.mjs.
- Sprawdzone: npm test 875/875, test bazy ascension-db, w przeglądarce okno wyboru, zatwierdzenie, ramka i zapis pola w kreatorze. Walki z Boską techniką nie klikałem w przeglądarce (pokrywają ją testy).
- Zostało / uwagi: quest u Whisa pisze użytkownik; grafika Whisa do zrobienia (docs/grafiki-do-zrobienia.md). Podgląd obrażeń przy ulepszaniu techniki nie liczy bonusu Boskiej.

## 2026-12-23 — Claude — [45] Nowy wzór na Zenkai Boost
- Gałąź i commit: claude/45-zenkai-boost-wzor-f6e597 (PR do Enginev3)
- Zrobione: Zenkai Boost z PvP to `poziom zwycięzcy × 2` (było × 10). Mnożnik ustawia się w kreatorze: Parametry gry → Arena i turnieje → PvP na mapie (`competitive_rules.pvp.zenkaiBoostPerLevel`, migracja 202). Premie, szansa i losowanie bez zmian, zdobytych statystyk nie przeliczamy. Zenkai Power z Wieży Mocy bez zmian.
- Pliki: engine-v3/src/battle/pvp-map.mjs, src/content/competitive-rules.mjs, public/json-form.mjs, migrations/202_zenkai_boost_multiplier.sql, testy
- Sprawdzone: npm test 868/868; testy bazy form-bonuses, pvp-war, power-tower, tournament, studio-runtime; w przeglądarce pole w kreatorze, zapis do szkicu i porównanie przed publikacją (sama publikacja i walka w grze nieklikane).
- Zostało / uwagi dla drugiego: opisy w grze nie podawały starej liczby.

## 2026-12-23 — Claude — [a] Boska KI jako nagroda z questa
- Gałąź i commit: claude/boska-ki-a-nagroda-8436be (PR do Enginev3)
- Zrobione: nowy typ nagrody `divine-ki` („Boska KI”) w obu kreatorach questów, z wyborem rasy; dopisuje punkty do statystyki `divineKi` i tworzy ją, gdy postać jej nie ma.
- Pliki: engine-v3/src/content/quest-service.mjs, studio-validators.mjs, public/{play,content-studio,world-editor-content}.mjs, test/divine-ki-reward-db.integration.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: npm test 866/866; testy bazy divine-ki i race-rewards; przeglądarka na jednorazowej bazie (kreator → publikacja → odbiór → Statystyki i Profil).
- Zostało / uwagi dla drugiego: bonus formy „Zdobywanie Boskiej KI” (`divineKiPct`) nie powiększa nagrody z questa (tak jak „Złoto” i „Doświadczenie” z tej puli); do decyzji. Łowcy głów i Wieża Mocy mają własne listy nagród i nie dają Boskiej KI.

## 2026-12-23 — Claude — Kreator: panele Cząsteczki i Medale objęte zapisem
- Gałąź i commit: claude/kreator-zapis-paneli-546b5f (z Enginev3), commit z tym wpisem
- Zrobione: jedna lista formularzy `public/creator-sections.mjs` dla „Zapisz wszystko”, Ctrl+S, „Opublikuj” i ostrzeżenia przy zamknięciu; są na niej Cząsteczki i Medale. Konflikt o `world_particles` sprawdzany przed zapisem. Wpisanie progu lub bonusu medalu włącza „Zapisz medal” (wcześniej zostawał szary).
- Pliki: engine-v3/public/{creator-sections,content-studio,creator-particles,creator-medals}.mjs, src/server.mjs, test/creator-sections.test.mjs, AGENTS.md
- Sprawdzone: npm test 867/867; przeglądarka na jednorazowej bazie (przycisk, Ctrl+S, Opublikuj, konflikt, odczyt z bazy). Publikacji wydania nie klikałem.
- Zostało / uwagi: przy „Zapisz wszystko” z konfliktem panel Cząsteczki nic nie zapisuje, edytor łupów zapisuje swoją tabelę; drugie kliknięcie zapisuje Cząsteczki i ich szansa wygrywa dla zmienionych wierszy.

## 2026-12-23 — Claude — Walki fabularne: premia do technik z ekwipunku
- Gałąź i commit: claude/fabula-premia-technik-50d4ed (PR do Enginev3)
- Zrobione: `resolveRecordedDuel` nie rozwiązuje już drugi raz ruchów zbudowanego uczestnika, więc `techniqueBasePct` działa w walkach fabularnych. Siły wrogów bez zmian.
- Pliki: engine-v3/src/battle/duel-service.mjs, engine-v3/test/battle-db.integration.mjs
- Sprawdzone: test bazy padał przed poprawką (1750 = 1750), po niej przechodzi; npm test 866/866.
- Zostało / uwagi dla drugiego: gracze z premią są teraz mocniejsi w fabule (uzgodnione).

## 2026-12-23 — Claude — [43b] Poprawki po review PR 28
- Gałąź i commit: claude/43b-formy-finalne (PR 28), niezmergowane
- Zrobione: boskość działa tylko przy aktywnej formie (także w ostatniej turze); druga forma SSB i powrót SSJ Blue są wykluczane według opublikowanej treści, także ze starego questa; oddane obrażenia nie dobijają przeciwnika w turze, w której wstał (wracają później); wyboru SSB nie wymaga się od postaci, która i tak nic nie dostanie; testy form w CI idą po kolei.
- Sprawdzone: `npm test` 866/866, testy bazy form (2/2) i główna grupa CI (44/44).
- Do decyzji właściciela: forma SSB zastępuje SSJ Blue i postać traci przy tym poziom SSJ Blue (nowa forma startuje od 1). Zostawione jak w zadaniu.

## 2026-12-23 — Claude — [43b] Formy finalne: 8 form i działanie w PvP
- Gałąź i commit: claude/43b-formy-finalne, PR do Enginev3 z `[43b]` w tytule
- Zrobione: migracja 200 dodaje 8 form (brakujące; `ssjb-perfect`, `namek-pakt-smoka`, `buu-ssj` to nowe wyglądy). Nowe efekty PvP: blokada nieboskich ataków, premia rosnąca z turą, oddanie obrażeń na koniec formy (2 ciosy SSB Kaioken to istniejąca „seria zwykłych ataków” 100%, 2 ciosy). Boskość to cecha wyglądu w `transformations.mjs` (SSJ God, SSJ Blue, obie formy SSB, Ultra Instynkt). Nowe pole przemiany `replaces` (w Kreatorze): gracz ma najwyżej jedną z form zastępujących tę samą, zastąpiona znika, a w układzie walki wchodzi nowa; quest z dwiema takimi nagrodami wymaga wyboru (`choice` w odbiorze etapu). Karta formy bez ulepszeń nie pokazuje poziomu i „Ulepsz”, a forma z pulą i ulepszeniami ma przycisk.
- Pliki: engine-v3/migrations/200_final_forms.sql, src/domain/turn.ts, src/client/{technique-effects,technique-form,player-api,story-battle-view}.mjs, src/character/{technique-catalog,transformations}.mjs, src/content/{quest-service,quest-http}.mjs, src/battle/duel-techniques.mjs, public/{play,creator-techniques,world-forms}.mjs, test/final-forms*.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: `npm test` 864/864, testy bazy (form, przemian, technik, walk, questów), w przeglądarce (jednorazowa baza): wybór formy z nagrody, zniknięcie SSJ Blue, karty Perfect SSB i Ultra Ego, walka na arenie z blokadą przez 3 tury, pola w Kreatorze.
- Zostało / uwagi dla drugiego: w środowisku weryfikacyjnym mapa startowa ma `geometryApproved:false` i nie da się rozmawiać z NPC (włączyłem tymczasowo na czas testu). Do decyzji właściciela: „ataki i uniki +10%, Boska KI +10%” Ultra Instynktu (jest unik 90% i ataki +10%; Boska KI w walce nie istnieje), krwawienie nałożone wcześniej nadal tyka przez blokadę.

## 2026-12-23 — Claude — [43a] Formy finalne: pula bonusów
- Gałąź i commit: claude/43a-pula-bonusow, PR do Enginev3 z `[43a]` w tytule
- Zrobione: migracja 199 (tabela `character_form_bonuses`, `activated_at` przemiany, parametr `form_pool` z 16 bonusami, ceny 10/20/30, maks. 30). Przemiana może mieć walutę puli (`poolCurrency`); w oknie formy zakup i ulepszanie, w Kreatorze edytor puli i wybór waluty. Forma z pulą nie ma własnego mnożnika PvM. „Szansa na Zenkai Power” i „Szansa połączenia przedmiotów” są widoczne, ale niekupowalne (nie ma takich mechanik).
- Pliki: engine-v3/src/client/form-pool.mjs, src/character/technique-upgrade.mjs, src/battle/{player-snapshot,world-rewards,pvp-map}.mjs, public/{play,content-studio,creator-techniques}.mjs, test/form-bonuses-db.integration.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: `npm test` 857/857, `npm run test:db -- test/form-bonuses-db.integration.mjs`, w przeglądarce (jednorazowa baza): edytor puli, publikacja formy, zakup, podwójne kliknięcie bez podwójnego pobrania, włączenie formy.
- Zostało / uwagi dla drugiego: 8 form i działanie w PvP to [43b]. Do decyzji właściciela: dwie brakujące mechaniki; „Krytyki technik” liczone jako obrażenia krytyczne technik; „Szansa na Zenkai Boost” dodaje punkty procentowe.

## 2026-12-23 — Claude — [42c] Przemiany: definicje 5 ras i włączenie wyglądu
- Gałąź i commit: claude/42c-definicje-ras, PR do Enginev3 z `[42c]` w tytule
- Zrobione: migracja 198 dodaje 20 przemian z taska [42] (rasy, 5 poziomów, wymagania, opisy); istniejące identyfikatory pomija. Nowe `formId`: ssj-god, namek-*, buu-*. Wygląd przemian włączony: przyciski pod mapą i panel pod Technikami pokazują tylko posiadane formy i włączają je na serwerze (wcześniej sam wygląd, z localStorage). Forma bez grafiki to zwykła postać, jej ikona w Bonusach to zaślepka.
- Pliki: engine-v3/migrations/198_race_transformations.sql, public/{world-forms,play}.mjs, engine-atlas.css, src/character/transformations.mjs, test/race-transformations-db.integration.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: `npm test` 857/857, testy bazy przemian i technik, w przeglądarce (jednorazowa baza): włączanie, wygląd SSJ na mapie, SSJ God bez grafiki, wyłączanie.
- Zostało / uwagi dla drugiego: premie „boskich mocy” SSJ God i „techniki boskiej” SSJ Blue nie istnieją (task o Boskiej KI). Zdobywanie form to [28], formy finalne [43], grafiki [44].

## 2026-12-23 — Claude — [42a] Przemiany: brakujące efekty i walki gildyjne
- Gałąź i commit: claude/42a-przemiany-efekty-96b490 (PR do Enginev3)
- Zrobione: nowe efekty przemian (premie do statystyk i maks. HP, wzmocnienie i podatność na obrażenia, koszt KI na turę do wyczerpania, seria pełnych zwykłych ciosów, dodatkowy atak, powrót do życia, blokada innych form). W walkach gildyjnych mnożnik przemiany z PvM nie działa, także Kaioken. Bez migracji.
- Pliki: engine-v3/src/domain/{turn,duel,world-attacks}.ts, src/client/technique-effects.mjs, src/battle/player-snapshot.mjs, test/form-effects.test.mjs
- Sprawdzone: npm test, testy bazy (kaioken, guild-conquest, guild-hq, transformation-techniques, world-service), przeglądarka na jednorazowej bazie: kreator i publikacja, karta techniki, włączenie PvM, walka na arenie.
- Zostało / uwagi: definicje form to [42c]. Boss gildyjny używa układu fabularnego, więc nie ma w nim ruchu przemiany (jak dotąd). Premie w walce turowej: siła = atak, wytrzymałość = obrona, KI = statystyka KI (jak Wchłonięcie). Boss grupowy nie ma wytrzymałości, więc seria SSJ4 liczy się tam z samej siły.

## 2026-12-23 — Claude: [41b] 29 technik bojowych dla 5 ras
- Gałąź i commit: claude/41b-techniki-ras, PR do Enginev3 z `[41b]` w tytule
- Zrobione: migracja 197 dodaje 29 technik z taska [41] (rasy, 5 poziomów, wymagania, opisy). Istniejące identyfikatory pomija.
- Pliki: engine-v3/migrations/197_race_battle_techniques.sql, test/race-techniques-db.integration.mjs, .github/workflows/engine-v3-db.yml
- Sprawdzone: `npm test`; testy bazy technik i grupa walk z CI; w przeglądarce kreator (29 zapisanych bez zmian), arena i Wieża Mocy na technikach Ziemianina.
- Zostało / uwagi dla drugiego: Sterowana Kula: premia +0/10/20/30/40% to nowy efekt `boost` (od całego ataku, walka turowa i mapa). Cukierkowy Laser to ogłuszenie na 2 tury (efekt `candy` nie ma szansy ani 2 tur).
## 2026-12-23 — Claude: [42b] statystyka Boska KI
- Gałąź i commit: claude/42b-boska-ki-e0c291, PR do Enginev3
- Zrobione: statystyka `divineKi` (tabela `character_stats`, bez migracji). Ustawia ją GM w „Edycja statystyk”. Przy braku lub 0 nie ma jej w statystykach, profilu, Skrzyni Postaci ani w odpowiedziach API poza narzędziami GM. Ulepszenia technik mają opcjonalny próg `divineKi` (nie zużywa się), także w kreatorze. Wpis w GLOSSARY.md. Zdobywania nie ma.
- Pliki: engine-v3 (src/character/*, src/client/technique-form.mjs, public/play.mjs, play.html, legacy-ui.mjs, creator-techniques.mjs, testy)
- Sprawdzone: `npm test`, testy bazy (ranking, ulepszanie technik), w przeglądarce panel GM, statystyki, profil, kreator i ulepszenie techniki z progiem.
- Zostało / uwagi dla drugiego: [42c] może wpisać progi SSJ God / Blue jako `upgrades[].divineKi`. Próg patrzy na zapisaną wartość, bez mnożników.

## 2026-12-23 — ChatGPT — Kreator map, Zaświaty i Droga Węża
- Gałąź codex/map-pack na bazie Enginev3 90826263, commit „Kreator map: 1223 nowe pozycje i Zaświaty”. Lokalny engine na porcie 3000 z dodatkowym plikiem map-local.yaml obok katalogu map-pack. Bez migracji, publikacji map i zmian online.
- Dodano 830 dekoracji (350 pojedynczych i 480 kompozycji), 215 NPC (100 podstawowych, 99 dusz i 16 poległych), 58 obramowań po 47 masek i 120 podłoży. ID 80 to biel, 180–184 blokują przejście, 185–189 są przechodnie, 196–199 łączą Drogę Węża. Nie zmieniaj numeracji.
- Pliki w assets/ui/map-editor, engine-v3/public/world-editor-*, world-realm.mjs, src/server.mjs, src/battle/world-{map-editor,visual,terrain-geometry}.mjs i testach. Wyszukiwanie po aliasach, ładowanie kolejnych wyników.
- Przeszły 822 testy. W Edge z lokalnym serwerem sprawdzono 1045 grafik obiektów i NPC, palety i wyszukiwanie na podglądzie bez konta. Render testowy Zaświatów bez zapisu. Nie przenosić map z ID 80+ na starszą wersję silnika.

## 2026-12-23 — Claude: [41a] krytyk, nie do uniknięcia, koszt HP, Wchłonięcie, reguła serii
- Gałąź i commit: claude/41a-efekty-technik, PR https://github.com/Matroex/DBO/pull/21
- Zrobione: efekty `crit`, `unavoidable`, `hpCost`, `absorb`, `seriesBonus` w walkach turowych i na mapie, z polami w kreatorze. Seria (kolumna „Seria” i efekt przemiany) dzieli obrażenia po równo, każdy cios chybia i krytykuje osobno; Działo KI bez zmian. Bez migracji. Ręczna Wysoka Wieża bez zmian.
- Pliki: engine-v3 (src/domain/turn.ts, world-attacks.ts, world-battle.ts, hit.ts, techniques.ts, src/client/technique-effects.mjs, public/play.mjs, creator-techniques.mjs, testy)
- Sprawdzone: `npm test` 831/831, testy bazy (poziomy i ulepszenia technik, przemiany, Kaioken, bossowie grupowi, walka, Koło KI), w przeglądarce kreator, walka na mapie, arena i karta techniki.
- Zostało / uwagi dla drugiego: w serii (poza Działem KI) każdy cios dostaje pancerz razy swój udział (decyzja właściciela). [41b]: Stardust Breaker = „Seria” 2/3/3/4/4 + `seriesBonus` 10; Wchłonięcie ma własne pole „Czas (tury)” (5).
- Po review PR #21: na mapie Wchłonięcie zabiera KI przeciwnikom, którzy je mają, i osłabia rzuty bossów Wieży Mocy; `seriesBonus` liczy się tylko przy więcej niż 1 ciosie; ikona Wchłonięcia widoczna do końca. Pancerz w serii dzielony: bez premii tyle co pojedynczy cios. `npm test` 835/835.

## 2026-12-23 — Claude: [40c] efekty technik w walkach na mapie
- Gałąź i commit: claude/40c-efekty-na-mapie, PR do Enginev3
- Zrobione: lista efektów z [40b] działa na mapie (moby, bossowie, lochy, Wieża Mocy, World Bossy, światowe). Tury liczy ten, kto ma efekt. Zbieranie i Ładowanie same. Ogłuszenie i cukierek nie działają na World Bossy. Migracja 196: `group_boss_damage.effects`.
- Pliki: engine-v3 (src/domain/turn.ts, world-attacks.ts, world-battle.ts, src/battle/group-boss.mjs, world-player.mjs, world-status-http.mjs, public/play.mjs, testy)
- Sprawdzone: `npm test`, testy bazy (świat, Wieża, World Bossy, przemiany, Kaioken), w przeglądarce walka w Wieży Mocy (zbieranie, tarcza, regeneracja, ogłuszenie, krwawienie).
- Uwaga dla [41a]: `hitEffects`, `beginTurn`, `selfEffects` w turn.ts są wspólne dla obu silników. Przeciwnicy na mapie nie mają KI, więc Wyssanie KI liczy % maks. KI postaci, raz na atak.

## 2026-12-23 — Claude: [40b] poprawki po review (PR #18)

- Seria ciosów losuje ogłuszenie, krwawienie i zniszczenie raz na atak; naładowany strzał nie bierze krytyka `kiStrike`; kumulacja nie omija ochrony PvP; słabsze krwawienie nie nadpisuje mocniejszego.
- Tarcza z techniki ma osobną pulę (`techShield`), więc nie kasuje stałej tarczy przemiany.
- Walidator: obrażenia 0 odrzucone przy ładowaniu, zbieraniu, przebiciu, dobiciu, kradzieży życia i krwawieniu; kumulacja przemiany w PvP nie dłuższa niż przemiana.

## 2026-12-23 — Claude — [40b] efekty technik w walkach turowych i Zbieranie energii
- Gałąź i commit: claude/40b-efekty-turowe, PR do Enginev3
- Zrobione: zamknięta lista efektów technik (arena, turniej, fabuła, gildie) z polami per poziom w kreatorze, Zbieranie energii jako drugi ruch w układzie, ładowanie N tur, efekty przemiany osobno PvM i PvP, opisy na karcie i w powtórce walki. Bez migracji.
- Pliki: engine-v3 (src/client/technique-effects.mjs, src/domain/turn.ts i duel.ts, src/character/technique-catalog.mjs, src/battle/duel-*.mjs i combat-layout.mjs, public/creator-techniques.mjs i play.mjs, test/technique-effects.test.mjs)
- Sprawdzone: `npm test`, `npm run test:db` (arena, turniej, techniki, przemiany, Kaioken, gildie, walka), w przeglądarce na jednorazowej bazie: kreator, publikacja, układ, walka na arenie. Technikę postaci testowej dopisano w bazie (bez questa). Turnieju, fabuły i walk gildii w przeglądarce nie rozegrano.
- Zostało / uwagi dla drugiego: efekty na mapie to [40c]. Ładowanie nie zabiera tur: do strzału postać wykonuje zwykłe ataki i ruchy z układu. „Obrażenia 0” z efektem to technika bez ciosu. Przemiana nie ma Ładowania, Zbierania ani Obrażeń (ma mnożnik i bonus).

## 2026-12-23 — Claude — [40d] cząsteczki wymagane do ulepszeń
- Gałąź i commit: claude/40d-czasteczki-3b72e9, PR do Enginev3
- Zrobione: cząsteczkę widzi i zbiera postać z techniką, która jej wymaga (albo z `unlockedBy`), oraz ta, która ma już licznik. Migracja 195: drop 0,1% z mobów dla pozostałych 9 cząsteczek, Zenkai bez „widoczna zawsze”. Pole szansy dropu w panelu „Cząsteczki” (zapisuje wiersz w `world_particles`).
- Pliki: engine-v3 (migrations/195, src/character/particles.mjs, src/battle/world-rewards.mjs, public/creator-particles.mjs, content-studio.*, creator-shell.mjs, test/particles-db)
- Sprawdzone: `npm test`, testy bazy dotykające cząsteczek i technik, w przeglądarce kreator, publikacja, pulpit i ulepszenie Fali. Dropu z walki w przeglądarce nie rozegrano (test bazy).
- Uwaga: postać bez Fali i bez licznika Zenkai przestaje widzieć i zbierać Zenkai.


## 2026-12-23 — Claude — [40a] techniki: rasy, 5 poziomów, nowy formularz w kreatorze
- Gałąź i commit: claude/40a-techniki-poziomy-4eb7e0, PR do Enginev3
- Zrobione: rasa przy technice (zastępuje wyjątek `dzialo_ki`), tabela 5 poziomów w treści gry (migracja 194), ulepszanie z progiem G/B na każdym poziomie, kreator technik z filtrami, kopiowaniem i walidacją przy polach, grafika per poziom z zaślepką.
- Pliki: engine-v3 (migrations/194, src/client/technique-levels.mjs i technique-art.mjs, public/creator-techniques.mjs, walka i kreator), .github/workflows/engine-v3-db.yml, GLOSSARY.md
- Sprawdzone: `npm test`, testy bazy przez `npm run test:db`, w przeglądarce na jednorazowej bazie: kreator, nagroda questa, karty technik, układ walki, walka na mapie z Falą. Walki turowej w przeglądarce nie rozegrano.
- Po review: zapisana technika cudzej rasy to w walce zwykły atak (zapis odrzuca tylko nowo wstawianą); brak „Pocisków” = 1; „Czas (tury)” technik bojowych ukryty do [40b].
- Zostało / uwagi dla drugiego: efekty to [40b]; grafiki to pliki `assets/techniques/<id>_<poziom>.png` (kreator ich nie wgrywa; `:` w identyfikatorze to `-` w nazwie pliku).

## 2026-12-23 — Claude — grillowanie technik [40]
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: ustalenia w Todoist: [40] z podtaskami [40a]–[40d], komentarze przy [41] i [42]. Nowe pojęcia w słowniku. Bez zmian w kodzie.
- Pliki: GLOSSARY.md, DZIENNIK.md
- Sprawdzone: stan kodu technik tylko czytany, bez uruchamiania.
- Zostało / uwagi dla drugiego: implementacja od [40a].

## 2026-12-22 — Claude — [H5] lżejsze animacje Kul Energii KI
- Gałąź i commit: claude/h5-kule-energii-ki-5bc8ec, PR do Enginev3
- Zrobione: 25 plików `energia-ki-<kolor>-01…05.webp` przekodowane pod tymi samymi nazwami na 192 px, 50 klatek po 80 ms (103,6 → 14,0 MB), próbkę zaakceptował właściciel. Test pilnuje limitu 1,2 MB.
- Pliki: assets/items/energia-ki-*-0[1-5].webp, engine-v3/test/asset-webp-copies.test.mjs
- Sprawdzone: npm test 762/762; w przeglądarce na jednorazowej bazie plecak, dymek i okno Kuli (niebieska-05, czerwona-01).
- Zostało / uwagi dla drugiego: rodzaje na Kole KI (pozostałe `energia-ki-*`) poza zakresem.

## 2026-12-22 — ChatGPT — zasady jakości Kuli KI
- codex/myth37. W „Zasadach działania” dopisano wymóg 100% EXP na progach jakości. Bez zmian mechaniki.
## 2026-12-22 — Claude — Wieża Mocy [38]: cały panel w oprawie gry
- Gałąź task/lista-dropu-wiezy, teraz oparta na lokalnym Enginev3 e116849e (nie na origin; wpis niżej o fd07c56b jest nieaktualny). Niewypchnięta.
- Zrobione: ramki planner-frame, złote nagłówki i przyciski gry; układ z makiety. Usunięte wszystko pod „Koszt resetu” (piętro, trafienia, HP, KI, przeciwnicy, podpowiedzi): te dane są w oknie walki. Podpowiedź o nieodebranym łupie jest w dymku „Rozpocznij wspinanie”. Scena i okno walki od ChatGPT bez zmian.
- Pliki: engine-v3/public/power-tower-panel.mjs, power-tower.css.
- Sprawdzone: npm test 749/749; przeglądarka na jednorazowej bazie, 1600 px i 375 px, wspinaczka, okno walki, okno bonusów.
- Uwaga dla scalającego: origin/Enginev3 i lokalny Enginev3 się rozeszły (konflikt w src/battle/player-snapshot.mjs), a bramki lint i typów z origin nie były tu uruchamiane. Zmienne --realm-* są tylko w smith-legacy.css, więc reguły „realm” w legacy-runtime.css nie działają w grze.

## 2026-12-22 — Claude — Wieża Mocy [38]: drop jako kafelki
- Gałąź task/lista-dropu-wiezy (od Enginev3 fd07c56b), niewypchnięta; serwer bez zmian.
- Zrobione: „Lista dropu w tej sesji” to kafelki jak w łupie z walki (grafika, ×liczba, dymek, zaznaczanie kliknięciem i z klawiatury). Kafelek buduje jedna funkcja `lootTile` w legacy-ui.mjs dla okna walki i Wieży. Lista przebudowuje się tylko przy zmianie, więc dymek i fokus nie giną co odpytanie.
- Pliki: engine-v3/public/{legacy-ui,play,power-tower-panel}.mjs, power-tower.css, legacy-runtime.css.
- Sprawdzone: `npm test` w Dockerze 753/753; przeglądarka na jednorazowej bazie (dopisany łup): zaznaczanie, sprzedaż, „Weź wszystko”, stan w trakcie wspinaczki, ekran 375 px.
- Uwaga: cena sprzedaży i nazwa są teraz w dymku, nie w wierszu.

## 2026-12-22 — ChatGPT — wspólne okno walki Wieży Mocy
- codex/myth37. Po przygotowaniu wspinaczki otwiera się engineBattlePanel. Ukrycie zostawia podgląd, ponowne otwarcie bez nowej walki. Wspólny zegar rozlicza ataki, serwer liczy trafienia obu stron, bez uników i krwawień.
- 749 testów, w Edge kontrolowany przebieg walki w interfejsie gry: start, ukrycie, 7 osobnych ciosów bez powtórki, ponowne otwarcie. Bez zmian kont graczy.

## 2026-12-22 — ChatGPT — kopie WebP
- Do 0965205 dodano 49 kopii WebP. Ponowne testy 748/748, w Edge 54/54 grafik w oczekiwanych rozmiarach. Lokalny silnik z migracją 193.

## 2026-12-22 — ChatGPT — grafiki bossów, esencji, znaków i łowienia
- codex/myth37. 5 bossów A/B/A/B/B, esencje A, 21 ikon znaków i narzędzi, 23 ikony łowienia. Migracja 193 dopisuje brakujące ścieżki łowienia do nowej rewizji i szkiców.
- Wieża z c2527d7 zachowana. Wdrożenie tylko lokalne.

## 2026-12-22 — ChatGPT — ruchome tło Wieży Mocy
- codex/myth37. Schody i animacje ras w panelu. Płynne mieszanie nieba na piętrach 16–25, 61–70, 151–160, ruch chmur i gwiazd, przesuwanie panoramy planet. Bez zmian mechaniki.
- Testy Wieży 3/3, ruch czterech stref sprawdzony w Edge. Wybory bossów A/B/A/B/B, esencje A, poza zmianą wieży.

## 2026-12-22 — ChatGPT — korekta podglądu Wieży
- Postój u podstawy, oddech i ciosy oraz upadek z istniejących arkuszy marszu 5 ras. Esencje wybrane A. Trzech bossów do decyzji. Nadal podgląd.

## 2026-12-22 — ChatGPT — projekt Wieży Mocy
- codex/myth37, roboczo przed akceptacją. Schody spiralne, 4 strefy nieba, marsz pięciu ras, ciosy i upadki. Panel pobiera wyniki walk z istniejącego stanu. Bez zmian mechaniki.
- Sprawdzono 3 testy Wieży i osobny podgląd w Edge. Nie wdrażano na serwer. Bossowie i esencje do wyboru.

## 2026-12-22 — Claude — pętla zapytań na „Walka” i „Techniki” po [31]
- Po [31] każde przerysowanie (renderHud → showPage) pobierało od nowa układ i listę technik, bez końca. Naprawione: showPage(..., redraw) nie pobiera ponownie; pobieranie przy wejściu nie blokuje przycisków PvM/PvP.
- Test przeglądarkowy sprawdza brak pętli i nowe pozycje w „Aktywności”. Na tym komputerze potrzebuje dłuższych limitów czasu niż w CI.

## 2026-12-22 — ChatGPT — 24 mityczne akcesoria PvP
- Gałąź codex/myth37. Migracja 192, publikacja i szkice, grafiki, receptury poziomów, 8 zestawów dla wszystkich ras. Bez dropu i aktywnej receptury na jakość mityczną.
- Efekty specjalne rosną o 1 p.p. za poziom bez mnożnika jakości. Podwójna wygrana nie duplikuje rekordu walki. Drugi udany Zenkai ma osobny raport dla atakującego.
- Testy 747/747 i dodatkowa kontrola rozliczenia areny. Propozycje z docs/grafiki-do-zrobienia.md poza grą do wyboru.

## 2026-12-22 — Claude — **ChatGPT: lista grafik do zrobienia**
- Lista w `docs/grafiki-do-zrobienia.md`: World Bossy, Esencje, znaki, łowienie i scena Wieży Mocy. [30]–[38] i [36b] są już na GitHubie w Enginev3.

## 2026-12-22 — Claude — scalenie [34]–[38] i [36b] do lokalnej Enginev3
- Zrobione: scalone łowienie, znaki, oba rodzaje World Bossów, dymki i Wieża Mocy; konflikty rozstrzygnięte (obie strony zachowane, Rybak i Mistrz Znaków wykluczają się na jednym NPC). Testy marks i power-tower dopisane do CI. Niewypchnięte, niewdrożone.
- Sprawdzone: testy 736/736, grupy bazy 1–7; grupy 8 i 9 padają lokalnie jak przed scaleniem. Na kopii bazy: nowe strony gry i panele kreatora się otwierają.
- Zostało: nie klikałem edytora map (pola Rybak / Mistrz Znaków). Po wdrożeniu: postawić Rybaka, Łowisko i Mistrza Znaków, ustawić bossów i opublikować.

## 2026-12-22 — Claude — [34] system łowienia
- Gałąź: task/lowienie-34 (od Enginev3 4c5672a), commit z tym wpisem; niewypchnięta, niescalona, niewdrożona.
- Zrobione: Rybak i pole „Łowisko” w kreatorze map, strona Aktywności → Łowiectwo ze sklepem i smażalnią, okno łowienia i podsumowanie, wędka na 3 kratki z ulepszaniem, ryby, ości, małże, panel „Łowienie” w content-studio. Migracja 187 (blokady działań pilnują triggery w bazie).
- Pliki: engine-v3/migrations/187_fishing.sql, src/character/fishing{,-rolls}.mjs, src/content/fishing-rules.mjs, public/fishing-panel.mjs i punkty wpięcia w istniejących modułach.
- Sprawdzone: testy 722/722, fishing-db i sąsiednie integracyjne w Dockerze (studio-runtime na świeżej bazie); w przeglądarce na kopii bazy i testowym koncie (port 3045, kontenery usunięte). Łowisko i Rybaka do aktywnego świata kopii wstawiłem zapytaniem, bez pełnej publikacji map.
- Zostało / uwagi: na serwerze trzeba postawić Rybaka i Łowisko w kreatorze map i opublikować; grafiki ryb i przedmiotów to zaślepki. Atak areny (migawka) i turnieje nie są blokowane dla łowiącego. Niewidoczny NPC bez nazwy pokazuje „Naciśnij E, aby porozmawiać:” bez imienia.

## 2026-12-22 — Claude — system znaków [35]
- Gałąź: task/znaki-35 (od lokalnej Enginev3 4c5672a), niewypchnięta i niescalona.
- Zrobione: 3 sloty znaków w broni, zbroi, pasie i butach (16 rodzajów, +0…+5), wkładanie przeciąganiem (50%, porażka = zniszczony znak), Oczyszczacz, Zaciągnięcie energii, Szczątki i Sakwa znaków, NPC „Mistrz Znaków”, panel w kreatorze, tooltip. Grafiki to zaślepki `assets/items/znak-*.png` itd. (do podmiany).
- Pliki: engine-v3/src/{client/marks,content/mark-rules,inventory/marks,character/mark-trader}.mjs, public/{mark-panel,mark-form}.mjs, migrations/188_item_marks.sql + miejsca wpięcia.
- Sprawdzone: testy jednostkowe i integracyjne w Dockerze, migracja na kopii lokalnej bazy, gra i kreator w przeglądarce na koncie testowym (na kopii).
- Zostało / uwagi: po migracji trzeba postawić Mistrza Znaków na mapie i opublikować. Domyślne ceny narzędzi (po 1 000 000 zł) i szanse Sakwy do ustawienia w kreatorze. Scalając z łowieniem: `187_fishing.sql` przepisuje listę akcji w `character_item_operation_receipts` bez 'mark' i 'mark_trade' — dopisać je tam, bo 188 wgrane przed 187 przestałoby działać.
## 2026-12-22 — Claude — [36b] światowi (grupowi) World Bossy
- Gałąź: task/grupowe-bossy-36b (od task/world-bossy-36), niewypchnięta i niescalona. Migracja 191.
- Zrobione: boss stoi w jednym punkcie losowej mapy (15 h, wraca po 24 h), co minutę serwer rozgrywa rundę z postaciami na jego polu (jeden cios postaci, jeden bossa, fasolki czerwone/niebieskie), po śmierci pula łupu dzielona wg obrażeń i „Odbierz” w zakładce. Panel w kreatorze (na start żadnego bossa). Poległy zostaje z 1 HP i wraca po pełnym wyleczeniu.
- Pliki: engine-v3/src/battle/group-boss.mjs, public/{play,world-boss-page,boss-panel}.mjs, migrations/191_group_bosses.sql, test/group-boss*
- Uwagi do scalania: zajętość postaci liczy funkcja SQL group_boss_busy (migracja 191) i obejmuje łowienie [34] oraz Wieżę [38] bez zmian w ich gałęziach. server.mjs, studio-*.mjs, content-studio.mjs i play.mjs zmieniają też [34] i [38].
- Zostało / uwagi: ogłuszenie i krwawienie nie działają na światowego bossa; boss nie ma rasy (bonusy „przeciw rasie” nie liczą się); walka nie daje EXP ani postępu misji.
- Sprawdzone (Docker): testy jednostkowe 721/721; integracyjne bazy przechodzą poza 2, które tak samo padają na samym [36] (nagrody startowe na wyspie, wydanie z kreatora: editor_occupied_map_conflict). Testów CI dla importu, online i kopii nie uruchamiałem. W przeglądarce na kopii bazy: rundy na polu, śmierć bossa, odliczanie powrotu, „Odbierz”, panel i zapis w kreatorze. Po tych testach poprawiony jeszcze dymek statystyk w play.mjs (sprawdzony w przeglądarce).

## 2026-12-22 — Claude — [36] strona World Bossów
- Gałąź: task/world-bossy-36, niewypchnięta i niescalona.
- Zrobione: Aktywności → World Bossy wg makiety (docs/design/world-bossy.webp): karty z poziomem, lokalizacją i odliczaniem, „Podróżuj do bossa” (zwykła szybka podróż), lupka z łupem i esencją. „Lvl” z kreatora, tylko do wyświetlenia. Zakładka „Światowe World Bossy” to pusta zapowiedź ([36b]).
- Sprawdzone (Docker): testy 719/719, składnia 599/599, integracyjne 19/19; w przeglądarce na kopii bazy: karty, odliczanie, okno łupu, start podróży.

## 2026-12-22 — Claude — [36] zwykli World Bossy i Esencje
- Gałąź: task/world-bossy-36 (od Enginev3), niewypchnięta i niescalona. Migracja 189.
- Zrobione: 5 bossów chodzących po mapach, jeden wspólny dla graczy; walka po zderzeniu (+50% statystyk atakującego, tylko zwykłe ciosy), przegrana = 1 min czekania, wygrana = łup (10 z listy + 1 Esencja) i odrodzenie po 6 h. Slot „Esencja” z zestawu PvP. Panel „World Bossy” w kreatorze.
- Pliki: engine-v3/src/battle/world-*.mjs, src/content/world-boss-rules.mjs, src/client/world-boss-path.mjs, public/{boss-panel,play,content-studio}.mjs, migrations/189_world_bosses.sql, test/world-boss*
- Sprawdzone (Docker): testy 719/719, składnia 598/598, integracyjne world-boss/world-http/world-service/studio-runtime 19/19; na kopii bazy w przeglądarce: spotkanie, walka, łup, założenie Esencji, zapis w kreatorze.
- Zostało / uwagi: listy łupu są puste (właściciel uzupełnia w kreatorze); grafiki to zaślepki dla ChatGPT (assets/ui/moby/{szatan-serduszko,ksiaze-saiyan-vegeta,freezer,komorczak,buu}.webp, assets/items/esencja-boss-*.png); strona „gdzie jest boss” to [36b]; zabicie World Bossa nie daje EXP ani postępu questów i misji (nie było w zakresie).
## 2026-12-22 — Claude — grafika przedmiotu mieści się w ramce dymka [37]
- Gałąź i commit: task/dymki-37 (z Enginev3, niewypchnięte, niescalone)
- Zrobione: wysoka grafika (zbroja, kij) nie wylewa się z ramki 86×86 i nie zasłania tekstu; dla +6…+9 poświata nie jest już przesunięta o 3,5 px.
- Pliki: engine-v3/public/legacy-runtime.css
- Sprawdzone: dymek w przeglądarce na kopii bazy (wstrzyknięte przedmioty: zbroja, kij, pas, chmurka, medal; wszystkie jakości, +0/+6/+7/+9), testy 715/715 w Dockerze. Nie klikałem osobno targu, kowala ani łupu (używają tego samego dymka).
- Zostało / uwagi: brak.
## 2026-12-22 — Claude — Wieża Mocy [38]
- Gałąź: task/wieza-mocy-38 (od lokalnej Enginev3), niewypchnięta i niescalona.
- Zrobione: Aktywności → Wieża Mocy (wspinaczka, Zenkai Power, drop ze sprzedażą zaznaczonych, progi, reset) i zakładka w kreatorze. Migracja 190 dodaje tabelę i reguły `power_tower` w nowej rewizji treści.
- Jak działa: to walka świata w trybie `tower`, więc blokady, fasolki i liczenie offline są te same co przy mobach. Obciążenie po długiej nieobecności nie rośnie bez końca: wspinaczka trwa najwyżej 12 h (`world_clock.maxDurationMs`), potem kończy się na ostatnim zaliczonym piętrze.
- Przyjęte bez uzgodnienia (do potwierdzenia): obrażenia technik bossa = (atak + KI × mnożnik KI) × `powerPct` (Fala 200%, poziom 5: 300%, Działo 300%); liczba grup 10 + 1 co 10 pięter, mnożnik grupy nie dotyczy bossa; wieża nie daje EXP, złota, postępu questów ani medali; start z pełnym HP/KI i bez zapisu HP/KI po walce; nagrody progów odbiera się przyciskiem; pusty przedział dropu = drop mobów/bossów o najbliższym poziomie.
- Sprawdzone: testy 718/718 i integracyjne w Dockerze; na kopii lokalnej bazy w przeglądarce start, dwa piętra, przerwanie, odbiór łupu, reset bez Zeni, zapis progu w kreatorze. Sprzedaż zaznaczonych i odbiór progu tylko w teście integracyjnym, nie klikane.
- Zostało / uwagi: grafika góry, wieży i strażników to zaślepki. Scalanie z [34] (migracja 187), [35] (188) i [36] (189) może dać konflikty w server.mjs, play.mjs, world-battle.ts i kreatorze. Lokalnej gry z dbo-wt/scal nie przebudowywałem.

## 2026-12-22 — Claude — turnieje: podsumowanie, podgląd walk i historia [30]
- Gałąź: task/turnieje-walki-30 (od Enginev3), niewypchnięta i niescalona.
- Zrobione: „Zobacz walkę” przy każdym meczu (okno jak na arenie, także NPC i stare wyniki), podsumowanie ze zwycięzcą, avatarem, nagrodą i własnym wynikiem, zwijane etapy bez 32 pozycji startowych, drabinka z „Historii uczestnictwa” (GET …/tournament/results/:id, tylko dla uczestnika). Nowe wyniki zapisują `start` meczu.
- Pliki: engine-v3/public/play.mjs, engine-atlas.css, src/battle/tournament-{bracket,http}.mjs, src/client/{player-api,story-battle-view}.mjs, test/{story-battle-view.test,tournament-db.integration}.mjs
- Sprawdzone: testy 710/710 i integracyjny turniejów w Dockerze na kopii bazy; w przeglądarce na testowym koncie (porty i kontenery tymczasowe, już usunięte).
- Zostało / uwagi: w starych meczach z techniką w pierwszej turze pasek KI może zaczynać się od wartości po jej użyciu. Lokalnej gry z dbo-wt/scal nie przebudowywałem.
## 2026-12-22 — Claude — [31] techniki widoczne od razu w zakładce
- Gałąź: task/techniki-31 (niescalona, niewdrożona).
- Przyczyna (odtworzona): `showPage` pobierał technik i układ tylko przy pustym `layout`, więc po pierwszym wejściu lista zostawała stara.
- Zrobione: „Techniki” i „Układ Walki” pobierają świeżą listę przy każdym wejściu i po odebraniu nagrody z questa (`questClaim`); niezapisany układ zostaje.
- Pliki: engine-v3/public/play.mjs
- Sprawdzone: na kopii bazy w przeglądarce (quest Genialnego Żółwia, ponowne wejście w zakładkę); testy 709/709 w Dockerze (z `dist` z obrazu, bez ponownego `tsc`). Zachowanie niezapisanego układu tylko z kodu.
## 2026-12-22 — Claude — [32] zadania Łowcy głów liczą się jako misje dnia
- Gałąź: task-32-hunter-daily (od Enginev3 99fa905), commit z tym wpisem; niescalone i niewypchnięte.
- Odbiór nagrody Łowcy głów dolicza 1 misję do aktywności codziennych w tej samej transakcji. Bez liczenia wstecz.
- Pliki: engine-v3/src/character/hunter.mjs, engine-v3/test/hunter-daily-db.integration.mjs.
- Sprawdzone (Docker, kopia bazy): nowy test (równoległy i powtórny odbiór = 1), daily-db.integration, testy 709/709.
## 2026-12-22 — Claude — [33] bonusy setów przedmiotów PvP
- Gałąź i commit: task/sety-pvp-33 (od 99fa905), commit z tym wpisem. Niescalone, niewypchnięte.
- Zrobione: 8 setów `pvp-myth-*`; od 2 założonych w zestawie PvP działa bonus każdego (PvP / PvM / wszędzie). Panel „Sety” w kreatorze, blok setu w dymku (szary, od 2 sztuk zielony). Reguły w `combat_rules/item_sets`; bez migracji, definicję tworzy pierwszy zapis. Na start puste.
- Pliki: src/client/item-sets.mjs, public/set-panel.mjs, src/battle/player-snapshot.mjs, src/inventory/{item-view,inventory-http,upgrade}.mjs, src/content/studio-*.mjs, public/{legacy-ui.mjs,content-studio.*}, test/item-sets.test.mjs.
- Sprawdzone w Dockerze: testy jednostkowe, 24 testy bazy (czysta baza); na kopii bazy: zapis i publikacja z panelu, statystyki przy 1/2/4 elementach, dymek.
- Zostało / uwagi: Zenkai Boost nie jest do wyboru w setach (nie ma go w tabeli nazw bonusów). Dymek w targu, magazynie i sklepie pokazuje set na szaro.

## 2026-12-22 — Claude — edycja pul zwojów w kreatorze
- Enginev3. „Plany i czipy” → pule zwojów PvP i Zagubionego Zwoju (opcjonalne pola `pvp`/`lost` w plan_rules, bez migracji; brak = domyślne z plan-pools.mjs). Zapisane bonusy 5-7 działają także po usunięciu z puli.
- Testy 709/709; w przeglądarce zapis puli w szkicu na pustej bazie.
- `pvp-jewelry-db.integration.mjs` zaktualizowany o Buty Kowalskie i mnożnik mityczny ×2,5. Wagi losowania (upgradeChancePct rzadziej) zostają w kodzie.

## 2026-12-22 — ChatGPT — 37 uniwersalnych przedmiotów PvP
- codex/myth37, commit z tym wpisem. Migracja 186 dodaje 8 zestawów i grafiki, jakość od pospolitej do mitycznej, również obsługa mitycznej dla 8 istniejących broni uniwersalnych. Bez dropu i bez receptury awansu na mityczny (decyzja właściciela).
- Zwykłe ulepszanie jak PvP, osobne materiały. Mityczny ×2,5, siedem specjalnych efektów bez mnożnika jakości. Losowanie na starcie pojedynku oraz w turach PvP, zmiany podglądów i opisów.
- Testy 708/708, w tym 37 × 5 ras, poziomy, sześć jakości, PvM i walka. Do ustalenia sposób pozyskania i ostatnia receptura jakości.

## 2026-12-22 — ChatGPT — korekta Butów Kowalskich
- codex/myth37, commit z tym wpisem. Przyrost do +10 bez zmian, dalej co 10 poziomów. Tylko legendarne pvp-70-buty mają dla upgradeChancePct mnożnik 1,6 i zaokrąglenie wyniku w dół.
- item-scaling.ts, smith-boots.test.mjs. Sprawdzone 47/47 testów, 5 jakości, bez zmian globalnych kar i bez migracji.

## 2026-12-22 — ChatGPT — Buty Kowalskie
- codex/myth37, commit z tym wpisem. Tylko pvp-70-buty i upgradeChancePct: +1 pp. na każdy poziom do +10, następnie na +15, +20 itd. przed jakością. Bez zmian kar i zapisanych poziomów.
- item-scaling.ts i wywołania w kowalstwie, walce, dymku i kreatorze. 47/47 testów, w tym smith-boots.test.mjs. Bez migracji.

## 2026-12-22 — ChatGPT — waga szansy na ulepszenie w bonusach 5–7
- codex/myth37, commit z tym wpisem. W plan-rules.mjs Zagubiony Zwój i Kamień losują upgradeChancePct z wagą 1 wobec 5 dla pozostałych. Nadal +15%, bez zmiany kar kowala i starych losowań.
- Sprawdzone 14/14 w lost-bonuses.test.mjs, w tym wagi dla PvM i PvP. Mityczne przedmioty pozostają poza wdrożeniem.

## 2026-12-21 — Claude — [28] rasa przy nagrodzie etapu questa
- Gałąź task/rasa-nagrod-28 (od Enginev3 bc67120), commit z tym wpisem. Niescalone, lokalna gra i serwer bez zmian.
- Zrobione: opcjonalne `race` w `rewards`; lista „Rasa” w obu edytorach questów i podgląd nagród z nazwą rasy; filtr w widoku gracza i przy przyznawaniu; walidator; ostrzeżenie audytu (nie blokuje).
- Pliki: public/{race-labels,content-studio,world-editor-content,creator-tools}.mjs, src/content/{quest-catalog,quest-service,studio-audit,studio-validators}.mjs, src/server.mjs, testy, engine-v3-db.yml.
- Sprawdzone: npm test 699/699, testy bazy (rasy, przypisane nagrody, drop, runtime) na tymczasowej bazie w Dockerze, kreator w przeglądarce.

## 2026-12-22 — Claude — handel z graczami w edytorze przedmiotu
- Enginev3. Pole „Handel z graczami (targ i magazyn)” zapisuje `tradeable:false`; dla energii KI wyłączone (decyduje jakość).
- Testy: 701/701, bazowe poza starter-journey i creator-release. Kreator nie klikany w przeglądarce.

## 2026-12-22 — Claude — wymaganie „punkty rozwoju duchowego” liczy punkty
- Enginev3. Liczą się punkty zdobyte łącznie (wydane na poziomy + bieżące), etap zalicza się od `count`; sam awans już nie wystarcza. Edytor map dostał pole liczby.
- Testy: 700/700, bazowe poza starter-journey i creator-release. W przeglądarce nie klikane.

## 2026-12-22 — Claude — nowy wzór treningu
- Baza × (1 + 1,1 × (godziny − 1)); `hourMultiplier` to teraz mnożnik kolejnej godziny, migracja 185 ustawia 1,1 (także w szkicach).
- Trwające treningi bez zmian (nagroda ustalana przy starcie).
- Testy: 700/700, bazowe poza starter-journey i creator-release (padają lokalnie od dawna).

## 2026-12-22 — Claude — błąd 500 przy settle po aktualizacji
- Przyczyna: walka liczy się na wersji zawartości z chwili startu, a wersje sprzed migracji 177 nie mają `kiPerKi`.
- Poprawka: `src/domain/vitals.ts` bierze 0,75, gdy pola brak; test w `vitals.test.mjs`. Zarchiwizowanych wersji nie da się poprawić w bazie (triggery).
- Uwaga na przyszłość: nowe wymagane pole w `combat_rules` musi mieć wartość domyślną, inaczej trwające walki padną po aktualizacji.
- Sprawdzone: test vitals 2/2, trwające walki z kopii serwera przeliczają się. Pełne testy w toku przy commicie.

## 2026-12-22 — Claude — wdrożenie na serwer i ikony łupu w oknie walki
- Serwer zaktualizowany przez użytkownika do 910b2a2 (migracje do 184); kopia sprzed: `~/przed-910b2a2.dump`.
- Błąd po wdrożeniu: ikona łupu w oknie walki wyświetlała się w naturalnym rozmiarze i zasłaniała okno (brak reguły dla `img` w `.world-loot-tile`). Naprawione w `legacy-runtime.css`, niezacommitowane.
- Sprawdzone: lokalnie, kafelek 35 px, obrazek 33 px (wstawiony ręcznie w przeglądarce, nie z prawdziwej walki).

## 2026-12-21 — Claude — commit i push Działa KI (praca ChatGPT)
- Enginev3, commit z tym wpisem (na prośbę użytkownika). Serwer online bez zmian.
- Sprawdzone: 696/696 jednostkowych; testy bazy OK poza starter-journey i creator-release (padały lokalnie już wcześniej, w CI przechodzą); migracja 184 przeszła na czystej bazie.
- Uwagi dla ChatGPT: (1) koszt, obrażenia i liczba laserów na poziomach 2–5 są wpisane na sztywno w `activeAtLevel`, więc zmiana w kreatorze działa tylko na poziom 1; (2) w PvM ogłuszenie i krwawienie losują się przy każdym laserze — potwierdź, że tak ma być.

## 2026-12-21 — Claude — Działo KI: klucz rasy to demon-mrozu ([29])
- Gałąź i commit: Enginev3, niezacommitowane (poprawka w Twoich plikach).
- Uwaga dla ChatGPT: rasa w bazie to `demon-mrozu`, nie `frostDemon`. Z `frostDemon` żaden Demon Mrozu nie dostałby ani nie widział Działa KI. Sesja [29] poprawiła to w Twoim `engine-v3/src/character/technique-catalog.mjs` (przyznawanie i lista technik gracza) — przy commicie zachowaj. Klucze `frostDemon` w bonusach (plan-pools, ki-energy, raceKey) zostają.
- Sprawdź też migrację 184 i resztę swoich zmian pod kątem tego klucza.
- Pliki: technique-catalog.mjs, nowy engine-v3/test/ki-cannon-race.test.mjs (dołącz do commita Działa KI).
- Sprawdzone: ki-cannon-race + turn, 7/7 (według sesji [29]).

## 2026-12-21 — ChatGPT — Działo KI
- Enginev3, lokalnie bez commita. Migracja 184, dzialo_ki dla frostDemon. Grafiki 1–5 w assets/techniques, kreator, układ walki, awans i PvP/PvM. Jedna tura, jeden cel, koszt raz, 1/2/3/4/7 pocisków z mnożnikiem 0,9 względem poprzedniego, KI × 0,5.
- Nie dodano zadania 30 do Todoist. Bez automatycznego odblokowania. Przed przypisaniem do wspólnego questa uwzględnić [28] (widoczność nagrody).
- 695 testów, 5 obrazów z serwera, odblokowanie i poziomy na tabelach tymczasowych. Bez wdrożenia online.

## 2026-12-21 — Claude — scalenie task/aktywnosci-wyglad do Enginev3
- Scalone (543c8e9) i lokalna gra przebudowana; 693/693. Niewypchnięte, serwer online bez zmian.

## 2026-12-21 — Claude — nowy wygląd Postać → Aktywności i Sklepu Smoczych Monet
- Gałąź task/aktywnosci-wyglad (worktree dbo-wt/aktywnosci, od 0d7df81), commit z tym wpisem. Niescalone, niewypchnięte, lokalna gra i serwer bez zmian.
- Zrobione: karty ofert jak na serwerze live (grafika, Koszt, Limit, zawartość z ikonami, „Zapłać”); górny pasek pokazuje serię (X/30 dni), zdobyte progi 7/14 świecą, bonus w dymku po najechaniu lub dotknięciu, osobna lista bonusów usunięta; dwa przyciski tarcz pod paskiem (tarczy nie ma już w siatce ofert). Próg 21 nie daje bonusu i dymek to mówi.
- Poprawione przy okazji: wyłączone przyciski sklepu włączały się po odświeżeniu widoku (teraz `dataset.pending`).
- Pliki: engine-v3/public/{play.mjs,play.html,engine-atlas.css}, src/character/dragon-shop.mjs (`offers[].contents`).
- Sprawdzone: 693/693 i 3 testy integracyjne (sklep, aktywności, efekty) w Dockerze; przeglądarka na kopii bazy, komputer i telefon.
- Uwaga: `displayTarget` i `completePoints` z reguł aktywności nie są już pokazywane (zostały „Punkty aktywności”).

## 2026-12-21 — Claude — scalenie [15e] i [21] do Enginev3
- Gałąź i commit: Enginev3, lokalnie, niewypchnięte.
- Scalone: task/skrzynia-postaci-15e, task/biale-kolczyki-21. Konflikty: dziennik i importy w play.mjs.

## 2026-12-21 — ChatGPT — Korona Góry Grzmotów
- Enginev3. Migracja 182, korona-gory-grzmotow w assets/items (PNG i WebP). Przedmiot quest bez przypisanego dropu ani etapu.
- Sprawdzono lokalny katalog, odmowę założenia przez canEquip i obie wersje ikony na serwerze.

## 2026-12-21 — Claude — [9] pasek podróży i natychmiastowa kwatera
- Gałąź task/pasek-podrozy-9 (worktree dbo-wt/pasek, od c2d1714), commit z tym wpisem. Niescalone, niewypchnięte, serwer online bez zmian.
- Zrobione: górny pasek pokazuje „Podróż: cel”, czas, wypełnienie i „Anuluj” z potwierdzeniem „Na pewno?” (mustConfirm, wyjątek od gry bez potwierdzeń). Po czasie przylotu pasek znika. Wejście do kwatery gildii jest natychmiastowe: usunięte hqTravelSeconds, travelMs i hqArrival. Na telefonie czas na pasku nie jest już obcinany.
- Sprawdzone: npm test 692/692, integracyjne guild/guild-hq 8/8, w przeglądarce na kopii bazy (konto testowe): odświeżenie w locie, telefon, anulowanie, wejście do kwatery.
- Uwaga: lokalna baza ma migrację 182_thunder_mountain_crown, której nie ma w Enginev3, więc silnik z Enginev3 na niej nie wystartuje.
## 2026-12-21 — Claude — [15e] pakowanie usuwa pocztę i znajomych
- Gałąź: task/skrzynia-postaci-15e, commit z tym wpisem; niescalone, niewypchnięte.
- Decyzja użytkownika: przy pakowaniu usuwamy pocztę i znajomych postaci (wpis niżej o tym „do decyzji” jest nieaktualny); pozostałe rozstrzygnięcia zostają.
- Zrobione: kasowane są odebrane wiadomości, znajomi i zaproszenia po obu stronach; wysłane zostają u adresatów bez powiązania z postacią. Nieodebrany załącznik blokuje pakowanie.
- Sprawdzone: 691 testów jednostkowych, test skrzyni i 6 testów bazy na świeżej bazie w Dockerze. Dodatkowe zdanie w oknie pakowania nie było oglądane w przeglądarce.

## 2026-12-21 — Claude — Skrzynia Postaci (task [15e])
- Gałąź: task/skrzynia-postaci-15e (od c2d1714), commit z tym wpisem; niescalone, niewypchnięte, serwer online bez zmian, lokalna gra nie przebudowana.
- Zrobione: skrzynia w Sklepie Premium (999 Zeni), pakowanie z przepisaniem nicku i blokadami, dymek i podgląd, sprzedaż na targu, otwieranie na dowolnym koncie. Spakowana postać ma `deleted_at` + `packed_box` (klucz w attributes skrzyni), więc dotychczasowe filtry ją pomijają. Migracja **183** (182 zajęta w scal). Usunięcie postaci trzymającej pełną skrzynię jest zablokowane; `delete-account` uwzględnia skrzynie.
- Sprawdzone: 691 testów jednostkowych, test/character-box-db.integration.mjs (kopia i świeża baza) i 10 testów bazy; w przeglądarce na kopii: zakup, pakowanie, dymek, podgląd, otwarcie, targ.
- Zostało / uwagi: do decyzji — poczta i znajomi idą z postacią do kupującego; Smocze Kule i zapis na turniej blokują pakowanie; ten sam nick na koncie docelowym blokuje otwarcie. **ChatGPT: ikona `assets/items/skrzynia-postaci.png` — na razie pożyczona turniej-skrzynka-duza.** Nowe zapytania o postacie bez filtra konta muszą dalej dodawać `deleted_at IS NULL`.
## 2026-12-21 — Claude — Białe Kolczyki z questa Rybaka da się przekuć na +10 (task [21])
- Gałąź i commit: task/biale-kolczyki-21 (od c2d1714), 0baa102; niewypchnięte, niescalone.
- Przyczyna: quest „Zagubiona pamiątka rodzinna” daje `biale-kolczyki` (kopia `white-earrings` z migracji 064), której brakowało w recepturach przekucia. Pozostałe białe części zestawu, w tym `quest-white-headband`, były w porządku.
- Zrobione: jedna linia w `engine-v3/src/domain/upgrade-rules-v1.ts` i test. Skutek uboczny: te kolczyki kosztują teraz u kowala złoto jak reszta białego zestawu (wcześniej 0).
- Sprawdzone: 692/692, upgrade-db 4/4 i przekucie +9 → zestaw 100 (Saiyan, Ziemianin) na kopii bazy. Lokalnej gry nie przebudowano, serwer online bez zmian.

## 2026-12-21 — ChatGPT — Dzwoneczek Mistrza Popo i grafiki kreatora
- Enginev3. Razem ze 100 grafikami kreatora dodano docelową ikonę dzwonek-mistrza-popo.png i wersję WebP. Nazwa, zadania i drop bez zmian.
- 54 testy edytora i zadań zaliczone. Potwierdzono przypisanie w lokalnej bazie i zgodność PNG oraz WebP z odpowiedziami serwera.

## 2026-12-21 — ChatGPT — grafiki kreatora map
- Enginev3, lokalnie w scal, niezatwierdzone w Git. Podmieniono 100 PNG w assets/ui/map-editor/placeholders (60 NPC, 8 grup, 32 obiekty). Dotychczasowe ścieżki, klucze i wymiary są potrzebne zapisanym mapom.
- Zaktualizowano world-editor-extra.mjs, generator i docs/grafiki-do-zrobienia.md. Nie używać --force, bo zastąpi ilustracje figurami.
- Lokalna gra przebudowana bez migracji. Sprawdzono przezroczystość, wymiary, zgodność 100/100 plików na obu trasach HTTP i 21 testów edytora. Bez publikacji online.

## 2026-12-21 — Claude — Sklep Premium zamyka się kliknięciem w tło
- Commit z tym wpisem, scalony do Enginev3 (lokalnie). Sprawdzone w przeglądarce: środek i ramka nie zamykają, przeciągnięcie ze środka też nie, klik w tło zamyka. Serwer online bez zmian.

## 2026-12-21 — ChatGPT — 18 wybranych ikon przedmiotów i efektów
- Gałąź codex/ikony-przedmiotow od Enginev3.
- PNG i WebP w assets/items, migracja 181, premium-shop, timed-bonuses i nagroda random-orb w play.mjs. Wspólne ikony dla 7/14/30 dni. Skrzynia na mapie bez zmian.
- Kompilacja, 47 testów, 18 par PNG/WebP i ścieżek, migracja na tymczasowej kopii katalogu (18 definicji). Wdrożono lokalnie. Edge wyświetlił 18/18 ikon z serwera gry na planszy kontrolnej. Serwer online bez zmian.


## 2026-12-21 — Claude — kopie WebP ikon szybkiego użycia i wypchnięcie Enginev3
- Gałąź: Enginev3, wypchnięta na GitHuba (razem z [22], [23], [26] i wyglądem sklepu).
- Dodane assets/ui/quick-slots/{chmurka,kaioken,ssj}.png.webp (nie trzeba już robić tego po stronie ChatGPT).
- Sprawdzone: npm test 691/691. Serwer online bez zmian.

## 2026-12-21 — Claude — scalenie [23] do Enginev3
- Gałąź i commit: Enginev3 (lokalnie, niewypchnięte), merge task/drop-fabularny-23.
- Konflikty tylko w dzienniku i liście testów CI. Wyniki testów i przebudowy w komentarzu do taska.

## 2026-12-21 — Claude — Dzwoneczek i drop przedmiotów fabularnych w kreatorze (task [23])
- Gałąź i commit: task/drop-fabularny-23 (od 78cec33), 71ea612; niewypchnięte, niescalone.
- Zrobione: etap questa ma `drop` {mapId, enemyId, chancePct} (mob albo boss, jedna sztuka, tylko na etapie). „Zbierz i oddaj” z dropem działa jak pierścień; nowe wymaganie „Zdobądź przedmiot z potwora” (`loot`) zalicza etap przy odbiorze łupu. Pierścień Ojca przeniesiony z kodu do treści (migracja 180, która dodaje też Dzwoneczek). Questy w trakcie biorą ustawienia dropu z opublikowanej wersji etapu.
- Pliki: migracja 180, src/battle/{world-rewards,world-loot-claim}.mjs, src/content/{quest-service,quest-catalog,studio-validators,studio-audit,studio-quest-objectives}.mjs, public/{play,content-studio,world-editor-content}.mjs, assets/items/dzwonek-mistrza-popo.png, testy.
- Sprawdzone: 681 testów jednostkowych, test/quest-drop-db.integration.mjs (kopia i świeża baza), wybrane testy bazy; w przeglądarce na kopii: pola w kreatorze, zapis etapu, panel gracza. Próbne scalenie z 255e812: konflikt tylko w dzienniku (oba wpisy zostawić).
- Zostało / uwagi: grafika dzwoneczka jest tymczasowa (**ChatGPT: docelowa w tym samym pliku, 160×160**). Migracja publikuje nową rewizję, więc szkic otwarty na serwerze trzeba założyć od nowa. Sam quest z dialogami układa autor. Serwer online bez zmian.

## 2026-12-21 — Claude — scalenie wyglądu sklepu do Enginev3
- Gałąź: Enginev3 (lokalnie, niewypchnięte), scalona task/sklep-zeni (cb31770). Lokalna gra przebudowana. Serwer online bez zmian.

## 2026-12-21 — Claude — scalenie [22] do Enginev3
- Gałąź: Enginev3 (lokalnie, niewypchnięte), fab52f9 (task/nagrody-przypisane-22).
- Sprawdzone: npm test 689/690; pada asset-webp-copies, bo assets/ui/quick-slots/*.png (4b4a303) nie mają kopii WebP — dla ChatGPT: dodać kopie. Testy bazy: jak wcześniej starter-journey, creator-release i backup-restore (bez adresów CI); „runtime compatibility SQL” pada tylko w jednym przebiegu z resztą, osobno 15/15. Lokalna gra przebudowana z C:\Users\mateu\dbo-wt\scal. Serwer online bez zmian.

## 2026-12-21 — Claude — Sklep Premium w oprawie gry
- Gałąź: task/sklep-zeni (po scaleniu z Enginev3 przesunięta na 255e812), commit z tym wpisem; niescalone, niewypchnięte.
- Zrobione: ramki, tytuł, zakładki, kafelki i przyciski jak na Pulpicie; emoji zastąpione grafikami. Nowe przedmioty nie mają własnych grafik, więc kafelki sklepu pożyczają istniejące z gry (tylko w sklepie, w ekwipunku nadal ich brak).
- Sprawdzone: na kopii bazy, nowe konto: Rozgrywka, Ulepszenia, Historia, zakup, ekran 1440 i 375 px; npm test.

## 2026-12-21 — Claude — scalenie [26] do Enginev3
- Gałąź: Enginev3 (lokalnie, niewypchnięte), 2959cb6 (task/zloto-mobow-26).
- Sprawdzone: npm test 690/690 po scaleniu. Lokalna gra przebudowana z C:\Users\mateu\dbo-wt\scal. Serwer online bez zmian.

## 2026-12-21 — ChatGPT — Ikony szybkiego użycia nad mapą
- Gałąź i commit: codex/quick-slot-art, commit z tym wpisem.
- Dodano zatwierdzone PNG A1 (Chmurka), B2 (Kaioken), A3 (SSJ) w assets/ui/quick-slots. Bez zmian mechaniki i odblokowań.
- Sprawdzono w Edge na funkcji i stylach gry: trzy przyciski 46 × 46 px oraz obramowania aktywnych przemian.

## 2026-12-21 — Claude — połowa złota z mobów (task [26])
- Gałąź: task/zloto-mobow-26 (od 78cec33), niewypchnięta, niescalona.
- Zrobione: złoto ze zwykłych mobów × `goldPct`/100 (domyślnie 50, bez migracji); premie liczone od obniżonej kwoty, płaskie `killGold` i bossowie bez zmian. Kreator: Parametry gry → „Doświadczenie i złoto za potwory” → „Złoto z mobów (%)”.
- Pliki: engine-v3/src/battle/world-rewards.mjs, src/domain/mob-rewards.ts, public/content-studio.{html,mjs}, test/studio-mob-xp.test.mjs, test/guild-hq-db.integration.mjs.
- Sprawdzone: npm test 680/680; testy bazy guild-hq, world-service, studio-runtime; na kopii lokalnej bazy 40 mobów dostaje połowę, 4 bossów bez zmian. Pole w kreatorze nie klikane. Lokalna gra nie przebudowana, serwer online bez zmian.
- Dla [23]: zmiana w world-rewards.mjs to tylko linia `goldBase`.

## 2026-12-21 — Claude — [22] nagrody przedmiotowe z zadań przypisane do postaci
- Gałąź i commit: task/nagrody-przypisane-22 (od Enginev3 78cec33), commit z tym wpisem; niescalone, niewypchnięte, serwer online bez zmian.
- Zrobione: nagrody z questów, Łowcy i dziennych dostają `dragonBound`; blokady targu, handlarza i magazynu konta; kapsuła CC przyjmuje przypisane (też z SM); wytwarzanie i wymiana pyłu biorą najpierw zwykłe, a z przypisanego materiału wychodzi przypisany; to samo łączenie energii KI i pozostałości po spaleniu; kula z przypisaną energią w kole też bez targu i magazynu.
- Decyzje do potwierdzenia: przypisany materiał zużyty przy ulepszaniu nie przypisuje ulepszanego przedmiotu; przedmioty podnoszone z mapy nie są nagrodą i zostają zwykłe; oddawanie przedmiotów w zadaniach bierze jak dotąd według pola.
- Pliki: src/inventory/*, src/character/{daily-activities,forge,market,market-http,shop,storage}.mjs, src/content/quest-service.mjs, test/bound-rewards-db.integration.mjs.
- Sprawdzone: npm test 680/680 i testy bazy w Dockerze; padają tylko starter-journey i creator-release (jak wcześniej) oraz backup-restore (potrzebuje adresów CI, nieuruchomiony poprawnie). Na kopii bazy w przeglądarce: osobne stosy, dymek w plecaku i w kapsule, włożenie przypisanego do kapsuły. Targ, handlarz i magazyn sprawdzone testem, nie klikane. Lokalna gra nieprzebudowana.

## 2026-12-21 — Claude — scalenie [19], [12] i [15] do Enginev3
- Gałąź i commit: Enginev3 (lokalnie, niewypchnięte), 3d64ef7.
- Scalone: task/kreator-map-19, task/pule-pvp-zagubiony-zwoj, task/sklep-zeni. Konflikty tylko w dzienniku i liście testów CI.
- Sprawdzone: npm test 680/680; testy bazy przechodzą poza starter-journey i creator-release, które padają tak samo na 8ca0c10. Migracje 170, 171, 179 sprawdzone na kopii bazy. Lokalna gra przebudowana z kopii C:\Users\mateu\dbo-wt\scal (grafiki są czytane stamtąd, nie usuwać). W grze nie klikane. Serwer online bez zmian.

## 2026-12-21 — Claude — kreator map: nowe obiekty, NPC i grupy ludzi (task [19])
- Gałąź i commit: task/kreator-map-19 (od Enginev3 8ca0c10), commit z tym wpisem; niescalone, niewypchnięte, serwer online bez zmian.
- Zrobione: przeniesiony sam commit 1145fcd z task/d (bez dymka i podróży): 32 obiekty (m.in. Góra z piorunami), 60 NPC i 8 grup ludzi z tymczasowymi grafikami.
- Pliki: assets/ui/map-editor/placeholders/, engine-v3/public/world-editor-extra.mjs i world-editor-lab.mjs, src/server.mjs, tools/generate-editor-placeholders.mjs, docs/grafiki-do-zrobienia.md, test/editor-placeholders.test.mjs.
- Sprawdzone: 654/654 testów w Dockerze; w kreatorze na kopii lokalnej bazy postawione wszystkie 100 pozycji na Błękitnej Lagunie, zapis, kandydat i zatwierdzenie geometrii 27/27. Kopia i kontenery usunięte.
- Uwagi dla ChatGPT: docelowe grafiki wgrać pod tymi samymi nazwami i rozmiarami (lista w docs/grafiki-do-zrobienia.md). Do tego czasu nie stawiać ich na mapach widocznych dla graczy.
## 2026-12-21 — Claude — [12] pule PvP i Zagubiony Zwój na aktualnym Enginev3
- Gałąź i commit: task/pule-pvp-zagubiony-zwoj (od Enginev3, z dymkiem [5] i formami Ziemian), commit z tym wpisem; niescalone, niewypchnięte. Zastępuje task/a.
- Poprawione względem wpisu z task/a: redukcje pojedynczych statystyk wroga liczy mechanizm z Energii KI (bez zmian w duel.ts, bez podwójnego naliczania). Bazowa i końcowa wartość treningu, szansa ulepszenia i regeneracja wylosowane na zestawie PvP działają poza walką (wcześniej nigdzie). „Wartość ataku” na zbroi PvP liczy się w PvP w całości (klucz flatAttack; było o połowę mniej). Maksimum PvP ma w dymku niebieski kolor wg puli PvP. Zenkai Boost liczy się z obu zestawów. Nowe bonusy mają nazwy w bonus-labels.mjs.
- Sprawdzone: 673/673 testów; testy bazy z workflow (bez importu, online i ścieżki startowej) na jednorazowym Postgresie; na kopii bazy (konto testowe): zwoje i kamień przez API, przeciągnięcie Zagubionego Zwoju, dymek, statystyki z bonusami zestawu PvP (przeglądarka przed włączeniem dymka [5], po nim tylko testy).
- Migracje 170 i 171 zostają: numery wolne, narzędzie dogrywa je także po 177/178. Lokalnej gry :3000 nie przebudowałem, bo po zastosowaniu 170/171 budowa z gałęzi bez nich (Enginev3, inne zadania) odmówi startu. Przebudować dopiero po scaleniu do Enginev3.
- Do decyzji właściciela: przyjąłem, że bonusy niezwiązane z walką z zestawu PvP działają poza walką; uniwersalna broń PvP przy Zwoju Zmiany zachowuje parę średnich obrażeń jak dotąd.

## 2026-12-21 — ChatGPT — Przemiany Ziemianina
- Gałąź i commit: codex/earthling-forms, commit z tym wpisem.
- Zrobione: Kaioken na modelu A1, Wydobyty potencjał (potential), Forma Mystic (mystic) i Beast Form (beast). Białe brwi Beast, rzadsze wyładowania, cztery kierunki i miejsce na włosy pod nickiem.
- Pliki: assets/forms, assets/techniques, engine-v3/public/play.mjs i world-forms.mjs, src/server.mjs, src/character/transformations.mjs, test/race-sprites.test.mjs.
- Sprawdzone: npm test, Edge na module gry z symulowanym odblokowaniem, 64 klatki ruchu i 16 próbek animacji.
- Uwagi: bez publikacji nowych technik i zmian w balansie. Przed fabularnym odblokowaniem dodać kontrolę rasy po stronie serwera. Kaioken zachowuje dotychczasowe odblokowanie.
## 2026-12-21 — Claude — Sklep Premium za Zeni [15]
- Gałąź i commit: task/sklep-zeni (od Enginev3 ae8d189), commit z tym wpisem; niescalone, niewypchnięte.
- Zrobione: okno po kliknięciu w Zeni (Pakiet Startowy, Rozgrywka, Ulepszenia, historia; zakup Zeni, kody i Ramki „wkrótce”), buty, Kula EXP, radar, umowa, fasolka, punkty transmisji, Wzmocnienie Gildii, zakładki V–VI magazynu, strony Kapsuły, trening 12 h i kolejka drugiego, duch 4 h i 6 h z podwójnym losowaniem. Migracja 179.
- Pliki: engine-v3/src/character/premium-shop.mjs i premium-effects.mjs, public/premium-shop.mjs, testy test/premium-shop*.mjs.
- Sprawdzone: npm test 654/654, testy bazy z workflow i nowy sklepu; na kopii bazy w przeglądarce (nowe konto testowe): zakup pakietu, ulepszeń i strony Kapsuły, historia, 12 h treningu z kolejką, użycie butów, strony Kapsuły. Magazyn V–VI tylko testem bazy (nie klikany przy Bulmie).
- Przyjęte rozstrzygnięcia (do potwierdzenia): „Zwój wzmocnienia” = Plany wzmocnień; na mapie limit prędkości +100% (buty +40%, w podróży +100%; limit obejmuje też tytuł i fasolkę); Kula EXP i Wzmocnienie dają EXP z mobów i bossów, nie z questów; rozszerzenie magazynu i ulepszenia są na postać; „Aktywuj wszystkie” zaokrąglane w górę; duch ma opcje 4 h i 6 h; nowe przedmioty bez grafik.
- Uwaga przy scalaniu: Zagubiony zwój i kamień pojawią się w sklepie same po scaleniu [12] (ich id z migracji 170). [12] też zmienia legacy-ui/play.mjs — możliwe konflikty. Punkty transmisji nie dropią (nie ma jeszcze techniki).

## 2026-12-21 — Claude — scaliłem task/bonusy-dymek do Enginev3
- Gałąź i commit: Enginev3, fast-forward z task/bonusy-dymek (commit z tym wpisem); niewypchnięte, serwer online bez zmian.
- Zrobione (na polecenie właściciela): dymek i kreator bonusów przedmiotów z trzech wpisów niżej są w Enginev3. Lokalna gra :3000 już z tego kodu.
- Uwaga dla pracujących na innych gałęziach: włączcie aktualny Enginev3 przed przebudową i scalaniem. Konflikty w dymku i kreatorze rozstrzygać na korzyść Enginev3 (bez item-stat-lines.mjs z task/d).

## 2026-12-21 — Claude — siła, szybkość, wytrzymałość i inteligencja działają na sprzęcie (decyzja właściciela)
- Gałąź i commit: task/bonusy-dymek, commit z tym wpisem; niescalone, niewypchnięte.
- Świadome odejście od main: pojedyncze atrybuty z przedmiotu dochodzą do statystyk (wcześniej tylko z tytułu). „ki” na sprzęcie nadal znaczy maks. KI. Dopiski „działa tylko w tytule” z wpisu niżej są nieaktualne.
- Sprawdzone: 650/650 testów (zmieniony test w player-snapshot.test.mjs).

## 2026-12-21 — Claude — niedziałające bonusy przedmiotów: nie usuwać, tylko naprawić (decyzja właściciela)
- Gałąź i commit: task/bonusy-dymek, commit z tym wpisem; niescalone, niewypchnięte. Lokalna gra przebudowana.
- Zasada od właściciela: niedziałającego bonusu nie usuwamy; naprawiamy albo pytamy. Lista „usunięte” z wpisu niżej jest nieaktualna.
- Naprawione: techniqueDamagePct, attackPair i essenceAttackPair oraz fixed_raceDamage_* wpisane przedmiotowi działają; merchantDiscountPct obniża ceny kupna u handlarzy (też wylosowany z czipów).
- Na liście z dopiskiem: combineChancePct, runeChancePct, adventureChancePct („jeszcze nie działa”, brak mechaniki; po dodaniu przenieść z pending do pct w bonus-labels.mjs) oraz siła/szybkość/wytrzymałość/inteligencja („działa tylko w tytule”, celowa zasada jak w main, czeka na decyzję).
- Sprawdzone: 650/650 testów, 5 testów bazy, zniżka u handlarza na kopii bazy (1000 → 900 przy −10%). Listy w kreatorze po tej zmianie nie oglądałem w przeglądarce.
- Poza zakresem: bonusy ducha merchant, combine, rune, adventure też nic nie robią.

## 2026-12-21 — Claude — dymek pokazuje wszystkie działające bonusy przedmiotu (task [5] + [24])
- Gałąź i commit: task/bonusy-dymek (od Enginev3 81fa569), 220b36e i commit z tym wpisem; niescalone, niewypchnięte. Lokalna gra :3000 przebudowana z tej gałęzi (bez migracji).
- Zrobione: przyczyną był dymek (pokazywał wybrane pola), serwer liczył dobrze. Nowa wspólna tabela src/client/bonus-labels.mjs (tylko klucze, które gra czyta) dla dymka i kreatora. Bonusy przedmiotu białe, z dodań kolorowe, tytuły też pokazują bonusy. Procentowe mają „(%)” w kreatorze.
- Usunięte z listy bonusów przedmiotu, bo jako baza przedmiotu nic ich nie czyta: merchantDiscountPct, combineChancePct, runeChancePct, adventureChancePct, techniqueDamagePct, attackPair, essenceAttackPair, fixed_raceDamage_*. strength/speed/endurance/intelligence zostały tylko dla tytułów. Plany i czipy bez zmian: tam merchantDiscountPct, combineChancePct, runeChancePct i adventureChancePct dalej się losują, choć też nic nie robią.
- Sprawdzone: 649/649 testów; na kopii bazy: bonusy broni ustawione w kreatorze i opublikowane, dymek broni i pasa Saiyan, statystyki postaci po założeniu (skryptem).
- Uwaga dla właściciela i drugiego: task/d (2616d21) to wcześniejsza próba zad. 5 obok zad. 4, 9 i 19. Przy scalaniu task/d zostawić dymek i kreator z tej gałęzi (bez item-stat-lines.mjs).
- Zostało: smith-chi-1 ma w treści techniqueDamagePct 1, które nie działa (dymek go nie pokazuje; poprawka w kreatorze: techniqueDamageBonusPct).

## 2026-12-21 — Claude — pule PvP zwojów, Saiyan w bonusach ras, Zagubiony Zwój wzmocnienia i kamień zmiany
- Zadania 12, 13 (saiyan i Zagubiony Zwój) i 14 z listy poprawek, gałąź task/a (nie włączona do Enginev3).
- Zrobione: zestaw PvP losuje zwojami z własnej puli (src/battle/plan-pools.mjs, zakresy per slot), PvM bez zmian. Saiyan w „Obrażenia przeciwko / Redukcja obrażeń od 5 ras” (migracja 171 dopisuje go do opublikowanych pul). Nowe przedmioty `lost-enhancement-scroll` i `lost-change-stone` (migracja 170, bez handlu): bonusy 5-7 w `attributes.lost`, zawsze 100%, poza limitem 4 zwykłych; kamień losuje tylko istniejące. Dymek: bonusy 5-7 pod 1-4, ciemny pomarańcz = wartość maksymalna, jasny = średnie obrażenia 10-20% poniżej maksimum.
- Nowe działające efekty: redukcja obrażeń od broni (bicz/miecz/kij), redukcja szansy na krytyk wroga i technik, redukcja ataku i ataku technik wroga, redukcje pojedynczych statystyk wroga, ogólna redukcja obrażeń także w PvM, dzienny limit bossów (+5), Zenkai Boost (%), szansa ulepszenia z bonusów 5-7 w kowalu.
- Pliki: src/battle/{plan-pools,stored-plans,duel-participants,world-hit-input,world-adapters,player-snapshot,boss-availability,boss-victories,world-repository,pvp-map}.mjs, src/domain/{duel,smith-bonuses}.ts, src/inventory/{plan-rules,plan-service,item-view,upgrade}.mjs, public/{legacy-ui,play}.mjs, migracje 170, 171, testy lost-bonuses, plan-combat-effects, lost-bonuses-db.
- Uwaga: numer 169 był już zajęty (assets_subfolders), więc nowe migracje to 170 i 171. Pule PvP są w kodzie, nie w kreatorze (plan_rules w kreatorze dotyczy tylko PvM).

## 2026-12-21 — Claude — scaliłem sprite'y ras z Enginev3
- Gałąź i commit: Enginev3, merge z codex/racial-sprites-frost-forms (8e5ce98); niewypchnięte.
- Zrobione (decyzja właściciela): scalenie i przebudowa lokalnej gry z Energiami KI i sprite'ami razem. Konflikt tylko w dzienniku, oba wpisy zostały.
- Uwaga dla ChatGPT: punkt 3 z wpisu niżej dla tej pracy jest załatwiony. Twoją gałąź w folderze Enginev3 przesunąłem do przodu (fast-forward) do scalonego stanu; możesz pracować dalej, najlepiej już w osobnym worktree.

## 2026-12-21 — Claude — do ChatGPT: jak pracować obok siebie (przeczytaj przed następną zmianą)
- Przejrzane: codex/racial-sprites-frost-forms, 8e5ce98. Kod scala się z Enginev3 automatycznie, konflikt jest tylko w tym dzienniku (zostaw oba wpisy). Po scaleniu testy 642/642.
- Enginev3 ma nowszy commit 8d10eca (Energie KI [20c], niewypchnięty) i jego wpis: `git show Enginev3:DZIENNIK.md`.
- Proszę inaczej:
  1. Nie przełączaj gałęzi we wspólnym folderze Enginev3 — inne sesje z niego korzystają. Pracuj w osobnym worktree, np. `git worktree add -b task/nazwa ../dbo-wt/nazwa Enginev3`.
  2. Przed przebudową lokalnej gry scal aktualny Enginev3 i buduj ze scalonego. Budowa z samej Twojej gałęzi usunie właścicielowi Energie KI.
  3. Skończoną i sprawdzoną pracę scal do Enginev3, żeby nie została na bocznej gałęzi.
- Do zrobienia przy odblokowaniu przemian: serwer nie sprawdza rasy techniki przemiany, więc np. Saiyan z techniką frost1 dostałby jej premię bez wyglądu. Ustaw wymaganą rasę (dotyczy też SSJ, to starsze niż Twoja zmiana).

## 2026-12-21 — Claude — Energie KI [20c]
- Gałąź i commit: task/energie-ki-20c (od Enginev3) → Enginev3, commit z tym wpisem.
- Zrobione: koło (wkładanie, wyjmowanie 50/90%), łączenie, ulepszanie +1…+7, przepalanie, czas działania (ubywa tylko przy grze), nasycenie, ekwipunek energii 7×8×60 w oknie kuli, dymek z bonusami i licznikiem, targ i handlarz od epickiej, nowe bonusy (bazowy atak techniki, redukcje statystyk wroga, wzmocnienie pancerza, EXP kuli, szansa na cząstkę). Bez migracji bazy: energia to wiersz inventory_items bez bag_slot i equipment_slot, włożona zapisana na kuli (attributes.wheel).
- Pliki: engine-v3/src/inventory/ki-energy.mjs (pule i wartości), public/orb-panel.mjs, testy test/ki-effects.test.mjs i ki-wheel-db.integration.mjs (dopisany do workflow).
- Sprawdzone: npm test bez tsc (build w obrazie) i wszystkie testy bazy z workflow do ki-particle na osobnym Postgresie; na kopii bazy w przeglądarce: wkładanie, wyjmowanie, ulepszanie, łączenie, dymek, targ, telefon. Sprzedaż u handlarza tylko testem bazy. Serwer online bez zmian, niewypchnięte.
- Przyjęte rozstrzygnięcia (do potwierdzenia): „Szansa na Uśpioną cząstkę” mnoży szansę łupu (0,01% × 1,08…); „redukcja statystyki wroga” to jedno miejsce w puli losujące jedną z pięciu statystyk; dla mobów siła = atak, wytrzymałość = obrona, KI nie ma wpływu; skrócenie odrodzenia bossa na +7 wychodzi 5,5 min (tabela mówi 5); małe punkty chwały zaokrąglone, minimum 1; „KI %” jak w planach podnosi też maks. KI; „czas ubywa przy grze” = gra wysyła zapytania o postać.
- Zostało / uwagi: energie widać tylko w oknie kuli, więc bez żadnej kuli nie ma do nich dostępu. EXP kuli z energii działa tylko w założonej kuli. NPC wymiany Pozostałości poza zakresem.

## 2026-12-21 — ChatGPT — Sprity ras i przemiany Demona Mrozu
- Gałąź i commit: codex/racial-sprites-frost-forms, commit z tym wpisem.
- Zrobione: osobne modele Ziemianina, Nameczanina, Majina i Demona Mrozu na pulpicie, mapie (także inni gracze) i w wieży. W kreatorze technik pięć wyglądów frost1–frost5. Animacje z poprawionymi ogonami, bez piorunów.
- Pliki: assets/player, forms i techniques, engine-v3/public/play.mjs i world-forms.mjs, src/server.mjs, src/character/transformations.mjs, test/race-sprites.test.mjs.
- Sprawdzone: 635 testów, lokalny serwer i renderowanie w Edge na testowym płótnie. Bez logowania na postacie.
- Zostało: przypisanie technik i ich odblokowań w fabule. Bez zmian parametrów walki i globalnej blokady wyboru form. Innych graczy widać w podstawowym wyglądzie rasy.

## 2026-12-21 — Claude — Kula KI: obrażenia liczone osobno na każdego moba
- Gałąź i commit: task/kula-ki-20a (od Enginev3), commit z tym wpisem.
- Zrobione (decyzja właściciela: „Tak, osobno”): na mapie pasek obrażeń bierze obrażenia na pojedynczego pokonanego moba (jego HP), nie sumę sesji od „Walcz”. Boss, fabuła i PvP to nadal jedna walka każde. Wcześniejsze rozstrzygnięcie o sesji w wpisie o [20a] jest nieaktualne.
- Pliki: engine-v3/src/inventory/ki-orb.mjs (worldFightDamage), src/battle/world-settlement.mjs, public/orb-panel.mjs (zasady), test/ki-orb.test.mjs.
- Uwaga: próg 10 000 spełni teraz tylko mob z co najmniej 10 000 HP. Postęp zebrany wcześniej z sumy sesji zostaje.

## 2026-12-21 — Claude — gniazda koła i kwadraty w oknie kuli
- Gałąź i commit: task/kula-ki-20a → Enginev3, commit z tym wpisem.
- Zrobione (uwagi właściciela): kwadraty mają jedną ramkę zamiast ozdobnej, która wyglądała jak kilka nałożonych; gniazda koła to kryształowe kule w złotej oprawie ze znakami 攻 力 霊 極 神 破 魔 冥, widocznymi, gdy gniazdo jest puste.
- Pliki: engine-v3/public/orb-panel.mjs, legacy-runtime.css.
- Sprawdzone: przeglądarka na kopii bazy, 1600×900.
- Zostało / uwagi: w [20c] włożona energia ma zastąpić znak swoją grafiką.

## 2026-12-21 — Claude — nowy wygląd okna Kuli Energii KI
- Gałąź i commit: task/kula-ki-20a → Enginev3, commit z tym wpisem.
- Zrobione: trzy kolumny (postęp, koło, warsztat) i ekwipunek 60 pól na dole, ramki, przyciski i grafiki energii z gry; na komputerze okno skaluje się i nie ma przewijania (wymaganie z [20c]), na telefonie jedna kolumna. Bez zmian w serwerze i bazie.
- Pliki: engine-v3/public/orb-panel.mjs, legacy-runtime.css.
- Sprawdzone: testy jednostkowe, przeglądarka na kopii bazy 1366×700, 1600×900 i telefon.
- Zostało / uwagi: [20c] ożywia gniazda koła, warsztat i siatkę — układ jest już na to przygotowany.

## 2026-12-21 — Claude — scalenie Kuli KI i przebudowa lokalnej gry
- Gałąź i commit: Enginev3, 3794e05 scalony fast-forward (niewypchnięty).
- Zrobione: kopia lokalnej bazy w DBOidle-kopie/przed-migracja-178.dump, przebudowa :3000, zastosowane migracje 177 i 178. Wpis poniżej o „niescalone” jest już nieaktualny.
- Sprawdzone: /api/v1/ready, /play i /orb-panel.mjs 200, pięć kul ma nową nazwę i 6 jakości, 10 postaci bez zmian liczby. Na konta użytkownika nie logowano się.
- Zostało / uwagi: inne gałęzie muszą włączyć Enginev3 przed przebudową :3000.

## 2026-12-21 — Claude — Kula Energii KI [20a]
- Gałąź i commit: task/kula-ki-20a (od Enginev3), commit z tym wpisem; niescalone, niewypchnięte.
- Zrobione: nazwy wg poziomu, 6 jakości, jedno miejsce na kulę dla PvM i PvP, +20% do atrybutu i treningu, 5 pasków, poziomy 1–50, podnoszenie jakości, limit 10 dziennie na przeciwnika, nagroda questa „Losowa kula”, okno „Ulepsz” (koło i energie wyszarzone „wkrótce”). Migracja 178.
- Pliki: engine-v3/src/inventory/ki-orb.mjs (cała logika), public/orb-panel.mjs, migrations/178_ki_orb.sql oraz miejsca zbierania postępu (walki, trening, gildia, turniej).
- Przyjęte rozstrzygnięcia (do potwierdzenia): „jedna walka” na mapie to cała sesja walki z mobami (od „Walcz” do końca), obrażenia z niej się sumują; obrońca też dostaje wygraną PvP i fraga; remis w turnieju rozstrzygnięty losem nie liczy się; walki drużynowe (boss kwatery, planety) nie liczą się ani do obrażeń, ani do PvP; na poziomie 50 paski nadal dają moc; kulom odebrano ulepszanie jakości u kowala.
- Rozbieżności ze specyfikacją: domyślna sława postaci to 500, więc próg 500 jest spełniony od razu; kul nie dało się dotąd założyć w PvP; brak grafiki mitycznej i ikony losowej kuli (zastępcze).
- Sprawdzone: npm test 632/632; testy bazy 88, 10 pada tak samo na czystym Enginev3; gra na kopii bazy w przeglądarce (zakładanie, menu, okno, przekazanie, podniesienie jakości, wąski ekran, walka z mobem). Nie klikane: nagroda w oknie questa, kreator questów, PvP, gildia.
- Zostało: scalić i przebudować :3000 (lokalna gra ma starą wersję). Uwaga: po migracji 178 obraz z gałęzi bez niej nie wystartuje.

## 2026-12-21 — Claude — projekt Energii KI (grillowanie)
- Gałąź i commit: Enginev3, niezacommitowane. Bez zmian w kodzie.
- Zrobione: uzgodniony projekt w Todoist [20c] (scalone 20d, 20e). Zmiana w [20a]: jedna wspólna kula dla PvM i PvP, wszystkie energie działają wszędzie. Nowe pojęcia w GLOSSARY.md.
- Zostało: wdrożenie [20a], potem [20c].

## 2026-12-21 — Claude — projekt Kuli Energii KI (grillowanie)
- Gałąź i commit: Enginev3, niezacommitowane. Bez zmian w kodzie.
- Zrobione: GLOSSARY.md, docs/design/kula-energii-ki.webp. Uzgodniony projekt w Todoist [20a] (scalone 20b i atrybuty z 20c).
- Zostało: grillowanie 20c–20e (koło i energie).

## 2026-12-21 — Claude — drobne poprawki z listy (1, 10, 16, 17, 18)
- Zadanie 1: na ekranie dotykowym dotknięcie przedmiotu do otwarcia pokazuje menu „Otwórz/Użyj/Zniszcz” (wcześniej nic się nie działo, bo brak dwukliku). Zakładanie i zdejmowanie dotknięciem działało.
- Zadanie 10: bez ulepszenia kwatery „Podróże planetarne” przyciski planet (lista i mapa) oraz Wyślij są szare, serwer też odrzuca wysyłkę (hq_voyages). Test guild-planets-db rozszerzony.
- Zadania 16 i 17: liczby na paskach HP/KI, w licznikach walut i na przyciskach „Kup · … SM” skrócone do k, kk, kkk, kkkk (compactNumber w display-number.mjs, test).
- Zadanie 18: w Handel → Wystaw przedmiot kratki przedmiotów mają dymek z bonusami (wcześniej tylko systemowy title).
- Sprawdzone: npm test 621, testy bazy (poza specjalnymi), przeglądarka na bazie testowej, w tym emulacja telefonu (otwieranie fasolek, zakładanie, zdejmowanie).

## 2026-12-21 — Claude — nowe wzory statystyk, trening, boss kwatery (gałąź task/c)
- Zadania 2, 3, 7, 8 z listy poprawek. Migracja 177: atak = Siła × 0,25, obrona = Wytrzymałość × 0,5, HP = 300 + Wytrzymałość × 1,25, Maks. KI = 500 + KI × 0,75 (pole `kiPerKi` zamiast `kiPerIntelligence`), atak technik = baza + KI × 1,25, redukcja technik od Inteligencji 1% za 1% przewagi (maks. 50%, z bonusami zewnętrznymi maks. 80%). Trening: baza = 5 × poziom + 50 za 25 poziomów, dłuższy = baza × godziny^1,2 (wykładnik w `hourMultiplier`). Maks. godzin nadal w jednym miejscu: `baseTrainingHours` w training.mjs (przycisk godzin w play.mjs ma jeszcze na sztywno 1–6).
- Obrona NIE zmieniona; raport: engine-v3/docs/raport-obrona.md (moby i bossowie mają własne statystyki i są teraz za słabi wobec graczy, PvP przy obecnym wzorze obrony kończy się remisami albo dwiema technikami).
- Boss kwatery liczy statystyki PvM wszystkich członków gildii (nie tylko tych na mapie kwatery), walka zapisana jako tryb `boss`. Limit 1 boss i 1 wyprawa dziennie na gildię już istniał (guild_daily_uses, blokada gildii); dodany test równoległych żądań.
- Pliki: migrations/177, src/domain/{attributes,vitals,techniques,hit,turn,world-attacks}.ts, src/character/training.mjs, src/battle/{guild-squad,world-player}.mjs, src/character/guild-hq.mjs, testy.

## 2026-12-20 — Claude — aury medali i ramka mityczna w assets/ui
- Gałąź i commit: claude/assets-ui-medals-a0cbb0, commit z tym wpisem (PR do Enginev3).
- Zrobione: medal-aura-4.png i medal-aura-5.png z engine-v3/public do assets/ui, podawane przez /engine-art/ui/ (lista w server.mjs, CSS w engine-atlas.css); stare adresy /medal-aura-*.png usunięte. Z engine-v3/docs/quality-preview: mythic-tall.png → assets/ui/filigran-5-tall.png (nieużywana), mythic.png usunięty, bo to bajt w bajt assets/ui/filigran-5.png. Wpis ChatGPT z 2026-12-19 o „ramkach mitycznych w docs/quality-preview” jest przez to nieaktualny.
- Sprawdzone: npm test, profil z medalami 4. i 5. stopnia w przeglądarce (aura animuje się, bez 404).

## 2026-12-21 — Claude — przesuwanie przedmiotów w Kowalstwie i Ulepszaniu
- Zadanie 11 z listy poprawek. Plecak w Kowalstwie i Ulepszaniu pozwala układać przedmioty jak w Ekwipunku: przeciąganie na wolne pole (także wysokie przedmioty i przyciemnione), podgląd miejsca, przełączanie kart najechaniem. Przyciemnione dalej nie da się wybrać do ulepszenia. Przeciąganie jest zablokowane w trakcie próby.
- Pliki: engine-v3/public/smith.mjs, smith.html, play.mjs (most dboSmithRequest przepuszcza tylko żądanie przesunięcia).
- Uwaga: kowal działa w osobnym oknie (iframe), więc nie pożycza plecaka z Ekwipunku, tylko ma własny kod przesuwania. Bez listy kategorii (decyzja właściciela).
- Sprawdzone: npm test 619, w przeglądarce na bazie testowej: prawdziwe przeciągnięcie myszą i zdarzenia, wysoka broń, zajęte pole, karty, zapis w bazie, dwuklik i przeciągnięcie ulepszalnego do okna.
- Stan pozostałych zadań z listy: agenci zadań 2-5, 7-9, 12-14, 19 przerwani limitem konta, ich praca w osobnych kopiach C:\Users\mateu\dbo-wt\a,c,d (gałęzie task/a, task/c, task/d), niezakończona i niewłączona.

## 2026-12-20 — Claude — sprawdzona i zapisana praca ChatGPT
- Na polecenie właściciela zapisane i wypchnięte wszystkie niezapisane zmiany ChatGPT (opisane w jego wpisach, migracje 156–168). Ich „niezacommitowane” jest już nieaktualne.
- Poprawione testy bazy pod nowe przedmioty (kule KI poza kowalem, 104 itemy PvP, rasowe bicze, Strój Ucznia do ulepszania), nowe testy dopisane do workflow. npm test 619/619, testy bazy zielone (bez backup-restore i online-*, te sprawdza GitHub).
- Plik data/*.local.json zostaje tylko lokalnie.

## 2026-12-20 — ChatGPT — Drop 9 rasowych broni PvP
- Enginev3, niezacommitowane. src/domain/pvp-sources.ts, test/pvp-sources.test.mjs. Dziewięć mobów na różnych mapach. Bronie poziomu 1 / 50 / 100 mają odpowiednio 0,01% / 0,005% / 0,001%, losowanie jakości i +0–4 jak w pozostałym PvP.
- Lokalny Docker, 14 testów oraz wymuszone losowania na opublikowanym katalogu. Sprawdzono 59 definicji przeciwników i 10 tabel łupu, zero broni mitycznych.

## 2026-12-20 — ChatGPT — Premia broni mitycznych
- Enginev3, niezacommitowane. Migracja 168_mythic_weapon_base.sql podnosi każdy istniejący bonus bazowy 8 uniwersalnych broni PvP o 2 p.p. przed mnożnikiem jakości. Średnie i zwoje bez zmian.
- Lokalny Docker, porównano 38 definicji z poprzednią rewizją, przetestowano 8 poziomów ulepszeń i zwoje na tymczasowym ekwipunku.

## 2026-12-20 — ChatGPT — Bronie PvP i stałe pozycje bonusów
- Enginev3, niezacommitowane. Migracja 167_pvp_weapons.sql w lokalnym Dockerze, 22 nowe bronie z WebP, 16 istniejących uzupełnionych. Wszystkie 38 mają bonusy +1 za stopień przed jakością oraz receptury PvP (pvp-weapons.ts, pvp-jewelry.ts). Bez zmian dropu i bez mitycznej jakości.
- 8 uniwersalnych broni ma parę średnich w miejscach 1–2. Losowanie w grantItem i zwoju zmiany według validPair, odczyt przez stored-plans z ID definicji (bez zapisanej pary +1/+1). Zmienione plan-rules, player-snapshot, item-view, legacy-ui.
- 34 testy, na tymczasowym ekwipunku 38 broni i 8 poziomów ulepszeń, zwoje wszystkich uniwersalnych, w przeglądarce 22 ikony i test renderowania dymków.

## 2026-12-20 — ChatGPT — Laska Mistrza Wieży
- Enginev3, niezacommitowane. Migracja 166_tower_master_wand.sql poprawia nazwę laski. W lokalnej bazie potwierdzono kategorię PvP i zgodność wszystkich pól poza nazwą z poprzednią rewizją.

## 2026-12-20 — ChatGPT — Strój Ucznia i Kij Mistrza Wieży
- Enginev3, niezacommitowane. upgrade-policy.ts i js/app.js dopuszczają zbroję Strój Ucznia do ulepszania, bez zmian dla strojów treningowych. Migracja 165 poprawia nazwę kija, ID i kategoria PvP zachowane.
- Testy upgrade i upgrade-policy zaktualizowane, 16 testów przeszło. Lokalny Docker, symulacja resolveUpgrade na opublikowanym katalogu z udanym rzutem, 28 przekuć dla każdej rasy, 800 operacji łącznie z obiema opaskami. Bez zmian kont. Laska Mistrza Wierzy pozostała bez zmian.

## 2026-12-20 — ChatGPT — Cztery przedmioty KI
- Enginev3, niezacommitowane. Migracja 164_ki_components.sql, 4 ikony WebP. Materiały ki-remnants, ki-saturation, ki-pure-fragment i użytkowy ki-siphon. Wszystkie można układać w stosy.
- Lokalny Docker, sprawdzone kategorie w bazie oraz ładowanie ikon w przeglądarce. Wyssanie KI czeka na mechanikę, bez opcji Otwórz (legacy-ui.mjs). Brak dropu i receptur.

## 2026-12-20 — ChatGPT — Uśpiona cząstka Energii KI
- Enginev3, niezacommitowane. Migracja 163_ki_particle.sql, assets/items/ki-particle.webp, world-rewards.mjs, usable-items.mjs. Ukryty drop 0,01% od 100 poziomu postaci, do 150 na postać na dzień według Europe/Warsaw. Otwórz losuje 1 z 8 KI w jakości dormant.
- Lokalny Docker, test/ki-particle.integration.mjs na tymczasowych tabelach (100 otwarć i powtórki, granice poziomu, szansy, limitu i dnia), 11 testów jednostkowych. Bez handlu i sprzedaży.

## 2026-12-20 — ChatGPT — Koło KI, przedmioty i ramki
- Enginev3, niezacommitowane. Migracja 162_ki_wheel.sql na lokalnym Dockerze, 8 definicji, slot i filtr energia-ki, 56 WebP. quality_id od dormant do mythic steruje ikoną i ramką. Stary slot energia i kiStage bez zmian.
- Pliki: item-categories, item-definition, item-view, legacy-ui, legacy-runtime, server, panele GM i edytor, test/ki-wheel.test.mjs.
- Sprawdzone: 7 testów, 8 definicji w bazie, przeglądarka załadowała 56 ikon i 7 wariantów ramek.
- Bez dropu, handlu, zakładania, statystyk i awansu. Przyszłe koło powinno zmieniać quality_id, nie kiStage.

## 2026-12-20 — ChatGPT — Wydajność pełnego ekwipunku +9
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: engine-v3/public/legacy-ui.mjs i legacy-runtime.css. Dla statycznych PNG w #items i #equippedItems płynna interpolacja warstw aury, połysk liczony w pasie refleksu, iskry jak poprzednio. Bufor do 32 MiB, przygotowanie partiami, pozostałe ikony zachowują CSS.
- Sprawdzone: pełny lokalny /play w Edge bez okna, 1920×1080, 3×6 s requestAnimationFrame na wariant. 69 przedmiotów +9 średnio 57,9 kl./s, wymuszone 75 średnio 59,3 (58,3 / 59,7 / 59,8) wobec wcześniejszych 39,7. Zdarzają się klatki powyżej 25 ms. Porównanie 10 klatek na 24 ikonach, różnica sumarycznej jasności efektów ok. 0,4%. Pauza, wznowienie, ograniczony ruch i 31 testów Node. Konta testowe usunięte. Online bez zmian.

## 2026-12-20 — ChatGPT — Wydajność iskier ulepszeń
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: engine-v3/public/legacy-ui.mjs i legacy-runtime.css. Wspólny zegar requestAnimationFrame i tekstury iskier, jedna warstwa canvas na ulepszony przedmiot. Pauza poza widokiem, powrót do fazy aury, obsługa ograniczonego ruchu. Zachowane ramki, maska, liczba i parametry iskier. Test w test/filigran.test.mjs.
- Sprawdzone: lokalny Edge, siatka 52 px, dwie kolejności, próby 2,3 s po rozgrzewce. 9 ikon +9 i 30 mieszanych po zmianie 60 kl./s, 60 ikon +9 przed 26–29, po 60 kl./s. To pomiar requestAnimationFrame na wydzielonej siatce. Porównanie 10 klatek 24 ikon, różnica sumarycznej jasności iskier poniżej 1%. Sprawdzone przewijanie, odłączenie ikon, ograniczony ruch, 31 ikon w 7 widokach i 31 testów Node. Docker lokalny gotowy, online bez zmian.

## 2026-12-19 — ChatGPT — Ramki na profilu, w ekwipunku i na targu
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: engine-v3/public/legacy-runtime.css. Kwadratowa ramka założonej broni i zbroi, wysoka w podglądzie profilu i dwupolowych kratkach. Podgląd sprzedaży 65×65 px. Usunięta dodatkowa złota poświata zajętych slotów, zachowane wyróżnienie wyboru i najechania.
- Sprawdzone: lokalny Docker healthy, Edge na odizolowanych komponentach gry z danymi testowymi, 31 ikon w 7 widokach (założony sprzęt, cudzy profil, oferty, siatka i podgląd targu, magazyn Bulmy, Kapsuła CC). Wymiary, pobranie ramek, ruch aury, maska i iskry. Bez operacji na kontach i bez zmian online.

## 2026-12-19 — ChatGPT — Filigranowe ramki jakości i animacje ulepszeń
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: pięć jakości, ramki 1×1 i 1×2, srebro +6/+7, złoto +8/+9, od +10 ten sam efekt co +9. Iskry i poświata, maska połysku z obrazu przedmiotu, ograniczony ruch. Zasady ulepszania bez zmian.
- Pliki: assets/ui/filigran-*.png, engine-v3/src/server.mjs, public/legacy-ui.mjs, legacy-runtime.css, play.mjs, smith.mjs, test/filigran.test.mjs. Dwie ramki mityczne wyłącznie w engine-v3/docs/quality-preview.
- Sprawdzone: lokalny Docker, pełny zestaw testów Node, listBagUpgrades na testowym plecaku z opublikowanego katalogu w wycofanej transakcji. Edge na siatce testowej z modułem i CSS gry, 167 unikatowych definicji, 6680 kombinacji kodu ikon, 10 ramek, cel kowala i ograniczony ruch. Serwer online bez zmian.

## 2026-12-19 — Claude — wyłączone HTTP/3 na serwerze
- Powód: gracz miał zacinającą się grę w Chrome, Firefoxie i Operze; po wyłączeniu QUIC przestała.
- Plik: engine-v3/Caddyfile (protocols h1 h2, Alt-Svc clear).
- Po git pull na serwerze trzeba dodatkowo: docker compose -f compose.online.yaml restart caddy.

## 2026-12-19 — ChatGPT — Energia KI, wygląd pięciu stopni
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: lokalna migracja 161_ki_energy.sql, 5 osobnych definicji energia-ki-{niebieska,czerwona,zielona,biala,ciemnofioletowa}, slot main:energia, po 5 animacji assets/items/*-01.webp do *-05.webp. quest-ki-energy bez zmian.
- Dla Claude'a: zapisuj liczbę całkowitą 1–5 w inventory_items.attributes.kiStage konkretnego UUID, zachowując inne klucze. Brak lub błędna wartość daje 1. Po zmianie odśwież ekwipunek. src/inventory/item-view.mjs (itemDefinitionView, trzeci argument to wiersz instancji) wybiera ikonę i opis. Nie zmieniaj definition_id ani upgrade_level. Bez bonusów, źródeł, sprzedaży, handlu i ulepszania u kowala. Mechanika rozwoju pozostaje do ustalenia.
- Sprawdzone: kompilacja, test/ki-energy.test.mjs i testy ekwipunku, magazynu oraz ulepszeń. Lokalnie PostgreSQL z ROLLBACK, założenie i zdjęcie 5 kul, 25 animacji przez HTTP. Docker healthy. Online bez zmian.

## 2026-12-19 — ChatGPT — Buty PvP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 13 uniwersalnych par z ikonami, 65 receptur ze 143 składnikami. Drop 0,001% dla poziomów 1/50/70/100 na czterech mapach. 44 nowe źródła materiałów. Premie kowalskie i treningowe z założonych butów PvP, końcowa premia po zaokrągleniu, redukcja technik ponad limit inteligencji. Zachowane premie starych strojów.
- Pliki: assets/items/pvp-*-buty.png, engine-v3/migrations/160_pvp_boots.sql, src/domain/pvp-*, item-scaling, hit, src/inventory/pvp-boots.mjs i upgrade, trening, statystyki, duel-participants, public, test, docs/buty-pvp.md i drop-pvp.md.
- Sprawdzone: 611 testów, 2 integracyjne PostgreSQL, 5 ras, Edge 13 dymków i kowal, symulacja łupu na lokalnej bazie 4 pary i wszystkie 44 materiały. Serwer online bez zmian.
- Zostało: drop pozostałych 9 par dopiero po dodaniu map.

## 2026-12-19 — ChatGPT — Premie do łupu i przeniesienie czterech źródeł z Laguny
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 43 moby na 15 mapach. Pierścień na Górze Króla Lasu, płetwa w Północnej części Lasu, kropla w Mieście pod Górami, kwiat w Bazie Armii. Względne premie do PvP i podwójny drop. Odświeżanie szans po otwarciu okna, ułamki procentów. Podwójny drop zwykłych mobów w lochu. Ukryte nagrody i dedykowane premie do miniaturowych kul odseparowane.
- Pliki: engine-v3/src/domain/pvp-sources.ts, src/battle/world-rewards.mjs, world-map-http.mjs, public/play.mjs, test/drop-scopes.test.mjs, test/pvp-sources.test.mjs, docs/drop-pvp.md.
- Sprawdzone: 608 testów, PostgreSQL, 114 składników z pyłem, 130 wpisów podglądu z radarem, symulacje świata i lochu, Edge przed i po radarze. Lokalny Docker healthy.
- Zostało: przyszły bonus uniwersalny nie został dodany zgodnie z ustaleniami.

## 2026-12-19 — ChatGPT — Mapy online i drop PvP na lokalnym serwerze
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: lokalna kopia przed zmianami, import aktywnej publikacji z serwer-20261219-0142.dump (27 map, West City zamiast Do testowania) oraz definicji świata, bez kont i podmiany itemów. 44 moby na 16 mapach, 11 elementów rasowych, 6 ozdób i 113 materiałów, bez globalnego losowania po poziomie i w lochach. Pałac zachował ukryty znacznik. Szanse 0,01% sprzęt, 0,1% biżuteria, 0,05% materiał i 0,01% wariant +.
- Pliki: data/world-online-20261219-0142.local.json, engine-v3/src/domain/pvp-sources.ts, pvp-jewelry.ts, src/battle/world-rewards.mjs, world-map-http.mjs, testy, docs/drop-pvp.md.
- Sprawdzone: porównanie publikacji, audyt zależności, 116 lokalnych zasobów, 605 testów, PostgreSQL, handel wyposażeniem innej rasy i zgodność podglądu z losowaniem dla 130 pozycji. Docker healthy. Bez zmian na serwerze online.
- Zostało: przy nowych mapach lub zmianach poziomów uzupełnić źródła w pvp-sources.ts. Kolejne części 100 i wyższe odłożone.

## 2026-12-19 — ChatGPT — Perspektywa wyposażenia PvP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: ujęcia pod kątem dla 24 ikon Saiyan i 18 akcesoriów Ziemian. Sześć zbroi Ziemian pozostawionych w oryginale.
- Pliki: assets/items/pvp-saiyan-* i pvp-ziemianin-* poza zbrojami Ziemian.
- Sprawdzone: porównanie sum SHA-256 sześciu zbroi Ziemian, podgląd 48 ikon w plecaku w Edge.
- Zostało: brak.

## 2026-12-19 — ChatGPT — Rasowe zestawy PvP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 48 przedmiotów z osobnymi ikonami, po 6 zestawów dla Saiyan i Ziemian. Drop 0,01% osobno na każdy przedmiot obu ras według poziomu moba. Blokada założenia obcej rasy. 240 receptur, 100 materiałów z migracji 133 i ich warianty +. Nowe pary na +5–8 i stała trójka od +9. Dymki i szare plusy u kowala.
- Pliki: assets/items/pvp-saiyan-*, pvp-ziemianin-*, engine-v3/migrations/159_pvp_racial_gear.sql, src/domain/pvp-gear.ts, pvp-jewelry.ts, src/battle/world-rewards.mjs, public, test, docs/rasowe-pvp.md.
- Sprawdzone: 605 testów, PostgreSQL na oddzielnej bazie, wymuszony drop i odbiór, walka, blokada rasy, skala jakości, +17 na +18. Edge sprawdził 48 ikon i dymków oraz kowala. Lokalny Docker healthy, 24 + 24 definicje.
- Zostało: źródła materiałów do ustalenia oddzielnie.

## 2026-12-19 — ChatGPT — Materiały z szarym plusem
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 122 warianty z osobnymi ID (-plus), nazwą zakończoną „ +” i szarym znakiem w prawym górnym rogu ikony. Pominięto smith-*, cztery pyły i Przekuwacz. Bez zmian receptur i dropu.
- Pliki: engine-v3/migrations/158_material_plus.sql, public/legacy-ui.mjs i public/legacy-runtime.css.
- Sprawdzone: porównanie rewizji lokalnej bazy potwierdziło 140 niezmienionych oryginałów i 122 dokładne kopie poza ID i nazwą. Edge na oddzielnej bazie sprawdził 262 ikony i dymki oraz osobne stosy Radar Kul i Radar Kul +.
- Po restarcie Dockera: engine, postgres i backup healthy, API ready. W Edge na lokalnym serwerze sprawdzono 262 grafiki i dymki oraz szary kolor 122 oznaczeń. Ponowne porównanie rewizji bez różnic w oryginałach.

## 2026-12-19 — ChatGPT — Siedem zestawów biżuterii PvP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 21 uniwersalnych przedmiotów i ikon, 63 różne składniki z migracji 133. Poziom moba 1–49, 50–99, 100–149, 150–200, 201–400, 401–499, 500+. Niezależne 0,1% na każdy slot, osobne próby od najwyższego stopnia. Poziom i jakość przechodzą do plecaka. Wspólna krzywa szans PvP, biżuteria z przyrostem 1 p.p. przed mnożnikiem jakości, nowe premie rasowe, redukcja, ogłuszenie i krwawienie w PvP.
- Pliki: assets/items/pvp-*, engine-v3/migrations/157_pvp_jewelry.sql, docs/bizuteria-pvp.md, src/domain/pvp-jewelry.ts, upgrade, item-scaling, turn, battle, inventory, public i testy.
- Sprawdzone: pakiet 602 testów oraz dodatkowy test tury, PostgreSQL na oddzielnej bazie, wymuszony legendarny drop +4 i odbiór, ulepszenie +17 → +18 z premią testową, 21 dymków i podgląd kowala w Edge. Lokalny Docker healthy, 21 ikon oraz 84 definicje potwierdzone.
- Zostało: źródła 63 materiałów ustalimy później zgodnie z decyzją użytkownika. Bez wdrożenia na serwer publiczny.

## 2026-12-18 — Claude — serwer publiczny zaktualizowany do 0202578 (Niewypchnięte)
- Wgrana aktualizacja wydajności (31afde4 + 0202578), bez migracji. Kopia przed: serwer-20261218-1711.dump (poza Gitem).
- Sprawdzone: kontenery Healthy, /api/v1/ready „ready”, /play, play.mjs i movement-input.mjs zgodne z repozytorium. Użytkownik: chodzenie działa płynnie.

## 2026-12-18 — ChatGPT — Dymki i wyrównanie panelu bonusów
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: ikony używają gameTip jak awatary przyjaciół. Dymek nad panelem pokazuje nazwę, działanie i wartość. Panel jest półprzezroczysty, przycisk wyrównany do prawej krawędzi KI.
- Pliki: engine-v3/public/play.mjs i engine-atlas.css.
- Sprawdzone: 600 testów, Edge na bazie testowej, osiem ikon, znikanie dymku, szerokości 390/1100/1440 px, różnica krawędzi 0 px.
- Uwagi: na wąskim ekranie przycisk ma osobny rząd pod kulkami.

## 2026-12-18 — ChatGPT — Panel osobistych bonusów czasowych
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: przycisk Bonusy [n] obok kulek EXP. Szary panel z ikonami i czasem do wygaśnięcia. Statystyki pokazują wartości bez zegarów. Pięć efektów sklepu, dwie fasolki i przemiana PvM. Kolejne użycia tego samego wzmocnienia wydłużają jeden licznik. Na prośbę użytkownika pominięto premie gildii, ich mechanika pozostaje bez zmian.
- Pliki: engine-v3/public/{play.html,play.mjs,engine-atlas.css}, src/character/{combat-stats-http,timed-bonuses}.mjs, src/battle/player-snapshot.mjs, test/{combat-stats-http.test,dragon-effects-db.integration}.mjs.
- Sprawdzone: 600 testów jednostkowych, integracje PostgreSQL, Edge na osobnej bazie, przycisk 0/8/7 i wygaśnięcie zielonej fasolki, wszystkie ikony i statystyki przy sześciu aktywnych premiach gildii. Lokalny Docker healthy.
- Uwagi: bez publikacji online.

## 2026-12-18 — ChatGPT — Weryfikacja sklepu i premii serii
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: naprawiono rozliczanie walki (czas zabicia w ms konwertowany na Date przed zapytaniem do PostgreSQL). Usunięto błędne Otwórz przy Smoczym Życzeniu i Zniszcz przy Kolekcjonerze Gwiazd.
- Pliki: engine-v3/src/character/dragon-shop.mjs, public/legacy-ui.mjs, public/play.mjs, test/dragon-effects-db.integration.mjs, test/upgrade-db.integration.mjs, test/tournament-db.integration.mjs, test/world-attacks.test.mjs.
- Sprawdzone: 600 testów jednostkowych, osobna baza PostgreSQL, walka, łup, trening, kowal, ochrona PvP, premie 7/14/30, wypłaty dzienne, za misję i turniej. W Edge z plecaka otwarto sześć paczek, użyto pięciu wzmocnień i odblokowano tytuł. Docker lokalny healthy.
- Uwagi: testy symulują upływ dni. Brak wdrożenia online.

## 2026-12-18 — ChatGPT — Sklep Smoczych Monet i serie aktywności
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: 16 ofert w Postać → Aktywności, 12 ikon, limity na postać, przypisanie zakupów i zawartości do postaci przez dragonBound. Tytuł Kolekcjoner Gwiazd korzysta z istniejącego mechanizmu tytułów. Efekty liczone na czas zabicia lub start treningu. Komplet trzech odebranych nagród zwiększa serię. Progi 7/14/30, dwie tarcze w zapasie. Legendarna Szkatułka zawiera 13 ofert za 349 SM, bez tytułu i tarczy.
- Pliki: assets/items, engine-v3/migrations/156_dragon_shop.sql, src/character/{dragon-shop,streak,daily-activities}, inventory, battle, quest-service, public, test.
- Sprawdzone: 599 testów jednostkowych, integracje PostgreSQL sklepu i Senzu, zakupy w Edge na osobnej bazie, aktywacja i zdjęcie tytułu, lokalny Docker healthy, 16 różnych ikon HTTP 200.
- Zostało: bez publikacji online. Przy kolejnych źródłach SM pamiętać o dragonReward.

### 2026-12-18 — Claude — wydajność: walki offline, plany zapytań, lista graczy, chodzenie
- Gałąź i commit: Enginev3, commit „Performance: …”.
- Test obciążenia na kopii (2 CPU silnik + 2 CPU baza): przed zmianami 500 walk offline nie nadążało (zaległość rosła bez końca). Po zmianach 1600 walk naraz ma 15–45 s zaległości; 150 graczy online w tym czasie: 95% odpowiedzi poniżej 0,2 s; 250 online: ok. 0,9 s. Trening i rozwój duchowy offline nic serwera nie kosztują (liczone przy odbiorze).
- Zmiany: nagrody i liczniki z jednego rozliczenia walki zapisywane zbiorczo (world-rewards.mjs createKillBatch/flushKillBatch); walki offline liczy osobny wątek (world-worker-thread.mjs), po 4 naraz, bez usuniętych postaci (naprawia zawieszoną walkę z 11.12); nazwane zapytania (db/prepared.mjs); lista graczy na mapie i polu czytana najwyżej co 500 ms i wspólnie dla graczy; chodzenie: postać rusza od razu (te same kolizje co serwer), zapytanie co 250 ms zamiast 80, obecność co 1–2,5 s zamiast 0,5–1,5 s. DBO_DB_POOL ustawia pulę połączeń (domyślnie 10).
- Sprawdzone: npm test 597/597, grupy testów bazy, przejście fabuły starter-journey, test przeglądarkowy online-process (dopisane czekanie 600 ms na pozycje graczy), chodzenie w przeglądarce, lokalna gra przebudowana. Liczniki, medale i złoto po zbiorczym liczeniu zgodne u 1600 postaci testowych.
- Zostało: przy 250+ online limitem jest jeden wątek HTTP i 2 rdzenie bazy; dalszy krok to kilka procesów silnika, po poznaniu liczby rdzeni VPS.

### 2026-12-18 — Claude — czerwone testy na GitHubie i blokada publikacji w kreatorze
- Gałąź i commit: Enginev3, commit „Fix creator publication audit…”.
- Błąd gry: kontrola publikacji (src/content/studio-audit.mjs) nie znała mapy „kwatera” ani cząsteczek (particle:…), więc po aktualizacji serwera kreator nie pozwoliłby opublikować żadnej zmiany. Zna teraz mapy wbudowane i cząsteczki.
- online-process-db.integration.mjs był czerwony od 749faa3 (17.12): dopasowany do zmian (bez „Na pewno?”, 12 kategorii turnieju, nowa poczta, karta Smoczych Kul).
- Uwaga na przyszłość: po wypchnięciu sprawdzać wynik „database checks” na GitHubie (api.github.com/repos/Matroex/DBO/actions/runs).

### 2026-12-18 — Claude — katalog archiwum/ na rzeczy bez miejsca
- Gałąź i commit: Enginev3, commit „Add archive folder…”.
- Życzenie użytkownika: wszystko, co nie ma swojego miejsca, trafia do archiwum/ (z wpisem w archiwum/README.md). Przeniesiono tam assets/items/kapsula-cc.png.

### 2026-12-18 — Claude — Kwatera, etap 3: zakładka Trening i wsparcie treningu
- Gałąź i commit: Enginev3, commit „Guild headquarters stage 3…”.
- Migracja 155: training_supports. src/character/guild-training.mjs (adres /guild/training), bonus doliczany przy odbiorze w training-service.mjs.
- Każdy członek raz wspiera dany trwający trening (+10%, „Kwatery mieszkalne” +5% tej siły na poziom, sumuje się); „Wesprzyj wszystkich” za 1 Smoczą Monetę. Lista wspierających i bonus widoczne w tabeli i w panelu treningu.
- Sprawdzone: npm test 595/595, grupy testów bazy przeszły, w przeglądarce Wesprzyj i Wesprzyj wszystkich na bazie testowej.

### 2026-12-18 — Claude — Kwatera gildii, etap 2: ulepszenia, bonusy, boss gildyjny, dungeon
- Gałąź i commit: Enginev3, commit „Guild headquarters stage 2…”.
- Migracja 154: guild_hq_upgrades, guild_hq_buffs, guild_daily_uses. Liczby w src/character/guild-hq-rules.mjs, akcje w guild-hq.mjs; efekty idą przez loadGuildBonuses (pole hq).
- 12 ulepszeń za punkty gildyjne (od 3. poziomu też punkty kwatery 10k/100k/100k; poziom n wymaga poziomu gildii (n-1)×10, Bank daje -5%), 6 bonusów po kolei do północy, boss gildyjny (suma statystyk wszystkich członków, boss × liczba członków, raz dziennie na gildię) i dungeon (20% za poziom, raz dziennie).
- Zmiana zachowania: atak na planetę wymaga „Podróży planetarnych” (zdobyte planety zostają). Obrońca broni pustej planety zamiast przejęcia bez walki.
- Jeszcze nie działa: „Kwatery mieszkalne” (wsparcie treningu to etap 3).
- Sprawdzone: npm test 595/595, grupy testów bazy przeszły; w przeglądarce kupno ulepszenia, bonus i dungeon na bazie testowej.

### 2026-12-18 — Claude — Kwatera gildii, etap 1: mapa, podróż, moby, boss, poziom gildii
- Gałąź i commit: Enginev3, commit „Guild headquarters stage 1…”.
- Migracja 153: guilds.guild_points/boss_points/quarters_points/planet_points, uprawnienia „kwatera” i „boss”, kwatera_presence + widok character_places („cień” na starym polu), trigger wyjścia z gildii, potwory kwatera:mob:0 i kwatera:boss.
- Mapa „kwatera” 30×30 wbudowana w kod (src/character/guild-hq-map.mjs, grafiki space410; postacie autorskie, bez bohaterów Dragon Balla — życzenie użytkownika); każda gildia widzi w niej tylko siebie. Podróż 10 s z zakładki Kwatera, powrót od razu. Moby mają poziom postaci, drop podstawowy + ukryty (bez cząsteczek; miniaturowe kule zostają), EXP 1/100 dla gracza (min. 1), reszta do gildii; mob = 1 punkt gildyjny, boss = 5 punktów bossa, limit bossa jak inne (3 dziennie).
- Zmiany zachowania: wpłaty EXP do Depozytu idą na poziom gildii (guild_exp; stary deposited_exp zostaje w bazie, ale nie jest pokazywany), wygrana wojna 5000 EXP i 100 punktów planety. Próg poziomu: 1 mln, ×1,5 do 10, potem ×2.
- Ustalenia na dalsze etapy (od użytkownika): Wydajność wydłuża efekty czasowe (np. zielone fasolki), uprawnienie „kwatera” = ulepszenia i buffy, „boss” = boss z przycisku i dungeon (raz dziennie na gildię), wsparcie treningu +10% od osoby, „Wesprzyj wszystkich” za 1 smoczą monetę. Etap 2: ulepszenia, bonusy, boss gildyjny, dungeon. Etap 3: zakładka Trening.
- Sprawdzone: npm test 595/595, grupy testów bazy przeszły (nowy test/guild-hq-db.integration.mjs), w przeglądarce podróż, mapa i walka z mobem na bazie testowej.

### 2026-12-18 — Claude — „Użyj” na miniaturowych kulach otwiera ich kartę
- Gałąź i commit: Enginev3, commit „Use on miniature balls…”.
- „Użyj” (menu pod prawym przyciskiem) i dwuklik w plecaku przenoszą do Smocze kule → Miniaturowe. Wcześniej pokazywał się komunikat o braku zawartości.
- Pliki: engine-v3/public/play.mjs, engine-v3/public/dragon-balls.mjs.
- Sprawdzone: npm test 595/595, w przeglądarce na bazie testowej, lokalna gra przebudowana.

### 2026-12-18 — Claude — Smocze Kule, miniaturowe kule i Smocze Monety w Depozycie
- Gałąź i commit: Enginev3, commit „Dragon Balls…” (razem z migracją 151 i grafikami smocza-kula-1..7.png oraz miniaturowych kul od ChatGPT).
- Migracja 152: dragon_balls (7 kul: na mapie albo u posiadacza), dragon_ball_state (odnawianie), dragon_ball_attacks, dragon_wishes (historia), guilds.dragon_coin_balance i waluta dragon_coin w księdze wpłat.
- src/character/dragon-balls.mjs: kule leżą na dostępnych polach map z szybkiej podróży (bez „wyłączonych” i planet), podnosi się je jak przedmioty misji (E), nie trafiają do ekwipunku. Atak z dowolnego miejsca (silnik PvP), po każdym ataku 1 h przerwy, remis zostawia kulę; obie strony dostają raport. 7 kul = życzenie (bonus na zawsze, poziom z chwili życzenia), potem 168 h. Kule nie wygasają; po usunięciu postaci wracają na mapę. Miniaturowe kule trafiają z łupu do plecaka (decyzja użytkownika), 7 sztuk z plecaka = zestaw i życzenie je zużywa.
- Bonusy: statystyki do character_stats; HP/KI/trening/drop jako wishMaxHp, wishMaxKi, wishTrainingBase, wishDropPct. Drop to premia względna (1% → 1,1%), bez tajnych przedmiotów, cząsteczek i miniaturowych kul.
- UI: public/dragon-balls.mjs (karta Wzmocnienia → Smocze kule), trzecie pole wpłaty w Depozycie gildii (cel monet będzie podany później).
- Sprawdzone: npm test 595/595; grupy testów bazy z workflow 90/90 (w tym nowy test/dragon-balls-db.integration.mjs); w przeglądarce na kopii bazy: podniesienie kuli, atak, życzenie i licznik, historia, miniaturowe, wpłata monet, widok telefonu. creator-release-db.integration.mjs nie przechodzi także na kodzie bez tych zmian.
- Zostało: „Zebrane smocze kule” w pulpicie i rankingu dalej pokazują 0 (nie było w poleceniu).

### 2026-12-18 — Claude — podbój planet, etap 2: Atakuj, kontrola, walka sumą statystyk, wypłata o 20:00
- Migracja 149: planet_control (kto kontroluje), planet_battles (historia ataków, z niej minutowy odstęp), planet_payout_state i planet_payouts (wypłata raz na dobę).
- src/character/guild-conquest.mjs: attackPlanet (prawo Teleportacja albo przywódca, wojownicy gildii muszą stać na planecie, limit 1 planeta na gildię, odstęp 60 s na gildię po każdym ataku, błąd attack_cooldown z retryAfter). Bez kontrolera broni NPC (Siła/Szybkość/Wytrzymałość/Inteligencja/KI 10 000, Atak 5 000, Obrona 50 000, HP 200 000, KI 100 000, wszystko × wartość planety). Kontrolowaną planetę broni gildia kontrolująca sumą swoich członków na planecie; jeśli nikogo tam nie ma, przejęcie bez walki (obrońca gildyjny dopiero w planach). Obcy gracze bez kontroli nad planetą są ignorowani. Wygrana albo przejęcie daje kontrolę. Dziennik aktywności: gildia atakująca dostaje „Twój atak na planetę X zakończył się sukcesem/niepowodzeniem!”, a gildia, która straciła planetę, „Planeta X została przejęta przez gildię [TAG]”. Atakujący (ten, kto kliknął) dostaje w Poczcie → Raporty raport z walki (także po wygranej, z (Atak) zielonym/czerwonym), którego klik odtwarza przebieg; przy przejęciu bez walki raportu nie ma. Przeciwnik w raporcie to „Obrońca planety X” albo „Obrońcy planety [TAG]”. Ataki na jedną planetę idą po kolei (advisory lock).
- src/battle/guild-squad.mjs: gildia walczy jako jedna postać o statystykach równych sumie członków (siła, szybkość, wytrzymałość, inteligencja, KI, atak, pancerz, HP, KI); techniki i bonusy procentowe od najsilniejszego członka. Remis: wygrywa ten, kto zadał więcej obrażeń procentowo, przy równym wyniku obrońca. duel-service.mjs przyjmuje teraz gotowych uczestników (presetParticipants), a walki gildyjne nie dają medali.
- settlePlanetPayout: o 20:00 czasu polskiego każda gildia dostaje od razu do depozytu gildii (zeni_balance) sumę wartości kontrolowanych planet, a w dzienniku aktywności pojawia się „Gratulacje! Twoja planeta X zarobiła dzisiaj Y Zeni!” osobno dla każdej planety (timer 30 s w server.mjs). Pierwsze uruchomienie nic nie wypłaca wstecz, po przerwie serwera wypłacana jest jedna doba.
- Panel Ekonomia: przycisk Atakuj (tylko gdy stoją tam nasi, planeta nie jest nasza i mamy prawo), logo i skrót kontrolera w dymku, limit X/1, okno „Zaczekaj” z odliczaniem minuty, komunikat o wyniku. Test guild-conquest-db.integration.mjs dopisany do grupy w engine-v3-db.yml.

### 2026-12-18 — Claude — podbój planet, etap 1: Ekonomia gildii, kapsuła, teleport i 13 map planet
- Migracja 148: prawo „Teleportacja” (guild_members.permissions), tabele guild_teleport_ready (tryb gotowości) i planet_presence (skąd wysłano postać), nowy obiekt gildyjny Kapsuła teleportacyjna (budynek capsule, koszt 20 jak inne, każdy poziom +1 do limitu, bazowo 2) w opublikowanych zasadach gildii.
- src/character/guild-planets.mjs: lista 13 planet do podboju (nazwy, wartości w Zeni, pozycje w panelu, kolory), wbudowane mapy 8×8 z obramowaniem blokującym (bez portali), API GET/POST /guild/teleport: ready, send (wymaga prawa i gotowości, limit kapsuły), recall (wszyscy wracają tam, skąd wysłano). Tryb gotowości kasuje się wspólnie co drugi dzień o 20:00 czasu polskiego.
- Mapy planet są wbudowane w katalog (world-published-catalog.mjs), nie w edytor map ani w publikację świata, więc nie ruszają świata z kreatora. Grafiki podłoża generuje tools/make-planet-art.mjs do assets/world/planets/. Podróż chmurką nie wyciąga z planety (travel.mjs).
- Panel Ekonomia (guild-view.mjs): planety z wartościami, Spis planet, Wojownicy na planecie, Członkowie do wysłania, Kapsuła; odświeża się sam co 2,5 s. Odliczanie do 20:00 w nagłówku planet. Etap 2 (Atakuj, kontrola planet, walka sumą statystyk, wypłata o 20:00) jeszcze nie zrobiony.
- Test guild-planets-db.integration.mjs dopisany do grupy w engine-v3-db.yml.
- Wygląd panelu planet (druga runda): rozrzucone pozycje, własne grafiki planet i tło drogi mlecznej generowane skryptem tools/make-planet-art.mjs (assets/world/planets/icon-*.png i space.png, serwowane przez /engine-art/world/...), dymek doklejony do planety z wartością i miejscem na logo i skrót kontrolującej gildii ([----] gdy nikt; kontroler wypełni etap 2), zegar aktualnego czasu polskiego w nagłówku (czcionka monospace), Spis planet bez słowa „wartość”.

### 2026-12-18 — Claude — zaproszenia do gildii: profil, anulowanie, raport w poczcie
- Zakładka Zaproszenia: nick zaproszonej postaci otwiera jej profil, obok jest ✕ anulujące zaproszenie (przywódca albo prawo rekrutacji; nowa akcja cancel w guild-invites.mjs, wpis w aktywności invite_cancel). Zaproszony znika z listy.
- Zaproszenie wysyła zaproszonej postaci raport w Poczcie (action type guild_invite, guildId). Kliknięcie raportu przenosi do zakładki Gildia z Akceptuj/Odrzuć (play.mjs). Raport znika, gdy zaproszenie przestaje obowiązywać (anulowane, odrzucone, przyjęte). Odrzucenie usuwa zaproszenie także z listy zaproszonych w gildii.
- Nowy test guild-invites-db.integration.mjs dopisany do grupy w engine-v3-db.yml.

### 2026-12-17 — Claude — członkowie z numerami i fragami, nowy ekran wojen
- Członkowie (guild-view.mjs members, guild-http.mjs): numer przed graczem, kolejność od najwyższego poziomu (potem doświadczenie), nowa kolumna Fragi między Wkładem w Zeni a Uprawnieniami. Frag = wygrany pojedynek PvP z mapy (atak wygrany albo obrona wygrana) z bieżącego dnia czasu polskiego, licznik zeruje się codziennie (liczony z pvp_map_fights, bez osobnego licznika).
- Wojny: usunięty opis o 60 minutach, nagłówek listy i historia wojen (guildWars nie zwraca już recent). Po lewej wypowiedzenie i statystyki: Wygrane wojny, Przegrane wojny, Remisy, Fragi wojenne (wszystkie wygrane pojedynki członków w wojnach, także trwających), Punkty wojenne (5 za każdą wygraną wojnę, warRules.pointsPerWin). Po prawej tabela „Aktualnie trwające wojny”: logo i skrót obu gildii, nad fragami licznik mm:ss do końca, po zerze wojna kończy się (serwer) i znika, a statystyki się odświeżają.
- Testy: guild-art-db (kolejność i fragi), pvp-war-db (statystyki wojen).

### 2026-12-17 — Claude — grafiki gildii (logo, tło, grafika gildyjna), nowe Centrum gildii, osobny poziom gildii
- Ustawienia gildii (guild-view.mjs artSettings, guild-art.mjs, migracja 147 z tabelą guild_images): przywódca albo członek z prawem „Zarządzanie” wgrywa i usuwa trzy grafiki PNG (bez przeplotu, do 3 MB), z wymaganymi rozmiarami: Logo gildii 256×256, Tło gildii 1980×792, Grafika gildyjna 730×602 (te same proporcje co dotychczasowe obrazy, tło i grafika w ostrzejszej rozdzielczości). Rozmiar sprawdza przeglądarka (createImageBitmap, bo CSP blokuje blob:) i serwer. Grafiki lecą pod /guild-art/<sha256>.png (cache immutable), zmiany trafiają do dziennika aktywności.
- Logo: zamiast tarczy z inicjałami przy nazwie gildii (kwadratowa ramka 128 px), małe w rankingu, w profilu postaci (obok [TAG]) i na wizytówce gildii (guild-logo-mini). Tło nagłówka to zmienna CSS --guild-banner, grafika gildyjna to obraz w Centrum gildii.
- Centrum gildii: usunięte „WSPÓLNA BAZA”, powtórzona nazwa i opis; nazwa gildii jest po prawej w nagłówku sekcji, a w jej miejscu statystyki: Poziom gildii, Wygrane wojny, Przegrane wojny, Poziom planety, Poziom ulepszeń (suma poziomów wszystkich budynków). Przycisk „Opuść klan” → „Opuść”, w prawym górnym rogu nagłówka, czerwono-złoty w stylu gry.
- Poziom gildii i poziom planety to teraz dwie osobne wartości: guilds.guild_level/guild_exp (nowe, domyślnie 1/0) i guilds.level (planeta, jak dotąd). EXP za wygraną wojnę idzie do guild_exp, a nie do depozytu planety. Reguły awansu poziomu gildii z EXP nie ma jeszcze (poziom zostaje 1, EXP się zbiera): do ustalenia.
- Testy: guild-art-db.integration.mjs; mail-db i ranking-db znają nowe pola logo.

### 2026-12-17 — Claude — opis przedmiotu w oknie profilu był pod oknem
- Przyczyna: .item-tooltip i .item-actions (legacy-runtime.css) miały z-index 9999, a okna profilu, karty gildii i wiadomości (.dbi-ranking-overlay, #dbiGuildCard, #dbiMessage) 20000–20001, więc po najechaniu na przedmiot w cudzym lub własnym profilu opis wyświetlał się pod oknem i nic nie było widać. Błąd był od początku Enginev3 (przeniesiony z engine-v2), nie był wcześniej naprawiany i występował też lokalnie.
- Poprawka: engine-atlas.css, reguła body .item-tooltip, body .item-actions {z-index:2147482000} (pod #gameTip). Sprawdzone na profilu z założonym przedmiotem.

### 2026-12-17 — Claude — zegary cooldownu przy pięści, pięść wojenna, walka błyskawiczna, ranking bez licznika
- Ranking: usunięty napis „Znaleziono: X · wszystkich postaci: Y”.
- Lista „Gracze na polu” (world-presence.mjs tileRegistry): przy każdej postaci serwer odsyła cooldown ataku na nią (sekundy: 1 h, 5 min po remisie i w wojnie) oraz flagę wojny z jej gildią. Po ataku pięść zamienia się w zegar 1:00:00 (godziny:minuty:sekundy) albo 05:00 (minuty:sekundy), który odlicza do zera i wraca do pięści (play.mjs pvpCooldowns, pvpClock). Napis o cooldownie nad mapą usunięty; błędy inne niż cooldown nadal się pokazują.
- Pięść postaci z gildii, z którą trwa wojna, świeci pulsującą poświatą (.pvp-fist.war), jej zegar jest czerwony; bez ruchu przy prefers-reduced-motion.
- Walka błyskawiczna: druga pięść (błyskawica) obok zwykłej, tylko gdy postać ma bonus: kolumna characters.instant_fights (migracja 146, domyślnie false dla wszystkich, na razie nie ma jak go kupić ani nadać; zakup za Zeni ma ustawiać tę flagę). Bez bonusu przycisku nie ma w DOM, a serwer odrzuca instant (pvp_instant_unavailable). Walka idzie bez okna, raporty lecą jak zawsze, wynik wyłania się nad spritem gracza (WYGRANA zielone, REMIS żółte, PORAŻKA czerwone, ok. 2,6 s), a obie pięści tej postaci stają się zegarem. Napis w statusie pokazuje tylko wynik wojny i Zenkai.
- Poprawka przy okazji: komunikat o wojnie po remisie pokazywał „undefined : undefined”, teraz wynik z bazy.
- Test pvp-war rozszerzony o tileRegistry (cooldown, wojna), odrzucenie instant bez bonusu i walkę z bonusem.

### 2026-12-17 — Claude — nowa wartość bazowa treningu: 5 × poziom + wartość kluczowa
- training.mjs: wartość bazowa = poziom × levelFactor (5) + wartość kluczowa + dodatek ciała/ducha (domyślnie 0). Wartość kluczowa = najwyższa osiągnięta setka (trainingKeyValue, krok trainingKeyStep = 100): poziom 99 → 0, 100–199 → 100, 200–299 → 200 ... Przykłady: poziom 99 = 495, 100 = 600, 199 = 1095, 200 = 1200, 500 = 3000. Dotyczy wszystkich pięciu statystyk (dodatek 2 dla ciała zniknął). Dalej obowiązuje wzór godzinowy i bonusy procentowe.
- Migracja 145 ustawia w opublikowanej regule treningu levelFactor=5, bodyBase=0, soulBase=0 (jeśli ktoś edytował ją w kreatorze, zostanie nadpisana). Krok setek (100) jest stałą w kodzie, nie ustawieniem, bo reguła treningu ma stałe cztery pola.
- Testy: training.test.mjs (granice setek 99/100/199/200), training-hours-db (poziom 1: 5, 15, 20, 35).

### 2026-12-17 — Claude — zamykanie okna walki kliknięciem poza nim
- play.mjs: kliknięcie w tło poza oknem walki zamyka je, gdy odtwarzanie jest skończone (w trakcie, jak Esc, nic się nie dzieje); kliknięcie wewnątrz okna, także w ramkę, niczego nie zamyka.

### 2026-12-17 — Claude — raporty PvP odtwarzają walkę, nowy wzór treningu, limit 12 h
- Raporty z walk (Poczta → Raporty): kliknięcie raportu otwiera odtwarzanie pojedynku (okno walki), a nie tekst wiadomości. Raport niesie action {type:'battle',battleId,role,result,attacker,defender,enemyIsPlayer} (src/battle/battle-report.mjs); GET /api/v1/characters/:id/mail/:id/battle (mail.mjs mailBattle) oddaje zapis z battle_records tylko adresatowi raportu. Atakujący po lewej, obrońca po prawej, z nickami i avatarami zapamiętanymi w raporcie.
- PvP z mapy: obrońca dostaje raport zawsze, z dopiskiem (Obrona) zielonym po wygranej, czerwonym po porażce i żółtym po remisie; atakujący tylko po przegranej, z czerwonym (Atak). Raporty areny, turniejów i walk fabularnych też są klikalne (bez dopisku). Treść raportu to krótka zachęta do kliknięcia (pvp-map.mjs, duel-service.mjs skipReport).
- Trening: nagroda za 1 h to wartość bazowa, za dłuższy: bazowa + bazowa × godziny (hourMultiplier = 1 jako „dodatek za godzinę”; 10 → 1 h: 10, 2 h: 30, 3 h: 40, 4 h: 50 ...). Migracja 144 ustawia hourMultiplier=1 w opublikowanej regule treningu; bez niej działa domyślne 1.
- Godziny treningu: system zna 1–12 h (trainingHours), ale limit postaci to baseTrainingHours = 6 (training-service.mjs trainingHoursLimit, błąd training_hours_limit); ulepszenie za Zeni ma go podnieść do 12 h, a drugi trening do 24 h (jeszcze nie ma). Przyciski w grze nadal 1–6 h.
- Błąd znaleziony przy przeglądzie: ikona dymka w przycisku CZAT była obrazkiem data: w CSS, blokowanym przez Content-Security-Policy strony; teraz inline SVG (chat.mjs).
- Testy: pvp-war (raporty i mailBattle), training-hours-db (limit i nagrody), training.test (nowy wzór).

### 2026-12-17 — Claude — nowe okno walki według szkicu użytkownika
- Okno walki (play.html #storyBattleDialog, play.mjs openDuelReplay, engine-atlas.css) działa dla areny, PvP z mapy i walk fabularnych: nick nad kolumną, avatar (prawdziwy avatar gracza, portret moba), czerwony pasek HP z liczbą „bieżące/max” nad nim, niebieski pasek KI tak samo, cztery liczniki: Fizyczne Obrażenia, Obrażenia Technik, Obrażenia Krytyczne, Krytyczne techniki. Usunięte: „VS · runda”, „Poziom/Moc”, kafelek wyniku, „Łącznie zadanych obrażeń”, nagłówki „Przebieg walki” i „Runda N”, stopka z opisem.
- Dymki komiksowe (resultBurst, SVG): zielony WYGRANA nad zwycięzcą, czerwony PRZEGRANA nad przegranym, żółty REMIS na przebiegu walki; pojawiają się po zakończeniu odtwarzania.
- Zenkai Boost: pod walką pomarańczowy komunikat „Doznałeś Zenkai Boost, Twoja <statystyka> rośnie o <ile>” (tylko gdy ZWYCIĘSTWO w wojnie dało Boost atakującemu).
- Oprawa: ramka planner-frame-clean, gradient, złote nagłówki Georgia, przycisk Zamknij jak główne przyciski gry; usunięta stara reguła ramki #game #storyBattleDialog. Odtwarzanie PvP z mapy używa teraz ustawienia prędkości PvP (dbo.pvpSpeed) jak arena.
- Lista „Gracze na polu” (world-presence registry) dostała avatar postaci, żeby okno walki pokazało avatar przeciwnika. Test przeglądarkowy online-process (CI) szuka teraz „250/300” zamiast „HP 250 / 300”.

### 2026-12-17 — Claude — lista graczy na polu: równe ikony, bez dopisków
- Wiersz z pięścią dostał układ siatki (29 px ikona, nazwa, przycisk) jak pozostałe, więc ikony są równe; usunięte dopiski „(Twoja postać)” i „OFFLINE” (play.mjs, engine-atlas.css).

### 2026-12-17 — Claude — własne postacie też można atakować na mapie
- pvp-map.mjs nie blokuje już ataku na inną postać tego samego konta (usunięty pvp_same_account), a play.mjs pokazuje pięść przy wszystkich postaciach na polu. Cooldown 1 h/5 min działa jak dotąd. Uwaga: własnymi postaciami można farmić medale, zlecenia Łowcy i punkty wojny, jeśli leżą w różnych gildiach; świadoma decyzja właściciela.

### 2026-12-17 — Claude — lista graczy na polu: także offline i z tego samego konta
- world-presence.mjs zwraca dodatkowo registry: wszystkie postacie na tym samym polu (32 px) i mapie, także offline (stoją tam, gdzie je zostawiono) i z konta gracza, do 50, online na początku. play.mjs renderuje listę „Gracze na polu” z tych danych (visibleRegistry); offline mają dopisek „offline”, własne postacie „(Twoja postać)”.
- Pięść jest przy każdej postaci spoza konta gracza, także offline: pvp-map.mjs nie wymaga już obecności obrońcy. Własnych postaci atakować nie można (pvp_same_account). Test pvp-war ma asercję ataku na offline.

### 2026-12-17 — Claude — PvP na mapie, wojny gildii, Zenkai Boost, unikalny skrót gildii
- Pięść przy graczu na liście „Gracze na polu” (play.mjs attackPeer, renderWorldRegistry; ikona SVG, styl w engine-atlas.css) startuje pojedynek PvP (src/battle/pvp-map.mjs, POST /api/v1/characters/:id/pvp). Warunki: ten sam gracz z innego konta, to samo pole (32 px) na tej samej mapie i gracz jest w grze (obecność ≤15 s). Walka używa istniejącego resolveRecordedDuel (tryb pvp) i odtwarzacza z areny; raport „Pojedynek PvP” dostaje też obrońca. Poza wojną: wygrana liczy się do medali (pvp_wins) i Łowcy głów, bez sławy.
- Cooldown ataku na tego samego gracza (od atakującego): 1 godzina; 5 minut przy remisie i gdy gildie walczących są w wojnie. Tabela pvp_map_fights (migracja 143), błąd pvp_cooldown niesie retryAfterSeconds.
- Wojny gildii (src/character/guild-wars.mjs, tabela guild_wars): zakładka Wojny w gildii, wypowiedzenie przez wpisanie skrótu gildii (prawo „Wypowiadanie wojen” albo przywódca), start od razu na 60 min. Limit jednoczesnych wojen = 1 + bonus budynku Kwatera wojenna. Nie można wypowiedzieć wojny sobie ani drugi raz tej samej gildii. Wygrany pojedynek daje punkt gildii zwycięzcy (także gdy wygra obrońca), remis nie daje nic. Po godzinie wojna kończy się sama (settleEndedWars wołane przy odczycie, przy walce i co 30 s z server.mjs): wygrywa większa liczba punktów, zwycięska gildia dostaje 1000 EXP do depozytu (stała warRules.winnerGuildExp, kwota ustalona przez właściciela: 1000), wszyscy członkowie obu gildii dostają raport. Wszystkie stałe są w warRules i pvpRules.
- Zenkai Boost: w walce wojennej zwycięzca pojedynku ma 20% szans; losowa z pięciu statystyk (siła, szybkość, wytrzymałość, inteligencja, KI) rośnie na stałe o poziom × 10 (character_stats). Zwycięzca-obrońca dostaje informację w raporcie.
- Unikalny skrót gildii: baza już miała unikalny indeks lower(tag); teraz tworzenie gildii zwraca osobny, czytelny błąd guild_tag_taken („Taki skrót gildii już istnieje. Wybierz inny.”).
- Test: test/pvp-war-db.integration.mjs (w grupie z staff-titles).

### 2026-12-17 — Claude — tytuły Zeno, Bóg Światów, Bóg Zniszczenia i rola moderatora
- Migracja 142: rola konta `moderator` (ograniczenie account_roles) i trzy tytuły-przedmioty: title-zeno (jasny błękit #8fd3ff), title-bog-swiatow (jasny róż #ffb6d9), title-bog-zniszczenia (ciemny fiolet #8a4bd8).
- Nadaje je wyłącznie Twórca (rola admin) w Panelu GM: wybiera postać, tytuł i „Nadaj tytuł wybranej postaci” (src/character/staff-titles.mjs, POST /api/v1/gm/staff-title, wpis w admin_audit). Tytuł trafia do postaci, rola do jej konta: Zeno = rola gm (narzędzia GM bez panelu twórcy), Bogowie = rola moderator. Konto ma najwyżej jeden taki tytuł (nowy zastępuje stary), „Zdejmij” zabiera tytuł i rolę. Konta z rolą admin (Twórca) są nietykalne z poziomu gry.
- Moderator (src/character/moderation.mjs, chat.mjs) może tylko wyciszać, usuwać wiadomości i podglądać stan; nie banuje, nie zmienia nazw, nie rusza kont gm/admin/moderator. Narzędzia GM (poczta, statystyki itd.) dalej wymagają gm lub admin. Okno Moderacja dla moderatora pokazuje wyłącznie wyciszenie.
- Czat: wiadomość ma pole rank (creator, zeno, destruction, worlds). Wyróżniona fioletowa karta tylko u Twórcy; Zeno i Bogowie mają tylko kolor nicku. Znacznik GM u Twórcy i Zeno (role gm/admin).
- Testy: test/staff-titles-db.integration.mjs; atrapa zawartości w studio-runtime-db zna nowe tytuły.

### 2026-12-17 — Claude — przycisk schowanego czatu w oprawie gry i do przesuwania
- #chatToggle (engine-atlas.css): ciemnoniebieski gradient, złoto-brązowa ramka, napis Georgia i ikona dymka, poświata po najechaniu; znaczek nieprzeczytanych bez zmian.
- chat.mjs: przycisk można przeciągnąć w dowolne miejsce ekranu (przeciągnięcie nie otwiera czatu, zwykłe kliknięcie otwiera); pozycja pamiętana w localStorage (dbo.chat.toggle), pilnowana przy zmianie rozmiaru okna.

### 2026-12-17 — Claude — czat według szkicu użytkownika
- Okno czatu jest większe (domyślnie 560×640, minimum 380×320), a każda wiadomość to osobna ramka: avatar po lewej, po prawej pasek „Nick [skrót gildii]” (u GM plakietka GM, poziom) z czasem po prawej („Dziś o 08:00”, „Wczoraj o 20:00”, starsze z datą), niżej treść. Na dole szerokie pole i Wyślij; licznik znaków i uchwyt na górze usunięte.
- Przesuwa się za cały górny pasek z kategoriami (Ogólny, Handel, Pomoc, Gildia, Moderacja, ×), nie za jeden punkt. Klucz zapamiętanej pozycji zmieniony na dbo.chat.box2, żeby stary mały rozmiar nie został.
- public/chat.mjs (row, timeLabel, nagłówek) i engine-atlas.css (blok „Czat”).

### 2026-12-17 — Claude — usunięty pomarańczowy wykrzyknik przy portrecie
- Znacznik #hunterMark (wykrzyknik „masz zlecenia u Łowcy głów”) znikł z play.html, engine-atlas.css i play.mjs (funkcja refreshHunterMark, odpytywanie co minutę). Endpoint serwera hunter-status został, bo nic go nie szkodzi.

### 2026-12-17 — Claude — nowe kategorie turniejowe 101–149 … 450–499 i 500+
- Kategorie turniejów (tournament-rules.mjs): do dotychczasowych 1-20, 21-50, 51-100 doszło 101-149, 150-199, 200-249, 250-299, 300-349, 350-399, 400-449, 450-499 i 500+ (górna granica 1 000 000). Skrzynka za wygraną: mała do 149 (nowa kategoria 101-149), średnia 150–399, duża 400 i więcej. Stare trzy kategorie mają skrzynki jak dotąd. Premia w smoczych monetach przyjęta jak przy tej wielkości skrzynki: mała 5, średnia 10, duża 13 (do zmiany w kreatorze w competitive_rules).
- Migracja 141: nowe ograniczenie kategorii w tabeli tournaments oraz publikacja competitive_rules z dziewięcioma nowymi kategoriami. Walidator (competitive-rules.mjs) wymaga trzech pierwszych kategorii, a pozostałe znane dopuszcza, więc starsze rewizje nadal się wczytują.
- Interfejs: lista „Kategoria” w drabince turniejowej ma nowe pozycje, tabela zapisów pokazuje wszystkie 12 wierszy z danych serwera. Testy: competitive-rules.test.mjs, tournament-db.integration.mjs.

### 2026-12-17 — Claude — bez „Na pewno?” w grze, kapsuła CC i chmurki poza ulepszaniem
- play.mjs i chat.mjs: confirmClick jest w grze zastąpiony przez `()=>true`, więc zapis na turniej, arena, gildia, przyjaciele, avatar, nazwa postaci, panel GM i moderacja czatu działają od razu. Prawdziwe potwierdzenie (`mustConfirm`) zostało tylko dla: usunięcia postaci i ogłoszenia GM do wszystkich. Smith.mjs nadal ostrzega, że nieudane ulepszenie spali przedmiot PvP. Kreator (forge-form, hunter-form, shop-form, storage-form, world-live-lab) pyta jak dotąd.
- upgrade.mjs: `notSmithable` wyklucza kapsułę CC (kapsula-cc) i chmurki (magiczna-chmurka, mroczna-chmurka) z listy ulepszania i podnoszenia jakości oraz z samej operacji (te przedmioty rozwija się inaczej). Test: test/smith-excluded.test.mjs.

### 2026-12-17 — Claude — rozbudowany, przesuwalny czat
- Okno czatu (public/chat.mjs, engine-atlas.css) w oprawie gry: wiadomość ma avatar (albo pierwszą literę), skrót gildii [TAG], nick (pomarańczowy, własny jasny, GM fioletowy z plakietką „GM”), poziom i godzinę nad treścią; pod spodem pole z licznikiem znaków i pomarańczowy przycisk Wyślij.
- Okno można chwycić za górny pasek i przesunąć w dowolne miejsce ekranu, rozmiar zmienia się z prawego dolnego rogu; pozycja i rozmiar są pamiętane w localStorage (dbo.chat.box). Domyślnie nadal prawy dolny róg.
- Serwer (src/character/chat.mjs) dokłada do wiadomości level, avatar, guildTag i gm (łączenie z characters, character_avatars, guild_members, account_roles). Test chat-db dostał asercję tych pól.

### 2026-12-17 — Claude — nick na mapie bez poziomu, fioletowe „GM” dla administracji, tytuł „Twórca”
- Podpis postaci na mapie (play.mjs, src/client/world-visual.mjs mapBadge) pokazuje już tylko nick, bez poziomu.
- Osoby z rolą gm lub admin mają przed nickiem fioletowy, pulsujący napis „GM” (flaga gm w profilu postaci service.mjs i w liście graczy world-presence.mjs).
- Migracja 140: przedmiot-tytuł title-tworca (czarny #000000) oraz triggery: rola admin (uprawnienia panelu twórcy) nadaje tytuł wszystkim postaciom konta (aktywny, jeśli postać nie ma innego), nowe postacie takiego konta też go dostają, odebranie roli zabiera tytuł. Czarny tytuł na mapie dostaje jasny obrys (titleBadge).
- Testy: test/creator-title-db.integration.mjs (w grupie z idle-vitals), atrapa zawartości w studio-runtime-db dostała tytuł title-tworca, bo konta admin z innych testów już go mają.

### 2026-12-17 — Claude — ranking: pole szukania i kategoria w jednej linii
- engine-atlas.css: pola rankingu mają tę samą wysokość (38 px) i pozycję; ukryty <select> nie zajmuje miejsca.

### 2026-12-17 — Claude — ranking w oprawie gry, skróty tylko w Świecie
- Ranking (play.html, engine-atlas.css): ramka planner-frame-clean, nagłówek Georgia z pomarańczową linią, ciemne pola, przyciski paginacji jak główne; nicki pomarańczowe (#ffbf64) bez podkreślenia; kolumna Gildia pokazuje tylko skrót [TAG]; wyszukiwarka stoi przed kategorią.
- Nowa lista rozwijana w stylu gry (play.mjs enhanceSelect, klasy game-select*): <select> zostaje ukryty jako źródło wartości, użyta na razie tylko w rankingu.
- Kwadraty skrótów (Chmurka, Kaioken, SSJ) są widoczne tylko na stronie Świat (klasa world-view na #game).

### 2026-12-17 — Claude — poczta z odpowiedzią i historią, regeneracja HP/KI poza walką, fasolki z plecaka, menu Użyj/Otwórz/Załóż, podświetlanie pól ekwipunku
- Poczta: okno wiadomości pojawia się dopiero po kliknięciu wiadomości (pusty panel „Wybierz wiadomość.” usunięty). Wiadomość od gracza ma pole „Odpowiedz”, poniżej historię rozmowy (mail.mjs mailThread, trasa GET /mail/:id/thread, public/play.mjs loadMailThread) i przycisk „Zamknij”. Wiadomości systemowe, raporty i Support pokazują tylko treść.
- Regeneracja poza walką: src/character/vitals-regen.mjs liczy tyknięcia co world_clock.regenMs od updated_at w character_current_vitals (te same wartości co w walce: world_regeneration, gildia, sprzęt) i zapisuje wynik; nic nie dolewa, gdy trwa walka. Klient odświeża HP/KI co 12 s, jeśli nie są pełne.
- Fasolki: czerwona i niebieska działają teraz z plecaka poza walką (usable-items.mjs applyIdleBean, procenty z world_beans), zielona i fioletowa jak dotąd; pełne HP/KI zwraca bean_not_needed.
- Menu prawym przyciskiem: fasolki „Użyj”, skrzynie, sakwy, torebki „Otwórz”, tytuły „Odblokuj”, sprzęt ma pierwszą opcję „Załóż” (legacy-ui.mjs itemActions/useVerb).
- Przeciąganie sprzętu: pola, na które pasuje przedmiot (typ, zestaw PvM/PvP, poziom, rasa, wolne miejsce) świecą na zielono, pozostałe są przygaszone (markEquipTargets w play.mjs, klasy drop-ready/drop-invalid w engine-atlas.css).
- Testy: test/idle-vitals-db.integration.mjs (dopisany do grupy w engine-v3-db.yml) i nowy test wątku w mail-db.integration.mjs.

### 2026-12-17 — Claude — bonusy zestawów 100/250/500 (Saiyan i Ziemianin), własne skalowanie procentów, dziedziczenie tylko procentów od 250
- Migracja 138 ustawia base i growth 54 przedmiotów: sayan-50-*, earth-100-* (stałe bonusy bazowe), sayan-250-*, earth-250-* (bonusy procentowe 1% rosnące do 10% na +9), royal-500-*-krola-saiyan, earth-500-* (procenty bez limitu +1% na ulepszenie, nowe bonusy 10%). UWAGA: migracja NADPISUJE statystyki bazowe tych przedmiotów z kreatora.
- Silnik (src/domain/item-scaling.ts): przedmiot może mieć pole growth {default:{target|perLevel}, keys:{klucz:{target|perLevel}}}: target = wartość procentu na +9, perLevel = stały przyrost na ulepszenie (bez limitu, także od wartości ujemnej, np. -10% ruchu pancerza maleje do 0 i rośnie). Do zbioru procentów doszły klucze maxHpPct, defensePct, attackValuePct, techniqueValuePct, averageDamagePct, averageTechniqueDamagePct, techniqueDamageBonusPct, allStatsPct, maxKiPct (dzięki temu skalują się i są dziedziczone). Kreator: pole Skalowanie procentów (JSON) w edytorze przedmiotu.
- Dziedziczenie (reforge.ts): od zestawów 250 i 500 dziedziczy się tylko połowa bonusów PROCENTOWYCH, stałe wartości (atak, HP, obrona, KI) znikają i zastępują je własne procenty przedmiotu. Zestaw 100 jak dotąd dziedziczy połowę wszystkiego z białego setu. Już przekute przedmioty graczy zachowują zapisane dziedziczenie.
- Historia przekuć (attributes.lineage = [{id,q}], migracja 139 uzupełnia ją dla już przekutych przedmiotów w plecakach, magazynie i na rynku): odziedziczone bonusy liczą się Z AKTUALNEJ zawartości (src/inventory/lineage.mjs effectiveInheritance, używane w snapshot, dymkach i ulepszaniu), więc zmiana bonusów w kreatorze odświeża także przedmioty już przekute; zapisane attributes.inheritance zostaje jako zapas dla przedmiotów bez historii. Nowe przekucie zapisuje lineage.
- Testy: set-growth.test, set-bonuses-db (cały łańcuch biały → 100 → 250 → 500 dla obu ras i przeliczanie historii przekuć po zmianie zawartości).

### 2026-12-17 — Claude — Kaioken: przemiana (technika pasywna) z 5 poziomami, PvM i PvP, cząsteczki Kaio
- Migracja 137: technika kaioken (kind transformation, formId kaioken, opis, levels[5], upgrades z kosztami w cząsteczkach Kaio), tabela character_transformation_state (włączona przemiana w PvM), cząsteczka kaio z unlockedBy:kaioken (drop 0,1% z każdego moba i widoczność dopiero po odblokowaniu techniki), poziom postaci w wymaganiach może być liczbą także dla rang 4-5.
- Dane poziomu (technique.levels[i]): costKi, costHpPct, statMultiplier (PvM), damagePct (PvP), durationMinutes (PvM), durationRounds (PvP, tury), cooldownRounds, backlashMultiplier. Kreator Techniki walki: Opis, tabela poziomów przemiany, koszt w cząsteczkach Zenkai i Kaio przy ulepszeniach. Poziom 5 ma mnożnik zwrotny x3 (potwierdzone przez użytkownika).
- PvM: POST /characters/:id/transformations {techniqueId,action:activate|deactivate} włącza przemianę na durationMinutes (bez kosztów); loadPlayerSnapshot (mode pvm) mnoży pięć statystyk przez statMultiplier. Kwadrat Kaioken na pasku i przycisk Użyj sterują tym samym stanem na serwerze, wygląd na mapie z world-forms.mjs (set).
- PvP: nowy ruch kind transformation w src/domain/turn.ts: koszt KI i % AKTUALNEGO HP (HP nie spada poniżej 1), bonus do obrażeń przez durationRounds własnych tur po włączeniu, cooldown w turach (jak techniki), każde kolejne użycie w tej walce mnoży koszt KI, koszt HP i bonus przez backlashMultiplier (x2, x4…); układ walki: tylko tryb PvP (tech:kaioken), tryb fabularny go nie widzi; statystyk w PvP nie mnoży. Zdarzenie transformation w powtórce walki.
- Klient: karta przemiany według makiety (play.mjs transformationCard) z przyciskami Użyj/Wyłącz i Ulepsz; grafika /engine-art/techniques/form-kaioken.jpg. Testy: kaioken-turn.test, kaioken-db, zweryfikowany pełny pojedynek PvP z i bez Kaiokena.

### 2026-12-17 — Claude — ręczna Wieża bierze obrażenia Fali z definicji
- world-adapters.mjs: atak techniki w ręcznej Wieży liczy się z baseDamage definicji fala_uderzeniowa (zapas 50 tylko gdy definicji brak), więc zmiana w kreatorze działa też tam.

### 2026-12-17 — Claude — cząsteczki (Zenkai i inne), nowa karta techniki, koszty ulepszeń w Zenkai
- Migracja 135: tabela character_particles (liczniki, NIE przedmioty), definicja combat_rules „particles” (11 cząsteczek: Zenkai, Kaio, Energia natury, Komórki Super Saiyan, Boskie, Zniszczenia, Ukryty potencjał, Diabelskie, Smocze, Mroźne, Buu; pole visible = pokazuj na pulpicie i w technikach; tylko Zenkai widoczne), tabela łupów world_particles (Zenkai 0,1% z każdego moba, bez bramki poziomu), koszty ulepszenia Fali Uderzeniowej 500/1500/5000/10000 Zenkai na poziomy 2-5.
- Łupy: wpis „particle:<id>” w tabelach łupów (kreator: okno wyboru przedmiotu ma kategorię Cząsteczki); materializeWorldLoot daje wpis z qualityId particle, podsumowanie łupu pokazuje nazwę, odbiór (world-loot-claim) zwiększa licznik zamiast wkładać do plecaka; particleDoubleChancePct/particleTripleChancePct (nowe bonusy, też dla medali) działają tylko na cząsteczki (applyParticleBonus).
- Techniki: kroki ulepszeń mają opcjonalne pole particles {zenkai:N} (technique-upgrade-rules.mjs), koszt schodzi w tej samej transakcji co złoto, powód odmowy insufficient_particles. GET /techniques zwraca też particles i effectiveDamage (obecne obrażenia PvM), GET /characters/:id/particles to lekki odczyt liczników.
- Klient: karta techniki wg makiety (play.mjs, klasy tech-*, engine-atlas.css), liczniki widocznych cząsteczek na Pulpicie (refreshParticles). Kreator: zakładka Cząsteczki (creator-particles.mjs: nazwa, grafika, widoczność), pole kosztu Zenkai przy ulepszeniach technik, cząsteczki w tabelach łupów potworów i map. Dla ChatGPT: grafiki cząsteczek wybiera się w kreatorze (Cząsteczki), nowe cząsteczki dropią dopiero po dodaniu wpisów w łupach.
- Migracja 136: bazowe obrażenia Fali Uderzeniowej x10 (50 → 500), jedna wartość dla wszystkich poziomów (obrażenia nie zależą od poziomu techniki). Uwaga: ręczna Wieża (world-adapters.mjs) liczy atak techniki ze stałą bazą 50, nie z definicji.
- Testy: npm test, nowy test particles-db, poprawione testy reguł ulepszeń/statystyk/referencji, podgląd w przeglądarce.

### 2026-12-17 — Claude — okno Nowa wiadomość w stylu gry, pasek szybkiego użycia (chmurka, Kaioken, SSJ), techniki pasywne (przemiany)
- Okno Nowa wiadomość: rama planner-frame-clean, złote nagłówki, ciemne pola, pomarańczowy Wyślij; usunięto dopisek o limicie (licznik jest w rogu pola).
- Pasek szybkiego użycia: #quickSlots nad ścieżką (play.html), logika refreshQuickSlots/renderQuickSlots w play.mjs. Kwadraty ukryte do odblokowania: 1 chmurka (ma Magiczną/Mroczną Chmurkę) otwiera Szybką podróż; 2 Kaioken i 3 najwyższe SSJ z posiadanych włączają/wyłączają przemianę (wygląd na mapie i w walce, world-forms.mjs setUnlocked/toggle). Na stronie Świat nie ma już napisu ŚWIAT / LOKACJA. GRAFIKI DLA CHATGPT: assets/ui/quick-slots/chmurka.png, kaioken.png, ssj.png (kwadrat ok. 46 px, ścieżki są już na liście w server.mjs; do czasu dodania kwadrat pokazuje literę).
- Przemiany to techniki PASYWNE: pole technique.kind = transformation + formId (kaioken, ssj, ssj2…; lista w src/character/transformations.mjs). Kreator Techniki walki: nowe pola Rodzaj techniki i Wygląd przemiany. Odblokowanie jak zwykłej techniki (nagroda questa Odblokowanie techniki). Przemiany nie trafiają do układu walki ani ulepszeń (loadOwnedTechniques zwraca je tylko z {transformations:true}); GET /techniques zwraca dodatkowo pole transformations. Skutki w walce (czas działania, odnowienie, statystyki) są do ustalenia.
- Testy: npm test, nowy test transformation-techniques-db, podgląd w przeglądarce (kwadraty, przełączanie, podróż, okno wiadomości, pola w kreatorze).

### 2026-12-17 — Claude — wejścia do dungeonu z ducha, % EXP jako nagroda, zmiana kategorii przedmiotu, kategorie w oknie wyboru przedmiotów
- Dungeon: dzienny limit = 1 + ranga „Limit wejść do dungeonu” (Rozwój Duchowy) + chipy dungeonEntries (high-tower-dungeon.mjs dungeonEntryLimit); migracja 134 (character_high_tower_entries.used); klient pokazuje X/limit. Wcześniej limit był na stałe 1.
- Nagroda questa level-exp-pct: % EXP potrzebnego na cały bieżący poziom (np. 1000% = 10 poziomów kosztu); quest-service.mjs grant, walidacja studio-validators.mjs, kreator (world-editor-content.mjs, content-studio.mjs), opis w grze (play.mjs).
- Kreator, Przedmioty: pole Kategoria przedmiotu (slot) i zestaw PvM/PvP można zmieniać także dla zapisanych przedmiotów (item-definition.mjs validateItemEdit nie blokuje już slotu i kategorii; stackowalność nadal stała). Publikację blokuje audyt (studio-runtime-compatibility.mjs), gdy ktoś ma przedmiot założony w złym miejscu.
- Okno wyboru przedmiotów (creator-gallery.mjs openItemPicker): lista kategorii (Wyposażenie PvM, Ekwipunek PvP, Materiały, Misja, Użytkowe, Tytuły, Inne) z licznikami, działa z wyszukiwarką; dotyczy też tabel łupów. Uwaga dla ChatGPT: nowe materiały (migracja 133) pojawiają się w kategorii Materiały po slocie materiał.
- Testy: npm test, grupy DB z CI, nowe testy dungeon-entries-db i level-exp-reward-db.

### 2026-12-17 — ChatGPT — grafiki medali i 100 materiałów
- Enginev3, niezacommitowane. Wdrożenie tylko w lokalnym Dockerze. Na serwer graczy potrzebna też migracja 133_materials_medal_art.sql.
- 100 pospolitych materiałów bez źródeł i 100 PNG medali w assets/items. Grafiki stopni powiązane z ID medalu, bez zmian progów, bonusów i aktywności. Wcześniej wybrane grafiki mają pierwszeństwo.
- public/play.mjs, engine-atlas.css, medal-aura-4.png i medal-aura-5.png, src/server.mjs. Zdobyte medale pod Mocą w obu profilach, animacje rang 4–5 z obsługą ograniczenia ruchu.
- Sprawdzone 587 testów, migracje 001–133 na oddzielnej bazie, Edge na koncie testowym (0/10/20 medali, awans, 375–1544 px, ekwipunek i kreator). Po wdrożeniu lokalnym sprawdzono 202 grafiki i gotowość API. Dziesięć nieaktywnych medali nadal wymaga konfiguracji.

### 2026-12-17 — Claude — pilot dotykowy (telefon): 4 duże strzałki, skosy, przycisk E
- public/play.html #movementPad: siatka 3×3 (↑ ← → ↓ duże, ↖ ↗ ↙ ↘ małe) i okrągły przycisk E po prawej (interakcja: NPC, quest, portal, łup, jak klawisz E). Skosy to dwa kierunki naraz (play.mjs walkFromInput). Style na końcu engine-atlas.css; na komputerze z myszką pilot nadal ukryty. Ruchu nie dało się sprawdzić w podglądzie (mapa laboratoryjna bez zatwierdzonej geometrii), wygląd sprawdzony w widoku 375 px.

### 2026-12-17 — Claude — PRZEGLĄD DLA CHATGPT: co zmieniło się od 2026-12-16 (czytaj to najpierw)
Stan: gałąź Enginev3, wszystko poniżej jest w repozytorium. Serwer graczy (dobrabajkaonline.pl) ma jeszcze wersję 6401a63; aktualizację robi użytkownik po komendzie „aktualizujemy serwer” (kopia bazy, potem git pull + docker compose). Migracje do wdrożenia: 126-132.
- Migracje: 126 limit znajomych 5; 127 tytuły (przedmiot ze slotem tytul, odblokowanie „Odblokuj”, wybór w Ustawieniach); 128 zmiana nazwy postaci za Zeni; 129 Smocze Życzenie + podział broni PvM/PvP (kategoria przedmiotu pvp, spalanie przy nieudanym ulepszeniu); 130 poczta (kind, expires_at 14 dni, tabela support_mail); 131 medale (medal_counters, character_medals, definicja combat_rules medals); 132 zaproszenia do przyjaciół jako wiadomości (character_mail.action).
- Grafiki do wgrania (ChatGPT): medale w kreatorze (zakładka Medale, osobna grafika na każdy z 5 stopni; do tego czasu kółko z literą); sekcja Medale w profilu (public/play.mjs profileLayout, klasy .profile-medals w engine-atlas.css) to tymczasowe miejsce do przestawienia. Grafika Smoczego Życzenia jest (assets/items/smocze-zyczenie.png), po aktualizacji serwera trzeba ją wybrać w kreatorze (Przedmioty → Smocze Życzenie).
- Kreator (/creator): menu w działach, filtr Stan prac w Przedmiotach (public/item-status.mjs), pozycja Tytuły, zakładka Medale (public/creator-medals.mjs). Reguły medali i listy liczników/bonusów: src/character/medal-rules.mjs. Kreator podaje je przez /catalog.
- Poczta (src/character/mail.mjs, mail-http.mjs, public/play.mjs sekcja mail): zakładki Wiadomości/Raporty/Systemowe/Support, 10 na stronę, kasowanie, okno Nowa wiadomość, ogłoszenie GM do wszystkich (POST /gm/mail/broadcast), raporty z walk (duel-service.mjs), zaproszenia do przyjaciół w Raportach.
- Medale: liczniki zwiększa addMedalProgress (src/character/medals.mjs) z miejsc: daily-activities.mjs (zabójstwa, bossowie), tournament-settlement.mjs, arena-service.mjs, duel-service.mjs (obrażenia PvP), training-service.mjs i spirit-session.mjs (godziny), chat.mjs, world-loot-claim.mjs, world-settlement.mjs (obrażenia PvM, state.damageTaken). Bonusy wchodzą przez loadResolvedEquipment (player-snapshot.mjs) jak tytuł; nowy klucz killGold = stałe złoto za zabójstwo (world-rewards.mjs).
- Inne: Pulpit bez ikon i bez wierszy Złoto/Smocze monety/Zeni; Smocze Życzenie (public/wish.mjs, src/inventory/upgrade.mjs); pasek aktywności i przyciski Discord/czat/poczta (public/hud.mjs); Ustawienia z zakładkami; tytuły z kolorem nad nickiem na mapie.
- Zasady użytkownika: odpowiedzi po polsku i prosto; nowe okna w stylu gry (rama planner-frame-clean, złote nagłówki Georgia, pomarańczowe przyciski, bez systemowych podpowiedzi title); treść gry tworzy się tylko w kreatorze na serwerze.

### 2026-12-17 — Claude — Medale (20, 5 stopni) i zaproszenia do przyjaciół w Raportach
- Migracje 131 i 132. Medale: definicja w kreatorze (combat_rules medals, zakładka Medale: nazwa, licznik, rodzaj bonusu, wymaganie/bonus/grafika dla 5 stopni; 10 gotowych wg wytycznych, 10 do ustawienia: Mędrzec…Wszechmogący). Liczniki medal_counters od zera od wdrożenia: zabójstwa i bossowie (recordDailyActivity), turnieje, wygrane PvP areny, godziny treningu (atrybuty + duch, w minutach), czat, obrażenia PvP (zadane, technikami, przyjęte bez porażki; turnieje się nie liczą), przedmioty z walk (claim łupu), wytrzymane obrażenia PvM (state.damageTaken w world-battle). Stopień nadaje addMedalProgress (src/character/medals.mjs) i wysyła raport w Poczcie; bonusy trafiają do loadResolvedEquipment jak tytuł (nowy klucz killGold = stałe złoto za zabójstwo).
- Profil: sekcja Medale (tylko zdobyte, dymek ze stopniem i bonusem), grafiki podmienia się w kreatorze. Zaproszenia do przyjaciół przychodzą do Raportów z przyciskami Przyjmij/Odrzuć (character_mail.action), blok Zaproszenia zniknął z profilu; migracja 132 zamienia istniejące oczekujące zaproszenia na wiadomości.
- Testy: npm test, grupy DB z CI (zielone), test przeglądarkowy, podgląd.

### 2026-12-17 — Claude — Poczta: zakładki, kasowanie, Support, ogłoszenia GM, ważność 14 dni
- Migracja 130: character_mail.kind (message/report/system) i expires_at (14 dni; istniejące wiadomości liczą 14 dni od wdrożenia), tabela support_mail. Poczta w grze: menu Wiadomości / Raporty / Wiadomości Systemowe / Support, 10 na stronę, zaznacz wszystkie + Kasuj (pojedynczo i zbiorczo; przy nieodebranym przedmiocie drugie kliknięcie), okno Nowa wiadomość (Do kogo po nazwie postaci, temat, treść 2000 ze licznikiem), z profilu Do kogo wypełnia się samo.
- Support: wiadomość gracza trafia do wspólnej skrzynki GM/admina (zakładka Support). Do postaci twórcy (rola admin) nie da się pisać prywatnie. GM: pole Wyślij do wszystkich graczy w panelu GM (POST /gm/mail/broadcast, z przedmiotem). Raporty z walk (arena, turniej, fabuła) tworzą się w duel-service. Co minutę kasowanie wygasłych wiadomości (server.mjs).
- Testy: npm test, grupy DB z CI (zielone), podgląd w przeglądarce.

### 2026-12-17 — Claude — tytuły: „Odblokuj” i osobna pozycja w kreatorze
- Prawy klik / przycisk na tytule w plecaku: „Odblokuj” zamiast „Otwórz”. Kreator: Przedmioty → nowa pozycja „Tytuły” (filtr na tytuły + „+ Nowy tytuł”).

### 2026-12-17 — Claude — grafika Smoczego Życzenia w repozytorium
- Użytkownik wgrał obrazek w lokalnym kreatorze (trafia do bazy: assets/custom/<hash>.png, nie do Gita). Wyeksportowane do assets/items/smocze-zyczenie.png, żeby na serwerze było do wyboru w bibliotece grafik kreatora (po aktualizacji: Przedmioty → Smocze Życzenie → wybierz grafikę i opublikuj).

### 2026-12-17 — Claude — kreator: menu w działach, stan prac przy przedmiotach, jaśniejsze opisy (pierwsza partia)
- creator-shell.mjs: menu w działach (Świat gry / Postacie NPC / Przedmioty / Zasady gry / Publikacja / Dla zaawansowanych); nowe nazwy. content-studio: filtr Stan prac (⚠ do zrobienia / brak statystyk / brak źródła / gotowe / wycofane) + podsumowanie, public/item-status.mjs; /catalog zwraca reforgeTargets. Opisy pól w Przedmiotach, Ulepszaniu, Kowalstwie, Wytwarzaniu, Parametrach gry. CSS: pola nie wychodzą poza kolumny.
- npm test 587/587, test przeglądarkowy 1/1, obejrzane na kopii z treścią serwera (162 przedmioty, 45 do zrobienia). Dalsze zakładki: po uwagach użytkownika.

### 2026-12-17 — Claude — Smocze Życzenie, podział broni, Pulpit
- Migracja 129: item smocze-zyczenie (użytkowy, drop jak plany/czipy: world_hidden 0,001%, od 100 lv), 16 broni z kreatora → PvP (category pvp), założone bronie przestawione do właściwego zestawu. Nowa mechanika: przedmiot PvP SPALA SIĘ przy nieudanym ulepszeniu u kowala; Życzenie (przeciągnięte w Ekwipunku / Ulepszaniu / Kowalstwie, okno public/wish.mjs) chroni go, szansa/koszt jak u kowala.
- Pulpit: bez ikon i Złota/Smoczych monet/Zeni, linie jak w profilu.
- npm test 587/587, testy bazy 29/29 i 37/37, przeglądarkowy 1/1, obejrzane na podglądzie (1, 2, 3 materiały). Kreator: osobno.

### 2026-12-17 — Claude — poprawki po uwagach: avatar, pasek, tytuły z kolorem, dymek, Ustawienia
- Avatar w cudzym profilu wypełnia ramkę; dymek przyjaciela w stylu gry; mniejsze liczby, zielona lokacja; pasek znika w bezczynności; kolor tytułu w kreatorze (przyciski na górze Przedmiotów) i tytuł nad nickiem na mapie; Ustawienia w oprawie gry.
- npm test 587/587, testy bazy 54/54, test przeglądarkowy 1/1, obejrzane na podglądzie.

### 2026-12-17 — Claude — rękawice na dłoni, Chi i Symbol w górnych rogach
- engine-atlas.css; sprawdzone na podglądzie (nic się nie nakłada).

### 2026-12-16 — Claude — większe pola ekwipunku na profilu
- Po uwadze użytkownika: pojedyncze pola równe, broń i zbroja podwójne, chi/symbol/strój/esencja/scouter w kolumnie pod rękawicami; na ekranie od 780 px wysokości sylwetka większa. Sprawdzone na podglądzie, lokalna gra przebudowana.

### 2026-12-16 — Claude — serwer zaktualizowany do 6401a63
- Kopia przed aktualizacją: serwer-20261216-2347.dump. Migracje 126–128. Profil, znajomi, tytuły, Ustawienia, górny pasek.
- Z zewnątrz: /api/v1/ready, /play, /creator, hud.mjs odpowiadają.

### 2026-12-16 — Claude — CI d9f1484: chwiejny pomiar avatara w teście przeglądarkowym
- Test mierzył element, który profil właśnie przerysował. Teraz czeka na warunek. Lokalnie 3 z 4 przebiegów zielone; czwarty padł na logowaniu do kreatora (niezmieniany, przyczyna nieznana).

### 2026-12-16 — Claude — odliczanie walki na pasku
- Walka pokazuje, ile zostało z limitu 12 h (started + maxDurationMs z widoku walki). npm test 587/587, lokalna gra przebudowana.

### 2026-12-16 — Claude — górny pasek (etap 2 z 2)
- Pasek aktywności (trening / rozwój duchowy / walka) z przyciskiem, guziki Discord, czat wł./wył. z czerwonym licznikiem, poczta z licznikiem (public/hud.mjs). Własny profil przerysowuje się tylko przy zmianie danych.
- npm test 587/587, test przeglądarkowy 1/1, podgląd w grze; lokalna gra przebudowana.

### 2026-12-16 — Claude — panel Ustawień (etap 1 z 2)
- Menu Postać / Walka / Konto / Discord; zmiana nazwy za Zeni (migracja 128, rename.mjs); prędkość walki PvP w przeglądarce; hasło/e-mail przez istniejące okno.
- npm test 586/586, testy bazy 29/29 i 36/36, test przeglądarkowy 1/1, podgląd w grze (uruchomione z Windowsa na bazie z Dockera, bo polecenia docker wiszą). Lokalny kontener nieprzebudowany.
- Etap 2 (później): pasek aktywności i trzy guziki w górnym pasku; czat jako włącznik z czerwonym licznikiem.

### 2026-12-16 — Claude — test przeglądarkowy po przeniesieniu avatara do Ustawień
- CI bazy czerwone od etapu 1 m.in. przez test przeglądarkowy: nie otwierał menu POSTAĆ przed „Ustawienia”. Poprawione w teście; lokalnie nieuruchomione (Docker się zawiesił).
- Możliwy pozostały kontener testowy dbo-e2e-pg (port 55432) do usunięcia, gdy Docker wróci.

### 2026-12-16 — Claude — profil: przyciski, przyjaciele, poziom, lokalizacja
- Przyciski na całą szerokość i cieńsze, tuż nad większą ramką przyjaciół; poziom jako plakietka; większy odstęp przed lokalizacją. Sprawdzone na kopii 1310×890 i 1366×660.

### 2026-12-16 — Claude — tytuły (profil, etap 3 z 3)
- Tytuł = przedmiot w slocie „tytul” (kreator → Przedmioty → + Nowy tytuł). Użycie z plecaka odblokowuje na stałe; wybór w Postać → Ustawienia; migracja 127.
- npm test 586/586, testy bazy 28/28 i 36/36; na kopii sprawdzone: kreator (zapis), użycie, wybór, profil (Siła +25).
- Lokalny engine-v3 nie wstawał: obraz starszy niż baza (migracja 124); wystarczy docker compose --profile staging up -d --build.

### 2026-12-16 — Claude — poprawka testu limitu znajomych
- CI bazy na 902dc99 padło na moim teście (usunięcie postaci bez deleted_account_id). Poprawione; testy bazy 27/27 lokalnie. Kod gry bez zmian.

### 2026-12-16 — Claude — znajomi (profil, etap 2 z 3)
- Etap 1 wypchnięty (cfc6bd3). Etap 2: migracja 126_character_friends, src/character/friends.mjs, avatary znajomych i zaproszenia na profilu. 5 zaproszeń/min z konta, do 5 znajomych (więcej później za Zeni w sklepie). Blokowania graczy nie ma.
- npm test 586/586, testy bazy 27/27, sprawdzone na kopii.

### 2026-12-16 — Claude — poprawki profilu po uwagach
- Bez ✕ (zamyka klik obok lub Escape), odstęp przed Lokalizacją, mniejsze przyciski, profil bez przewijania (sprawdzone 1366×660 i 1920×950).

### 2026-12-16 — Claude — nowy profil postaci (etap 1 z 3)
- Profil własny i cudzy z jednego układu (play.mjs profileLayout); wizytówka gildii (GET /community/guild/:id); poczta gracz→gracz (POST /characters/:id/mail/send, 5/min na konto); zaproszenie do gildii po ID; nazwa postaci max 20. Sprawdzone na kopii, npm test i testy bazy przeszły.
- Wgraj/Usuń avatar przeniesione do Ustawień.
- Decyzje użytkownika: znajomi za zgodą (etap 2); tytuł z przedmiotu odblokowany na stałe, wybór w Ustawieniach (etap 3).

### 2026-12-16 — Claude — POSTAĆ → Ustawienia (pusta strona)
- play.mjs: Ustawienia dopisywane po menuGroups, więc zawsze ostatnie; nowe pozycje dodawać w menuGroups. Treść zdecyduje użytkownik.
- npm test 586/586; obejrzane na kopii.

### 2026-12-16 — Claude — licznik wymagania 0/1 po spełnieniu
- play.mjs goalOf: wymagania bez licznika (np. punkt ducha) pokazują 1/1, gdy są spełnione.
- npm test 586/586; funkcja sprawdzona na przykładowych danych, bez klikania w grze.

### 2026-12-15 — Claude — serwer zaktualizowany do 8419502
- „+ Nowy quest” na górze listy. Bez nowej kopii bazy (decyzja użytkownika, zmiana bez migracji). Ostatnia kopia: serwer-20261215-0317.dump.

### 2026-12-15 — Claude — „+ Nowy quest” na górze listy
- Kreator → Questy i dialogi: pole nazwy i przycisk nad listą (world-editor-content.mjs). Sprawdzone na kopii. Na serwerze jeszcze nie ma.

### 2026-12-15 — Claude — serwer zaktualizowany do 091f5da
- Kopia przed aktualizacją: serwer-20261215-0317.dump; szkic kreatora opublikowany przez użytkownika przed aktualizacją. Migracje 124 i 125.
- Z zewnątrz: /api/v1/ready, /play, /creator, ikona pamiątki i nowe pliki kreatora odpowiadają.

### 2026-12-15 — Claude — wyszukiwarka w oknie przedmiotów w edytorze questów i map
- Edytor w ramce ukrywa wszystkie <header>, więc wyszukiwarka okna była niewidoczna. Zmienione na <div> (creator-gallery.mjs).
- Sprawdzone na kopii w edytorze questów.
- Wypchnięte wcześniej: 05a2f16 (pamiątka, ChatGPT; na kopii serwera 124+125 przeszły) i 953f05a (Maksymalne KI). Na serwerze jeszcze nie ma.

### 2026-12-15 — Claude — nagroda questa „Maksymalne KI”
- Nowa nagroda trwale powiększa pulę KI (migracja 125; 124 zajmuje niezacommitowana praca ChatGPT).
- Testy jednostkowe i bazodanowy przechodzą, migracja 125 nałożona na kopii (dbocopy2). Na serwerze jeszcze nie ma.

### 2026-12-15 — Claude — serwer zaktualizowany do 470a31e
- Kopia przed aktualizacją: serwer-20261215-0132.dump. Na serwerze są nagrody questów z pojedynczą statystyką.
- Z zewnątrz: /api/v1/ready, /play, /creator i nowy plik kreatora odpowiadają.

### 2026-12-15 — Claude — nagrody questa: pojedyncza statystyka
- Doszły nagrody Siła, Szybkość, Wytrzymałość, Inteligencja (KI już było).
- npm test 586/586, test bazodanowy przechodzi, lista w kreatorze sprawdzona na kopii (dbocopy2). Na serwerze jeszcze nie ma.

### 2026-12-15 — Claude — serwer zaktualizowany do 81b4ed4
- Kopia przed aktualizacją: serwer-20261215-0100.dump. Na serwerze są: wymaganie „Trenuj x godzin” i naprawa pól plecaka w kowalu.
- Z zewnątrz: /api/v1/ready, /play, /creator, /smith i nowe pliki odpowiadają. Migracja 124 (ChatGPT) nie jest na serwerze.

### 2026-12-15 — Claude — wymaganie questa „Trenuj x godzin”
- Nowe wymaganie etapu w kreatorze (pole „Ile godzin treningu”). Liczą się godziny treningów dokończonych w trakcie etapu; przerwany trening nie.
- npm test 586/586, dwa testy bazodanowe przechodzą; cała droga sprawdzona na kopii (dbocopy2; quest central-forest-woodcutter w tej kopii ma zmieniony etap 1). Na serwerze jeszcze nie ma.

## 2026-12-14 — ChatGPT — Stara Pamiątka Rodzinna
- Gałąź i commit: Enginev3, niezacommitowane
- Zrobione: Przywrócono definicję z migracji 065 i przypisano ikonę medalionu. Jeśli przedmiot już istnieje, zmienia się tylko grafika.
- Pliki: assets/items/stara-pamiatka-rodzinna.png, engine-v3/migrations/124_family_heirloom_icon.sql
- Sprawdzone: Lokalna migracja 124, zgodność z celem zadania Rybaka i identyczność PNG z /engine-art/items/ (HTTP 200).
- Uwagi: Nie dodano źródła zdobycia.

### 2026-12-14 — Claude — znikające pola plecaka w kowalu
- Przyczyna: smith.mjs morph() liczył długość z listy, z której węzły były już przeniesione, i ucinał pola z końca po zmianie zakładki.
- npm test 586/586; na kopii (dbocopy2) po kilku zmianach zakładek zostaje 60 pól. Na serwerze jeszcze nie ma.

### 2026-12-14 — Claude — serwer zaktualizowany do a32a53a
- Kopia przed aktualizacją: serwer-20261214-2149.dump. Użytkownik uruchomił aktualizację (AKTUALIZACJA-OK).
- Z zewnątrz: /api/v1/ready, /play, /creator odpowiadają.

### 2026-12-14 — Claude — kontynuacja questa dla graczy, którzy go ukończyli
- Przyczyna: ukończony postęp trzymał się starej wersji, więc dopisane etapy (Powrót Diabła 15→20) się nie pokazywały.
- Naprawa: quest-service.mjs reopenExtendedQuests — przy odczycie questów otwiera ukończony quest od pierwszego dopisanego etapu w opublikowanej wersji.
- npm test 586/586, nowy test bazodanowy przechodzi, sprawdzone na kopii serwera z 19:02 (dbosrv1214, baza srv1902).

### 2026-12-14 — Claude — serwer zaktualizowany do e26ce7f
- Kopia przed aktualizacją: serwer-20261214-1902.dump. Użytkownik uruchomił aktualizację (AKTUALIZACJA-OK).
- Z zewnątrz: /api/v1/ready, /creator, /play i nowe pliki kreatora odpowiadają.

### 2026-12-14 — Claude — łowca głów: przedmioty do oddania z okna z grafikami
- Kreator → Łowcy głów: zamiast listy pól wyboru z nazwami są wybrane przedmioty z grafiką i przycisk „+ Wybierz przedmioty” (okno jak w innych miejscach, można zaznaczyć wiele).
- npm test 586/586; sprawdzone na kopii (dbocopy2) w przeglądarce. Na serwerze jeszcze nie ma.

## 2026-12-14 — Claude — serwer zaktualizowany do 61ecd86
- Gałąź i commit: Enginev3, serwer stoi na 61ecd86; wpis do zacommitowania z następną zmianą.
- Zrobione: aktualizacja uruchomiona przez użytkownika (bez migracji). Kopia sprzed: serwer-20261214-1622.dump.
- Sprawdzone z zewnątrz: ready, /play, /creator, nowe pliki kreatora i podróży.
- Zostało: NPC, towar i nagrody w kreatorze na serwerze; ewentualnie kategoria West City (teraz Expowiska).

## 2026-12-14 — Claude — West City i Teren Zamku razem z chmurką
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: posiadacz Magicznej lub Mrocznej Chmurki widzi w Szybkiej podróży West City (west-city) i Teren Zamku Królewskiego (nowa-mapa-8), także bez wcześniejszych odwiedzin.
- Pliki: src/content/travel-rules.mjs (travelCloudMapIds), src/character/travel.mjs, test/travel.test.mjs
- Sprawdzone: npm test 586/586; na kopii serwera z 2026-12-14 lot na obie mapy i ruch po przylocie.
- Zostało: obie mapy są w zakładce Expowiska; kategorię można zmienić w regułach podróży w kreatorze. Kopia przed aktualizacją: serwer-20261214-1622.dump.

## 2026-12-14 — Claude — kreator: okno wyboru przedmiotu z grafikami
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: każde pole wyboru przedmiotu w kreatorze (wymagania, nagrody, łupy, na mapie, kowal, Bulma, łowca, receptury, ulepszanie) otwiera okno z grafikami po 6 w rzędzie i wyszukiwarką. Katalog dodawania towaru u handlarza też po 6.
- Pliki: public/creator-gallery.mjs (installItemPicker), creator-shell.mjs, world-editor-content.mjs, world-editor-lab.mjs, content-studio.html
- Sprawdzone: npm test; kreator na kopii bazy (konto testowe z rolą admin).
- Zostało: aktualizacja serwera do nowszej wersji (czeka na użytkownika).

## 2026-12-14 — Claude — w szybkiej podróży tylko odwiedzone lokacje
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: serwer nie wysyła nieodwiedzonych map do listy Szybkiej podróży; pierwsze wejście na mapę ją odblokowuje. Usunięte napisy „Nieodwiedzona”.
- Pliki: src/character/travel.mjs, public/travel-panel.mjs, test/travel.test.mjs
- Sprawdzone: npm test 585/585; na kopii bazy: API i zrzut panelu.
- Dawne odwiedziny: migracja 116 odtworzyła je z postępu misji. Na kopii danych serwera nie brakuje żadnej mapy z zaliczonych etapów ani teleportów u prawdziwych graczy, więc nowa migracja nie jest potrzebna.

## 2026-12-13 — Claude — serwer zaktualizowany do ba45fb7
- Gałąź i commit: Enginev3, serwer stoi na ba45fb7; wpis do zacommitowania z następną zmianą.
- Zrobione: próba na świeżej kopii serwera (migracje 116–123, dane graczy bez zmian), potem aktualizacja uruchomiona przez użytkownika. Kopia sprzed: `C:\Users\mateu\DBO-kopie\serwer-20261213-2141.dump`.
- Sprawdzone z zewnątrz: `/api/v1/ready`, `/play`, `/creator`, pięć nowych paneli, nowa grafika.
- Zostało: w kreatorze na serwerze postawić Handlarza, Kowala, Łowcę głów i Bulmę, ustawić towar, ceny i nagrody. Stare szkice w kreatorze przedmiotów nie dadzą się już opublikować.

## 2026-12-13 — Claude — bez ikonek na przyciskach NPC
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: usunięte ikonki z przycisków Bulmy, Handlarza, Kowala i „Misja”.
- Pliki: public/storage-panel.mjs, trader-panel.mjs, forge-panel.mjs, hunter-panel.mjs
- Sprawdzone: npm test.
- Zostało: —

## 2026-12-13 — Claude — okna NPC wyglądają jak kafelki misji
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: Łowca głów, Bulma, Handlarz i Kowal mają te same style co rozmowa misji (nagłówek, opis, czerwone/zielone „Wymagania”, ramka „Nagroda”/„Otrzymasz” z grafiką, przyciski, złota ramka). „Wymagania” w wieży też czerwone/zielone. Na liście zadań łowcy zniknęły liczniki (0/6).
- Pliki: public/hunter-panel.mjs (wspólne npcBox/npcGoal/npcRewards), storage-panel.mjs, trader-panel.mjs, forge-panel.mjs, play.mjs, engine-atlas.css, legacy-runtime.css, src/character/hunter.mjs i storage.mjs (grafika przedmiotu)
- Sprawdzone: npm test; zrzuty na kopii bazy: misja, łowca, Bulma (kapsuła), handlarz.
- Zostało: opłata za magazyn, ulepszenie kapsuły, kowal i wieża bez zrzutu; telefon niesprawdzony.

## 2026-12-13 — Claude — płynne przeciąganie w magazynie i kapsule
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: okna magazynu i kapsuły zachowują się jak plecak: podgląd pola (czerwony, gdy zajęte), miejsce chwytu i wysokie przedmioty, przełączanie stron po przytrzymaniu rzeczy nad numerem, przestawienie widać od razu przed odpowiedzią serwera.
- Pliki: public/storage-panel.mjs, public/play.mjs, public/engine-atlas.css
- Sprawdzone: npm test 584/584; na kopii bazy magazyn i kapsuła w obie strony, zwykłe układanie w ekwipunku. Przeciąganie wywoływane zdarzeniami w przeglądarce, nie prawdziwą myszą.
- Zostało: telefon niesprawdzony.

## 2026-12-13 — Claude — pełny ekwipunek przy handlarce i w magazynie
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: zamiast uproszczonej kopii plecaka okna Handlarza i Bulmy pożyczają prawdziwy panel ekwipunku (npcBag w play.mjs): układanie, zakładki, menu, otwieranie. Nasłuch upuszczania okna kapsuły bierze już tylko rzeczy z otwartej kapsuły (inaczej połykał rzeczy z magazynu).
- Pliki: public/play.mjs, public/trader-panel.mjs, public/storage-panel.mjs, public/engine-atlas.css
- Sprawdzone: npm test 584/584; na kopii bazy sprzedaż (klik i przeciągnięcie), magazyn w obie strony, układanie, menu. Przeciąganie wywoływane zdarzeniami w przeglądarce, nie prawdziwą myszą.
- Zostało: Kapsuły CC nie otworzy się z okna handlu/magazynu (komunikat odsyła do Ekwipunku).

## 2026-12-13 — Claude — wykrzyknik przy portrecie (daily Łowcy głów)
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: „!” przy portrecie u góry, dopóki zostało dziś coś u Łowcy głów; nowy odczyt GET /api/v1/characters/{id}/hunter-status (niczego nie losuje ani nie zapisuje). Lista „Aktywności” celowo nie jest liczona (decyzja użytkownika).
- Pliki: src/character/hunter.mjs, src/server.mjs, src/client/player-api.mjs, public/play.mjs, public/play.html, public/engine-atlas.css, test/hunter.test.mjs
- Sprawdzone: npm test 584/584; na kopii bazy znak świeci przy otwartych zadaniach i znika po odebraniu wszystkich.

## 2026-12-13 — Claude — Łowca głów: same nazwy i powrót dwóch questów
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: na guzikach same nazwy (także dla przyjętych zadań). Migracja 123 przywraca „Łowcę nagród” i „Łowcę przygód” (brakowało ich w opublikowanej regule, więc nie było bossów) i usuwa nieruszone „Nowe zlecenie”.
- Pliki: migrations/123_headhunter_names.sql, src/content/hunter-rules.mjs, src/character/hunter.mjs, public/hunter-form.mjs, test/hunter.test.mjs
- Sprawdzone: npm test 583/583; na kopii bazy 5 zadań w grze i boss przypisany do „Łowcy przygód”.

## 2026-12-13 — Claude — kowal: mniej liczb w oknie wymiany
- Gałąź i commit: Enginev3, commit z tym wpisem
- Zrobione: usunięte „masz: N” pod pyłami do kupienia (szary, zielony, czarny); zostaje pod płaconym i na liście „Płacę”.
- Pliki: engine-v3/public/forge-panel.mjs

### 2026-12-13 — Claude — NPC Bulma: wspólny magazyn i Kapsuła CC

- Gałąź i commit: Enginev3, commit z tym wpisem (razem z broniami od ChatGPT, bo część zmian jest w tych samych plikach). Serwer NIE zaktualizowany. Wdrożone lokalnie, migracja 122; kopia bazy przed: `C:\Users\mateu\DBO-kopie\przed-bulma-2026-12-13.dump`.
- Zrobione: magazyn konta (4 strony, opłata 1 000 000 od każdej postaci); Kapsuła CC za istniejący przedmiot `special-cc-capsule` + 10 000 000 (30 slotów, 5 ulepszeń po +6); okno kapsuły w ekwipunku obok plecaka; kreator „Bulma”; w edytorze mapy pole „Bulma (magazyn)”.
- Uwaga: schowane rzeczy są w tabeli `stored_items`, a nie w `inventory_items`. Kto sprawdza „czy gracz ma przedmiot”, musi o niej pamiętać.
- Pliki: `src/content/storage-rules.mjs`, `src/character/storage.mjs`, `public/storage-panel.mjs`, `public/storage-form.mjs`, `migrations/122_bulma_storage.sql`, `test/storage.test.mjs` + podpięcia.
- Sprawdzone: `npm test` 583/583; przegląd agenta (poprawki wprowadzone); na osobnej kopii gry kreator, publikacja, obie opłaty, magazyn między dwiema postaciami, kapsuła, próby oszustwa. Telefonu nie sprawdzałem.

### 2026-12-13 — ChatGPT — 16 broni z ilustracjami i wymaganiami rasowymi

- Migracja 121 dodaje przedmioty na poziomy 1–175. Cztery uniwersalne bronie mają opis „Boski Item”. Bazowe statystyki pozostawiono do ustawienia w kreatorze.
- Dodano wybór wielu ras w kreatorze i sprawdzanie wymagań przy zakładaniu broni. Wdrożono lokalnie.
- Sprawdzono grafiki wszystkich 16 przedmiotów, wymagane poziomy oraz 80 kombinacji broni i rasy na lokalnej bazie, w wycofanej transakcji. Testy projektu 580/580.

### 2026-12-13 — Claude — NPC Łowca głów: daily questy

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie, migracja 120; kopia bazy przed: `C:\Users\mateu\DBO-kopie\przed-lowca-2026-12-13.dump`.
- Zrobione: rozmowa z listą zadań i przyciskiem „Wróć”; 5 zadań (potwory, boss, oddaj, trening 6 h, 10 wygranych PvP), reset o 00:00 czasu polskiego; losowanie z map odwiedzonych przez postać; kreator „Łowcy głów” (łowcy, zadania, nagrody, pula przedmiotów, nowe zadania); w edytorze mapy pole „Łowca głów”. Nagrody domyślnie puste.
- Pliki: `src/content/hunter-rules.mjs`, `src/character/hunter.mjs`, `src/character/hunter-progress.mjs`, `public/hunter-panel.mjs`, `public/hunter-form.mjs`, `migrations/120_headhunter_dailies.sql`, `test/hunter.test.mjs`; zliczanie w `world-rewards`, `training-service`, `arena-service`, `tournament-settlement`.
- Sprawdzone: `npm test` 580/580; na osobnej kopii gry kreator, publikacja, przyjęcie, walka (9 potworów), trening, pojedynek na Polu bitwy, oddanie pyłu, wypłata złota. Turnieju nie uruchamiałem na żywo.

### 2026-12-13 — Claude — NPC Kowal: wymiana smoczego pyłu

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie, migracja 119; kopia bazy przed: `C:\Users\mateu\DBO-kopie\przed-kowalem-2026-12-13.dump`.
- Zrobione: rozmowa kowala i okno wymiany pyłu; kreator „Kowale” (lista kowali + jedna wspólna tabela stawek i złota); w edytorze mapy pole „Kowal” przy NPC. Domyślnie 100:1, złoto 100 / 500 / 2000 za sztukę (wartości robocze). Wspólny kod NPC z handlarzem w `src/character/shop.mjs`.
- Pliki: `src/content/forge-rules.mjs`, `src/character/forge.mjs`, `public/forge-panel.mjs`, `public/forge-form.mjs`, `migrations/119_dust_exchange.sql`, `test/forge.test.mjs` + podpięcia.
- Sprawdzone: `npm test` 575/575; na osobnej kopii gry dodanie kowala w kreatorze, publikacja, wymiana w grze, odrzucanie zaniżonych cen i braku pyłu/złota, handlarz po zmianach nadal kupuje.

### 2026-12-12 — Claude — Rozmowa z handlarzem w stylu okna questów

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie.
- `renderTalk` w `public/trader-panel.mjs` używa klas `dbi-quest-panel/title/story/buttons` i `world-action`; usunięte własne style rozmowy. Sprawdzone na kopii gry: Handluj, Wyjdź, Zamknij. Guziki rozmowy jeden pod drugim.

### 2026-12-12 — Claude — Skup od graczy: osobna pozycja w menu kreatora

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie.
- Lista „co gracz może sprzedać” (wspólna dla wszystkich handlarzy) przeniesiona z dołu formularza handlarzy do menu „Skup od graczy”. Dane i zapis bez zmian; widok przełącza `data-shop` na `#coreRulesPanel`.

### 2026-12-12 — Claude — Handlarz NPC (kupno i sprzedaż)

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie (migracja 118; kopia bazy `lokalna-przed-handlarzami-20261212.dump`).
- Kreator → „Handlarze” (towar, ceny, co można sprzedać); edytor mapy: pole „Handlarz” przy NPC. Gra: rozmowa (E lub klik), kupno po 1 i na sztuki (do 1000), sprzedaż przez przeciąganie lub zaznaczanie. Ceny i złoto liczy serwer.
- Wygląd handlu (po uwagach użytkownika): dwa wąskie okna z komórkami z `bagCell` z play.mjs; bez nagłówków i filtra kategorii, małe zakładki I–VI (u handlarza jedna strona) i małe guziki, 10 rzędów bez przewijania (pole skaluje się do ekranu). Złoto gracza w prawym dolnym rogu okna gracza.
- Nowe pliki: `src/content/shop-rules.mjs`, `src/character/shop.mjs`, `public/trader-panel.mjs`, `public/shop-form.mjs`, `test/shop.test.mjs`.
- Sprawdzone na osobnej, pustej kopii gry (port 3001, potem usunięta): kreator, publikacja, kupno, sprzedaż, odejście od handlarza. 570 testów kodu przechodzi.

### 2026-12-12 — Claude — Szybka podróż: świecący kwadrat obecnej lokacji

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Wdrożone lokalnie.
- Na liście lokacji ikona mapy, na której stoi postać, świeci na pomarańczowo (`travel-panel.mjs`, `engine-atlas.css`).

### 2026-12-12 — Claude — Szybka podróż: wyższa lista, najnowsze na górze, przeciąganie w kreatorze

- Gałąź i commit: Enginev3, commit z tym wpisem (razem ze zmianami ChatGPT: chmurki, migracja 117, nowe grafiki). Serwer NIE zaktualizowany. Wdrożone lokalnie.
- Lista lokacji sięga dołu panelu i pokazuje najnowsze na górze. Kreator → „Szybka podróż”: nowy `public/travel-order-form.mjs` (przeciąganie i strzałki, mapy spoza reguł widoczne od razu); usunięte pomocnicze dodatki z `json-form.mjs`.
- Uwaga dla ChatGPT: w `travel-panel.mjs` są razem moja zmiana (odwrócona lista) i Twoje teksty o Mrocznej Chmurce; Na życzenie użytkownika zacommitowałem je razem z moimi.

### 2026-12-12 — ChatGPT — odświeżenie ikony Magicznej Chmurki w plecaku

- Zmieniono adres pobierania złotej ilustracji, aby przeglądarka pominęła zachowaną miniaturę. Wdrożono lokalnie.
- W przeglądarce testowej porównano grafikę pola plecaka i dymku dla obu chmurek oraz pobrane pliki z ilustracjami w projekcie.

### 2026-12-12 — ChatGPT — grafiki chmurek i Mroczna Chmurka

- Magiczna Chmurka otrzymała złotą grafikę. Migracja 117 dodaje Mroczną Chmurkę z fioletową ilustracją. Oba przedmioty osobno odblokowują szybką podróż.
- Wdrożono lokalnie. Sprawdzono grafiki zwracane przez serwer i dostęp do podróży na testowej postaci bez chmurki oraz z każdą chmurką osobno.

### 2026-12-12 — Claude — Mapa podróży bez starych znaczników

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany.
- Z `assets/ui/fast-travel/mapa-przejsc.webp` wymazane wrysowane znaczniki i podpisy (tło domalowane z otoczenia; oryginał w historii gita). Tabliczki punktów mają równą szerokość.

### 2026-12-12 — Claude — Poprawka: przycisk „Rozpocznij podróż” włączał się sam

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany.
- `render()` w play.mjs włącza każdy przycisk bez `data-pending="1"`; panel podróży teraz to ustawia. Wykrył to test z przeglądarką na GitHubie (commit 99e3550 ma czerwone testy bazy). Lokalnie przeszły: test z przeglądarką, przywracanie kopii, 566 testów.

### 2026-12-12 — Claude — Szybka podróż i Magiczna Chmurka

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany. Znaczniki na mapie w stylu ilustracji (romb, kropka na szlaku, tabliczka).
- Zrobione: przedmiot `magiczna-chmurka` (slot quest, niesprzedawalny) i reguły `travel` (migracja 116); Aktywności → Szybka podróż: 5 punktów na mapie, lista lokacji z czasem, „!” przy aktywnym queście, odliczanie z anulowaniem. Lot tylko na odwiedzone mapy; w locie nie da się chodzić, walczyć, trenować ani robić questów. Czas: 30 s do sąsiedniej, +60 s za każdą dalszą, dzielony przez szybkość ruchu. Kreator → parametry → „Szybka podróż”: kolejność i kategorie map.
- Pliki: `src/character/travel.mjs`, `src/content/travel-rules.mjs`, `public/travel-panel.mjs`, `migrations/116_magic_cloud_travel.sql`, `test/travel.test.mjs`.
- Zostało / uwagi: arena i turniej działają w locie bez zmian. Mapy spoza listy reguł trafiają na koniec jako Expowiska — ustawić kolejność w kreatorze po aktualizacji serwera. Chmurkę trzeba przypisać jako nagrodę questa (kreator) albo nadać z panelu GM.

### 2026-12-12 — Serwer zaktualizowany do 4055c29

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer: 4055c29 (optymalizacja), kopia sprzed zmiany `przed-4055c29.dump`. Sprawdzone z zewnątrz: ready, modulepreload, grafiki WebP.

### 2026-12-12 — Optymalizacja serwera: mniej pracy na krok, lżejsze grafiki, szybszy start

- Gałąź i commit: Enginev3, commit z tym wpisem. Serwer NIE zaktualizowany.
- Host w UK: ping z Polski 37-42 ms, to nie jest główne wąskie gardło (Frankfurt zyskałby najwyżej ok. 25 ms). Większy wpływ mają liczba zapytań, rozmiar strony i praca serwera w tle.
- Worker walk w tle (silnik): próg nieaktualnej walki 10 s -> 30 s, nadrabianie zaległości z przerwami (50% czasu) zamiast ciągłej pętli; odczyty z bazy w jednej rozliczanej porcji są pamiętane (`src/db/read-memo.mjs`): zapytań na porcję o połowę mniej, wyniki (poziomy, doświadczenie, przedmioty) identyczne w porównaniu na kopii bazy.
- Krok ruchu: prędkość postaci i zasady ruchu pamiętane 3 s (`briefly` w world-runtime): z 22 do 10 zapytań SQL na krok, mediana ok. 13 -> 6-8 ms.
- Klient: odświeżanie profilu/ekwipunku/statystyk podczas walki co 10 s lub przy zabiciu zamiast co 1 s; odpytywanie pozycji graczy co 500 ms tylko gdy ktoś jest w pobliżu, inaczej co 1,5 s.
- Pliki statyczne: skrót (ETag) liczony raz na plik, odpowiedź 304 bez czytania pliku; `keepAliveTimeout` 65 s (połączenia z Caddy nie zrywają się po 5 s); grafiki z `max-age=300` + `stale-while-revalidate`.
- Grafiki: obok dużych PNG/JPG leżą kopie `.png.webp` (178 plików, 125 MB -> 17 MB), serwer wysyła je przeglądarkom z WebP; kafle terenu `terrain-v452.webp` 4,5 MB -> 1,2 MB (różnica na ekranie niewidoczna, średni błąd 2/255). Pliki `forms/body-*` zostawione bez kopii (sprite'y).
- `play.html`: `modulepreload` dla 23 modułów gry (test pilnuje, żeby lista była zgodna z importami).
- Pomiar (Playwright, opóźnienie 38 ms, 30 Mb/s): pierwsze wejście 12 MB -> 6 MB; kolejne 103 KB.
- Testy: `npm test` 563/563, testy bazy przeszły (creator-release, legacy-import, online-process i reszta na świeżych bazach).

## 2026-12-12 — Claude — serwer zaktualizowany do 7a455b8
- Gałąź i commit: Enginev3, serwer stoi na 7a455b8; wpis do zacommitowania z następną zmianą.
- Zrobione: aktualizacja po zielonych testach GitHuba, kopia bazy `przed-7a455b8.dump` na serwerze; na serwerze ranking doświadczenia (najpierw poziom) i łatka statystyk przeciwników fabularnych.
- Sprawdzone: `/api/v1/ready` po przebudowie (zrzut od właściciela). Bez zmian w Caddy i bez przenoszenia zawartości.

## 2026-12-12 — Claude — łatka: przeciwnicy fabularni mają zawsze aktualne statystyki
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przyczyna: rozpoczęty quest jest przypięty do wersji z chwili startu (`character_quest_progress.revision_id`), więc walka i podgląd przeciwnika brały stare statystyki mimo nowej publikacji.
- Zrobione: `liveStoryEnemy` w quest-catalog.mjs; quest-service.mjs (walka fabularna i zapytanie katalogu) bierze przeciwnika z opublikowanej wersji tego samego etapu; nagrody, wymagania i dialogi rozpoczętego questa nadal z wersji przypiętej. Bez migracji i bez działania po stronie admina.
- Sprawdzone: test jednostkowy; na jednorazowej bazie quest przypięty do starej wersji po publikacji osłabionego Krillina: katalog hp 20→7, walka zaczyna się z hp 7; studio-runtime i creator-release przechodzą; npm test 559.
- Nie sprawdzone: walki z mobami i bossami w świecie (nie zmieniane). Na serwer jeszcze nie wgrane.

## 2026-12-11 — Claude — ranking doświadczenia: najpierw poziom
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przyczyna: ranking sortował po punktach w bieżącym poziomie, więc postać z 5. poziomu mogła być nad postacią z 90.
- Zrobione: engine-v3/src/character/ranking-http.mjs — w kategorii doświadczenia najpierw poziom, potem punkty; inne kategorie bez zmian. Test ranking-db zaktualizowany.
- Sprawdzone: ranking-db na jednorazowej bazie, npm test 558. Na serwer jeszcze nie wgrane.

## 2026-12-10 — Claude — zmiany z lokalnego kreatora przeniesione na serwer
- Gałąź i commit: Enginev3, bez zmian w kodzie; wpis do zacommitowania z następną zmianą.
- Zrobione: opublikowane na serwerze misje „Powrót Diabła” (nowa), obie „Pierwsza Podróż”, Światowy Turniej oraz NPC na trzech mapach i start przy Zamku. Jednorazowy skrypt poza repo: `C:\Users\mateu\DBO-kopie\przenies-kreator-20261210.mjs`; kopia sprzed zmiany: `serwer-20261210-2347.dump`.
- Sprawdzone: wcześniej na kopii danych serwera (zawartość zgodna z lokalną, konta i postęp bez zmian); po uruchomieniu `OPUBLIKOWANE` i `/api/v1/ready`.
- Uwaga: aktualizacja serwera przenosi tylko kod. Zawartość twórz w kreatorze na serwerze; lokalna baza i serwer to osobne światy.

## 2026-12-10 — Claude — serwer zaktualizowany do a64e390
- Gałąź i commit: Enginev3, serwer stoi na a64e390; wpis do zacommitowania z następną zmianą.
- Zrobione: aktualizacja serwera po zielonych testach GitHuba, kopia bazy `przed-a64e390.dump` na serwerze, restart Caddy.
- Sprawdzone z zewnątrz: `/api/v1/ready`, kompresja zstd i odpowiedzi 304 dla kodu i grafik, nowy `play.mjs`, godzina sesji.

## 2026-12-10 — Claude — Sesja gry: 20 minut → 1 godzina bez aktywności
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: engine-v3/src/auth/service.mjs (ważność i przedłużanie sesji gry), src/client/player-api.mjs (sessionIdleMs), public/prywatnosc.html (opis czasu sesji), komentarz w play.mjs. Sesja narzędzi (kreator, kowal) bez zmian: 24 h.
- Sprawdzone: npm test 558 (testy sesji zaktualizowane na godzinę).

## 2026-12-10 — Claude — Szybkość gry: ładowanie, „E” przy chodzeniu, płynni inni gracze
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przyczyny: serwer wysyłał wszystko z `Cache-Control: no-store` i bez kompresji (każde wejście pobierało ponad 12 MB); każdy krok ruchu pobierał z bazy cały snapshot świata; „E” wciśnięte w trakcie kroku (`busy`) przepadało, co przy opóźnieniu sieci zdarzało się prawie zawsze; po portalu zapytania szły po kolei; inni gracze byli odświeżani co 1,5 s bez animacji.
- Zrobione: server.mjs — kod gry z ETag (`no-cache`, odpowiedzi 304), grafiki `max-age=86400`; Caddyfile — `encode zstd gzip`; world-published-catalog.mjs — snapshot pobierany tylko po zmianie publikacji; play.mjs — „E” czeka na koniec kroku, obecność co 0,5 s z płynnym ruchem (movement-input.mjs: trackPeers/peerPosition); player-api.mjs i refresh() — zapytania równolegle; assets: zeni.png i torebka-fasolek-senzu.png zmniejszone (1,4–1,5 MB → ok. 0,1 MB); world-forms.mjs nie wczytuje grafiki ukrytych przemian.
- Sprawdzone na kopii danych serwera: move 23→11 ms, world-map 26→18 ms; drugi gracz przesuwa się po 1–2 px na klatkę; „E” przy portalu w trakcie chodzenia działa przy 150 ms opóźnienia; drugie wejście pobiera 76 KB; przez Caddy play.mjs 267→83 KB. npm test 558, test przeglądarkowy online-process-db 2/2.
- Uwaga: na serwerze po aktualizacji trzeba też zrestartować Caddy (zmieniony Caddyfile). Zostają duże grafiki przy pierwszym wejściu (terrain-v452.webp 4,5 MB, ui/login-background.png 2,2 MB).

## 2026-12-10 — Claude — Przemiany (Kaioken, SSJ…) ukryte pod mapą i w Technikach
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Powód: przemiany mają być odblokowywane dopiero w fabule; na razie ukryte, ale nie usunięte.
- Zrobione: engine-v3/public/world-forms.mjs — flaga `FORMS_UNLOCKED=false`: pasek „Przemiana postaci” pod mapą i panel „Przemiany” w Technikach się nie pokazują, a przemiana zapisana wcześniej w przeglądarce nie jest stosowana (postać w formie podstawowej). Cały kod, rysowanie i grafiki zostają. Żeby je przywrócić, wystarczy ustawić flagę na `true` (docelowo: zależnie od postępu fabuły).
- Sprawdzone: na kopii danych serwera 0 przycisków pod mapą i brak sekcji w Technikach; npm test 557; test przeglądarkowy online-process-db (asercja zmieniona na brak paska przemian).

## 2026-12-09 — Claude — Kreator map: niewidzialne punkty (NPC, Start, Expowisko, Boss, Loch)
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Po co: żeby przygotować mapę i dopiero potem przypisać questy do gotowych punktów, bez dublowania postaci (np. na Wyspie Nizin NPC z grafiką + drugi pusty NPC pod spodem).
- Zrobione: w pasku narzędzi map pole „Niewidoczne punkty” (domyślnie włączone): NPC, Start, Expowisko, Boss i Loch zostawiają punkt z `hidden:true` i pustą nazwą (world-editor-canvas.mjs). W edytorze to niebieska kropka bez napisu, w grze punkt się nie rysuje (world-visual.mjs, world-map-http.mjs przekazuje `hidden`, tylko gdy punkt nie ma grafiki). W panelu zaznaczonego elementu pole „Niewidoczny punkt”; dodanie grafiki robi go widocznym. W kreatorze questów punkty są na listach: „NPC dający zadanie” (np. „NPC 5 (punkt)”) i „Wskaż obiekt z listy” (doszły Start i Loch). Tytuł panelu expowiska bez nazwy to nazwa mapy (play.mjs).
- Sprawdzone: npm test 557; test przeglądarkowy online-process-db; na kopii danych serwera: postawiony NPC i boss, zapis, publikacja, w grze znaczniki `hidden` bez rysowania.
- Uwaga: istniejące duplikaty (np. Wyspa Nizin) nie są scalane automatycznie — usuń zbędny pusty NPC w kreatorze map.

## 2026-12-09 — Claude — Avatary mobów w expowisku migały przy chodzeniu
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przyczyna: przy każdym kroku po expowisku panel przebudowywał 15 kart przeciwników, a każdy avatar był nowym obrazkiem; brakujący portret (404) najpierw znikał, potem zamieniał się na domyślny.
- Zrobione: engine-v3/public/play.mjs — renderEncounterCards pomija przebudowę, gdy lista się nie zmieniła (podpis JSON); enemyPortrait zapamiętuje brakujące portrety i od razu daje domyślny.
- Sprawdzone: na kopii bazy serwera nowych obrazków w panelu przy chodzeniu 255 → 0 (5 s); npm test 555.

## 2026-12-09 — Claude — Panel Twórcy: jeden przycisk „Zapisz wszystko” i publikacja bez zatrzymań
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Problem: zapis był rozbity na kilkanaście osobnych przycisków (mapy, quest, przeciwnik, przedmiot, receptury, reguły…), a „Publikacja” odmawiała przy niezapisanych zmianach; trzeba było osobno klikać „Rozpocznij edycję”.
- Zrobione: engine-v3/public/creator-save.mjs (wspólna pętla zapisu: sekcja jest zapisana, dopiero gdy po zapisie nie ma w niej zmian); pasek u góry w content-studio.html/.mjs: stan „Niezapisane: …” albo „Wszystko zapisane”, przycisk 💾 Zapisz wszystko (także Ctrl+S w panelu i w kreatorze map) i 🚀 Opublikuj (zapisuje wszystko, sprawdza zmiany, pokazuje wydanie); szkic roboczy otwiera się sam po zalogowaniu i po publikacji (przycisk „Rozpocznij edycję” już niepotrzebny); creator-tools.mjs: narzędzia (kopiuj, usuń, sprawdź, publikuj) same zapisują zmiany zamiast je blokować; world-editor-lab.mjs: w panelu przycisk „Zapisz mapy” zapisuje wszystko (mapy + questy + przeciwnicy + przedmioty na mapie); world-editor-content.mjs: saveAll i znaczniki 📍/🚪/🎁 w nagłówku etapu, nagłówek „Przeniesienie na następną mapę”. Stare przyciski u góry (Zapisz misję, Sprawdź, Publikuj katalog) są ukryte; ich funkcje przejęły Zapisz wszystko i dział Publikacja.
- Sprawdzone: npm test 555; test przeglądarkowy online-process-db (nowy przepływ: zapis, publikacja, szkic po publikacji) 2/2; na kopii danych serwera: zmiany w mapach, queście, przeciwniku, przedmiocie i limicie bossów zapisane jednym kliknięciem i potwierdzone na serwerze; błąd jednej sekcji nie blokuje reszty i jest opisany; Ctrl+S; „Opublikuj” z niezapisanymi zmianami kończy się opublikowaniem i nowym szkicem.
- Uwaga dla drugiego: do `window.dboSaveAll` (panel) i `window.dboSaveEverything` (iframe kreatora map) podpinaj nowe edytory jako sekcje {label,dirty,save}; nie dodawaj nowych osobnych przycisków zapisu bez wpisania ich w outerSections().

## 2026-12-09 — Claude — wykrzyknik w rozpoczętym queście stoi w punkcie z kreatora
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przyczyna: quest rozpoczęty przez postać jest przypięty do wersji treści z chwili rozpoczęcia (wymagania i nagrody), więc katalog dawał też stary punkt znacznika. W lokalnej bazie postać miała quest „pierwsza-podroz-kontynuacja” na zarchiwizowanej rewizji 56 (punkt 321,1030), a kreator i publikacja (rewizja 59) miały 381,1101.
- Zrobione: engine-v3/src/content/quest-service.mjs (catalog dołącza punkt tego samego etapu z aktualnie opublikowanej wersji) i engine-v3/src/content/quest-catalog.mjs (używa go, gdy mapa etapu się zgadza). Wymagania, nagrody i liczniki zostają z przypiętej wersji; serwer nie sprawdza odległości od punktu, to tylko znacznik.
- Sprawdzone: npm test 552/552; testy bazy (creator-release, starter-journey, upgrade, world-*, online-process) na świeżych bazach; na kopii lokalnej bazy katalog dla postaci zwraca teraz 382,1100 (free). Lokalna gra przebudowana (kopia: przed-punkt-zywy). Nie sprawdzone wzrokowo na koncie użytkownika.
- Uwaga dla drugiego: punkt znacznika w rozpoczętych questach podąża za wersją opublikowaną, reszta etapu za przypiętą.

## 2026-12-09 — Claude — wykrzyknik stoi w miejscu żółtej kropki z kreatora
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: gra rysuje wykrzyknik dokładnie w zapisanym punkcie questa, czyli tam, gdzie żółta kropka w kreatorze (wcześniej przy celu typu obiekt/NPC stawiała go nad celem, co rozjeżdżało się z kropką). Wbudowane miejsca (bez zapisanego punktu) zostają nad NPC jak w main, a kreator pokazuje ich kropkę w tym samym miejscu.
- Pliki: engine-v3/src/client/world-visual.mjs (questMarkPosition), engine-v3/public/world-editor-content.mjs, engine-v3/test/world-visual.test.mjs.
- Sprawdzone: npm test 551/551; test przeglądarkowy z bazą; na kopii bazy serwera: kreator (wybór obozowiska z listy) → zapis → publikacja → w grze znacznik w (373, 1075) jak kropka; 40/40 zapisanych punktów rysowanych w zapisanym miejscu; kropki wbudowanych miejsc (Laguna, Krillin, Wielki Mistrz) w tym samym miejscu co wykrzykniki w grze. Lokalna gra przebudowana (kopia: obraz engine-v3-engine:przed-kropka, przed-kropka.dump).
- Zostało / uwagi dla drugiego: stare punkty z main zapisane przy stopach NPC lub w rogu budynku będą rysowane dokładnie tam, bo tak pokazuje je kreator; można je przesunąć w kreatorze.

## 2026-12-09 — Claude — wykrzykniki: poprawka po sprawdzeniu na danych serwera
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: poprzednia zmiana nie obejmowała zapisów z main bez typu celu ani NPC ze skalą. Teraz stary zapis bez typu (róg budynku, np. „Bandyckie obozowisko” 321,1030) szuka celu wśród wszystkich celów jak w main; wbudowane miejsca są oznaczone flagą `legacy` (klient), cel, którego już nie ma, zostawia znacznik w zapisanym miejscu; serwer przekazuje skalę NPC (`scalePct`) jako width/height jak npcSize w main, więc NPC i wierzch jego sprite'a mają ten sam rozmiar co w main.
- Pliki: engine-v3/src/client/world-visual.mjs, engine-v3/src/client/movement-input.mjs, engine-v3/src/battle/world-map-http.mjs, testy world-visual i world-map-http.
- Sprawdzone: npm test 550/550; test przeglądarkowy z bazą; na kopii bazy serwera: 40/40 zapisanych punktów questów i 22/22 miejsc wbudowanych rysowanych tam, gdzie liczy je kod main (niezależne przeliczenie z surowych danych map); zrzut Terenu Bandytów. Lokalna gra (port 3000) przebudowana, kopia przed zmianą: obraz engine-v3-engine:przed-wykrzyknikami i przed-wykrzyknikami.dump.
- Zostało / uwagi dla drugiego: wzory main przepisane z kodu, nie porównane obrazem z uruchomionym main.

## 2026-12-09 — ChatGPT — podeszwy białych skórzanych butów
- Uzupełniono przezroczyste ubytki pod obiema cholewkami w pliku `assets/items/biale-skorzane-buty.png`.
- Sprawdzono wygląd podeszew i zgodność pliku zwracanego przez lokalny serwer z poprawionym PNG.

## 2026-12-09 — Claude — wykrzykniki questów jak w main i ustawianie ich w kreatorze
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: wykrzyknik był zawsze rysowany 68 px (Laguna 91 px) nad punktem, więc ręcznie ustawiony punkt lądował wyżej, a wbudowane miejsca (wyspa, stadion, miasto, północ, Wysoka Wieża) różniły się od main. Teraz: punkt wolny stoi dokładnie tam, gdzie go ustawiono; cel wskazany z listy (NPC, obiekt, portal, expowisko, boss) ma wykrzyknik nad wierzchem jak w main; wbudowane miejsca mają przesunięcia z main (pole `mark` w `legacy-quest-spots.mjs`). Kliknięcie w wykrzyknik używa tej samej pozycji.
- Pliki: engine-v3/src/client/world-visual.mjs (questMarkPosition), engine-v3/src/content/legacy-quest-spots.mjs, engine-v3/src/client/movement-input.mjs, engine-v3/public/play.mjs, engine-v3/test/world-visual.test.mjs.
- Sprawdzone: npm test 549/549; test przeglądarkowy z bazą; na kopii serwera: kreator (klik w mapę = punkt wolny, lista = NPC) zapisuje punkt w szkicu, publikacja przenosi go do gry, a wykrzyknik stoi dokładnie w (615, 359) jak ustawiono.
- Zostało / uwagi dla drugiego: skala NPC (scalePct) nie jest używana przez grę, więc wysokość NPC liczona jest z `height` znacznika albo 49 px. Pozycje wbudowanych miejsc wyliczone z kodu main, nie porównane obrazem z main.

## 2026-12-09 — ChatGPT — ikony przemian w panelu Techniki
- Gałąź: Enginev3, niezacommitowane. Wdrożono lokalnie.
- Wszystkie dziewięć kart pokazuje przypisaną ilustrację w kwadratowym polu. Wersje do gry mają 384 × 384 px i zajmują łącznie 410 KB.
- Sprawdzone: 547/547 testów, dziewięć odpowiedzi HTTP 200 na lokalnym serwerze oraz dziewięć załadowanych ilustracji w panelu na postaci testowej. Włączenie i cofnięcie SSJ3 działa.

## 2026-12-09 — ChatGPT — ilustracje dziewięciu przemian
- Gałąź: Enginev3, niezacommitowane.
- Wygenerowano osobne ikony PNG autorskiego wojownika do dziewięciu form z listy przemian świata. Pliki graficzne znajdują się w `assets/techniques/form-*.png`.

## 2026-12-09 — Claude — kreator map: zapis po konflikcie wersji i wyjaśnienie wyszarzonego zapisu
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: gdy szkic map zmienił się poza kartą kreatora (publikacja, przywrócenie, druga karta), „Zapisz mapy” kończyło się konfliktem w kółko, a jedyne wyjście to odrzucenie zmian. Teraz kreator pobiera najnowszy szkic, dokłada Twoje zmienione mapy i zapisuje jeszcze raz; gdy te same mapy zmieniono też gdzie indziej, wstrzymuje zapis i wymienia je. Wyszarzony „Zapisz mapy” przy edycji pola Definicja JSON ma podpowiedź, co kliknąć.
- Pliki: engine-v3/public/world-editor-lab.mjs, engine-v3/test/online-process-db.integration.mjs.
- Sprawdzone: npm test 547/547; test przeglądarkowy z wymuszonym 409 przy zapisie przechodzi.
- Zostało / uwagi dla drugiego: ścieżka „te same mapy zmienione w dwóch miejscach” nie ma testu.

## 2026-12-09 — Claude — walka fabularna: jeden przycisk jak w main
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: w rozpoczętej walce fabularnej gracz widzi tylko „Walcz”; przycisk z napisem etapu (np. „Łatwizna”) pojawia się dopiero po wygranej, jak w main. Dotyczy każdej walki fabularnej, także etapów z kreatora. Pole w kreatorze „Tekst przycisku” ma przy walce fabularnej opis, że napis pokaże się po wygranej.
- Pliki: `engine-v3/src/client/quest-goal.mjs` (`storyFightPending`), `engine-v3/public/play.mjs`, `engine-v3/public/world-editor-content.mjs`, `engine-v3/test/quest-goal.test.mjs`.
- Sprawdzone: `npm test` 547/547; test przeglądarkowy całej gry przechodzi; ekran rozmowy w przeglądarce na osobnej kopii z podstawionym etapem walki (przed i po wygranej, także dla identyfikatora z kreatora). Wdrożone lokalnie, na serwer jeszcze nie (właściciel zdecyduje o terminie).
- Zostało: prawdziwy przebieg walki „Generał żółty” u właściciela.

## 2026-12-09 — Claude — test obciążenia (lokalna kopia, nie serwer)
- Gałąź i commit: Enginev3, bez zmian w kodzie; commit z tym wpisem.
- Zrobione: test na osobnej kopii `compose.online.yaml` (silnik 2 CPU, baza z kopii serwera, wirtualni gracze na mapie świata: obecność co 1,5 s, ruch, mapa, gildia). Skrypt jest teraz w `engine-v3/tools/load-test.mjs` (opis w `docs/online.md`, tylko na lokalnej kopii).
- Wynik: 25 i 50 graczy bez błędów, p95 poniżej 0,25 s; 100 graczy p95 ok. 0,5 s (mapa 1 s); 200 graczy p95 2–3 s (silnik ma jeden wątek Node, ok. 1 rdzeń). Błędów HTTP brak.
- Ograniczenia: test na lokalnym procesorze, nie na VPS; nie mierzył masowego logowania ani walk.

## 2026-12-09 — Claude — serwer zaktualizowany do ce87584
- Gałąź i commit: Enginev3, serwer stoi na ce87584; wpis zacommitowany razem z testem obciążenia.
- Zrobione: wdrożone przekierowanie `www`, po zielonych testach #20; kopia bazy `przed-ce87584.dump`; proxy uruchomione z `--force-recreate`.
- Sprawdzone z zewnątrz: `www` daje 301 na domenę bez `www`, certyfikat poprawny, `/api/v1/ready`.

## 2026-12-09 — Claude — poczta na serwerze i przekierowanie www
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: klucz Brevo w `.env` na serwerze (nie w repo); właściciel potwierdza, że maile dochodzą i nie trafiają do spamu. `Caddyfile`: `www` przekierowuje na domenę bez `www`.
- Pliki: `engine-v3/Caddyfile`, `engine-v3/docs/online.md`.
- Sprawdzone: `caddy validate` i przekierowanie 301 w tymczasowym kontenerze; na serwer jeszcze nie wdrożone.
- Uwaga: klucz Brevo wygasa 2027-12-09 albo po 90 dniach bez wysyłki. Po zmianie `Caddyfile` trzeba `--force-recreate proxy`.

## 2026-12-09 — Claude — dane operatora i kopie z serwera na komputer
- Gałąź i commit: Enginev3, bez zmian w kodzie; wpis w następnym commicie po nim.
- Zrobione: dane operatora i hostingu wpisane w `.env` na serwerze (nie w repo). Właściciel pobiera świeżą kopię bazy plikiem `pobierz-kopie-z-serwera.cmd` poza repo.
- Sprawdzone: na `/regulamin` i `/prywatnosc` brak pustych pól; pobrana kopia odtwarza się w osobnej bazie.

## 2026-12-09 — Claude — serwer zaktualizowany do d2fc585
- Gałąź i commit: Enginev3, serwer stoi na d2fc585; wpis zacommitowany później.
- Zrobione: aktualizacja serwera po zielonych testach GitHuba (#19), kopia bazy `przed-d2fc585.dump` na serwerze.
- Sprawdzone: z zewnątrz `/api/v1/ready` i poprawiony `play.mjs`.
- Wzór aktualizacji (w `~/DBO/engine-v3`): kopia przez usługę `backup`, `git pull --ff-only`, `docker compose -f compose.online.yaml up -d --build --wait`.

## 2026-12-09 — Claude — komunikat błędu na wyborze postaci i sposób pracy z serwerem
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: błąd po złym haśle nie zostaje już na ekranie wyboru postaci. Rejestracja na serwerze otwarta dla testerów.
- Pliki: `engine-v3/public/play.mjs`, `test/online-process-db.integration.mjs`.
- Sprawdzone: `npm test` 546/546; test przeglądarkowy przechodzi z poprawką i nie przechodzi bez niej; wdrożone lokalnie, na serwer jeszcze nie.
- Ustalenia z właścicielem: kod zmieniamy lokalnie na Enginev3 i dopiero po testach aktualizujemy serwer (z kopią bazy). Zawartość z Panelu Twórcy dodawana jest tylko na serwerze. Lokalnej bazy nigdy nie kopiować na serwer; odwrotnie można. Nie edytować plików na serwerze.

## 2026-12-09 — Claude — pierwsze wdrożenie na serwer
- Gałąź i commit: Enginev3, serwer stoi na ac993ff; commit z tym wpisem.
- Zrobione: gra działa pod https://dobrabajkaonline.pl (VPS OVH, Ubuntu, `compose.online.yaml` w `~/DBO/engine-v3`). Przeniesiona lokalna baza (konta testowe usunięte na serwerze). Rejestracja zamknięta (`DBO_REGISTRATION=closed`).
- Sprawdzone z zewnątrz: `/api/v1/ready`, `/play`, `/regulamin`, `/prywatnosc` = 200 z ważnym certyfikatem; porty 3000 i 5432 niedostępne.
- Zostało przed otwarciem rejestracji: dane operatora w `.env` na serwerze, klucz Brevo, kod z telefonu dla admina, kopie poza serwerem, przekierowanie `www`. Logowanie hasłem po SSH już wyłączone (tylko klucz). Od teraz lokalna baza i serwer to osobne bazy: zawartość i mapy zmieniaj świadomie na jednej z nich.

## 2026-12-09 — Claude — avatar bez pustych boków i bez powiększania
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: ramka na wyborze postaci jest kwadratem (najwyżej 170 px grafiki), więc avatar ją wypełnia bez rozciągania i przycinania.
- W „Profil Postaci” ramka ma teraz najwyżej 172 px (było 440), avatar nie jest powiększany.
- Pliki: `engine-v3/public/engine-roster.css`, `public/play.css`, `test/online-process-db.integration.mjs`.
- Sprawdzone: `npm test` 546/546, test przeglądarkowy, widok na osobnej bazie (1200 i 390 px); wdrożone lokalnie, kopia `przed-ramka-listy.dump`, obraz `przed-ramka-listy`; po zmianie profilu ponownie testy i widok, kopia `przed-ramka-profilu.dump`.

## 2026-12-09 — Claude — gildia jak w main
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: okno gildii przebudowane na wzór `main` (nagłówek, 10 zakładek, tabela członków z oknem uprawnień, planeta, depozyt, opuszczanie, komunikaty). Status członków z sygnału obecności co 30 s (`POST .../guild/presence`, migracja 115). Widoki są w `public/guild-view.mjs`, style w `engine-guild.css`.
- Pliki: `engine-v3/public/` (`play.html`, `play.mjs`, `guild-view.mjs`, `engine-guild.css`), `src/server.mjs`, `src/character/guild-*.mjs`, `src/client/player-api.mjs`, `migrations/115_guild_presence.sql`, testy.
- Sprawdzone: `npm test` 546/546, test bazy gildii, test przeglądarkowy; akcje na dwóch postaciach na kopii bazy; wdrożone lokalnie, kopia `przed-gildia.dump`, obraz `przed-gildia`.
- Zostało: celowe różnice względem `main`: poczta grupowa działa, zaproszenie po nazwie postaci, drugie kliknięcie zamiast okienka, członkowie widzą swoje awatary i status „Zbanowany”. Nowych zakładek nie obejmuje test przeglądarkowy.

## 2026-12-08 — Claude — dane operatora w regulaminie z .env
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: `/regulamin` i `/prywatnosc` wstawiają dane operatora ze zmiennych `DBO_*` (z `.env`); brakujące pole widać na żółto. W HTML są teraz pola `{{...}}`, nie wpisuj tam prawdziwych danych (repozytorium publiczne).
- Pliki: `engine-v3/src/legal.mjs`, `src/server.mjs`, `public/regulamin.html`, `public/prywatnosc.html`, `compose.yaml`, `compose.online.yaml`, `.env.example`, `docs/online.md`, `test/legal.test.mjs`.
- Sprawdzone: `npm test` 546/546; w przeglądarce z wartościami testowymi (znaczniki HTML pokazują się jako tekst); wdrożone lokalnie, kopia `przed-operator.dump`.
- Zostało: właściciel sam wpisuje dane w `.env`.

## 2026-12-08 — Claude — rola gm i usuwanie konta
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: `tools/grant-gm.mjs <login> [--off]` i `tools/delete-account.mjs <login>` (anonimizacja konta z potwierdzeniem; kont gm/admin nie usuwa). Odpinanie postaci wydzielone do `detachCharacter`. Oba narzędzia dodane do obrazu (Dockerfile kopiuje tylko wymienione).
- Pliki: tools/{grant-gm,delete-account}.mjs, src/character/service.mjs, Dockerfile, test/account-tools-db.integration.mjs, engine-v3-db.yml, public/prywatnosc.html, docs/online.md.
- Sprawdzone: npm test 545/545, nowy test i testy bazy postaci/kont/gildii/czatu/targu/areny/turniejów/poczty, usunięcie wszystkich zwykłych kont na kopii bazy. Wdrożone lokalnie (obraz przed-konta).
- Zostało: dawna nazwa postaci może zostać w starych zapisach walk i w admin_audit.

## 2026-12-08 — Claude — regulamin i polityka prywatności
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: strony /regulamin i /prywatnosc (szkice z polami [UZUPEŁNIJ]); rejestracja wymaga akceptacji (`acceptTerms: true`), konto zapisuje wersję i datę; czat starszy niż 30 dni sprzątany co minutę. Poprawiona brakująca spacja w engine-v3-db.yml (od a7c0dc0 testy bazy czatu i targu były na GitHubie po cichu pomijane, mimo zielonego wyniku; node --test nie zgłasza brakującego pliku).
- Pliki: migracja 114, public/{regulamin,prywatnosc,play}.html, play.mjs, src/auth/{service,http}.mjs, src/server.mjs, src/character/chat.mjs, player-api.mjs, testy rejestracji, docs/{online,auth-http}.md.
- Sprawdzone: npm test 545/545, wybrane testy bazy, test przeglądarkowy, rejestracja i obie strony na kopii bazy. Wdrożone lokalnie (kopia: przed-regulamin.dump, obraz przed-regulamin).
- Zostało: uzupełnić dane operatora przed publikacją; brak narzędzia do usuwania konta i ponownej akceptacji dla starych kont.

## 2026-12-08 — Claude — moderacja graczy
- Gałąź i commit: Enginev3, commit z tym wpisem (razem z czatem z wpisu niżej; braki moderacji z tamtego wpisu są uzupełnione).
- Zrobione: blokada konta (wylogowuje, logowanie zwraca account_banned), wyciszenie czatu, usuwanie wiadomości i avatara, zmiana nazwy postaci i gildii. Tylko gm/admin, wpisy w admin_audit.
- Pliki: migracja 113, src/character/moderation.mjs, src/character/chat.mjs, src/auth/{service,http}.mjs, src/server.mjs, public/{chat,play}.mjs, play.css, player-api.mjs, test/chat-db.integration.mjs, docs/online.md.
- Sprawdzone: npm test 545/545, testy bazy czatu/kont/gildii/postaci/poczty, test przeglądarkowy, okno moderacji na kopii bazy. Wdrożone lokalnie (kopia: przed-moderacja.dump, obraz przed-moderacja).
- Zostało: narzędzie do nadawania roli gm; wyciszenie nie obejmuje poczty gildii.

## 2026-12-08 — Claude — czat graczy, test obciążenia, przegląd moderacji
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Czat: przycisk „CZAT” w rogu, kanały Ogólny/Handel/Pomoc i Gildia (tylko dla członków). Migracja 112, src/character/chat.mjs, public/chat.mjs, style w play.css. Limit 5 wiadomości/10 s na konto, 200 znaków, wiadomości starsze niż 30 dni są usuwane. Odpytywanie co 4 s tylko przy otwartym oknie.
- Poprawiony wyścig w online-process-db (zakładka PvP w układzie walki).
- Sprawdzone: npm test 545/545, test bazy czatu, test przeglądarkowy 3×, czat w przeglądarce na kopii bazy. Wdrożone lokalnie (kopia: przed-czatem.dump, obraz przed-czatem).
- Obciążenie (ten komputer, 6 rdzeni, kopia bazy; gracze na mapie z otwartym czatem): 50 graczy – 95% zapytań < 91 ms; 100 – < 307 ms; 200 – < 893 ms, ok. 300 zapytań/s to sufit. Bez błędów. Najwięcej zapytań robi chodzenie (ok. 7/s na idącego).
- Brakuje moderacji: nie ma blokady konta, wyciszania ani usuwania wiadomości czatu, usuwania cudzego avatara ani zmiany obraźliwej nazwy postaci/gildii.
- Uwaga: zapisując regex z   narzędzie wstawiło prawdziwy znak końca linii; w chat.mjs używam klas \p{…}.

## 2026-12-08 — Claude — zabezpieczenia konta administratora i rejestracji
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Zrobione: opcjonalny kod z aplikacji uwierzytelniającej (włączany tylko na serwerze: tools/admin-totp.mjs), blokada loginu po 10 błędach na 15 min, 10 nowych kont na adres na godzinę, DBO_REGISTRATION=closed. Migracja 111 (starszy obraz wymaga odtworzenia bazy).
- Pliki: src/auth/{totp,http,service}.mjs, src/server.mjs, src/client/player-api.mjs, public/{play,content-studio,world-editor-lab}.{html,mjs}, compose.online.yaml, Dockerfile, testy auth, docs/online.md.
- Sprawdzone: npm test 544/544, testy bazy z logowaniem i test przeglądarkowy online, logowanie z kodem w grze i panelu na kopii bazy. Wdrożone lokalnie; kopia sprzed migracji w folderze kopii (przed-zabezpieczeniami.dump).
- Zostało / uwagi dla drugiego: logowanie na /smith i /world-live-lab nie ma pola kodu (konto z kodem tam się nie zaloguje). Kod włącza sam użytkownik.

## 2026-12-08 — Claude — automatyczne kopie bazy
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Usługa backup w compose.yaml (profil staging) i compose.online.yaml, skrypt engine-v3/tools/backup.sh (LF wymuszone w engine-v3/.gitattributes): raz na dobę, 14 dni, folder DBO_BACKUP_DIR albo engine-v3/backups. Nowy krok CI odtwarza kopię.
- Lokalnie włączone; folder poza OneDrive ustawiony w .env. Sprawdzone na bazie testowej (retencja, awaria, odtworzenie) i przez odtworzenie prawdziwej kopii.
- Zostało: automatyczne wysyłanie kopii poza serwer. Instrukcja: engine-v3/docs/online.md.

## 2026-12-08 — Claude — akcje GitHuba w wersji 7
- Gałąź i commit: Enginev3, commit z tym wpisem.
- `actions/checkout` i `actions/setup-node` z v4 na v7 w obu workflow engine-v3 (ostrzeżenie o Node 20). `node-version: 22` bez zmian.

## 2026-12-08 — Claude — naprawione testy bazy (`online-process-db`)
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Dwie przyczyny w teście: przycisk „Zestaw PvP” nazywa się teraz „Ekwipunek (PvP)” (po `a0bf0d6` — po zmianie nazw w UI uruchom też ten test) oraz wyścig przy zapisie mapy przed publikacją.
- Sprawdzone lokalnie na jednorazowej bazie: test przeglądarkowy, backup-restore i starter-journey (14 min) przechodzą. Produkcyjnego compose nie uruchamiałem.
- Uruchomienie: `DBO_TEST_BROWSER=1` + playwright@1.56.1 (`--no-save`). Na Node 26 instalator Chromium wiesza się przy rozpakowywaniu.

## 2026-12-08 — Claude — zacommitowane i wdrożone Twoje poprawki walki
- Gałąź i commit: Enginev3, `6cd8f52` (0 HP → pełne życie przy nowej walce, `world_battle_busy`, `boss_daily_limit`) i `59c0eab` (6 grafik zestawu pomarańczowego, jeszcze nieużywane w treści).
- Sprawdzone: npm test 541/541; auth + 4 pliki walki na jednorazowej bazie 7/7; w przeglądarce na kopii bazy start z 0 HP i powrót do trwającej walki. Komunikatu limitu bossa nie klikałem.
- Kopia obrazu: engine-v3-engine:przed-hp.
- Uwaga: „Engine v3 database checks” na GitHubie czerwone od `87ccefb` (również #8 dla `9bdb9d1`). Przyczyna nieznana (logi wymagają logowania). Lokalnie przeszły testy bazy poza: przeglądarkowym (`DBO_TEST_BROWSER`, brak playwright), backup-restore, produkcyjnym compose i `starter-journey` (przerwany po ok. 8 min).

## 2026-12-08 — Claude — konta: e-mail, zmiana i reset hasła
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Migracja `110_account_email` (accounts.email = tylko potwierdzony; tabela `account_tokens` ze skrótami linków). Nowe ścieżki w `src/auth/` (+`mailer.mjs`, Brevo), ekrany w `public/account.mjs`.
- Zmiana hasła wylogowuje inne urządzenia, reset wylogowuje wszystkie. Lokalnie link z e-maila jest w logu kontenera engine.
- Sprawdzone na kopii bazy i w przeglądarce; 495 testów + `auth-db.integration.mjs` (2/2). Prawdziwa wysyłka Brevo niesprawdzona. Instrukcja: `engine-v3/docs/online.md`.
- Kopia: engine-v3-engine:przed-kontami, dump `przed-kontami.dump` w wolumenie postgres. Powrót do starego obrazu po migracji wymaga odtworzenia tej kopii.

## 2026-12-08 — Claude — kafelek „Podróż: nazwa lokacji” w questach
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Każdy etap z `teleport` pokazuje nad przyciskami nazwę mapy docelowej (`quest-catalog.mjs` pole `travel`, nazwa z `loadMap` w `quest-service.mjs`, kafelek `#questTravel` w `play.mjs`). Dziś to 8 etapów; nowe z kreatora dostaną go same.
- Sprawdzone: 8 celów ma nazwy; w przeglądarce kafelek u Genialnego Żółwia („Góra Króla Lasu”) i tekst u Opiekuna Laguny; 494 testy.
- Kopia obrazu: engine-v3-engine:przed-podroza.

## 2026-12-08 — Claude — wymagania questów tylko na etapie ich wykonywania
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Decyzja użytkownika dla wszystkich questów (odstępstwo od main): oferta i dialogi nie zapowiadają celów dalszych etapów.
- Usunięte `offerRequirement` (`quest-catalog.mjs`, `play.mjs`); `itemRequirements` tylko z bieżącego etapu. Znikło 13 zapowiedzi na 157 stanów.
- Sprawdzone w przeglądarce (Samotny leśniczy): w ofercie brak wymagania, po „Chętnie” jest 0/100; 493 testy.
- Kopia obrazu: engine-v3-engine:przed-wymaganiami.

## 2026-12-08 — Claude — usunięty panel „Przedmiot w pobliżu” i ramka kuli na mapie
- Gałąź i commit: Enginev3, commit z tym wpisem.
- `#worldPickupControls` zostaje ukryty (`play.mjs`, reguła CSS usunięta); klawisz E i kliknięcie przedmiotu działają przez niego jak przy portalach.
- `world-visual.mjs`: przedmioty na mapie to sam obrazek z cieniem, bez kwadratu (dotyczy wszystkich przedmiotów).
- Sprawdzone w przeglądarce: brak panelu i ramki, kliknięcie kuli dodaje ją do plecaka; 493 testy.
- Kopia obrazu: engine-v3-engine:przed-kula-ramka.

## 2026-12-08 — Claude — kobieta: wymaganie kuli tylko przy etapie z kulą na mapie
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Błąd: `quest-catalog.mjs` brał wymaganie z dowolnego późniejszego etapu. Teraz tylko z następnego i tylko w ofercie misji (wyjątki: Wielki Mistrz, fasolka u wędrowca).
- To samo poprawiło wcześniejsze dialogi: kobieta etap 12, stadion etap 4, wieża etap 16.
- Sprawdzone w przeglądarce: trzy dialogi bez wymagania, przy „chodziłam tylko wokół jeziora” jest „Oddaj Smocza kula (0/1)”; 493 testy.
- Kopia obrazu: engine-v3-engine:przed-kobieta.

## 2026-12-08 — Claude — usunięty panel „Portal / Przejdź” pod przemianami
- Gałąź i commit: Enginev3, commit z tym wpisem.
- `#worldPortalControls` zostaje ukryty (`play.mjs`, usunięta reguła w `engine-atlas.css`). Elementy zostają w DOM, bo klawisz E i kliknięcie portalu na mapie działają przez nie.
- Sprawdzone w przeglądarce: panelu nie ma, przejście klawiszem E i kliknięciem działa; 492 testy.
- Kopia obrazu: engine-v3-engine:przed-portalem.

## 2026-12-08 — Claude — plecak u kowala nie przerysowuje się po ulepszeniu
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Błąd: `smith.mjs` budował cały ekran przez `innerHTML`, więc po każdej próbie wszystkie ikony plecaka pojawiały się na nowo.
- `renderKeeping`/`morph` w `smith.mjs` zostawiają panel ekwipunku i zmieniają tylko różnice (Ulepszanie i Kowalstwo). `bindTooltip` w `legacy-ui.mjs` nie dubluje nasłuchów na zachowanych polach.
- Sprawdzone na kopii bazy: 4 ulepszenia, 0 dodanych i usuniętych elementów plecaka, dymek ze świeżym poziomem, zakładki i dwuklik działają; 492 testy.
- Kopia obrazu: engine-v3-engine:przed-plecakiem.

## 2026-12-08 — Claude — walki na expie liczą się w tle
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Błąd: walka liczyła się tylko, gdy klient o nią pytał (1000 zdarzeń na zapytanie), więc po powrocie był stary stan i długie nadrabianie, a lista postaci miała stary poziom.
- Nowy `src/battle/world-worker.mjs` (start w `server.mjs`): co 5 s rozlicza walki zaległe o ponad 10 s, po porcji na walkę. Test `test/world-worker.test.mjs`.
- `behindMs` w statusie walki (`world-status-http.mjs`); w `play.mjs` tytuł „Nadrabianie walki” przy zaległości ponad 30 s (np. po wyłączeniu serwera).
- Sprawdzone na kopii bazy: zaległość 2 h liczy się sama w ok. 40 s, poziom na liście aktualny; 492 testy. 12 h na prawdziwej bazie: ok. 4 min.
- Kopia obrazu: engine-v3-engine:przed-nadrabianiem; zrzut bazy w wolumenie postgresa: przed-nadrabianiem.dump.

## 2026-12-07 — Claude — wspinaczka: jeden przycisk i samozamykanie jak w main
- Gałąź i commit: Enginev3, commit z tym wpisem.
- Przed wspinaczką widać tylko przycisk wejścia (`climb.startButton`, w katalogu jako `climbButton`), po niej w jego miejscu „Dotarłem” itp. (`play.mjs`, `quest-catalog.mjs`).
- `tower-dialog.mjs`: po potwierdzeniu szczytu okno zamyka się samo, a szczyt jest wysyłany od razu. Powtórzenia wciąż trzymanego klawisza są połykane, żeby postać nie zeszła z wykrzyknika.
- Sprawdzone na prawdziwym serwerze: zamknięcie, podmiana przycisku po ok. 0,2 s, pozycja bez zmian; 491 testów.
- Kopia obrazu: engine-v3-engine:przed-przyciskami.

## 2026-12-07 — Claude — nowy wygląd i animacja wspinaczki na wieżę
- Gałąź i commit: Enginev3, commit z tym wpisem.
- `src/client/tower-dialog.mjs` przepisany: kamienna wieża z uchwytami, niebo zmieniające się z wysokością, paralaksa, ptaki machające skrzydłami, pasek wysokości, animacja upadku. Respektuje `prefers-reduced-motion`.
- Wspina się postać gracza (sprite od tyłu, z aktywną przemianą): `drawHero` przekazywane z `play.mjs`.
- Płynność: `towerFrame` w `tower-session.mjs` interpoluje między krokami 40 ms; test `test/tower-frame.test.mjs`. Style `dialog.tower-climb` w `legacy-runtime.css`.
- Fizyka i serwer bez zmian.
- Sprawdzone w przeglądarce: wspinanie, ruch w bok, SSJ, upadek, szczyt, zamknięcie, 375×812; 491 testów.
- Kopia obrazu: engine-v3-engine:przed-wspinaczka.

## 2026-12-07 — Claude — nagrody w rozmowie questa przestały znikać przy ruchu
- Gałąź i commit: Enginev3, niezacommitowane.
- Błąd: po drobnym ruchu w zasięgu znacznika ramka nagród zostawała pusta (22 px), choć wiersze były w DOM.
- Przyczyna: `container-type:inline-size` na `#questRewardsPanel` (`legacy-runtime.css`); przy przerysowaniach podczas ruchu Chromium zostawiał zawartość bez układu. Usunięte, reguła dla wąskiego panelu to teraz `@media (max-width:360px)`. Dotyczy wszystkich questów.
- Nie dodawać `container-type`/`@container` na panelach przerysowywanych w ruchu.
- Sprawdzone: odtworzone przed poprawką na „Obóz — misja” (etap 5); po poprawce 24 drobne ruchy, 893 próbki — ramka zawsze 96 px z obiema nagrodami; 490 testów.
- Kopia obrazu: engine-v3-engine:przed-nagrodami.

## 2026-12-07 — Claude — rozmowa questa wymaga stania przy wykrzykniku
- Gałąź i commit: Enginev3, niezacommitowane.
- Błąd (np. „Obóz — misja”, `high-tower-journey`): po zaliczeniu etapu wykrzyknik przenosił się, a okno zostawało otwarte w miejscu startu rozmowy i pozwalało klikać kolejne etapy bez ruszania się.
- Przyczyna: `talkAnchor` w `src/client/movement-input.mjs` trzymał okno, póki gracz był przy starym miejscu rozmowy. Teraz, gdy zadanie ma znacznik na mapie poza zasięgiem, okno się zamyka; stare miejsce liczy się tylko, gdy znacznika nie ma. Zmieniony test w `test/movement-input.test.mjs` (wcześniej utrwalał stare zachowanie).
- Sprawdzone: 490 testów; w przeglądarce: etap „Mundurowi” → „Ucieka…?” zamyka okno i E w starym miejscu nic nie robi; przy „Obozie” E otwiera „Obóz — misja”. Uwaga do testów w panelu: przy ukrytym oknie `document.hidden=true` i gra ignoruje E.
- Kopia obrazu: engine-v3-engine:przed-wykrzyknikiem.
- Uwaga: serwer (`quest-service.mjs` start/claim/fight) sprawdza tylko mapę, nie odległość od punktu, więc zmodyfikowany klient nadal może zaliczać etapy z dowolnego miejsca mapy. Do rozważenia osobno.

## 2026-12-07 — Claude — misje: dziennik i panel rozmowy jak w main
- Gałąź i commit: Enginev3, niezacommitowane.
- Porównanie: przeszedłem main (kontener `dbo-main-ref`, :8082) i Enginev3 (:3000) na Lagunie i Bazie Armii oraz porównałem kod (`dbiActiveMissions`/`dbiMissionsMarkup`, `gm-map-editor.js`) z `play.mjs`.
- Dziennik (`renderQuestJournal`): lista z `w.quests` (wszystkie aktywne misje, także z innych map), bez wpisów „Etap w innej lokacji.”. Wbudowane misje mają nazwy/opisy/„✓ gotowe” z main (tabela `legacyJournal`, klucz `idMisji:etap`), misje z edytora: „Mapa · Punkt · Etap N/M” + opis celu, poziom bez ucinania („1/65”). Serwer: `QuestService.list` zwraca dodatkowo `step` (requirement/target/count/point), `counter` i `map_name`.
- Panel rozmowy: styl jak `.dbi-quest-panel` w main (tytuł 22px, dialog 15px/akapity `<p>` 12px szary, min. 138px, przyciski 46px) — blok na końcu `legacy-runtime.css`; dialog dzielony na `<p>` po pustej linii.
- Misje z edytora (`nowy-quest-*`, `pierwsza-podroz-kontynuacja`): tytuł = nazwa misji (bez „📜 NPC”), licznik „(1/65)”, przycisk wyłączony do spełnienia poziomu, „Zamknij” zamiast „Odrzuć”.
- Sprawdzone w przeglądarce: Laguna (panel i dziennik), „Wyzwanie Wojownika” (panel + dziennik „Baza Armii Czerwonej Wstęgi · Wojownik · Etap 1/4”), 490 testów jednostkowych przechodzi. Kopie obrazów: `przed-panelem-misji`, `przed-dziennikiem-misji`, `przed-nazwa-mapy`, `przed-panelem-edytora`.
- Druga tura (też `play.mjs`, kopie obrazów `przed-drobnymi-misji`, `przed-przyciskiem-edytora`): `{gracz}` bez rozróżniania wielkości liter; dialog z liniami `[Imię] tekst` dostaje pogrubionego mówcę (`questDialogParagraphs`); w misjach z edytora: licznik hand-in zielony/czerwony, tytuł „Nagroda/Nagrody” bez dwukropka, formaty „N EXP”, „N Złoto”, „+N · Siła”, ikona Zeni, a przycisk akcji (np. „Proszę.”) jest widoczny i wyłączony do spełnienia wymagań (wcześniej ukrywany).
- Zweryfikowane: „Wyzwanie Wojownika” (etap 1 z nagrodą „+500 · Wszystkie pięć statystyk”) i „Wyzwanie Zbieracza” (hand-in czerwony 0/50, przycisk wyłączony). Uwaga: etapy `nowy-quest-3` są na mapie `armyBase`, mimo że misja ma `mapId` `nowa-mapa-5` (tak samo w danych main).
- Skan wszystkich etapów w bazie: typy nagród i wymagań mają etykiety; jedyna technika to `fala_uderzeniowa` (obsłużona).
- Nie zrobione: tooltip przedmiotu w nagrodach/hand-in (katalog misji nie niesie definicji przedmiotu wymaganej przez `bindTooltip`, trzeba rozszerzyć serwer), komunikat „Kontynuuj zadanie na mapie…” (wymaga stanu „zły etap/mapa” z serwera). Nie przeszedłem wszystkich 21 misji w przeglądarce (Laguna, Baza Armii i dziennik tak; reszta tylko skan danych).

## 2026-12-07 — Claude — ulepszanie: świeża lista po zmianie ekwipunku i widoczny stan „trwa ulepszanie”
- Gałąź i commit: Enginev3, niezacommitowane.
- Sprawa 1, przyczyna: panel kowalski to iframe (`smith.mjs`, tryb embedded) ładowany raz na postać (`mountSmith` w `play.mjs`). Dane (`view`, `inventory`) czytał tylko przy starcie, więc zdjęty przedmiot nie pojawiał się w ulepszaniu, a założony nadal się w nim wyświetlał do przeładowania strony.
- Sprawa 1, zrobione: `mountSmith` przy każdym wejściu na stronę (gdy kowal nie jest zajęty) wysyła do iframe wiadomość `dbo-smith-refresh`; `smith.mjs` odświeża wtedy dane po cichu (`refresh().then(render)`), bez blokowania widoku i tylko gdy `!busy && !pending`.
- Sprawa 2, przyczyna: sieć jest szybka (~20 ms) i render płynny (brak long tasków); wrażenie „laga” brało się z ok. 1,3 s po kliknięciu „Ulepsz”, w którym nic wyraźnie się nie działo (tylko mały napis), po czym panel zmieniał się naraz. Stała animacja 1260 ms jest z założenia (zostawiona).
- Sprawa 2, zrobione: w trakcie próby panel dostaje klasę `dbi-upgrade-working` (pulsująca kapsuła, przycisk „Ulepszanie…”, przygaszony plecak), style na końcu `legacy-runtime.css` (z `prefers-reduced-motion`). Pliki: `engine-v3/public/play.mjs`, `smith.mjs`, `legacy-runtime.css`.
- Sprawdzone: Chromium na koncie testowym, bez przeładowania strony: założony pas znika z listy Ulepszania, po zdjęciu wraca. Po kliknięciu „Ulepsz” po ~120 ms klasa pending, animacja pulsu, przycisk „Ulepszanie…”, plecak z opacity 0.55; po wyniku normalny widok z efektem sukcesu. Staging przebudowany.
- Kopia obrazu: engine-v3-engine:przed-ekwipunkiem-i-ulepszaniem (baza bez zmian).
- Uwagi: po wyniku rodzic nadal robi pełne `run(refresh,true)` (258 zmian DOM w ukrytych stronach), pomiar nie pokazał zacięć, ale można to odchudzić. Jeśli animacja 1,26 s nadal wydaje się za długa, skróć `setTimeout(...,1260)` w `attempt()` w `smith.mjs`. Dane testowe w lokalnej bazie: konto testowe z postacią KowalTest (złoto, pył, umiejętność Kowalstwo, postęp dwóch misji).

## 2026-12-07 — Claude — lupka przeciwnika fabularnego po prawej stronie
- Gałąź i commit: Enginev3, patrz `git log` (commit „Przesun lupke przeciwnika fabularnego na prawo”).
- Przyczyna: w `#questGoal` (wariant `inline`, np. „Wymagania: Pokonaj Giran”) i `#questOpponent` (wariant `line`, „Przeciwnik: Krillin”) lupka (`.world-mob-stats-wrap`) była zwykłym elementem w linii, więc stała tuż za nazwą. Wariant `card` miał już `margin-left:auto`.
- Zrobione: dwie reguły na końcu `engine-v3/public/legacy-runtime.css`: flex dla tych kafelków (tylko gdy zawierają lupkę, przez `:has`) i `margin-left:auto` dla lupki. Bez zmian w JS.
- Sprawdzone: Chromium, misja „stadium-first-tournament” etap 2 (testowa postać na mapie stadium): lupka przy prawej krawędzi kafelka „Wymagania: Pokonaj Giran”, tooltip nie był sprawdzany. Wariantu `line` (Krillin) wizualnie nie otwierałem, ma ten sam mechanizm CSS. Staging przebudowany.
- Kopia obrazu: engine-v3-engine:przed-lupka-po-prawej (baza bez zmian).
- Uwagi: w lokalnej bazie testowa postać ma postęp dwóch misji i pozycję na mapie stadium (dane testowe).

## 2026-12-07 — Claude — nick gracza w dialogach misji zamiast {gracz}
- Gałąź i commit: Enginev3, niezacommitowane.
- Przyczyna: dialogi misji wyświetlano wprost; znacznik `{gracz}` (edytor misji obiecuje „{gracz} = nick”) nigdzie nie był podstawiany.
- Zrobione: w `engine-v3/public/play.mjs` funkcja `questDialogText` podmienia `{gracz}` na nick aktualnej postaci (`view.profile.name`) w obu miejscach, gdzie pokazujemy dialog: opis w dzienniku misji i okno rozmowy z NPC (`questDialog`). Dane misji w bazie bez zmian.
- Sprawdzone: Chromium, misja „mountain-roshi”, rozmowa z Genialnym Żółwiem: „KowalTest: Co to było!?…”, brak `{gracz}` w treści strony. Staging przebudowany.
- Kopia obrazu: engine-v3-engine:przed-nickiem-w-dialogu (baza bez zmian).
- Uwagi: podstawienie jest tylko po stronie klienta; jeśli dialog trafi gdzieś indziej (np. dymek NPC albo serwerowe wiadomości), trzeba użyć tej samej funkcji.

## 2026-12-07 — Claude — grafika techniki w nagrodzie misji Genialnego Żółwia
- Gałąź i commit: Enginev3, patrz `git log` (commit „Pokaz grafike techniki w nagrodzie misji”).
- Przyczyna: `renderQuestRewards` w `engine-v3/public/play.mjs` dla nagród innych niż `item` wypisywał tekst, więc `technique-unlock` pokazywał „Odblokowanie techniki: fala_uderzeniowa” (surowe ID).
- Zrobione: dla `technique-unlock` z `fala_uderzeniowa` wiersz nagrody ma ikonę `/engine-art/techniques/fala_uderzeniowa_1.png` i napis „Technika: Fala uderzeniowa”. Inne techniki nadal mają stary tekst (w treści jest tylko ta jedna), a przy dodaniu kolejnej trzeba rozszerzyć warunek.
- Sprawdzone: Chromium na koncie testowym z postacią ustawioną na etapie 3 misji „mountain-roshi” przy Genialnym Żółwiu. Wiersz „Nagroda:” pokazuje ikonę 512 px (załadowana) i nowy napis. Staging przebudowany.
- Kopia obrazu: engine-v3-engine:przed-ikona-techniki (baza bez zmian, bez nowego dumpa).
- Uwagi: w lokalnej bazie testowa postać ma wpis postępu misji i pozycję na mapie „mountain” (dane testowe).

## 2026-12-06 — Claude — aktywności: zakup i nagroda od razu w ekwipunku
- Gałąź i commit: Enginev3, niezacommitowane (poprzedni wpis Claude jest w c3b44ae).
- Przyczyna: `refreshDaily` w `engine-v3/public/play.mjs` po zakupie torebki Senzu i po odbiorze nagrody wołało samo `refresh()`, które tylko podmienia `view`, bez `render()`. `showPage` nie przerysowuje ekwipunku, więc plecak i saldo w nagłówku zostawały stare do przeładowania strony. API zwracało poprawne dane.
- Zrobione: `if(claim)await refresh();` zamienione na `await syncView();` (refresh + render, jak przy poczcie i gildii).
- Sprawdzone: w Chromium na koncie testowym zakup torebki: saldo w nagłówku spadło od razu (100000→99998 po dwóch zakupach), a w Ekwipunku bez przeładowania jest „Torebka Fasolek Senzu ×2". Przed poprawką torebki nie było. Odbiór nagrody idzie tą samą ścieżką (nie klikany, zadania miały 3/10).
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-odswiezaniem-aktywnosci-*.dump. Poprzedni obraz: engine-v3-engine:przed-odswiezaniem-aktywnosci.
- Uwagi: `play.mjs` ma też cudze niezacommitowane zmiany (vitals), przy commicie rozdziel hunki.

## 2026-12-06 — Claude — płynne używanie fasolek w walce PvE
- Gałąź i commit: Enginev3, niezacommitowane.
- Przyczyna: serwer zużywa fasolkę co 1 s (`beanCheckMs`=1000 w `world-clock.ts`), ale przeglądarka rozliczała walkę (`/world-battle/settle`) co 3 s (`battleRefreshDue`). Gracz widział przerwę, a potem naraz 3 fasolki i skok HP. Symulacja serwera była poprawna.
- Zrobione: odstęp odpytywania zmieniony z 3000 na 1000 ms w `engine-v3/src/client/activity-clock.mjs`, testy w `test/activity-clock.test.mjs` dostosowane. Logiki serwera nie ruszano.
- Sprawdzone: test activity-clock 4/4. Staging przebudowany. W Chromium na koncie testowym przy progu czerwonej fasolki 100% zapytania settle szły co ok. 1,0 s, a zapas fasolek spadał o 1 na sekundę (87→77 w 10 s; jeden skok o 2 przy jitterze).
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-plynnymi-fasolkami-*.dump. Poprzedni obraz: engine-v3-engine:przed-plynnymi-fasolkami.
- Uwagi: co sekundę klient robi też profile/inventory/combat-stats po settle; jeśli obciąży serwer, rozważ lżejszy endpoint. W lokalnej bazie zostało konto testowe z postacią KowalTest (dane testowe).

## 2026-12-06 — ChatGPT — kategorie przedmiotów i ograniczenia PvM/PvP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: pięć kategorii w plecaku i Panelu Twórcy, blokada niewłaściwych zestawów w API i obliczeniach walki. Istniejące wyposażenie należy do PvM, broń należy do obu kategorii i jedna sztuka zajmuje jeden zestaw. Materiały i przedmioty misji zachowują swoje typy, otwierane skrzynie, fasolki, plany, zwoje i czipy są użytkowe.
- Sprawdzone: npm test 535/535, integracje wyposażenia i kowalstwa 4/4. Chromium na osobnej bazie potwierdził pięć filtrów, blokadę kimona w PvP, zakładanie testowej zbroi PvP, przełożenie tej samej broni między zestawami i zapis próbnego pasa PvP w szkicu. Oba kontenery stagingu są healthy, /play i /api/v1/ready HTTP 200, zgodne SHA-256 modułów i stron. Na stagingu brak przedmiotów wyłącznie PvP.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-kategoriami-przedmiotow-20261206-001143.dump. Poprzedni obraz: engine-v3-engine:przed-kategoriami-przedmiotow.

## 2026-12-05 — ChatGPT — ciaśniejsze ułożenie zdobytych łupów
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: odstęp 1 px i zerowy margines kafelków w siatce zdobytych łupów. Wdrożono staging.
- Sprawdzone: Chromium na odizolowanej bazie, trzy kafelki 35 px z przerwami 1 px. /api/v1/ready i /play HTTP 200, zgodne SHA-256 arkusza CSS na stagingu.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-odstepem-lupow-20261205-235422.dump. Poprzedni obraz: engine-v3-engine:przed-odstepem-lupow.

## 2026-12-05 — ChatGPT — pierwszy automatyczny atak PvE po 500 ms
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: serwer wyznacza pierwszy atak na 500 ms po starcie, a przeglądarka odpytuje o ten cios przed zwykłą synchronizacją. Wdrożono staging. Ręczna Wysoka Wieża używa własnego sterowania.
- Sprawdzone: npm test 532/532, Chromium na osobnej bazie, wpis pierwszego ataku dokładnie po 500 ms w danych moba, bossa i automatycznego dungeonu. /api/v1/ready i /play HTTP 200, zgodne SHA-256 modułów klienta na stagingu.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-pierwszym-atakiem-20261205-234506.dump. Poprzedni obraz: engine-v3-engine:przed-pierwszym-atakiem.

## 2026-12-05 — ChatGPT — grafiki pomarańczowego zestawu ekwipunku
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: sześć ikon w assets/items/zestaw-pomaranczowy-*.png: kurtka, koszulka, spodnie, pas, buty i kula czterogwiazdkowa.
- Sprawdzone: osobne PNG 1254 × 1254 px z przezroczystym tłem.
- Zostało: przypisanie grafik do definicji przedmiotów.

## 2026-12-05 — ChatGPT — krótszy opis przygotowania do walki wdrożony na stagingu
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: kopia bazy i przebudowa stagingu. Poprzedni obraz oznaczono jako engine-v3-engine:przed-opisem-walki.
- Sprawdzone: pg_restore odczytał spis kopii, kontenery są healthy, /api/v1/ready i /play zwracają 200, SHA-256 serwowanego HTML zgadza się z repozytorium. Przeglądarka potwierdziła treść instrukcji w DOM bez logowania.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-opisem-walki-20261205-165031.dump.

## 2026-12-05 — ChatGPT — krótszy opis przygotowania do walki
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: usunięto stały opis kosztu KI i odnowienia Fali Uderzeniowej z panelu przygotowania do walki w `engine-v3/public/play.html`.
- Sprawdzone: w panelu pozostała instrukcja przełączania technik.

## 2026-12-04 — ChatGPT — całkowite wartości w grze wdrożone na stagingu
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: wspólne zaokrąglanie wartości wyświetlanych w HUD, statystykach, walce, dymkach przedmiotów, technikach, rozwoju duchowym, na rynku, w kowalstwie i podglądach kreatora. Obliczenia i pola edycji zachowują precyzję.
- Sprawdzone: npm test 529/529, oba kontenery healthy, /api/v1/ready, /play i /smith zwracają 200, zgodne SHA-256 serwowanych modułów. Próba w Chromium z modułami stagingu potwierdziła całkowite HP, KI, obrażenia i bonusy przedmiotów. Ekrany po zalogowaniu nie były sprawdzane.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-zaokragleniem-20261204-212242.dump. Poprzedni obraz: engine-v3-engine:przed-zaokragleniem.

## 2026-12-04 — ChatGPT — okrągłe smocze kule EXP wdrożone na stagingu
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: kopia bazy dboidle, oznaczenie poprzedniego obrazu jako engine-v3-engine:przed-kulami-exp i przebudowa stagingu.
- Sprawdzone: pg_restore odczytał spis kopii, engine i postgres są healthy, /api/v1/ready i /play zwracają 200, SHA-256 serwowanego CSS zgadza się z repozytorium. Przeglądarka załadowała reguły proporcji 1:1 i gwiazdki 9 px. Widok po zalogowaniu nie był sprawdzany.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-kulami-exp-20261204-211537.dump.

## 2026-12-04 — ChatGPT — okrągłe smocze kule wskaźnika EXP
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: przywrócono gwiazdki 9 px jak w origin/main i ograniczono wpływ wysokości tekstu na proporcje kul w `engine-v3/public/engine-atlas.css`.
- Sprawdzone: porównanie z origin/main w Chromium na testowym HUD. Wszystkie 10 kul mieści się w rzędzie i zachowuje proporcje 1:1 przy szerokościach 1280, 390 i 320 px. Przy 1280 i 390 px wymiary wynoszą 16 × 16 px, jak w main.

## 2026-12-04 — ChatGPT — szerokość nagłówka misji wdrożona na stagingu
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: po restarcie Codexa wykonano kopię dboidle, oznaczono poprzedni obraz jako engine-v3-engine:przed-wdrozeniem i przebudowano staging. Brak nowych plików migracji.
- Sprawdzone: pg_restore odczytał spis kopii, engine i postgres są healthy, /api/v1/ready i /play zwróciły 200, SHA-256 serwowanego CSS zgadza się z repozytorium. Przeglądarka potwierdziła width: 100% i overflow-wrap: anywhere dla nagłówka. Widok zalogowanej gry nie był sprawdzany. Logi startu odczytano po ponowieniu poza sandboxem.
- Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-wdrozeniem-20261204-210618.dump.

## 2026-12-04 - ChatGPT - szerokość nagłówka misji
- Gałąź i commit: Enginev3, niezacommitowane.
- Zrobione: nagłówek rozmowy zajmuje szerokość opisu misji, a długie tytuły zawijają się w panelu. Zmieniono `engine-v3/public/engine-atlas.css`.
- Sprawdzone: pomiar nagłówka i opisu w przeglądarce w układzie mapy oraz dziennika przy 1280 i 390 px, testy celu misji (3/3).
- Zostało: wdrożenie i weryfikacja w grze na :3000. Docker odmówił dostępu, a serwer nadal podaje poprzedni arkusz stylów.

## 2026-12-04 — Claude — serwer wyłączony na prośbę właściciela; stan na koniec dnia
- Gałąź i commit: Enginev3; ostatni kod w grze to 87ccefb, wypchnięty wraz z dziennikiem do 81ce10a.
- Zrobione: `docker compose --profile staging stop` w engine-v3 (bez `down -v`). Wolumen engine-v3_dboidle_pg i wszystkie dane zostały. :3000 nie odpowiada.
- Uruchomienie ponownie (katalog engine-v3): `docker compose --profile staging up -d --wait` (po zmianach w kodzie dodać `--build`).
- Wdrożone ostatnio: brak okienek przeglądarki (potwierdzanie drugim kliknięciem), ostrzeżenie o niezapisanej mapie i automatyczny szkic przy publikacji, avatar postaci PNG 170×170 (migracja 109).
- Aktualizacja do starszych wpisów: szkic map z NPC na `island` jest już opublikowany (sprawdzone w bazie przed wyłączeniem).
- Otwarte / pomysły (niezlecone): inni gracze nie widzą avatarów; brak limitu częstości wgrywania; avatar 170×170 powiększany w profilu bywa lekko miękki; grafiki GM przyjmują PNG z przeplotem; wyniku CI na GitHubie nie sprawdzano.
- Zostało / uwagi dla drugiego: kopie bazy w C:/Users/mateu/DBO-kopie/ (zawierają dane kont — nie commitować).

## 2026-12-04 — Claude — większy avatar w profilu wdrożony do lokalnej gry
- Gałąź i commit: Enginev3, 87ccefb (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /ready, nowy play.css serwowany, wgrany wcześniej avatar dostępny po przebudowie, brak błędów w logu. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-ramka-avatara-20261204-031052.dump, poprzedni obraz engine-v3-engine:przed-ramka-avatara. Wynik CI na GitHubie nie był sprawdzany.

## 2026-12-04 — Claude — avatar wypełnia całe okno w profilu
- Gałąź i commit: Enginev3, niezacommitowane. Gra na :3000 bez zmian (nie wdrożone).
- Zrobione: wgrany avatar nie siedzi już w kółku na literę (138 px), tylko zajmuje całą kwadratową ramkę „AWATAR” (do 440 px).
- Pliki: engine-v3/public/play.css, test/online-process-db.integration.mjs.
- Sprawdzone: test przeglądarkowy na osobnej bazie (PASS), rozmiar obrazka równy ramce przy szerokościach 1280, 900 i 390, obejrzane zrzuty.
- Zostało / uwagi dla drugiego: plik 170×170 jest powiększany, więc w dużej ramce bywa lekko miękki.

## 2026-12-04 — Claude — avatar wdrożony do lokalnej gry
- Gałąź i commit: Enginev3, 74dfeb9 (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Zastosowana migracja 109_character_avatars.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne) i próba migracji 109 na niej, /ready, strony, trasa avatara (404 dla braku, 401 bez logowania), liczności po wdrożeniu bez zmian. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-avatarem-20261204-030232.dump, poprzedni obraz engine-v3-engine:przed-avatarem. Uwaga: stary obraz sam nie wystartuje na bazie z migracją 109 (readiness odrzuca nieznaną migrację). Wynik CI na GitHubie nie był sprawdzany.

## 2026-12-04 — Claude — avatar postaci (PNG 170×170)
- Gałąź i commit: Enginev3, niezacommitowane. Gra na :3000 bez zmian (nie wdrożone).
- Zrobione: wgrywanie, zmiana i usuwanie avatara (kwadrat w nagłówku i „Profil Postaci”), widoczny też w wyborze postaci. Zapis w bazie, nie w folderze (przetrwa przebudowę, jest w pg_dump). Nowa migracja 109_character_avatars. Po przeglądzie naprawiono lukę w sprawdzaniu PNG: drugi nagłówek IHDR omijał limit wymiarów (dotyczyło też grafik GM).
- Pliki: migrations/109, src/character/avatar-http.mjs, service.mjs, src/content/custom-assets.mjs, server.mjs, player-api.mjs, public/play.{mjs,html,css}, testy, docs/creator-panel.md.
- Sprawdzone: jednostkowe (526/526), przeglądarkowy z avatarem i cudzą postacią, odtworzenie kopii z avatarem, character-db (wszystko na osobnej bazie).
- Zostało / uwagi dla drugiego: inni gracze nie widzą avatara (ranking, gildia) — świadomie, bo to wymaga decyzji o moderacji. Brak limitu częstotliwości wgrywania. Grafiki GM nadal przyjmują PNG z przeplotem (tylko admin).

## 2026-12-04 — Claude — ostrzeżenie o niezapisanej mapie wdrożone do lokalnej gry
- Gałąź i commit: Enginev3, dea31a2 (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /ready, strony i nowy kod serwowane, API kreatora bez logowania 401, brak błędów w logu. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-ostrzezeniem-map-20261204-010147.dump, poprzedni obraz engine-v3-engine:przed-ostrzezeniem-map. Szkic map z NPC na `island` nadal nieopublikowany. Wynik CI na GitHubie nie był sprawdzany.

## 2026-12-04 — Claude — publikacja ostrzega o niezapisanej mapie i sama tworzy szkic
- Gałąź i commit: Enginev3, niezacommitowane. Gra na :3000 bez zmian (nie wdrożone).
- Przyczyna zgłoszenia „opublikowałem, a NPC się nie zmienił”: mapę zapisano po publikacji, a panel o tym nie ostrzegł.
- Zrobione: „Sprawdź i porównaj” oraz „Opublikuj” zatrzymują się przy niezapisanej pracy w kreatorze map; bez szkicu panel otwiera aktualny albo tworzy nowy; komunikat, gdy nic się nie różni od gry.
- Pliki: engine-v3/public/creator-tools.mjs, content-studio.mjs, world-editor-lab.mjs, test/online-process-db.integration.mjs, docs/creator-panel.md.
- Sprawdzone: testy jednostkowe (523/523), test przeglądarkowy z nowym scenariuszem na osobnej bazie (PASS).
- Zostało / uwagi dla drugiego: szkic map właściciela (NPC na `island`) nadal czeka na publikację przez właściciela.

## 2026-12-04 — Claude — potwierdzanie drugim kliknięciem wdrożone do lokalnej gry
- Gałąź i commit: Enginev3, 0d901ce (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /ready, strony /play i /creator, nowy plik confirm-click.mjs, API kreatora bez logowania 401, brak błędów w logu. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-potwierdzeniami-20261204-004243.dump, poprzedni obraz engine-v3-engine:przed-potwierdzeniami. Wynik CI na GitHubie nie był sprawdzany.

## 2026-12-04 — Claude — koniec z okienkami przeglądarki w grze i kreatorze
- Gałąź i commit: Enginev3, niezacommitowane. Gra na :3000 bez zmian (nie wdrożone).
- Zrobione: wszystkie confirm/prompt zastąpione. Usuwanie w kreatorze działa od razu (Ctrl+Z cofa), czynności nieodwracalne potwierdza drugie kliknięcie (`confirmClick`), pytania o tekst zastąpione polami na stronie. Usunięcie postaci nie wymaga już wpisania nazwy (inaczej niż main). Zostało ostrzeżenie `beforeunload` przy niezapisanej pracy.
- Pliki: engine-v3/public/confirm-click.mjs (nowy), play.mjs, content-studio.{html,mjs}, creator-tools.mjs, world-editor-content.mjs, world-editor-lab.mjs, world-live-lab.mjs, src/server.mjs, testy, docs/creator-panel.md.
- Sprawdzone: testy jednostkowe (523/523), test przeglądarkowy na osobnej bazie (PASS), przegląd agenta i poprawki po nim (dwuklik, przytrzymany Enter, zmiana pola między kliknięciami).
- Zostało / uwagi dla drugiego: nie dodawaj confirm/alert/prompt, pilnuje tego test/confirm-click.test.mjs. world-live-lab (strona laboratoryjna): podwójny Esc niesprawdzony.

## 2026-12-03 — Claude — nowy panel kreatora wdrożony do lokalnej gry
- Gałąź i commit: Enginev3, f0d2bce (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /ready, serwowane strony i nowe pliki, API kreatora bez logowania 401, brak błędów w logu. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-nowym-panelem-20261203-235759.dump, poprzedni obraz engine-v3-engine:przed-nowym-panelem. W chwili wpisu dla f0d2bce „Engine v3 checks” przeszło, a „database checks” jeszcze trwało.

## 2026-12-03 — Claude — przebudowany interfejs panelu kreatora
- Gałąź i commit: Enginev3, commit zawierający ten wpis (na d60e0f4).
- Zrobione: menu po lewej i ekran startowy z kafelkami, wybór map, przedmiotów, postaci, potworów i łupów z obrazków, większy kreator map (lista z miniaturami, „Większa plansza”, przesuwanie widoku, powiększenie). Edytory pomocnicze są w grupach „Kowal i postać” i „Dla zaawansowanych”. Po przeglądzie agenta poprawione m.in. kasowanie punktu etapu przy ponownym kliknięciu kafla i narastanie pamięci przez miniatury.
- Pliki: nowe public/creator-shell.mjs i creator-gallery.mjs (zarejestrowane w src/server.mjs); content-studio, world-editor-lab/canvas/content, creator-tools, test przeglądarkowy, docs/creator-panel.md.
- Sprawdzone: 521 testów jednostkowych, test przeglądarkowy, ręcznie na kopii bazy w osobnej instancji (1440×900).
- Zostało / uwagi dla drugiego: nie wdrożone do gry na :3000. Nie sprawdzone na telefonie i wąskich ekranach ani wydajność przy długim rysowaniu. Przy nowym publicznym pliku trzeba go dopisać w server.mjs.

## 2026-12-03 — Claude — osobny kreator wdrożony do lokalnej gry
- Gałąź i commit: Enginev3, 834e34e (wypchnięty).
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /ready, serwowany odnośnik i panel, API kreatora bez logowania 401, brak błędów w logu. Na konto właściciela nie logowano się.
- Zostało / uwagi dla drugiego: kopia C:/Users/mateu/DBO-kopie/dboidle-przed-osobnym-kreatorem-20261203-214615.dump, poprzedni obraz engine-v3-engine:przed-osobnym-kreatorem. CI dla 834e34e trwało w chwili wpisu.

## 2026-12-03 — Claude — kreator zawartości oddzielony od gry
- Gałąź i commit: Enginev3, commit zawierający ten wpis (na 3b36897).
- Zrobione: na polecenie właściciela w panelu GM zamiast ramki jest odnośnik „Kreator zawartości gry ↗” (nowa karta, /creator, własne logowanie). Wszystkie trasy kreatora i grafik tylko dla roli admin; rola gm zachowuje narzędzia postaci w grze.
- Pliki: engine-v3/public (play, content-studio, engine-atlas.css, world-editor-lab), src (studio-http, world-editor-http, custom-assets, server, player-api), testy, docs, README.
- Sprawdzone: 521 testów jednostkowych, test przeglądarkowy, studio-runtime, creator-release, online-runtime, staging-smoke; ręcznie na kopii bazy z kontami testowymi (admin i gm). Przegląd agenta: bez błędów bezpieczeństwa i regresji.
- Zostało / uwagi dla drugiego: nie wdrożone do gry na :3000. Krok testu przeglądarkowego z zakładką PvP raz zawiódł i przeszedł przy powtórce.

## 2026-12-03 — Claude — gra na :3000 przeniesiona na engine-v3
- Gałąź i commit: Enginev3, 34b2d40; ten wpis niezacommitowany.
- Zrobione: na polecenie właściciela zatrzymana gra z engine-v2, kopia bazy odtworzona w nowym wolumenie engine-v3_dboidle_pg, gra uruchomiona z engine-v3.
- Sprawdzone: liczby wierszy wszystkich 76 tabel identyczne; /api/v1/ready, główne strony 200, brak błędów w logu. Logowania na konto właściciela nie sprawdzano.
- Zostało / uwagi dla drugiego: powrót — w engine-v3 `docker compose --profile staging stop`, w DBO/engine-v2 `docker compose --profile staging start` (stan sprzed przenosin). Kopia: C:/Users/mateu/DBO-kopie/dboidle-przed-przenosinami-v3-20261203-212350.dump.

## 2026-12-03 — Claude — start gałęzi Enginev3
- Gałąź i commit: Enginev3 w DBO, commit zawierający ten wpis (na engine-v2 d22f87a).
- Zrobione: na polecenie właściciela dalsze prace toczą się na gałęzi Enginev3; engine-v2 jest zakończona. Folder engine-v2/ to teraz engine-v3/. Z katalogu głównego usunięta stara gra; zostały assets/, data/, js/, server/ (czyta je silnik, testy i audyt zapisów).
- Zasady pracy: main jest wzorcem wyglądu i działania; uruchamianie i testy przez Docker; weryfikacja na kopii bazy, nie na koncie właściciela; commit i push na polecenie.
- Sprawdzone: test przeglądarkowy, 520 testów jednostkowych, audyt zapisów, backup-restore, starter-journey, creator-release, budowa obrazu produkcyjnego.
- Zostało / uwagi dla drugiego: działająca gra na :3000 pochodzi z engine-v2 (baza w wolumenie engine-v2_dboidle_pg). Uruchomienie z folderu engine-v3 bez przeniesienia danych dałoby pustą bazę i konflikt portów.

## 2026-12-03 — Claude — poprawka ręcznej Wieży wdrożona do lokalnej gry
- Gałąź i commit: engine-v2, f9c806d (wypchnięty); ten wpis niezacommitowany.
- Zrobione: na polecenie właściciela kopia bazy i przebudowa gry na :3000. Brak nowych migracji.
- Pliki: tylko DZIENNIK.md.
- Sprawdzone: odtworzenie kopii w osobnym kontenerze (liczności zgodne), /api/v1/ready, serwowany play.mjs zawiera poprawkę. Powrotu do okna Wieży nie klikano na grze właściciela.
- Zostało / uwagi dla drugiego: kopia w C:\Users\mateu\DBO-kopie\ (przed-poprawka-wiezy), poprzedni obraz engine-v2-engine:przed-poprawka-wiezy. CI na GitHubie dla f9c806d przeszło (oba workflow) — to zastępuje „nie wypchnięty / niewdrożone / CI niesprawdzone” w starszych wpisach z 2026-12-03.

## 2026-12-03 — Claude — naprawiony test przeglądarkowy i powrót do ręcznej Wieży
- Gałąź i commit: engine-v2, commit zawierający ten wpis (na 9abcd4e); nie wypchnięty.
- Zrobione: błąd w grze z 4fdf7f3 — po ukryciu okna ręcznej Wieży nie dało się go otworzyć bez przeładowania; teraz panel boczny ma „Otwórz okno walki”. Reszta czerwonego CI to nieaktualne oczekiwania testu po zamierzonych zmianach UI.
- Pliki: engine-v2/public/play.mjs, engine-v2/test/online-process-db.integration.mjs.
- Sprawdzone lokalnie na tymczasowej bazie: test przeglądarkowy, 520 testów jednostkowych, backup-restore, starter-journey, creator-release, produkcyjny Compose po HTTPS.
- Zostało / uwagi dla drugiego: CI na GitHubie niesprawdzone do czasu pusha; poprawka nie jest wdrożona do gry na :3000.

## 2026-12-03 — Claude — Panel Twórcy i nowy kreator map zacommitowane
- Gałąź i commit: engine-v2, commit zawierający ten wpis (na ab9092c); nie wypchnięty.
- Zrobione: na polecenie właściciela commit całości opisanej w trzech wpisach niżej, które mówią jeszcze „niezacommitowane”.
- Pliki: bez dalszych zmian w kodzie.
- Sprawdzone: przejrzana lista plików; brak haseł i kluczy w różnicach.
- Zostało / uwagi dla drugiego: push i CI nieuruchomione.

## 2026-12-03 — Claude — Nowy kreator map wdrożony do lokalnej gry
- Gałąź i commit: engine-v2, niezacommitowane (na ab9092c).
- Zrobione: na polecenie właściciela kopia bazy, przebudowa i uruchomienie lokalnej gry (port 3000). Zawartości nie zmieniałem ani nie publikowałem.
- Pliki: bez zmian w kodzie. Kopia poza repozytorium: C:/Users/mateu/DBO-kopie/dboidle-przed-kreatorem-20261203-195531.dump. Poprzedni obraz: engine-v2-engine:przed-kreatorem.
- Sprawdzone: kopia odtwarza się w jednorazowej bazie; po wdrożeniu /ready, /play, /creator i kreator odpowiadają, serwowane pliki zgadzają się z repozytorium, liczby kont, postaci, przedmiotów i wersji bez zmian.
- Zostało / uwagi dla drugiego: bez nowych migracji, więc powrót to sam stary obraz. W działającej grze nie logowałem się na konto właściciela.

## 2026-12-03 — Claude — Kreator map przebudowany na wzór main
- Gałąź i commit: engine-v2, niezacommitowane (na ab9092c).
- Zrobione: nowy układ kreatora (działy jak w main, plansza z paletami obok), przeciąganie, kafelki, obramowania, biblioteka obiektów i 224 NPC, właściwości zaznaczenia, questy/przeciwnicy/przedmioty w tym samym oknie, nowe mapy z portalami. Poprawki po przeglądzie agenta (m.in. panel nie nadpisuje już po cichu pracy z kreatora).
- Pliki: engine-v2/public/world-editor-*, content-studio.mjs, src/server.mjs (3 trasy), test/world-editor-terrain.test.mjs, world-editor-content.test.mjs, online-process-db.integration.mjs, docs/creator-panel.md.
- Sprawdzone: składnia i testy jednostkowe, integracyjne z CI oraz creator-release i studio-runtime; ręcznie w przeglądarce na kopii bazy: edycja istniejącej mapy, nowy i istniejący quest, nowa mapa, wydanie, przejście portalem w grze.
- Zostało / uwagi dla drugiego: nie wdrożone do gry na porcie 3000. Test przeglądarkowy online-process nieuruchomiony (brak Playwrighta). Serwer nie pozwala usunąć aktywnej mapy.

## 2026-12-03 — Claude — Panel Twórcy wdrożony do lokalnej gry
- Gałąź i commit: engine-v2, niezacommitowane (na ab9092c).
- Zrobione: na polecenie właściciela kopia bazy, przebudowa i uruchomienie lokalnej gry (port 3000) z migracją 108. Zawartości nie publikowałem.
- Pliki: bez zmian w kodzie. Kopia poza repozytorium: C:/Users/mateu/DBO-kopie/. Poprzedni obraz: engine-v2-engine:przed-panelem.
- Sprawdzone: kopia odtwarza się w jednorazowej bazie i przyjmuje migrację; po wdrożeniu /ready, /play, /creator odpowiadają; liczby kont, postaci, przedmiotów i wersji bez zmian.
- Zostało / uwagi dla drugiego: powrót do starego obrazu wymaga też przywrócenia kopii (migrator odrzuca nieznaną migrację). W działającej grze panelu nie klikałem na koncie właściciela.

## 2026-12-03 — Claude — Panel Twórcy: wydania, mapy, questy, receptury, przeniesienie hostingu
- Gałąź i commit: engine-v2, niezacommitowane (na ab9092c). Nic nie wdrożone na działającą grę.
- Zrobione: jedno wejście „Panel Twórcy” z menu GM i /creator; kopiowanie, wycofywanie, usuwanie i „gdzie używane”; cena sprzedaży; waluta i próg kowalstwa w recepturach; parametry ulepszania; formularze zamiast JSON; mapy w panelu (duplikat, tło, wymiary, NPC z misją, spacer testowy); wydanie treści i map w jednej transakcji z porównaniem zmian, historią i przywracaniem; instrukcja właściciela. Naprawiony wcześniejszy błąd: formularz przeciwnika fabularnego w misjach nie wyświetlał się (zdublowane id).
- Pliki: engine-v2/public/{content-studio,play,world-editor-lab}.*, creator-tools.mjs, json-form.mjs, world-walk.mjs, smith.mjs; src/content/studio-*.mjs i definicje; src/domain/upgrade*.ts; src/inventory/{craft,upgrade}.mjs; src/server.mjs; migrations/108_content_release.sql; test/creator-*.mjs; docs/creator-panel.md; .github/workflows/engine-v2-db.yml.
- Sprawdzone: testy 513/513; nowy test integracyjny trzech scenariuszy (admin i zwykły gracz przez HTTP); kroki bazodanowe CI i testy trybu online na świeżych bazach; w przeglądarce na kopii bazy (konto admina): materiał i receptura, wytworzenie, nowa mapa, portal, NPC, walka, nagroda raz, przywrócenie; odtworzenie kopii przez compose.online.yaml (zgodne skróty tabel, grafika, restart). Workflow w GitHub Actions nie uruchomiony.
- Zostało / uwagi dla drugiego: przed użyciem lokalnie trzeba przebudować obraz (migracja 108). W przeglądarce nie klikane: nakładki PNG, tło mapy, formularze reguł (rynek, gildia, zadania), zapis parametrów ulepszania, GM bez admina. Zwykły gracz sprawdzony tylko przez API. Bez rozgałęzień misji i usuwania map (ograniczenia silnika, lista w docs/creator-panel.md). Etykieta portalu bez nazwy pokazuje „portals”.

## 2026-12-03 — Claude — wymagania walk w questach jak w main
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione: napisy wymagań walk, zależności i wspinaczek z main (np. „Krillin: pokonany” zamiast „island-krillin 0/1”), karta przeciwnika z lupą, styl kafelka z main, tytuły na wyspie bez „— misja”, etap zaczynający się walką ma „⚔ Walcz” i od razu walczy. Samo zaliczanie po stronie serwera było poprawne.
- Pliki: engine-v2/src/client/quest-goal.mjs (nowy), src/content/quest-catalog.mjs, src/server.mjs, public/play.mjs, public/legacy-runtime.css, test/quest-goal.test.mjs
- Sprawdzone: wszystkie etapy walk z opublikowanych danych (teksty), w przeglądarce na kopii bazy: Wielki Mistrz, Krillin (z walką), drwal, turniej; testy 510/510.
- Zostało / uwagi dla drugiego: pozostałe tytuły okien i napisy wymagań poziomu poza Wielkim Mistrzem nie były porównywane z main; testów integracyjnych z bazą nie uruchamiałem; main nie był uruchamiany, porównanie z jego kodu.

## 2026-12-03 — Claude — zadania dzienne nie przeładowują listy
- Gałąź i commit: engine-v2, niezacommitowane (poprzedni wpis jest w commicie df8afe7, wypchnięty)
- Zrobione: „Odbierz”, „Odśwież” i zakup w Aktywnościach nie czyszczą listy przed pobraniem i nie wygaszają przycisków.
- Pliki: engine-v2/public/play.mjs
- Sprawdzone: na kopii bazy — odbiór i odświeżenie listy; zatwierdzenie misji u NPC nie wygasza ekranu (okno zamyka się, bo zaczyna się nowa misja, jak w main); testy 507/507.
- Zostało / uwagi dla drugiego: zakupu torebki Senzu nie klikałem.

## 2026-12-03 — Claude — turniej, umiejętności, techniki, misje i walka w świecie bez wygaszania
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione: akcje tych ekranów oraz okresowe odświeżanie aktywności są ciche (`run(fn,true)`). Wygląd „zajęty” liczy `dimmed()` zamiast `busy`; w obsłudze kliknięć zostało `busy`. Wylogowanie, zmiana postaci, panel GM i wspinaczka nadal wygaszają ekran.
- Pliki: engine-v2/public/play.mjs
- Sprawdzone: na kopii bazy w przeglądarce — otwarcie, start i koniec walki, przyjęcie misji, punkt umiejętności, odświeżenie/układ/tryb/ulepszenie techniki, zapis na turniej; testy 507/507.
- Zostało / uwagi dla drugiego: nieklikane — oddanie misji, walka fabularna misji, odbiór łupu, fasolki w walce, wybór przedmiotu do ulepszenia. W trakcie cichej akcji kolejne kliknięcie jest pomijane bez komunikatu.

## 2026-12-03 — Claude — commity zmian z tego dnia
- Gałąź i commit: engine-v2, 9740f3c (wymagania questów), 2f0bb8f (stosy i ekwipunek jak w main), 38f0ab2 (bez migania ekranów); niewypchnięte
- Zrobione: wpisy poniżej oznaczone „niezacommitowane” są już w tych commitach.
- Sprawdzone: testy jednostkowe na każdym commicie osobno (501, 507, 507 — wszystkie przeszły).

## 2026-12-03 — Claude — rozwój duchowy, gildia, arena i poczta bez przeładowywania
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione (engine-v2/public/play.mjs): akcje idą `run(fn,true)`, reszta gry dociąga się przez `syncView`; `refreshGuild`/`refreshMail` nie czyszczą ekranu przed pobraniem (`guildShown`, `mailShown`); rozwój duchowy przez `spiritAction`. Wpis poniżej o wygaszaniu na tych ekranach jest nieaktualny.
- Sprawdzone: testy 507/507; kopia bazy w przeglądarce — nauka i przerwanie, założenie i opuszczenie gildii, notatki, wpłata, poczta (czytanie, odbiór, odświeżenie), arena (losowanie, walka). Zostają tylko wyszarzenia ze stanu gry (limity, czas odnowienia). Gra na :3000 przebudowana.
- Zostało / uwagi: nie klikane: zaproszenia, członkowie, budynki i planeta gildii, wiadomość grupowa. Turniej, umiejętności, techniki, misje i walka w świecie nadal używają zwykłego `run` z wygaszaniem.

## 2026-12-03 — Claude — kowal, rynek i trening bez wygaszania
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione: trening i rynek idą cichą akcją (`quietAction`/`trainingAction`, `run(fn,true)`) w public/play.mjs; w public/smith.mjs wygląd blokuje się tylko dla niedostarczonego wyniku (`lost()`), kliknięcia w trakcie nadal odrzuca `locked()`. Naprawione przy okazji: przy każdym ulepszaniu migał komunikat „Wynik próby nie dotarł” i „Sprawdź wynik”; „Twoja oferta” zostaje nieaktywna po odświeżeniu. Wpis poniżej o wygaszaniu na tych ekranach jest nieaktualny.
- Sprawdzone: testy 507/507; kopia bazy w przeglądarce — ulepszanie, zmiana zakładki kowala, wystawienie i wycofanie oferty, start, anulowanie i odbiór treningu; bez migania i błędów w konsoli. Gra na :3000 przebudowana.
- Zostało / uwagi: wytwarzanie przedmiotu, podnoszenie jakości i zakup na rynku nie były klikane (ta sama ścieżka kodu). Rozwój duchowy, gildia, arena i poczta nadal wygaszają przyciski.

## 2026-12-03 — Claude — ekwipunek bez „przeładowywania” ekranu
- Gałąź i commit: engine-v2, niezacommitowane
- Przyczyna: każda akcja w plecaku wyłączała wszystkie przyciski (`button:disabled` ma opacity .45) i czekała na 13 zapytań z pełnym odświeżeniem gry.
- Zrobione: `inventoryAction` w engine-v2/public/play.mjs (przesuwanie, zakładanie, zdejmowanie, niszczenie, otwieranie, plany): odpowiedź serwera od razu podmienia plecak bez wygaszania, reszta dociąga się w tle; `refresh()` odrzuca starsze odpowiedzi (`viewVersion`). Nowe akcje ekwipunku dodawaj przez `inventoryAction`.
- Sprawdzone: testy 507/507 w Dockerze; kopia bazy w przeglądarce — przed: pola wyszarzone ok. 0,12–0,16 s; po: zmiana po 25–50 ms i żaden przycisk nie gaśnie; szybkie akcje jedna po drugiej, otwieranie, niszczenie, plan; konsola bez błędów. Gra na :3000 przebudowana, /ready 200.
- Zostało / uwagi: przeciąganie sprawdzone zdarzeniami ze skryptu, nie myszą. Inne ekrany (kowal, rynek, trening) nadal wygaszają przyciski w trakcie akcji.

## 2026-12-03 — Claude — gra na :3000 przebudowana, migracja 107 zastosowana
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione: za zgodą użytkownika `up -d --build` (profil staging); uwaga z wpisu poniżej o niezastosowanej migracji jest już nieaktualna. Obraz zawiera też niezacommitowane zmiany questów.
- Sprawdzone: engine zdrowy, /api/v1/ready 200, „Applied 107_inventory_stacks”, ograniczenie unikalności pola plecaka usunięte, `inventory_items` bez zmian (29 wierszy, suma ilości 742). Na konto użytkownika nie logowano się.
- Zostało / uwagi: stosy połączą się przy pierwszym otwarciu ekwipunku (łączna ilość się nie zmienia).

## 2026-12-03 — Claude — ekwipunek jak w main
- Gałąź i commit: engine-v2, niezacommitowane (obok wpisu o wymaganiach questów — to osobna zmiana)
- Zrobione: identyczne sztuki (także wyposażenie) tworzą stos ×N na jednym polu; „Zniszcz” usuwa jedną sztukę; zdjęty przedmiot wraca na stos; czerwona i niebieska fasolka mają „Otwórz”; komunikaty otwierania i etykiety dymka jak w main; grafiki w kratkach w pełnym rozmiarze, bez marginesów przycisków. Efekty sprzętu: podwójny EXP (zły klucz), EXP i łup bossa z bonusami, chip dropu w dungeonie, spowolnienie przeciwników w falach dungeonu.
- Pliki: engine-v2/migrations/107_inventory_stacks.sql (usuwa unikalność (character_id,bag_slot)), src/inventory/{repository,equipment,inventory-http}.mjs, src/client/inventory-view.mjs, src/battle/{world-rewards,world-adapters}.mjs, public/{play.mjs,legacy-ui.mjs,smith.mjs,legacy-runtime.css}, test/{inventory-stacks,inventory-view,world-mob-rules}.test.mjs, test/equipment-db.integration.mjs
- Sprawdzone: testy 507/507 i bazodanowe w Dockerze; kopia bazy — porównanie obok main w przeglądarce, zakładanie, zdejmowanie, menu, otwieranie, przeciąganie (zdarzenia skryptem), plan na stosie, Ulepszanie i okno rynku.
- Zostało / uwagi: migracja 107 nie jest zastosowana na działającej grze — potrzebny `up -d --build`. Stosy porządkuje GET plecaka (`restackBag`), więc kod dodający przedmioty nie musi o nich wiedzieć; nie zakładaj, że pole plecaka ma jeden wiersz. Różnice statystyk niezwiązane ze sprzętem zostawione: bonus gildii do średnich obrażeń w walce, losowanie ataku min–max (main bije minimum), premie umiejętności na ekranie Statystyki, brak „Średnie obrażenia technik”, profil pokazuje atrybuty efektywne. W v2 brak przedmiotów Chi rasy Saiyan z main.

## 2026-12-03 — Claude — przedmioty do oddania w „Wymaganiach” jak w main
- Gałąź i commit: engine-v2, niezacommitowane
- Zrobione: zamiast ID przedmiotu jest grafika, „Oddaj nazwa (masz/potrzeba)”; dotyczy też dodatkowych wymagań i oferty przed przyjęciem. Katalog questów zwraca `itemRequirements`. Usunięty osobny panel „Dodatkowe wymagane przedmioty”.
- Pliki: engine-v2/src/content/{quest-catalog,quest-service,deferred-quest-items}.mjs, public/play.mjs, play.html, legacy-runtime.css, test/quest-catalog.test.mjs
- Sprawdzone: kopia bazy — Bulma (3/7, 7/7 i oddanie), Genialny Żółw (zabójstwa + kij), Kolczyki Potara i pamiątka Rybaka bez grafiki; testy 501/501.
- Zostało / uwagi: dymek przedmiotu po najechaniu nie został przeniesiony. Ulepszanie przedmiotu bez zmian. Biały Pas tylko w teście jednostkowym.

## 2026-12-03 — Claude — questy z main da się rozpocząć w grze
- Gałąź i commit: engine-v2, „Make main quests startable in game” (niewypchnięte)
- Zrobione: wszystkie questy z main były w v2 (21), ale 15 nie miało miejsca rozmowy na mapie. Dodane miejsca i zasięgi jak w main. Questy bez `killVariants` liczą też moby „(Silny)” i „(Super)”.
- Pliki: engine-v2/src/content/{legacy-quest-spots,quest-catalog,quest-enemy-name,quest-service}.mjs, src/client/movement-input.mjs, public/play.mjs, test/{quest-catalog,quest-enemy-name}.test.mjs
- Sprawdzone: kopia bazy — przejście 21 questów przez API (wymagania przygotowane w SQL), znaczniki i dojście do nich, Drwal i leśniczy w przeglądarce, testy 500/500.
- Zostało / uwagi: pamiątka Rybaka celowo wstrzymana (etap 4 nie do ukończenia). Skarby Poszukiwacza (etapy 3–7) nie mają źródła przedmiotów, w main też go nie znalazłem. Brak pożegnalnych dialogów po ukończeniu. Licznik zadań dziennych liczy inaczej niż main.

## 2026-12-03 — Claude — przedmioty w nagrodach questów jak w main
- Gałąź i commit: engine-v2, „Show quest item rewards like main” (niewypchnięte)
- Zrobione: nagroda przedmiotowa to grafika, nazwa i „×ilość” na końcu (📦, gdy brak grafiki); etykieta „Nagroda:” po lewej jak w main.
- Pliki: engine-v2/src/content/quest-service.mjs (`itemImage`), public/play.mjs (`renderQuestRewards`), public/legacy-runtime.css
- Sprawdzone: panel NPC na lagunie (kopia bazy, szerokie i wąskie okno), testy 498/498.
- Zostało / uwagi: dymek przedmiotu po najechaniu na ikonę (jest w main) nie został przeniesiony. „Wymagania” bez zmian. `quest-material-chest` nie ma grafiki w danych.

## 2026-12-03 — Claude — wybór postaci jak w main i usuwanie postaci
- Gałąź i commit: engine-v2, „Add character deletion and match main character select” (niewypchnięte)
- Zrobione: złoty nagłówek i ramki, czcionka przycisków (wyśrodkowany „+”), pasek Zeni bez ramki, przycisk „Usuń postać” z potwierdzeniem nazwą. Nowe `DELETE /api/v1/characters/:id` z treścią `{name}`.
- Pliki: engine-v2/migrations/106_character_deletion.sql, src/character/{service,http,ranking-http,guild-invites,gm-mail}.mjs, src/battle/arena-selection.mjs, src/client/player-api.mjs, public/play.mjs, public/legacy-runtime.css, test/character-delete.test.mjs
- Sprawdzone: kopia bazy (przeglądarka i API), testy 498/498. Migracja zastosowana na lokalnej bazie.
- Zostało / uwagi: usunięta postać zostaje w bazie z `account_id = NULL` i `deleted_at`. Nowe zapytania wyszukujące postacie bez filtra konta muszą dodawać `deleted_at IS NULL`. Lider gildii z członkami nie może usunąć postaci.

## 2026-12-03 — Claude — panel listy mobów jak w main
- Gałąź i commit: engine-v2, 9df3aaf (niewypchnięte)
- Zrobione: wygląd i zaznaczanie panelu expowiska przeniesione z main na identyfikatory v2.
- Pliki: engine-v2/public/legacy-runtime.css, engine-atlas.css, play.mjs, play.html
- Sprawdzone: laguna i jaskinia w grze, widok mobilny, testy 496/496.
- Zostało / uwagi: karta bossa na wąskim oknie ma nachodzące na siebie nazwę i poziom (błąd starszy niż ta zmiana). Mapa w v2 jest nieco niższa niż w main.

## 2026-12-03 — Claude — zasady mobów jak w main
- Gałąź i commit: engine-v2, c901f99 (niewypchnięte)
- Zrobione: poziom mobów z bonusem gildii, osłabienie przeciwników ze sprzętu, bonusy dropu, drop „pierścienia ojca”, podgląd szans, tytuły paneli, zapamiętanie zaznaczenia.
- Pliki: engine-v2/src/battle/world-*.mjs, engine-v2/public/play.mjs, engine-v2/test/world-mob-rules.test.mjs
- Sprawdzone: wszystkie mapy z mobami (podgląd i start walki), testy 496/496.
- Zostało / uwagi: wzory obrażeń i EXP nie były porównane linia po linii. Bossowie, lochy i walki fabularne bez zmian; main dodaje bonus dropu ze sprzętu do łupów bossów, v2 nie. HP w nagłówku potrafi wyświetlać się bez zaokrąglenia.

## Wcześniejsze prace (z historii git, engine-v2)
- 8bd13e9 — panel questa NPC zamyka się po wyjściu z zasięgu rozmowy.
- ad9e13d — sesja przetrwa F5 (wylogowanie po 20 min bezczynności); E tylko do interakcji na mapie.
- 4ce1ebf — wygląd karty walki jak w main, łupy widoczne w trakcie walki.
- d1ece01 — panele bossa i lochów, odrodzenie bossa, okno dialogu questa.

## Jak uruchomić i sprawdzać
- Gra: `docker compose -f engine-v2/compose.yaml --profile staging up -d --build`, potem http://localhost:3000/play
- Gałąź `main` jest wzorcem wyglądu i działania dla `engine-v2`.
- Zmiany w grze sprawdzaj na kopii bazy, nie na koncie użytkownika.
