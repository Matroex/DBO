# DBOidle Engine v3

Status: działający backend z trybem lokalnym oraz przygotowaną konfiguracją online. Nie oznacza to zatwierdzenia publicznego wdrożenia ani pełnej zgodności z legacy. Aktualne warunki uruchomienia: [wdrożenie online](docs/online.md).
Punkt odniesienia: 19f44c3bd615fe5a22bac68591cf30d616d462ee.
Gałąź główna: main. Poprzednie prace i gałąź zabezpieczająca backup/pre-engine-v2 są w archiwalnym repozytorium Matroex/DBO.
Ze starej gry zostały tylko js/, assets/ i data/ (źródło danych i wzorzec dla testów); reszta jest w gałęzi main repozytorium Matroex/DBO.

## Uruchomienie audytu
W głównym katalogu repozytorium, z Node.js 22 lub nowszym:
```sh
node engine-v3/tools/audit-storage.mjs
node --test engine-v3/tools/audit-storage.test.mjs
```
Raport wykrywa literalne klucze dboidle w źródłach JS i porównuje
kandydatów z listą server/save-prefixes.json. Jest heurystyczny:
nie rozpoznaje wszystkich kluczy dynamicznych ani ich semantyki, a brak na liście
nie dowodzi utraty danych. Nie odczytuje danych graczy, haseł ani sesji.

## Kolejność prac
1. Zidentyfikować aktywne pliki, wszystkie formaty zapisu oraz istniejące wzory.
2. Ustalić zachowanie referencyjne i testy regresji, w tym znane niezgodności.
3. Zatwierdzić model danych, migracje oraz kontrakt API.
4. Zaimplementować modułowy backend i pierwszy pionowy przepływ: konto → postać → zapis.
5. Przenieść mechaniki etapami, porównując wyniki ze starym silnikiem.
6. Dopiero potem włączyć synchronizację, handel i PvP online.
7. Przeprowadzić testy odzyskiwania kopii, obciążenia i bezpieczeństwa przed publikacją.

Dokumenty: [audyt](docs/baseline.md), [architektura](docs/architecture.md),
[warunki migracji](docs/migration.md). Żadna zmiana w zachowaniu produkcji
nie jest częścią tego commitu.
## Panel kowalstwa Engine v3

Po uruchomieniu serwera Engine v3 otwórz `http://127.0.0.1:3000/smith` i zaloguj się kontem Engine v3. Panel korzysta z postaci, portfela i plecaka zapisanych w PostgreSQL. Do próby potrzebne są odblokowane Podstawowe kowalstwo (`kowalstwo`) i definicje przedmiotów w opublikowanej wersji katalogu.

Panel pobiera warunki próby z serwera i odświeża plecak po jej rozstrzygnięciu. Gdy warunki się zmienią, serwer wymaga akceptacji nowego kosztu. W razie utraty odpowiedzi przycisk sprawdzenia wyniku ponawia tę samą operację.

## Lokalny warsztat DBO

W katalogu `engine-v3` wpisz własne hasło PostgreSQL jako `POSTGRES_PASSWORD` w pliku `.env`, a następnie uruchom Docker Compose. Te same polecenia działają w PowerShell.

```sh
docker compose --profile staging up -d --build --wait
```

Compose uruchamia PostgreSQL, wykonuje migracje i czeka na gotowość gry. Otwórz [DBOidle](http://127.0.0.1:3000/play) i zarejestruj konto. Aby nadać istniejącemu kontu dostęp do edytorów, użyj jego loginu w poleceniu:

```sh
docker compose --profile staging exec engine node tools/grant-admin.mjs TWOJ_LOGIN
```

[Content Studio](http://127.0.0.1:3000/content-studio) edytuje statystyki, zadania, przeciwników i łup. [Kreator map](http://127.0.0.1:3000/world-editor-lab) pozwala zapisywać szkice, sprawdzać je, publikować i zatwierdzać geometrię. Istniejący świat zachowuje ostatnią zatwierdzoną wersję podczas edycji.

[Przenoszenie starszych postaci](docs/migration.md#przenoszenie-wybranej-postaci-do-bazy-roboczej-v2) opisuje próbę migracji i zapis do bazy roboczej. Zasady [Wyzwania Wysokiej Wieży](docs/high-tower.md) obejmują tryb ręczny i automatyczny.

## Lokalna integracja świata (bez laboratorium)

W katalogu `engine-v3`, po migracji osobnej bazy testowej oraz `npm run build`, uruchom `DBO_WORLD_RUNTIME=staging npm start` z ustawionym `DATABASE_URL` i adresem nasłuchu 127.0.0.1. Wymaga pełnej kopii repozytorium (katalog `data`). Udostępnia API świata i fabuły, ale nie panele laboratoryjne ani publikację administracyjną. Mapy bez zweryfikowanej geometrii pozostają niedostępne. Nie jest to tryb produkcyjny ani pełna integracja interfejsu legacy.

## Wejście do gry i diagnostyka integracji

Po uruchomieniu lokalnego serwera otwórz `http://127.0.0.1:3000/` (przekierowanie do `/play`).
Baza wiedzy w menu gracza korzysta z bieżącej opublikowanej wersji katalogu: przedmioty, rasy, techniki, moby i bossowie.
Nie pokazuje szkiców, przedmiotów questowych ani przeciwników fabularnych.

`GET /api/v1/runtime` zwraca tryb uruchomienia, gotowość migracji oraz dostępność podłączonych modułów. `enabled` oznacza podłączony handler i gotową bazę, a nie potwierdzenie pełnej zgodności mechanik ani geometrii każdej mapy. Nie zastępuje testów rozgrywki. Tryb laboratoryjny nadal jest ograniczony do prywatnego środowiska.

## Audyt szkicu świata
W World Editor zapisz szkic i użyj **Sprawdź szkic przed publikacją**. Raport pokazuje błędy geometrii, zapisane pozycje postaci (tylko liczby), powiązania misji, pickupów, przeciwników i portali z opublikowanym katalogiem. Publikacja testowa odmawia usunięcia zajętej mapy lub zablokowania zapisanej pozycji i może wymagać ponowienia podczas równoczesnego ruchu. Pozostałe problemy katalogu raportuje do przeglądu; nadal wymagane jest osobne zatwierdzenie geometrii.

Ruch, portale, teleporty fabularne i rozpoczynanie walk blokują publikację map na czas odczytu geometrii oraz rozliczenia transakcji. Równoległa publikacja zwraca konflikt `world_publication_busy` zamiast wykonywać operację na nieaktualnym świecie. Blokady nie serializują zwykłych operacji różnych graczy.

Publikacja świata chroni również stały punkt startu nowych postaci w Lagunie oraz mapy i punkty teleportacji wymagane przez nierozliczone etapy misji przypiętych do poprzednich wersji zawartości. Usunięcie ukończonego etapu samo w sobie nie blokuje publikacji. Konflikty wymagają poprawienia szkicu; serwer nie przenosi postaci ani nie resetuje postępów automatycznie.

### Aktywności dzienne
Serwer zapisuje dzienne liczniki mobów, bossów i zadań według strefy Europe/Warsaw; rozliczenie walki używa czasu zdarzenia. Odbiór nagrody jest transakcyjny i odporny na powtórzenia: Fragment Symbolu i jedna smocza moneta za każdą z trzech aktywności, jeden punkt postępu za komplet. Stare daty nie pozwalają odebrać nagrody po resecie. Panel dostępny w Aktywności → Aktywności dzienne. Sklep i pozostałe szczególne momenty zaliczania starych rozdziałów wymagają jeszcze weryfikacji.

### Przedmioty użytkowe i sklep
Sklep aktywności pozwala kupić torebkę Senzu za 1 smoczą monetę bez limitu. Ekwipunek obsługuje otwieranie upominku, torebki i skrzyni Leśnego Wojownika. Operacje zapisują transakcyjne potwierdzenia UUID, nie powtarzają nagród przy ponowieniu żądania; nieudana operacja cofa zużycie przedmiotu i waluty. Zwykłe stosy są łączone, George zastępuje pojedynczą skrzynię w jej slocie. Pozostałe skrzynie i aktywne efekty wymagają dalszego portowania, a stałe zawartości nie są jeszcze edytowalne przez Studio.

### Efekty Zen między walkami
Zielona fasolka działa przez 10 minut według domyślnych reguł i daje +100% szybkości ataku; automatyczne zużycie zapisuje wygaśnięcie w tej samej transakcji co walka. Następna walka odczytuje pozostały czas. Fioletowa daje +50% szybkości ruchu przez godzinę, sprawdzane przez serwer. Oba efekty można aktywować z plecaka poza walką; ręczne używanie podczas aktywnej walki pozostaje zablokowane do wdrożenia bezpiecznej synchronizacji czasu walki. Czerwone/niebieskie nadal działają automatycznie w PvE. Nie zmienia to reguł automatycznego użycia.

### Ręczne fasolki podczas PvE
Panel walki obsługuje cztery kolory. Polecenie serwera rozlicza zaległe zdarzenia przed aktywacją; jeżeli limit partii nie wystarczy, nie zużywa fasolki i zwraca informację o konieczności ponowienia. Czerwona/niebieska wymagają brakującego HP/KI. Zielona odnawia czas efektu, fioletowa zachowuje czas ruchu. Potwierdzenie UUID zapobiega powielaniu operacji nawet po zakończeniu walki. Ręczne użycie poza panelem podczas walki pozostaje zablokowane; klient nie podaje wartości leczenia ani czasu efektu.

### Edytowalne skrzynie i sklep
Content Studio → Parametry → Skrzynie i Sklep Smoczych Monet: reguła `combat_rules/usable_items` zawiera mapę `containers` (gwarantowane nagrody z ilościami) oraz `shop` (dostępność i cena torebki Senzu). Można skonfigurować kolejne przedmioty użytkowe, w tym istniejące skrzynki turniejowe, bez ustalania ich nagród w kodzie. Walidacja odrzuca błędne źródła, brakujące nagrody, duplikaty i cykle. Rozgrywka korzysta wyłącznie z opublikowanej rewizji; cena sklepu i opis zawartości pochodzą z serwera, a zmieniona cena wymaga ponownego odświeżenia oferty. Stare rewizje bez reguły zachowują domyślne wartości. Edycja jest formularzem JSON, nie wizualnym edytorem pozycji.

### Edytowalne aktywności dzienne
Content Studio → Parametry → Aktywności dzienne i nagrody: edycja trzech stabilnych identyfikatorów, nazw, wymagań, nagród w monetach i przedmiotach, punktów za komplet i wyświetlanego celu. Dzień ma wspólny przypięty zestaw reguł i rewizję katalogu; zmiana publikacji nie zmienia wcześniejszej obietnicy. Audyt publikacji uwzględnia nagrody aktualnego dnia i ich jakość. Importowane zapisy zachowują oryginalne wymagania legacy. Reset nadal Europe/Warsaw. Na razie trzy zadania (maska 3-bitowa), formularz JSON.

### Edytowalne ulepszanie technik
Content Studio → Techniki specjalne → Ulepszanie techniki: osobne pola dla każdej rangi (2–5), kosztu złota, bazowej statystyki KI i poziomu/odrodzenia. Zachowano istniejące koszty Fali Uderzeniowej. Własne techniki mogą uzyskać kolejne rangi; brak konfiguracji oznacza brak ulepszeń (dla starszej Fali zachowano domyślne wartości). Rangi 4 i 5 nadal wymagają niezaimplementowanych odrodzeń G/B. Żądanie ulepszenia zawiera oczekiwaną rewizję i rangę; zmiana publikacji wymaga odświeżenia oferty. Statystyki dziesiętne PostgreSQL są porównywane bez utraty precyzji. Konfiguracja nie zmienia wzoru obrażeń technik ani istniejących rang postaci.

### Konfiguracja areny i turniejów
Content Studio → Parametry → Arena i turnieje (`combat_rules/competitive_rules`). Arena: dzienny limit walk i losowań, czas blokady przeciwnika, przedziały i transfer sławy. Zmiany areny obowiązują po publikacji bez resetowania liczników. Turniej: wpisowe, nagroda w złocie i monetach, ID skrzyni dla każdej z trzech kategorii. Każdy rozpoczęty turniej zachowuje przypiętą rewizję, a zapis wymaga zgodności oferty. Audyt sprawdza również skrzynie obiecane w nierozliczonych turniejach. Zasady domyślne pozostają identyczne; godziny 15–18, trzy przedziały poziomów, 32 miejsca i liczba losowanych przeciwników pozostają stałe. Formularz JSON; ekonomia gildii nie została zmieniona.

### Edytowalna ekonomia gildii
Content Studio → Parametry → Gildie i ekonomia planety. Koszty założenia gildii, planety i poszczególnych budynków, ograniczenia kolejnych ulepszeń, bazowa pojemność i bonusy budynków na poziom są edytowalne. Zmniejszenie limitu nie cofa już kupionych poziomów ani członkostwa. Oferty zakupów wymagają zgodnej ceny, a sesje duchowe i kalkulacje walk korzystają z przypiętej rewizji. Progi bonusów samego poziomu gildii (1–50) oraz wojny nie zostały zmienione. Formularz JSON.

### Bonusy poziomu gildii i gospodarka rynku
Reguła gildii zawiera `levelBonuses`: progi i stawki płaskich i procentowych bonusów oraz premię poziomu mobów na 50. Rynek posiada odrębne `combat_rules/market_rules` (prowizja w punktach bazowych, limity ceny i ilości). Prowizja zapisuje się przy wystawieniu, istniejące oferty zachowują 10%; klient potwierdza aktualną prowizję przed wystawieniem. Limity można zmniejszyć do granic dotychczasowego schematu, bez anulowania otwartych ofert. Formularz JSON.

### Bezpieczna aktywacja map
Publikacja szkicu zapisuje kandydata, ale rozgrywka nadal używa najbliższej zatwierdzonej publikacji w jego historii (lub początkowego zaufanego pakietu). Dopiero zatwierdzenie geometrii przez administratora aktywuje nowy świat. Aktywacja ponownie blokuje zapisy pozycji i postępu zadań na czas kontroli, nie wyłącza zajętych map, mapy startowej, map wymaganych przez aktywne zadania ani wcześniej zatwierdzonych map. Konflikt wymaga poprawy kandydata lub ponowienia; wycofanie działającej mapy wymaga osobnej procedury. Content Studio ocenia powiązania z aktywnym światem, a nie nieopublikowanym szkicem. Geometria strukturalna nie dowodzi pełnej osiągalności wszystkich miejsc, dlatego ręczna weryfikacja map pozostaje wymagana. Nadal tryb staging, nie produkcja.

### Automatyczna kontrola przechodniości
Przegląd szkicu i publikacji map zawiera dodatkowy raport siatki 32 px. Każda krawędź sprawdzana jest przez serwerowy walidator ruchu (prostokąty, koła, wielokąty, taras). Raport sprawdza drogi od miejsc wejścia do portali, expowisk, bossów, pickupów i markerów zadań, także aktywnych z przypiętych rewizji. Graf skierowany wykorzystuje rzeczywiste pozycje wejścia i komponenty przechodniości. Ostrzeżenia nie blokują automatycznie publikacji: próbkowanie może pominąć wąskie przejścia, a graf portalowy nie uwzględnia wymagań poziomu, postępu fabuły ani teleportów questowych. Aktualne polecenia questowe wymagają mapy, nie bliskości markera; raport markerów pozostaje informacyjny. Analiza jest ograniczona budżetem testów kolizji i nie jest wykonywana pod blokadą aktywacji świata. Nie stanowi pełnego dowodu ukończalności fabuły.

### Analiza logiczna fabuły
Raport kreatora map oraz audyt Content Studio symulują od startowej Laguny dostęp do map przez skierowane portale (w tym wymagania ukończenia zadania i konkretnego etapu), rozpoczęcie misji, zależności między misjami, zwycięstwa fabularne przed odbiorem etapu i teleporty do punktów startowych. Wyniki to ostrzeżenia, a nie automatyczna blokada publikacji. Symulacja zakłada możliwość spełnienia wymagań walki, poziomu, przedmiotów i ulepszeń, nie modeluje jednoczesnego położenia, drogi powrotnej, zasobów, zapisów konkretnych postaci ani kolizji. Wykrywa logiczne blokady nawet wtedy, gdy wszystkie mapy istnieją; nie dowodzi, że wszystkie zadania da się ukończyć w rzeczywistej grze. Praca raportu ma limit iteracji i operacji. Content Studio obejmuje portal i spawn w danych mapy użytych do odcisku rewizji.

### Test pełnej ścieżki startowej
CI tworzy oddzielną bazę `dboidle_journey_lab`. Test HTTP przechodzi rejestrację, logowanie, stworzenie postaci, zatwierdzenie rzeczywistej geometrii Laguny, ruch do expowiska, rozliczenie walki i łupu, pierwszą misję, otwarcie upominku, wymianę pasa oraz teleport na wyspę. Nie wpisuje ręcznie statystyk, nagród, liczników ani pozycji gracza. Jedyny skrót czasowy to przesunięcie zegarów nowej walki w izolowanej bazie, co uruchamia prawdziwe rozliczenie offline. Przed zatwierdzeniem wyspy teleport musi odmówić i wycofać etap; druga publikacja używa jawnie syntetycznej geometrii wyspy tylko do testu działania mechanizmu, nie zatwierdza oryginalnego rastra gry. Dopasowanie nazw mobów w wymaganiach i audycie ignoruje wielkość liter i różnice normalizacji Unicode (np. Kukła treningowa / Kukła Treningowa); nadal wymaga tej samej mapy i wariantu. Test nie dowodzi ukończalności dalszej fabuły ani produkcyjnej gotowości geometrii wyspy.

### Geometria wyspy z oryginalnej grafiki
Runtime ładuje `assets/wyspa-genialnego-zolwia.png` i dekoduje PNG przez `pngjs`. Deterministycznie uśrednia powierzchnię pikseli do 15×15 i stosuje oryginalny warunek wody oraz margines 9 px, scalając sąsiednie prostokąty. Jest to kandydat geometrii, nie automatyczna aprobata: filtr uśredniający nie gwarantuje identyczności z filtrem canvas starej przeglądarki. Brak pliku pozostawia geometrię wyspy niedostępną, błędny PNG jest odrzucany. Test ścieżki startowej używa rzeczywistego PNG po pierwszej odmowie teleportu, a nie syntetycznej wyspy; poprawiono odczyt postępu (`/quests` zwraca surowe rekordy, `/quests/catalog` widok etapu). Wcześniejszy opis syntetycznego rastra został zastąpiony przez ten tryb. Istniejące zapisane szkice nie są nadpisywane automatycznie. Ręczna kontrola zgodności z grafiką i zatwierdzenie w kreatorze nadal wymagane.

### Kolejne etapy ścieżki fabularnej
Punkt wejścia na Stadion 1 był zablokowany przez oryginalną granicę areny (y=224); nowy kandydat ustawia go 16 px wyżej (y=208), bez zmiany obszaru kolizji. Istniejące szkice nie są automatycznie zmieniane. Test ścieżki gracza obejmuje trening z uczniami, zdobycie poziomu 5 przez walkę, nagrodę +20 do statystyk, teleport do Dzikiego Lasu i wymianę siedmiu kul u Bulmy. Testowy plan ruchu wyszukuje rzeczywiście dozwolone odcinki i wykonuje je przez API. Nie uzupełnia poziomu ani przedmiotów przez SQL. Diagnostyka `node tools/audit-world-maps.mjs` uwzględnia też raster wyspy. Testy pozostają w osobnej bazie; żadna mapa nie jest publikowana w produkcji.

### Dalsza ścieżka fabularna: Dziki Las
Test integracyjny kontynuuje rozgrywkę po Bulmie: blokada nauki przed oddaniem Kamienia Żółwia, faktyczne losowanie łupu z mobów, odblokowanie rozwoju duchowego, nauka przez jedną minutę (przesunięcie zegara w bazie testowej), blokada walk podczas nauki, 30 zaliczonych zwierząt, wymiana zdobytego kija na +4, zdobycie poziomu 10 i teleport na Górę Króla Lasu. Losowania w tej części testu używają deterministycznego generatora wyłącznie w procesie testowym; produkcyjne prawdopodobieństwa nie są zmieniane. Test potwierdza także oryginalną granicę stadionu i nowy punkt wejścia. Kolejne etapy góry i turnieju wymagają oddzielnego rozwinięcia.

### Dalsza ścieżka fabularna: góra i stadion
Rozszerzony scenariusz integracyjny przechodzi autentyczne treningi statystyk, wymagania Wędrowca, poziomy 20 i 25 zdobyte przez walkę, +50 KI, odblokowanie Fali Uderzeniowej i zapis jej w układzie walki. Następnie sprawdza trzy walki fabularne, jednokrotny odbiór nagrody, zużycie Pasa Chwały i wejście do Lasu Centralnego. Czas treningu i walki jest przyspieszany wyłącznie w osobnej bazie testowej; statystyki, poziomy, przedmioty i zwycięstwa są wyliczane przez silnik. Limit czasu testu zwiększono z uwagi na rzeczywisty koszt naliczania XP. Nie zmieniono balansu ani produkcyjnych zasad.

### Dalsza ścieżka fabularna: Drwal i Wysoka Wieża
Rozszerzony test podróży sprawdza walkę Drwala, 5 Smoczych Monet, przejście przez portal (z rzeczywistym ruchem i sprawdzeniem zasięgu), walki ze Srebrnym i Niebieskim, nagrodę XP i części, fabularną porażkę z Kryminatorem oraz trzy sesje wspinaczki. Testowy planer wyszukuje dozwolone wejścia przez rzeczywistą funkcję fizyki, a serwer rozlicza je przez endpoint tick; stary identyfikator sesji, zbyt szybkie ticki i powtórne odebranie są sprawdzane. Przyspieszany jest wyłącznie zegar sesji w oddzielnej bazie testowej. Test obejmuje +50 statystyk, +10% szybkości ataku, następne +50 statystyk, fasolki i odzyskanie +50 HP po wcześniejszym -20 HP. Ostatni pojedynek z Kryminatorem (bramka poziomu 35) pozostaje do dalszej rozbudowy. Nie zmieniono balansu ani produkcyjnych reguł.

### Północna część lasu – brakujący punkt fabularny
Migracja 099 przenosi oryginalny `legacyPickup` z etapu 3 `north-journey` do edytowalnej definicji `north-pickup-ball` (720,784), zachowując wymóg oddania jednej kuli. Rozpoczęte wcześniej zadania zachowują przypięty punkt i nagrodę; wyłącznie dokładnie rozpoznany historyczny znacznik jest obsługiwany. Inne nieznane znaczniki nadal są odrzucane. Odbiór pozostaje jednokrotny, wymaga właściwej mapy, etapu i odległości. Test podróży rozszerzono o zdobycie poziomu 35, finał Kryminatora, przejście do północnego lasu, odebranie i oddanie kuli oraz odblokowanie wymogu 200 wojowników gór. Dalsza walka o córkę wodza nie jest jeszcze objęta pełnym scenariuszem.

### Północny las i Miasto pod Górami
Test podróży przygotowuje bohatera do końcowego pojedynku z Kryminatorem przez rzeczywiste treningi, a w razie porażki sprawdza brak zaliczenia i ponawia trening, bez modyfikowania przeciwnika. Kolejne scenariusze obejmują 200 wojowników gór, równoległe naliczanie polowania leśniczego, walki ze strażnikiem i dwiema formami Władcy Lasu, zwrot córki wodza, nagrody materiałowe, poziom 50 oraz teleport do miasta. Test obejmuje także pierwsze zlecenie Podróżnika i nagrodę 10 zeni oraz blokady dalszych zadań. Nie symuluje pełnego polowania 500 przeciwników ani całej dalszej fabuły. Wymagania i balans produkcyjny bez zmian.

### Baza Armii Czerwonej Wstęgi
Test podróży obejmuje zdobywanie poziomu 60, zakończenie rozdziału miasta, przejście przez rzeczywisty portal do bazy, walki z Generałem Żółtym, Czerwonym, Czarnym i jego maszyną, trzy kule jako nagrodę oraz przejście do Sektora Centralnego po poziomie 70. Testuje także zaliczanie silnych i super najemników do zadania Wojownika. Dla jawnie skonfigurowanych `killVariants` warianty z kanonicznej rodziny mobów mogą dopasować podstawową nazwę z rewizji walki; zadania bez konfiguracji pozostają przy dopasowaniu konkretnej nazwy. Audyt korzysta z tej samej reguły i sprawdza wszystkie wymagane warianty. Balans pozostaje niezmieniony. Pełne 1000 zabójstw Wojownika i dalsze misje nie są jeszcze objęte tym scenariuszem.

### Wspólny świat online
Gracze widzą inne aktywne postacie w promieniu 640 px, do 50 najbliższych, na podstawie pozycji zapisanej przez serwer. Heartbeat wysyłany co 1,5 s z widoku świata, wygasa po 15 s; wylogowanie unieważnia widoczność. Dane są współdzielone w PostgreSQL, bez potrzeby osobnego serwera WebSocket. Nie jest to synchroniczna walka PvP w czasie rzeczywistym. Tryb `online` wymaga zatwierdzonej Laguny i migracji; kreatory są dostępne na jawne życzenie administratora, bez stron laboratoryjnych. Szczegóły: docs/online.md.

### Zawartość bez aktualizacji repozytorium
Własne PNG przedmiotów, NPC i obiektów można dodawać w panelach GM; niezmienne zasoby są przechowywane w PostgreSQL. Widok świata renderuje kafelki, nakładki i animacje dekoracji przy użyciu wspólnego renderera. Geometria nadal wymaga publikacji i zatwierdzenia. Nie jest to dowód pełnej zgodności wszystkich ekranów legacy.
