# Warunki migracji i regresji

## Kopie
Gałąź backup/pre-engine-v2 zabezpiecza kod, nie dane graczy. Wyeksportować
postacie z właściwej przeglądarki zgodnie z server/IMPORT.md. Kopie przechowywać
prywatnie poza publicznym GitHubem; sprawdzić możliwość odtworzenia.

## Import
Dane legacy są niezaufane. Import do osobnej bazy testowej; nie przenosić
haseł, hashy, sesji ani lokalnych ról. Zakładać nowe konta serwerowe, a
powiązanie z testowymi postaciami zatwierdzać osobno. Import powinien mieć
tryb podglądu, walidację schematu, raport odrzuceń, stabilne mapowanie ID,
atomowość i odporność na ponowienie. Zweryfikować zawartość przed importem,
nie dopuścić do wprowadzenia arbitralnego złota/przedmiotów na produkcję.
Nie usuwać zapisów źródłowych.

## Kontrakt zgodności
Poniższe zasady są wymaganiami projektowymi, nie potwierdzonym stanem kodu.
- Krytyk: zwykły atak 120%, technika 200%; premia dodawana do mnożnika.
- Unik: [46c] zastąpił próg i dzielnik z migracji 008 tabelą przewagi procentowej (migracja 213);
  porównać z zatwierdzoną regułą i ustalić limit oraz zaokrąglenia.
- Redukcja pancerza: procent od całkowitego pancerza przeciwnika.
- Trening i rozwój duchowy: blokada podczas walki z mobami.
- Boss: maks. 3 udane zabójstwa dziennie, próby bez limitu.
- Ulepszanie jakości: niepowodzenie zużywa koszt, nie zmienia przedmiotu.
- Ulepszenie i wytwarzanie nie przemieszczają przedmiotu w ekwipunku
  wbrew dotychczasowemu zachowaniu.
- Epicka jakość zachowuje czerwone oznaczenie; grafika przedmiotu to osobna cecha.

Przed ekstrakcją każdego modułu: odczytać kod, spisać dokładne reguły,
zbudować fixture i porównać wyniki. Rozbieżności oznaczyć i uzgodnić;
nie zmieniać balansu w ramach refaktoryzacji.

## Podgląd migracji do Engine v3

Po zbudowaniu silnika (`npm run build`) uruchom lokalnie:

```sh
DATABASE_URL=... node tools/preview-legacy-import.mjs /prywatna/sciezka/DBOidle_Postacie_Testowe.json
```

Narzędzie tylko odczytuje opublikowany katalog PostgreSQL i analizuje eksport: podstawowe dane postaci, referencje wyposażenia, jakość, poziomy ulepszeń, waluty i układ plecaka. Raport nie zawiera nazw kont, postaci ani kwot. Pola wymagające dalszego mapowania są oznaczone jawnie. To nie jest importer; w szczególności nie zatwierdza prawdziwości lokalnych zapisów ani przeniesienia bonusów planów, postępów, gildii i poczty. Nie przesyłać prywatnych eksportów do repozytorium.

## Ograniczony import testowy

Po migracji osobnej lokalnej bazy `dboidle_import_lab`, utworzeniu nowego konta i zbudowaniu silnika:

```sh
DBO_IMPORT_CONFIRM=disposable DATABASE_URL=... node tools/import-legacy-test-account.mjs eksport.json stary_login nowe_uuid_konta
```

Import jest atomowy, zachowuje identyfikatory definicji, jakości, ulepszenia, obsługiwane pozycje plecaka i dokładne salda. Nie przenosi haseł, sesji, uprawnień ani definicji z eksportu. Powtórzenie identycznego importu nie duplikuje postaci. Konflikt, nierozpoznane pole lub nieobsługiwane postępy zatrzymują cały import; nie tracimy po cichu danych. Nie jest to pełna migracja produkcyjna. Postaci bez zapisanego stanu świata zaczynają w Lagunie.

Import testowy obsługuje również rangi umiejętności, doświadczenie kowalstwa, odblokowane techniki i zapisane układy walki. Weryfikuje budżet punktów umiejętności, wymagania drzewa i własność technik. Nieobsługiwane sesje oraz postępy fabularne nadal blokują import.

Rozwój duchowy: import zachowuje zakończony stan, rangi bonusów, punkty ułamkowe i archiwalną historię awansów. Aktywne lub nierozliczone sesje nauki wymagają rozliczenia przed eksportem. Historia importowana pozostaje w osobnej tabeli archiwalnej. Migracja 070 dodaje trwały zapis nowych awansów w tej samej transakcji co rozliczenie nauki. API właściciela postaci zwraca oba źródła, a panel wyświetla maksymalnie 15 najnowszych wpisów. Awansów sprzed migracji 070, których nie ma w archiwum, nie rekonstruujemy.

## Pozycja świata i przygotowanie PvE
Importer testowy przenosi zapisane ID mapy i dokładne współrzędne po sprawdzeniu kolizji w zaufanym katalogu serwera. Nie zatwierdza geometrii ani nie odblokowuje niedostępnych map. Brak pozycji w eksporcie oznacza dotychczasowy start w Lagunie; błędna pozycja lub nieznana mapa zatrzymuje import. Kierunek sprite'a nie jest obecnie zapisywany w V2. Flagi teleportacji GM i inne nieobsługiwane pola wymagają ręcznego przeglądu. Ustawienia PvE zachowują progi HP/KI, fasolki, odstępy oraz maksymalnie jedną odblokowaną technikę, zgodnie z możliwościami V2. Niezgodne ustawienia blokują import, zamiast być resetowane. Nadal wyłącznie baza dboidle_import_lab.

## Migracja pierwszych etapów fabuły
Obsługiwane zapisy: Opiekun Laguny (kukły, pas i podróż), Krillin, trening uczniów Mistrza wraz z obozem, Genialny Żółw na Górze Króla Lasu oraz pierwszy turniej. Import rekonstruuje indeks etapu, potwierdzenia odbioru i liczniki; nie wypłaca ponownie nagród ani nie tworzy fikcyjnych rekordów walk. Wymaga zgodnej sekwencji wymagań w katalogu i odblokowanej Fali Uderzeniowej po odpowiednim etapie. Inne misje, niezgodne liczniki i zmienione struktury pozostają do ręcznej weryfikacji. Wyłącznie import testowy.

Kolejne obsługiwane rozdziały: Genialny Żółw i Bulma w Dzikim Lesie, Wędrowiec na Górze Króla Lasu oraz Drwal w Centralnym Lesie. Import odczytuje również znane flagi odebranych nagród `character.questRewards` i rozdziela bazowe statystyki od bonusów fabularnych. Stała obrona +50 Wędrowca zostaje przeniesiona do tabeli bonusów, bez ponownego naliczenia nagrody. Niezgodne flagi i bonusy z nieobsługiwanych rozdziałów zatrzymują import. Flaga pierwszego dropu kamienia i dalsza fabuła nadal wymagają osobnego mapowania.

Obsługiwane są również Zaginiony Ojciec, Rybak, Wysoka Wieża (format zapisu v3), północna Pierwsza Podróż, polowanie leśniczego, Miasto pod Górami i Poszukiwacz Skarbów. Import zachowuje liczniki zwycięstw i wspinaczek oraz weryfikuje trwałe bonusy/karę HP. Starsze wersje zapisu wieży i stan pobrania kuli przed oddaniem wymagają ręcznego przeglądu. Eksport obejmuje klucze północnych misji.

## Atrybuty wyposażenia
Import testowy obsługuje stare wzmocnienie `~p`, dokładnie zapisane bonusy planów/czipów `~b` i dziedziczone statystyki po przekuciu `~r`. Zachowuje je w `inventory_items.attributes` dla plecaka oraz obu zestawów wyposażenia. Nie losuje ponownie bonusów. Wartości sprawdzane są według oryginalnych zakresów, maksymalnie czterech miejsc na bonusy oraz zgodności z przelicznikiem V2; nietypowe historyczne wartości wymagają przeglądu. Nie zmienia aktualnego balansu ani szans wzmocnień. Nie importuje nierozliczonego przedmiotu pozostawionego w oknie ulepszania.

## Liczniki pulpitu i bossów
Import zachowuje sławę (również ujemną), punkty walki, turnieje, smocze kule, medale i osiągnięcia. Historyczne zwycięstwa PvP/bossów przechowywane są osobno od autentycznych rekordów serwera i sumowane w profilu. Dzienne wykorzystanie limitu bossów z legacy jest doliczane przy starcie i rozliczaniu walki; nie tworzymy fikcyjnych walk ani nagród. Niejednoznaczne mapy bossów, niezgodne daty/strefy czasowe i nieobsługiwane tytuły zatrzymują import. Import wciąż wyłącznie w bazie testowej.

## Trening i przedmiot w oknie ulepszania
Import odtwarza pojedynczy trening atrybutu z oryginalnym czasem rozpoczęcia/zakończenia i utrwaloną nagrodą. Trening zakończony pozostaje do odbioru, a nie jest przyznawany automatycznie. Dwa nieodebrane treningi, sesje duchowe i aktywne walki wymagają rozliczenia przed importem. Przedmiot z okna ulepszania wraca do plecaka (pierwotna pozycja, a gdy zajęta – pierwsza wolna), zachowując jakość, ulepszenia i atrybuty. Wygasłe efekty zielonych/fioletowych fasolek nie blokują importu, aktywne wymagają zakończenia efektu, ponieważ V2 nie obsługuje jeszcze ich trwałego stanu między walkami. Aktywności dzienne oraz nierozliczone wytwarzanie nadal wymagają odrębnej implementacji.

## Migracja aktywności dziennych
Import przenosi postęp, maskę odebranych nagród, skumulowane punkty aktywności oraz saldo smoczych monet. Licznik bossów uzgadniany jest z historycznym limitem przez maksimum, nie sumę. Nie powstają dodatkowe nagrody ani punkty za dni już rozliczone. Niezgodne liczniki i niestandardowe zdobyte znaki wymagają weryfikacji. Strefa resetu V2 to Europe/Warsaw.

### Trwałe efekty Zen
Import zachowuje oryginalne znaczniki wygaśnięcia aktywnych zielonych i fioletowych fasolek, ograniczone do ich maksymalnego oryginalnego czasu działania. Wygasłe efekty są pomijane; nie przyznajemy nowych fasolek ani nie przedłużamy efektu przy imporcie. To zastępuje wcześniejszą blokadę aktywnych efektów.

## Zadania z kreatora (format rozszerzony)

Eksport w gałęzi engine-v3 zachowuje dynamiczne klucze zadań i pickupów jako osobne słowniki `dboidle_gm_quest_v1_` i `dboidle_gm_pickup_v1_` z identyfikatorem definicji jako kluczem. Starszy eksport nie zawiera tych danych; ponowny eksport z poprawionego klienta jest konieczny, jeżeli postać wykonywała zadania z kreatora.

Importer testowy rozpoznaje cztery istniejące zadania (kontynuacja Pierwszej Podróży, Wyzwanie Wojownika, zadanie materiałów/ulepszenia i turniej). Weryfikuje liczbę etapów i typy wymagań, zachowuje ukończone etapy, liczniki i nieodebrane zwycięstwo. Nie wypłaca nagród ponownie. Nieznane zadania, zmieniona sekwencja wymagań, przyjęcie wymagające pickupów oraz zapisy pickupów pozostają do ręcznej weryfikacji. Nie jest to migracja publiczna.

### Jednorazowy odbiór północnej Smoczej Kuli

Importer odtwarza potwierdzenie odbioru `north-pickup-ball` w tej samej transakcji co ekwipunek i zadania. Na etapie 3 wymaga zgodności flagi z faktycznym przedmiotem w plecaku; po zakończeniu etapu zapisuje potwierdzenie bez ponownego nadania przedmiotu. Definicja musi odpowiadać oryginalnemu pickupowi. Niezgodności i niestandardowe pickupy nadal wymagają przeglądu.

### Potwierdzenia odbioru przedmiotów kreatora

Import testowy obsługuje również zapisane potwierdzenia `dboidle_gm_pickup_v1_` dla identyfikatorów istniejących w zaufanej opublikowanej definicji V2. Sprawdza typ flagi, przedmiot w katalogu i zgodność warunku z postępem zadania. Nie przyznaje przedmiotów na podstawie potwierdzeń — ekwipunek importowany jest osobno. Przyjęty etap znanego zadania wymagający podniesienia przedmiotu zachowuje stan rozpoczęcia. Nieznane identyfikatory, niespójny etap lub zmienione definicje wymagają ręcznego przeglądu. Sama zgodność ID nie dowodzi identyczności historycznej definicji; import pozostaje ograniczony do bazy testowej.

### Wytworzony przedmiot oczekujący na odbiór

Pusty zapis wyniku kowalstwa nie wymaga migracji. Udana próba zapisana jako `id~0~q0` jest przenoszona do oczekującej operacji V2, jeżeli aktualny zaufany katalog zawiera zgodny przedmiot i recepturę dla rasy. Gracz nadal może odebrać lub usunąć wynik. Nie losujemy jakości ani wyniku ponownie, nie pobieramy materiałów i złota, nie dodajemy doświadczenia kowalstwa. Oryginalny identyfikator receptury oraz XP tej jednej próby nie były zapisywane, dlatego potwierdzenie jest oznaczone `legacy-import` i nie tworzy fikcyjnej historii wydatków. Nieznane wyniki blokują import testowy.


## Przenoszenie wybranej postaci do bazy roboczej V2

W przykładzie `export.json` to prywatny plik wyeksportowany z dotychczasowej gry, a ostatni parametr to UUID istniejącego konta w V2. Do konta docelowego można przypisać wyłącznie konkretne konto z eksportu. Ustaw `DATABASE_URL` na bazę roboczą V2 z aktualnymi migracjami i zatwierdzonym światem. Uruchom w katalogu `engine-v3` po zbudowaniu silnika.

```sh
node tools/preview-legacy-import.mjs export.json
node tools/import-legacy-account.mjs export.json stary_login uuid_konta_v2
node tools/import-legacy-account.mjs --apply export.json stary_login uuid_konta_v2
```

Pierwsze polecenie zwraca wykaz nierozpoznanych pól lub referencji. Drugie wykonuje pełną próbę importu i wycofuje transakcję. Trzecie zapisuje cały wybrany zestaw postaci w jednej transakcji. Powtórzenie identycznego importu korzysta z zapisanych potwierdzeń, a konflikt przerywa operację. Operację poprzedź kopią bazy i weryfikacją własności eksportu.

Zachowywany jest ostatni zapis wykorzystania wejścia do Wysokiej Wieży i skrzynia oczekująca na odbiór. Import nie tworzy wygranych walk na podstawie samej skrzyni. Instancje postaci wszystkich pięciu ras można przenieść ze starszych zapisów. Nowe postacie można tworzyć zgodnie z opublikowaną dostępnością ras.

Import przenosi także dzienne wykorzystanie walk i odświeżeń areny. Wylosowani przeciwnicy oraz ich blokady są powiązani po przeniesieniu odpowiednich postaci do V2. Zakończona walka ze starego zapisu zachowuje oczekujący łup oraz rozlicza złoto i jeszcze nieprzyznane doświadczenie. Przed eksportem zakończ aktywną walkę w starej grze.
