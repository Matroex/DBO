# Niezmienniki Engine v3

Reguły, których nie wymusza żadna bramka. Kod spełnia je dziś; nowy kod ma je zachować.

## Serwer i sesja
- ID konta bierz z uwierzytelnionej sesji, nigdy z treści żądania, i sprawdź, że postać do niego należy.
- Nie przyjmuj od klienta modyfikatorów, wyników walk ani nagród; klient wysyła zamiar.
- Nie zapisuj tokenu sesji w `localStorage` (klient trzyma go w `sessionStorage`).
- Operacje ekonomiczne są atomowe, odporne na ponowienie i sprawdzają właściciela.
- Akcja GM sprawdza rolę w bazie, blokuje pojedynczy cel i w jednej transakcji zapisuje zmianę i wpis `admin_audit`.

## Dane i transakcje
- Duże salda i ilości (waluty, cząsteczki) licz w `BigInt` i przesyłaj jako tekst, nie jako JS `Number`.
- Snapshot gracza, od którego zależy zapis (walka, nagroda), czytaj w transakcji z blokadą wiersza postaci. Podglądy tylko do odczytu jej nie potrzebują. Wyjątek dzisiaj: walki drużynowe gildii (atak na planetę, boss w kwaterze) blokują tylko postać wywołującą.
- Przy trwającej walce świata (`active_world_battles`) blokuj najpierw postać, potem walkę. World boss grupowy i rozliczenie turnieju blokują najpierw swój wiersz, potem postacie; nie mieszaj tych kolejności w nowych ścieżkach.
- `childCode` przechowuj bez zmian i nie zgaduj jego znaczenia w grze.

## Zawartość i ekonomia
- Dzienne liczniki i resety liczą dobę w strefie `Europe/Warsaw`.
- O sprzedawalności łupu decyduje definicja przedmiotu w rewizji walki: `sellable:false` musi przetrwać kolejne rewizje, a przedmiotom bez ceny nie wymyślaj jej. Wyjątek: ustawienie sklepu z panelu ma przy sprzedaży z plecaka pierwszeństwo przed definicją (`salePrice`).
- Nowe definicje dostają stabilne identyfikatory, niezależne od nazwy i pozycji w tablicy. Istniejące wyjątki (kroki questów, miejsca w grupie przeciwników) adresują po indeksie.
- Trwająca walka lub trening używa rewizji reguł, z którą wystartowała. Wyjątek dzisiaj: grupowy World Boss liczy graczy z bieżącej publikacji w każdej rundzie (przypięte są boss i łup).
- Cofnięcie zawartości nie odwraca transakcji graczy.
- Kreatory nie wykonują wpisanego kodu; efekty są zdefiniowane w silniku.
- Reguły w `src/domain` są czyste: bez DOM i `localStorage`, a zegar i losowość dostają z zewnątrz.

## Mapy
- Każda mapa, także fabularna, jest edytowalna. Brakującej geometrii nie zmyślaj, oznacz jej brak.
- Nie przesuwaj po cichu współrzędnych spawnów ani portali. Zasięg interakcji sprawdzaj osobno od kolizji samego znacznika.
- Mapa dostępna tylko przez portal może celowo nie mieć własnego spawnu.
- Geometrii nie zatwierdzaj produkcyjnie bez ręcznego przeglądu; testy próbkujące nie dowodzą przechodniości.
