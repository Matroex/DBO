# DBOidle Engine v3

Działający backend z trybem lokalnym i przygotowaną konfiguracją online. Nie oznacza to zatwierdzenia publicznego wdrożenia ani pełnej zgodności z legacy.
Gałąź robocza: `Enginev3`. Gałąź produkcyjna: `main`.
Ze starej gry zostały tylko `js/`, `assets/` i `data/` (źródło danych i wzorzec dla testów); reszta jest w gałęzi `main`.

Dokumenty: [niezmienniki](docs/invariants.md), [wdrożenie online](docs/online.md), [migracja](docs/migration.md), [panel kreatora](docs/creator-panel.md), [Wysoka Wieża](docs/high-tower.md).

## Uruchomienie lokalne (Docker)

W katalogu `engine-v3` wpisz własne hasło PostgreSQL jako `POSTGRES_PASSWORD` w pliku `.env` (wzór: `.env.example`). Polecenia działają także w PowerShell.

```sh
docker compose --profile staging up -d --build --wait
```

Masz już działającą grę z danymi? Przed tym poleceniem po aktualizacji kodu przeczytaj [kroki aktualizacji](docs/online.md#aktualizacja-do-migracji-224-przy-zatrzymanej-grze).

Compose uruchamia PostgreSQL, wykonuje migracje i czeka na gotowość gry: [DBOidle](http://127.0.0.1:3000/play) (`/` przekierowuje do `/play`).

## Testy

W katalogu `engine-v3`, Node.js 22.18 lub nowszy:

```sh
npm ci
npm test
node tools/audit-storage.mjs
```

`audit-storage.mjs` porównuje literalne klucze `dboidle` w źródłach JS z `server/save-prefixes.json`. Jest heurystyczny: brak klucza na liście nie dowodzi utraty danych. Testy bazy i przeglądarki uruchamia CI.

## Tryby działania

`DBO_WORLD_RUNTIME` przyjmuje `core` (domyślnie), `staging` albo `online`; wymaga katalogu `data` z repozytorium dla dwóch ostatnich oraz dla `core` z `DBO_WORLD_LAB=1`.

- `core` i `staging` działają tylko na adresie prywatnym (`127.0.0.1`, `::1` albo Docker z `DBO_LOCAL_DOCKER=1`). Uruchomienie bez Dockera: `npm run build`, potem `npm start` z `DATABASE_URL` i zmigrowaną bazą (`node tools/migrate.mjs`). Obraz Dockera ustawia `UV_THREADPOOL_SIZE=8`, żeby liczenie skrótów haseł nie wstrzymywało plików i DNS; bez Dockera ustaw tę zmienną sam przed startem.
- `DBO_WORLD_LAB=1` (ustawione w lokalnym Compose) włącza na adresie prywatnym edytory i strony laboratoryjne. Laboratorium na jednorazowej bazie: [world-live-lab](docs/world-live-lab.md).
- `online`: [wdrożenie online](docs/online.md). Edytory tylko z `DBO_ADMIN_EDITORS=1`, bez stron laboratoryjnych.

`GET /api/v1/runtime` zwraca tryb, gotowość migracji i podłączone moduły; `enabled` nie potwierdza zgodności mechanik ani geometrii map. `GET /api/v1/ready` to kontrola gotowości.

## Narzędzia administratora i GM

Konto musi istnieć. Nie ma domyślnego administratora.

```sh
docker compose --profile staging exec engine node tools/grant-admin.mjs LOGIN
docker compose --profile staging exec engine node tools/grant-gm.mjs LOGIN        # odebranie: --off
docker compose --profile staging exec engine node tools/admin-totp.mjs LOGIN      # wyłączenie: --off
docker compose --profile staging exec engine node tools/delete-account.mjs LOGIN  # nieodwracalne
```

- [Content Studio](http://127.0.0.1:3000/content-studio): statystyki, zadania, przeciwnicy, łup i parametry rozgrywki (rola `admin`).
- [Kreator map](http://127.0.0.1:3000/world-editor-lab): szkice, sprawdzanie, publikacja i zatwierdzanie geometrii (rola `admin`).
- Rola `gm` moderuje, rozdaje przedmioty, zmienia statystyki i wysyła pocztę ([szczegóły](docs/online.md#moderacja)).
- [Panel kowalstwa](http://127.0.0.1:3000/smith) dla gracza.

Świat startowy z linii poleceń (po `npm run build`, z `DATABASE_URL`): `npm run world:review` (raport) i `npm run world:prepare -- LOGIN_ADMINA` (tworzy kandydata tylko w pustej bazie, niczego nie aktywuje).

## Bezpieczeństwo publikacji map

- Publikacja zapisuje kandydata. Gra używa ostatniej zatwierdzonej publikacji (lub początkowego pakietu) do czasu zatwierdzenia geometrii przez administratora.
- Przed publikacją użyj **Sprawdź szkic przed publikacją** i przejrzyj ostrzeżenia. Konflikty wymagają poprawienia szkicu; serwer nie przenosi postaci ani nie resetuje postępów.
- Serwer odmawia usunięcia lub zablokowania zajętych map i pozycji, mapy startowej, map wymaganych przez aktywne zadania i wcześniej zatwierdzonych map. Wycofanie działającej mapy wymaga osobnej procedury.
- Równoległa publikacja i rozgrywka mogą zwrócić `world_publication_busy`; ponów operację.
- Raporty przechodniości (siatka 32 px) i logiki fabuły to ostrzeżenia, nie dowód osiągalności ani ukończalności. Ręczna weryfikacja map pozostaje wymagana.
- Geometria wyspy powstaje z oryginalnego PNG i jest kandydatem do ręcznego sprawdzenia, nie zatwierdzeniem.
