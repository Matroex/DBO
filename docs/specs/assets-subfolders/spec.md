# Assety: rozłożenie plików luzem z `assets/` do podfolderów

Źródło: zadanie Todoist `6jCrrjhPRMCJ7xjq` (projekt DBO), 3 z 3 serii porządków w assetach.

## Problem

W `assets/` leży 46 plików luzem: tła map, NPC i bossowie, rasy, tło logowania i postać gracza. Reszta grafik jest już w podfolderach (`items`, `ui`, `world`, `techniques`, `skills`, `forms`).

## Zakres

1. Nowe podfoldery: `assets/maps/`, `assets/npc/`, `assets/races/`, `assets/player/`. `login-background.png` trafia do istniejącego `assets/ui/`.
2. Kopie `.png.webp` przenosimy razem z PNG, bo serwer wybiera WebP przez `preferWebp`, dopisując `.webp` do ścieżki PNG.
3. Istniejących podfolderów nie przestawiamy.
4. Poprawiamy wszystkie odwołania w kodzie, CSS, testach, dokumentacji i danych.
5. Ścieżki zapisane w bazie zmienia nowa migracja `169_assets_subfolders.sql`. Starych migracji nie edytujemy.
6. Nie dodajemy testu-strażnika na pliki luzem (decyzja z taska).

## Przydział plików (46)

### `assets/maps/`: tła lokacji i obiekty mapy (21)

| Plik | Użycie |
| --- | --- |
| `dziki-las.png`, `dziki-las.png.webp` | tło mapy Dziki Las |
| `gora-krola-lasu.png`, `gora-krola-lasu.png.webp` | tło mapy Góra Króla Lasu |
| `jezioro-pod-gorami.png`, `jezioro-pod-gorami.png.webp` | tło mapy Północna część Lasu |
| `laguna-mapa.png`, `laguna-mapa.png.webp` | tło mapy Błękitna Laguna |
| `las-centralny.png`, `las-centralny.png.webp` | tło mapy Las centralny |
| `las-wysokiej-wiezy.png`, `las-wysokiej-wiezy.png.webp` | tło mapy Las Wysokiej Wieży |
| `miasto-pod-gorami.png`, `miasto-pod-gorami.png.webp` | tło mapy Miasto pod Górami |
| `stadion-1.png`, `stadion-1.png.webp` | tło mapy Stadion 1 |
| `wyspa-genialnego-zolwia.png`, `wyspa-genialnego-zolwia.png.webp` | tło mapy Wyspa i raster kolizji (`world-island-raster.mjs`) |
| `portal-uniwersalny.png` | grafika portalu na mapach |
| `portal-lesny.png` | grafika portalu (obecnie bez odwołań) |
| `skrzynia-lesnego-wojownika.png` | obiekt mapy (obecnie bez odwołań; ikona przedmiotu to osobny plik `items/skrzynia-lesnego-wojownika.png`) |

### `assets/npc/`: NPC, bossowie i punkty wrogów (15)

| Plik | Użycie |
| --- | --- |
| `bulma-npc.png` | Bulma (Dziki Las) |
| `drwal.png`, `drwal.png.webp` | Drwal (Las centralny) |
| `krillin-npc.png` | Krillin (Wyspa) |
| `lesny-wojownik-boss.png`, `lesny-wojownik-boss.png.webp` | boss Leśny Wojownik |
| `opiekun-laguny.png` | Opiekun Laguny |
| `posterunek-czerwonej-wstegi.png` | punkt wrogów Posterunek Czerwonej Wstęgi |
| `roshi-npc.png` | Genialny Żółw |
| `rybak.png`, `rybak.png.webp` | Rybak |
| `wedrowiec-npc.png`, `wedrowiec-npc.png.webp` | Wędrowiec / Podróżnik |
| `zagubiona-kobieta.png`, `zagubiona-kobieta.png.webp` | Zagubiona Kobieta |

### `assets/races/`: rasy (5)

`saiyan.webp`, `ziemianin.webp`, `demon-mrozu.webp`, `nameczanin.webp`, `majin.webp`, czyli portrety w kreatorze postaci (`/engine-art/races/<rasa>.webp`, `js/creator.js`).

### `assets/player/`: postać gracza (3)

`goku-walk.png` (arkusz chodu na mapie, pulpicie i w wieży), `player-goku.png`, `player-goku.png.webp` (obecnie bez odwołań).

### `assets/ui/`: tło logowania (2)

`login-background.png`, `login-background.png.webp`.

Suma: 21 + 15 + 5 + 3 + 2 = 46.

## Odwołania do poprawienia

- `engine-v3/src/server.mjs`: allowlista `/engine-art/`, gdzie wpisy dostają nowy prefiks folderu.
- `engine-v3/src/battle/world-legacy-maps.mjs`, `world-legacy-art.mjs`, `world-island-raster.mjs`, `src/client/world-visual.mjs`, `src/client/tower-dialog.mjs`.
- `engine-v3/public/play.mjs` (rasy, arkusz chodu) oraz CSS: `engine-login.css`, `engine-roster.css`, `engine-atlas.css`, `smith-legacy.css`.
- Testy `engine-v3/test/*` z twardymi ścieżkami, `engine-v3/README.md` i `engine-v3/tools/sample-island.html`.
- `js/world.js`, `js/pulpit.js`, `js/creator.js`.
- `data/gm-world-published.json` nie zawiera ścieżek do plików luzem: trafienia `*-saiyan.png` należą do `assets/items/`. Zostaje bez zmian.
- `DZIENNIK.md`: jedna wzmianka o rozmiarze `login-background.png` w notatce historycznej. Poprawiamy ścieżkę, żeby grep po repo był czysty.

## Baza danych

Migracje nie zapisują ścieżek do plików luzem: pusta baza po wszystkich migracjach ma 0 takich wierszy. Skaner kolumn `text`, `json`, `jsonb` i tablic sprawdza wszystkie tabele. Takie ścieżki mogą jednak trafić do bazy przez GM lub admina:

- `world_editor_revisions.snapshot`, czyli mapy z edytora: `art` mapy, NPC i scenerii;
- `content_definitions.data`, czyli treści z kreatora: `image` przedmiotu, medalu i cząsteczki.

Migracja `169_assets_subfolders.sql`:

- przepisuje `world_editor_revisions.snapshot` we wszystkich rewizjach, bo historię da się przywrócić;
- przepisuje `content_definitions.data` w miejscu, we wszystkich rewizjach: `draft`, `published` i `archived`. Przeniesienie pliku nie zmienia treści, a kreator potrafi przywrócić archiwalną rewizję, więc stara ścieżka nie może zostać w historii. Trigger `content_definition_guard` jest na ten czas wyłączany i włączany z powrotem w tej samej transakcji, bo `tools/migrate.mjs` uruchamia wszystkie migracje w jednej transakcji;
- nie tworzy nowej rewizji treści, więc numery rewizji się nie zmieniają.

Zamiana obejmuje `assets/<plik>` i `engine-art/<plik>`, gdzie `<plik>` to dokładnie jedna z 46 nazw. Ścieżki w podfolderach, np. `assets/items/...`, nie pasują do wzorca.

## Weryfikacja

- Pełne `npm test` w `engine-v3`.
- Migracja na lokalnym Dockerze (`verify-dbo-engine`): zasiewamy stare ścieżki w rewizji edytora oraz w opublikowanej i roboczej rewizji treści, liczymy je skanerem przed migracją i po niej. Po migracji ma być 0.
- `git grep` po repo bez starych ścieżek.
- Przeklikanie: logowanie, wybór postaci i ras, mapy z NPC i bossem, edytor map (GM) i `/creator`, bez 404 na obrazkach.
