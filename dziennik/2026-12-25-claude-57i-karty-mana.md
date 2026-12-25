# [57i] Karty: mana do góry nogami i ręczne płacenie
Harness: GLOSSARY.md, engine-v3/test/card-game.test.mjs, engine-v3/test/card-table.test.mjs, engine-v3/test/card-play-db.integration.mjs
Nauka: za zagranie z ręki płaci gracz (`mana` w ruchu `play`), serwer sprawdza. `moves.play` to karty, które można spróbować zagrać; `pay` mówi, czy many wystarczy.

## Zrobione
- Mana leży odwrócona o 180°; zaznaczone karty tworzą stos, zapłacone obracają się na bok i wracają na początku tury.
- Odmowy: „Za mało many” i „Brak many żywiołu” na 3 s, karta zostaje w ręce, zaznaczenie zostaje.
- Nadmiar many zostaje wolny (od ostatnio dodanej, nigdy jedyna w kolorze karty).
- Test ewolucji dla `actionButton` z review [57h].

## Po uwagach właściciela
- Mana ma własny rząd na całą szerokość pod tarczami, talią i cmentarzem (u przeciwnika nad nimi); przy wielu kartach zachodzą (na telefonie łamią się na dwa wiersze), „1” w większym kółku.
- Zaznaczona mana: stosy po 5, bez przesuwania stołu. Na telefonie w pionie guzik stoi na linii między polami, nie na cmentarzu.
- Zrzuty z 15 kartami many po obu stronach (stan ustawiony w bazie testowej): 1280×800, 1400×800, 390×844, 844×390 w `evidence/2026-12-25-57i-mana/v2/` (układ zastąpiony, patrz niżej).

## Po review PR 69 i doprecyzowaniu układu
- Zaznaczenie znika po zmianie postaci, wyłączeniu kart i nowej partii; bez partii stół nie rzuca już TypeError.
- Karta upuszczona na wystający stos zaznaczonej many nie trafia do many. Nieznana odmowa pokazuje ogólny komunikat. Serwer odpowiada `invalid_move` na zagranie bez `mana` (stara karta przeglądarki).
- Stół wydłużony w dół: karty w manie i polu bitwy mają rozmiar sprzed rzędu many, niski ekran przewija się w pionie (zamiast zmniejszać karty), pasek z timerem zostaje u góry, po otwarciu własna mana jest nad ręką. W poziomie nie ma przewijania.
- Przewinięcie przy 15 manie: 0 px (1920×1080), 14 (1280×800), 42 (1400×800), 59 (1366×657), 169 (390×844), 161 (844×390, z podglądem karty 458).
- Ewolucja z efektu karty (`quickEvolve`) płaci się sama; właściciel to potwierdził.

## Poprawka właściciela: mana przeciwnika
- Leży lustrzanie do mojej: moja obrócona o 180°, przeciwnika dla mnie prosto (zapłacona na bok: 270° i 90°). Animacje kładzenia i płacenia zgodnie z tym; `data-turn` na strefie many, test w `card-table.test.mjs`.
- Zrzuty i GIF-y: `evidence/2026-12-25-57i-mana/v4/` (1400×800, 390×844).

## Po re-review 168a260e
- Stół przewija się do własnej many także po wymianie kart startowych (wcześniej tylko przy otwarciu okna). Karta upuszczona na okrągły guzik zostaje w ręce. Oba mają testy.
- Nowa partia w Edge: 844×390 i 1366×657, mana po wymianie nad ręką. Na 844×390 przy 15 manie tarcze przeciwnika po przewinięciu są widoczne pod paskiem timera (nie są zasłonięte); chowają się dopiero po dalszym przewinięciu ręcznym. Zrzuty w `v5/`.

## Cyfra many w kółku
- Usunięte własne duże kółko w manie: „1” stoi tam, gdzie na każdej karcie (`--mana-x`/`--mana-y` z `cards.css`), więc trafia w kółko wydrukowane na karcie. Nie powiększam: kółko leży przy krawędzi i większe by się obcięło.
- Żeby następna karta nie zakrywała cyfry, widać 62% karty (było 45%), a zapłacona nie jest zakrywana wcale. Na telefonie mana zajmuje przez to więcej wierszy.
- Zrzuty i powiększenia (5 kolorów, ewolucja, Holo, zapłacone) w `evidence/2026-12-25-57i-mana/v6/`.

## Nazwy kart w ręce
- Zamiast czarnej naklejki z [57h] widać nazwę w polu nazwy z ramki: dwa wiersze, zwężona do widocznej części karty (`--cut` w `lift()`, także po zmianie rozmiaru okna), nie mniejsza niż 7px. W poziomie karty w ręce są większe (96px).
- Za długa nazwa jest przycięta: telefon pionowo od 5 kart, telefon poziomo od 9. Przy 9 kartach na telefonie pionowo widać tylko początek; całą nazwę daje dotknięcie karty.
- Powiększenia w `evidence/2026-12-25-57i-mana/v6/nazwy-*.png`.

## Po review 9d5b1681
- „Wróć do walki” przelicza zwężenie nazw (`lift()` po `showModal()`): nowy stan przy zwiniętym oknie liczył je na ukrytej karcie. Test w `card-table.test.mjs`; w przeglądarce nie powtarzane.

## Sprawdzone
- `npm test`, `npm run test:db -- test/card-play-db.integration.mjs`.
- Pierwsze review znalazło zabezpieczenia bez testu (czyszczenie zaznaczenia, `chosen=[]` przy nowej partii, `paying`). Dostały testy; po usunięciu każdego z nich i nowych z tej rundy test pada.
- Edge przez CDP, partia dwóch graczy: 1400×800 i telefon 390×844 z dotykiem; nowy układ: zrzuty i GIF w `evidence/2026-12-25-57i-mana/v3/`. „Brak many żywiołu” przez podmianę koloru karty w bazie testowej.

## Zostało
- Na niskich ekranach zaznaczone stosy zakrywają na chwilę tarcze i część własnego pola.
- Prawdziwy telefon niesprawdzony.
- Właściciel ogląda zrzuty z `v3/` przed merge'em.
