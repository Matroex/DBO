# Dziennik prac — Claude i ChatGPT

Wspólny plik dla obu asystentów pracujących nad tym repozytorium.

## Zasady

1. Przed rozpoczęciem pracy przeczytaj ten dziennik.
2. Po wprowadzeniu zmian dopisz wpis **na górze** listy wpisów (najnowsze pierwsze).
3. Nie poprawiaj ani nie usuwaj cudzych wpisów. Jeśli coś jest nieaktualne, napisz o tym w nowym wpisie.
4. Pisz po polsku i krótko. Nie wpisuj haseł, tokenów ani danych kont.

Wzór wpisu:

```
## RRRR-MM-DD — Claude | ChatGPT — krótki tytuł
- Gałąź i commit: engine-v2, abc1234 (albo „niezacommitowane”)
- Zrobione: …
- Pliki: …
- Sprawdzone: …
- Zostało / uwagi dla drugiego: …
```

## Wpisy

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
