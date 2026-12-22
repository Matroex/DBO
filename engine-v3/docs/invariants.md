# Niezmienniki Engine v3

Reguły, których nie wymusza żadna bramka. Kod spełnia je dziś; nowy kod ma je zachować.

## Serwer i sesja
- ID konta bierz z uwierzytelnionej sesji, nigdy z treści żądania, i sprawdź, że postać do niego należy.
- Nie przyjmuj od klienta modyfikatorów, wyników walk ani nagród; klient wysyła zamiar.
- Nie zapisuj tokenu sesji w `localStorage` (klient trzyma go w `sessionStorage`).
- Operacje ekonomiczne są atomowe, odporne na ponowienie i sprawdzają właściciela.

## Dane i transakcje
- Duże salda i ilości (waluty, cząsteczki) licz w `BigInt` i przesyłaj jako tekst, nie jako JS `Number`.
- Snapshot gracza, od którego zależy zapis (walka, nagroda), czytaj w transakcji z blokadą wiersza postaci. Podglądy tylko do odczytu jej nie potrzebują.
- Kolejność blokad: najpierw postać, potem walka.
- `childCode` przechowuj bez zmian i nie zgaduj jego znaczenia w grze.

## Zawartość i ekonomia
- O sprzedawalności łupu decyduje definicja przedmiotu w rewizji walki: `sellable:false` musi przetrwać kolejne rewizje, a przedmiotom bez ceny nie wymyślaj jej.
- Identyfikatory definicji są stabilne i niezależne od nazwy; pozycja w tablicy nie jest identyfikatorem.
- Trwająca walka lub trening używa rewizji reguł, z którą wystartowała.
- Cofnięcie zawartości nie odwraca transakcji graczy.
- Kreatory nie wykonują wpisanego kodu; efekty są zdefiniowane w silniku.
- Reguły w `src/domain` są czyste: bez DOM i `localStorage`.

## Mapy
- Każda mapa, także fabularna, jest edytowalna. Brakującej geometrii nie zmyślaj, oznacz jej brak.
- Nie przesuwaj po cichu współrzędnych spawnów ani portali. Zasięg interakcji sprawdzaj osobno od kolizji samego znacznika.
- Mapa dostępna tylko przez portal może celowo nie mieć własnego spawnu.
- Geometrii nie zatwierdzaj produkcyjnie bez ręcznego przeglądu; testy próbkujące nie dowodzą przechodniości.
