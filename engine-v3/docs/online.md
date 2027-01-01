# Uruchomienie online (kandydat beta)
## Kryteria
- Wspólny PostgreSQL, sesje, serwerowa walka, ekwipunek, gospodarka, gildie, ranking i obecność na mapie.
- Tryb online wymaga migracji i zatwierdzonej mapy startowej. Nadal konieczna weryfikacja pozostałych map oraz zgodności interfejsu z legacy; nie obiecujemy pełnej zgodności.
- Caddy zapewnia HTTPS przy poprawnym DNS i dostępnych portach 80/443. Nie wystawiaj portów 3000 ani 5432 na Internet. Zaufanie do X-Real-IP działa tylko w tej izolowanej topologii; nie dodawaj innych niezaufanych usług do sieci proxy/database.
## Wymagania hosta

Na start wystarczy jeden host z Linuksem i Docker Compose v2. Na tym samym serwerze działają silnik, PostgreSQL i Caddy. Trwałe dane PostgreSQL i certyfikaty trafiają do wolumenów Compose. Sklonuj całe repozytorium i wybierz sprawdzony commit z `engine-v3`. Uruchamiaj polecenia z katalogu `engine-v3`, ponieważ konfiguracja montuje także katalogi `assets` i `data` z poziomu repozytorium.

Pierwsze wdrożenie wymaga nazwy domeny, dostępu do ustawień DNS oraz publicznych portów 80 i 443. Do przygotowania świata na zdalnym VPS dostęp do prywatnego portu staging możesz uzyskać przez tunel `ssh -L 3000:127.0.0.1:3000 użytkownik@serwer` i stronę `http://localhost:3000/play` na swoim komputerze. Produkcyjny Compose publikuje wyłącznie porty Caddy.

Test wdrożeniowy CI podnosi ten sam `compose.online.yaml` na osobnych wolumenach, odtwarza bazę z zatwierdzonym światem oraz sprawdza uwierzytelnione TLS z lokalnym certyfikatem Caddy, gotowość, widok logowania i dostępność grafiki. Publiczny DNS i wydanie certyfikatu przez urząd certyfikacji można sprawdzić po wyborze hosta.

## Przygotowanie
1. Na prywatnej instancji staging wykonaj migracje. Załóż własne konto, nadaj rolę admin narzędziem `node tools/grant-admin.mjs LOGIN` z połączeniem do bazy ustawionym w środowisku. Nie ma domyślnego konta admin.
2. W kreatorze map zapisz, sprawdź, opublikuj i zatwierdź geometrię; przejrzyj wszystkie ostrzeżenia. Sprawdź logowanie i podstawową rozgrywkę. Zrób kopię bazy.
3. Zatrzymaj staging bez usuwania wolumenów (`docker compose --profile staging down`). Na dedykowanym hoście z tym samym katalogiem/projektem Compose (lub odtworzoną bazą) ustaw mocne hasło i `DBO_PUBLIC_HOST` w .env. Skieruj DNS na host.
4. Przy aktualizacji działającej gry najpierw wykonaj [kroki przy zatrzymanej grze](#aktualizacja-do-migracji-224-przy-zatrzymanej-grze). Potem `docker compose -f compose.online.yaml up -d --build --wait`. Migracje wykonuje jednorazowy kontener. Nie używaj `down -v`. Otwórz https na swojej domenie. `/api/v1/ready` sprawdza migracje i zatwierdzony start, `/api/v1/runtime` pokazuje moduły.
5. Edytory `/content-studio` i `/world-editor-lab` (historyczna nazwa) są tylko dla roli admin i zapisują audyt. Laboratoryjne symulatory nie są dostępne online. Przed zmianą zawartości utwórz kopię, sprawdź szkic i publikuj jako admin.
- `www.` przekierowuje na adres bez `www` (potrzebny rekord DNS dla `www`). Po zmianie `Caddyfile` na serwerze uruchom ponownie proxy: `docker compose -f compose.online.yaml up -d --force-recreate --wait proxy`.
## Konta i poczta
- Gracz może podać e-mail przy rejestracji albo przyciskiem **Konto** na ekranie wyboru postaci. Adres zapisuje się dopiero po kliknięciu linku (24 h). Reset hasła („Nie pamiętasz hasła?”) działa tylko na potwierdzony adres, link ważny 30 min.
- Wysyłka idzie przez API Brevo. Załóż konto Brevo, potwierdź domenę nadawcy (rekordy DNS poda Brevo), utwórz klucz API i dopisz w `engine-v3/.env` na serwerze `DBO_MAIL_API_KEY` oraz `DBO_MAIL_FROM` (adres w Twojej domenie). Klucza nie zapisuj w Git.
- Bez klucza gra online działa, a zmiana e-maila i reset hasła pokazują komunikat, że poczta jest wyłączona. Lokalnie link wypisuje się w logu: `docker compose --profile staging logs engine`.
- Prawdziwej wysyłki przez Brevo jeszcze nie sprawdzono; po ustawieniu klucza wyślij sobie próbny reset.
- Wcześniej utworzone konta nie mają e-maila: dopóki gracz go nie doda, zapomnianego hasła nie odzyska.

## Zabezpieczenia logowania i rejestracji
- **Kod z telefonu dla administratora (włącz przed wystawieniem gry).** Potrzebna aplikacja uwierzytelniająca (np. Google Authenticator albo Aegis). Lokalnie, w folderze `engine-v3`: `docker compose --profile staging exec engine node tools/admin-totp.mjs LOGIN`; na serwerze: `docker compose -f compose.online.yaml exec engine node tools/admin-totp.mjs LOGIN`. Przepisz klucz do aplikacji i podaj kod z niej. Klucz zapisuje się dopiero po poprawnym kodzie.
- Zgubiony telefon: to samo polecenie z `--off` na końcu, potem włącz od nowa. Wymaga dostępu do serwera, z gry nie da się tego zrobić.
- Limity: 10 prób na minutę z jednego adresu; po 10 błędnych logowaniach na jeden login jest on zablokowany do 15 minut (także dla właściciela); z jednego adresu powstaje najwyżej 10 kont na godzinę. Restart serwera zeruje liczniki.
- Wyłączenie rejestracji online: `DBO_REGISTRATION=closed` w `.env`, potem `docker compose -f compose.online.yaml up -d`.
- Klucze kodów leżą w bazie niezaszyfrowane, więc są też w kopiach. CAPTCHA nie ma.

## Regulamin i polityka prywatności
- **Przed publikacją uzupełnij w `.env`** (nie w plikach HTML, repozytorium jest publiczne): `DBO_TERMS_DATE`, `DBO_OPERATOR_NAME`, `DBO_OPERATOR_ADDRESS`, `DBO_CONTACT_EMAIL`, `DBO_HOSTING`, `DBO_DATA_TRANSFER` (pełne zdanie). Potem `docker compose -f compose.online.yaml up -d` (lokalnie `docker compose --profile staging up -d`). Puste pole widać na `/regulamin` i `/prywatnosc` jako żółte `[UZUPEŁNIJ: ...]`. Treść to szkice, nie porada prawna.
- Rejestracja wymaga akceptacji; na koncie zapisują się wersja i data. Po istotnej zmianie treści zmień `termsVersion` w `src/auth/http.mjs`. Starsze konta niczego nie akceptowały i gra nie prosi ich o to ponownie.
- **Usunięcie konta na prośbę gracza** (nieodwracalne; najpierw upewnij się, że pisze właściciel, np. z adresu zapisanego na koncie): lokalnie `docker compose --profile staging exec engine node tools/delete-account.mjs LOGIN`, na serwerze `docker compose -f compose.online.yaml exec engine node tools/delete-account.mjs LOGIN`. Narzędzie pokaże konto i poprosi o ponowne wpisanie loginu (wielkość liter ma znaczenie). Kasuje login, e-mail, hasło, czat i odebraną pocztę; postacie zostają bez właściciela i nazwy; gildia lidera dostaje nowego lidera. Dawna nazwa może zostać w starych zapisach walk, turniejów i w `admin_audit`.
- Dane zostają w kopiach zapasowych do ich wygaśnięcia. Po odtworzeniu starszej kopii usuń takie konta jeszcze raz.

## Moderacja
- Konta z rolą `gm` albo `admin` widzą w czacie przycisk **Moderacja**, mogą kliknąć nick albo usunąć wiadomość znakiem ×. W oknie: wyszukanie postaci, wyciszenie na czacie, blokada i odblokowanie konta, usunięcie avatara, zmiana nazwy postaci i gildii. Wszystko zapisuje się w `admin_audit`.
- GM nie ruszy administratora ani innego GM; nikt nie zablokuje ani nie wyciszy sam siebie.
- Wyciszenie dotyczy tylko czatu (nie poczty gildii). Czatu cudzej gildii moderator nie widzi.
- Rolę `admin` nadaje `tools/grant-admin.mjs`. Rolę `gm` nadaje `tools/grant-gm.mjs LOGIN`, odbiera z `--off` (uruchamiane tak jak narzędzie wyżej). **Uwaga:** GM to nie tylko moderator, może też rozdawać przedmioty, zmieniać statystyki i wysyłać pocztę.

## Historia walk
- Sprzątacz co minutę usuwa do 500 walk, które skończyły się ponad **30 dni** temu. Zostają walki trwające, z nieodebranym łupem (w każdym wieku) i ostatnia walka każdej postaci.
- Inny okres: `DBO_BATTLE_RETENTION_DAYS=N` w `.env` (liczba całkowita od 1 do 36500). Wyłączenie: `off` (także `0`, `false`, dowolna wielkość liter). Błędna wartość też nic nie kasuje i zostawia ostrzeżenie w logu.
- Po zmianie: `docker compose -f compose.online.yaml up -d` (lokalnie `docker compose --profile staging up -d`). W `logs engine` sprawdź linię `Battle history cleanup: ...`.
- Kasowanie jest nieodwracalne (poza kopiami) i usuwa jedyny zapis sumy złota zdobytego w danej walce (`state.earnedGold`).
- Walki zakończone przed aktualizacją nie mają daty końca, więc 30 dni liczy się im od ostatniej zmiany (np. odbioru łupu).

### Aktualizacja do migracji 224 (przy zatrzymanej grze)
Migracja przepisuje tabelę walk i blokuje ją na ten czas, więc działająca gra dostawałaby błędy. Lokalnie zamiast `-f compose.online.yaml` użyj `--profile staging`.
1. Zatrzymaj grę (baza działa dalej): `docker compose -f compose.online.yaml stop engine`.
2. Zrób kopię: `docker compose -f compose.online.yaml exec -T postgres pg_dump -U dboidle -d dboidle -Fc -f /tmp/przed-224.dump`, potem `docker compose -f compose.online.yaml cp postgres:/tmp/przed-224.dump .`.
3. Jeśli nie chcesz jeszcze niczego kasować, wpisz w `.env` `DBO_BATTLE_RETENTION_DAYS=off`.
4. `docker compose -f compose.online.yaml up -d --build --wait`: migracja wykona się przed startem gry. Zaległe walki znikają potem partiami.

## Historia dzienna i kowalska ([L26], [L27])
Sprzątacz co minutę usuwa do 500 wierszy z każdej z tych tabel. Kasowanie jest nieodwracalne (poza kopiami), okresów nie ustawia się w `.env`, więc **przed aktualizacją zrób kopię bazy**.
- Po **30 dniach**: zadania łowcy głów (`character_hunter_quests`) i dni codziennych zadań, z których nic nie odebrano (`character_daily_activities`). Seria, punkty i dni z odebraną nagrodą zostają.
- Po **90 dniach**: próby ulepszania (`upgrade_attempts`), rozstrzygnięte próby kowalstwa (`craft_attempts`) i przyznane doświadczenie kowalskie (`smith_experience_awards`). Rzecz czekająca na odbiór zostaje bez limitu. Księga portfela zostaje.
- Próby sprzed migracji 244 nie mają daty, więc ich 90 dni liczy się od aktualizacji. Dni i zadania łowcy starsze niż 30 dni znikają od pierwszej minuty po starcie.
- Migracje 243 i 244 zakładają indeksy i blokują te tabele przed zapisem: uruchom je przy zatrzymanej grze (`stop engine`, potem `up -d --build --wait`).
- Migracje 246 i 247 (indeksy poczty i dziennika administracji) wstrzymują zapisy do `character_mail` i `admin_audit` do końca całej migracji; przy milionie listów sama budowa trwała ok. 0,3 s. Najprościej uruchomić je też przy zatrzymanej grze.

## Kopie
Przeniesienie gry na inny host krok po kroku: [creator-panel.md](creator-panel.md#kopia-i-przeniesienie-na-inny-hosting). Na Windows nie przekierowuj dumpa znakiem `>` w PowerShell.
**Automatycznie:** usługa `backup` (lokalnie i online) zapisuje całą bazę raz na dobę do `engine-v3/backups/dboidle-RRRRMMDD-GGMMSSZ.dump` (czas UTC) i trzyma 14 dni. Inny folder ustawisz w `.env` przez `DBO_BACKUP_DIR`. Lokalnie kopie powstają tylko, gdy kontenery działają.

Stan sprawdzisz poleceniem `docker compose -f compose.online.yaml ps backup` (lokalnie `docker compose --profile staging ps backup`): `unhealthy` oznacza brak kopii od dwóch dób. Przyczynę pokaże `logs backup` zamiast `ps backup`.

**Poza serwer (nadal ręcznie):** kopia na tym samym dysku nie chroni przed utratą serwera. Pobieraj pliki na swój komputer, np. `scp root@serwer:/ścieżka/engine-v3/backups/*.dump .` (na serwerze są czytelne tylko dla roota). Pliki zawierają dane kont: trzymaj je zaszyfrowane, bez udostępniania.

**Odtwarzanie:** kroki jak przy [przenoszeniu na inny host](creator-panel.md#kopia-i-przeniesienie-na-inny-hosting), z wybranym plikiem z `backups`. Najpierw sprawdź kopię w oddzielnej bazie, nigdy od razu na żywej produkcji. Nie przechowuj haseł, dumpów ani .env w Git.
## Ograniczenia
Nie wykonano porównania całego UI ze starym silnikiem. Ten tryb nie zawiera jeszcze synchronicznych pojedynków PvP w czasie rzeczywistym. Nie wystawiaj publicznie przed weryfikacją uprawnień, kopii i map.

## Test obciążenia
Po migracji, która zmienia opublikowaną treść w miejscu (jak 169 z wyłączonym triggerem), uruchom silnik od nowa: treść opublikowanych i archiwalnych rewizji trzyma w pamięci procesu (`src/content/content-cache.mjs`).

Skrypt `tools/load-test.mjs` zakłada wirtualnych graczy, więc **uruchamiaj go tylko na lokalnej kopii** (adres inny niż localhost jest odrzucany). Wynik z 2026-12-09 na silniku z 2 CPU: do 50 graczy p95 poniżej 0,25 s, 100 graczy ok. 0,5 s, 200 graczy 2–3 s; silnik Node ma jeden wątek.
1. Kopia: `docker compose -p lt -f compose.online.yaml -f lt.override.yaml up -d --wait postgres`, gdzie `lt.override.yaml` dodaje silnikowi `ports: ["127.0.0.1:3010:3000"]` i limity `cpus`. Odtwórz do niej kopię bazy (`pg_restore`), potem `up -d --build --wait engine`. Potrzebne zmienne `POSTGRES_PASSWORD` i `DBO_PUBLIC_HOST=localhost`.
2. Test: `node tools/load-test.mjs 25,50,100,200 45` (opcjonalnie `DBO_LOAD_CONTAINERS="lt-engine-1 lt-postgres-1"` pokaże zużycie).
   Walki: `DBO_LOAD_FIGHT=forest:mob:0 DBO_LOAD_DB=lt-postgres-1 node tools/load-test.mjs 50,100,200,300 60` (poziomy to liczba walczących). Walczący po rozliczeniu dociąga profil, ekwipunek, statystyki i misje według planu klienta (wiersz `po-walce`). Co piąty zachowuje się jak zamknięta gra (bez żadnych zapytań), więc jego walkę liczy worker (`DBO_LOAD_IDLE`, domyślnie 0.2); wiersz `worker:` pokazuje liczbę jego rozliczeń w oknie i największą zaległość. Porzucone walki worker liczy co 5 minut, więc żeby je objąć, okno pomiaru musi być dłuższe (np. 330 s). Skrypt przez `DBO_LOAD_DB` ustawia swoje postacie przy mobach i daje im statystyki, z którymi zabijają co kilka sekund; `DBO_LOAD_WARMUP` to sekundy rozgrzewki przed pomiarem (domyślnie 30).
3. Sprzątanie: `docker compose -p lt -f compose.online.yaml down -v --rmi local`.

## Dodawanie własnej grafiki
W Content Studio i kreatorze map można wczytać PNG bez dostępu do Git. Serwer sprawdza rolę admin, dekoduje i ponownie zapisuje obraz bez metadanych, deduplikuje po SHA-256. Limit wejścia 4 MiB, 4096 px na bok, 8 mln pikseli, limit biblioteki 1 GiB; dane znajdują się w bazie i kopii pg_dump. Grafiki mają niezmienną ścieżkę `assets/custom/<sha256>.png`; nie usuwaj ręcznie rekordów używanych przez historyczne rewizje. Pliki są publicznie odczytywalne pod ich adresami, dlatego przesyłaj wyłącznie grafiki gry, nie dokumenty prywatne. Mapa kafelkowa i nakładka PNG są renderowane przez ten sam renderer w grze i kreatorze; istniejące grafiki pozostają bez zmian.

## Przygotowanie świata i test wdrożenia
W kontenerze staging możesz nadać uprawnienia poleceniem `docker compose --profile staging exec engine node tools/grant-admin.mjs LOGIN`. `docker compose --profile staging exec engine node tools/prepare-world.mjs review` sprawdza istniejący świat lub początkowy pakiet, bez zmian w bazie. `... node tools/prepare-world.mjs prepare LOGIN` przygotowuje pierwszy kandydat z całego repozytorium, ale nie nadpisuje istniejących szkiców i nie zatwierdza geometrii. Otwórz raport w kreatorze map i zatwierdź sprawdzone mapy jako admin. CI uruchamia rzeczywisty proces online w oddzielnej bazie z oryginalnym pakietem świata, sprawdza gotowość, logowanie, dwa konta, ruch i uprawnienia; wypisuje także mapy, których geometria nie przeszła przeglądu. Jest to test lokalny, nie dowód dostępności domeny/TLS na rzeczywistym hoście.

## Sprawdzenie odzyskiwania danych
Pierwsze przygotowanie świata zapisuje szkic i kandydata w jednej transakcji. Konflikt publikacji wycofuje oba zapisy, a ponowienie po udanym przygotowaniu nie nadpisuje świata. Polecenie nie nadaje uprawnień i nie zatwierdza geometrii.
 
W CI kopia rzeczywistej bazy testu online jest tworzona przez `pg_dump -Fc` i odtwarzana do odrębnej, świeżej bazy przez `pg_restore --exit-on-error --single-transaction`. Test porównuje liczebność i skróty rekordów, w tym kont, sesji, ról, postaci, statystyk, portfeli, plecaków, pozycji, zadań, rewizji i grafik; sprawdza też logowanie i izolację postaci po odtworzeniu. Wyniki CI trzeba sprawdzić przed wdrożeniem.
 
Dla własnej kopii testuj wyłącznie na oddzielnym prywatnym serwerze lub odizolowanym klastrze PostgreSQL. Utwórz świeżą bazę o odrębnej nazwie, odtwórz do niej archiwum poleceniem `pg_restore --exit-on-error --single-transaction -d NAZWA_ODREBNEJ_BAZY dboidle.dump` i uruchom prywatną instancję na tej bazie. Nie używaj produkcyjnego adresu połączenia ani istniejącej bazy docelowej. Sprawdź gotowość, logowanie konta testowego, ekwipunek, pozycję, zadania oraz grafiki. Kopia przechowuje dane kont i sesji; nie wystawiaj odtworzonego środowiska publicznie, nie zapisuj kopii w Git. Przetestuj procedurę również po zmianach schematu.

## Zgodność wersji bazy
Migrator odmawia działania, jeśli baza zawiera wersję migracji nieznaną bieżącemu kodowi. Gotowość wymaga dokładnego zestawu migracji. Cofnięcie obrazu silnika po zmianie schematu nie jest bezpieczną procedurą rollbacku; użyj zgodnej wersji kodu lub zweryfikowanej kopii odtworzonej w osobnym środowisku. Workflow Engine v3 database checks można uruchomić ręcznie w GitHub Actions.
