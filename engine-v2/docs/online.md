# Uruchomienie online (kandydat beta)
## Kryteria
- Wspólny PostgreSQL, sesje, serwerowa walka, ekwipunek, gospodarka, gildie, ranking i obecność na mapie.
- Tryb online wymaga migracji i zatwierdzonej mapy startowej. Nadal konieczna weryfikacja pozostałych map oraz zgodności interfejsu z legacy; nie obiecujemy pełnej zgodności.
- Caddy zapewnia HTTPS przy poprawnym DNS i dostępnych portach 80/443. Nie wystawiaj portów 3000 ani 5432 na Internet. Zaufanie do X-Real-IP działa tylko w tej izolowanej topologii; nie dodawaj innych niezaufanych usług do sieci proxy/database.
## Przygotowanie
1. Na prywatnej instancji staging wykonaj migracje. Załóż własne konto, nadaj rolę admin narzędziem `node tools/grant-admin.mjs LOGIN` z połączeniem do bazy ustawionym w środowisku. Nie ma domyślnego konta admin.
2. W kreatorze map zapisz, sprawdź, opublikuj i zatwierdź geometrię; przejrzyj wszystkie ostrzeżenia. Sprawdź logowanie i podstawową rozgrywkę. Zrób kopię bazy.
3. Zatrzymaj staging bez usuwania wolumenów (`docker compose --profile staging down`). Na dedykowanym hoście z tym samym katalogiem/projektem Compose (lub odtworzoną bazą) ustaw mocne hasło i `DBO_PUBLIC_HOST` w .env. Skieruj DNS na host.
4. `docker compose -f compose.online.yaml up -d --build`. Migracje wykonuje jednorazowy kontener. Nie używaj `down -v`. Otwórz https na swojej domenie. `/api/v1/ready` sprawdza migracje i zatwierdzony start, `/api/v1/runtime` pokazuje moduły.
5. Edytory `/content-studio` i `/world-editor-lab` (historyczna nazwa) korzystają z ról i audytu. Laboratoryjne symulatory nie są dostępne online. Przed zmianą zawartości utwórz kopię, sprawdź szkic i publikuj jako admin.
## Kopie
Wykonaj regularnie `docker compose -f compose.online.yaml exec -T postgres pg_dump -U dboidle -d dboidle -Fc > dboidle.dump`; przechowuj szyfrowaną kopię poza hostem. Zweryfikuj odtworzenie w oddzielnej bazie, nigdy bezpośrednio na żywej produkcji. Nie przechowuj haseł, dumpów ani .env w Git.
## Ograniczenia
Nie wykonano faktycznego publicznego wdrożenia, testu obciążenia Internetowego ani porównania całego UI ze starym silnikiem. Ten tryb nie zawiera jeszcze synchronicznych pojedynków PvP w czasie rzeczywistym. Nie wystawiaj publicznie przed weryfikacją uprawnień, kopii i map.
