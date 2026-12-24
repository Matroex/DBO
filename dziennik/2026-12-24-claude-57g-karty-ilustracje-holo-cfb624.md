# [57g] Karty: ilustracje spoza gita, wygląd karty i Holo
Harness: engine-v3/test/card-art-route.test.mjs, engine-v3/test/card-text.test.mjs, engine-v3/test/card-game.test.mjs, engine-v3/test/card-table.test.mjs
Nauka: repo jest publiczne, więc grafiki kart idą poza gitem i serwer nie wydaje ich przy wyłączonym systemie kart, czego pilnuje test/card-art-route.test.mjs.

## Zrobione
- Ilustracje, ramki i tła: `python engine-v3/tools/card-art.py <folder z PNG i LISTA.md> [wyjście] [ramki]` → `assets/cards/` (poza gitem); kolejne grafiki bez zmian w kodzie, na serwer skopiować `assets/cards/`. `/engine-art/cards/*` daje 404, dopóki system kart jest wyłączony.
- Karta na kolorowych ramkach: cyfry kosztu, many i siły to własne kształty SVG, typ w pasku ramki, zdolności po wierszu z objaśnieniem kursywą (`public/card-text.mjs`), ta sama lista w powiększeniu w albumie i na stole.
- Holo (czwarta wersja po uwagach właściciela, zastępuje złoto, ogień i pryzmat z CSS): `card-art.py` składa `ramka-*-holo.webp` (czerń, pasek typu i mana w ciemnym metalicznym błękicie-fiolecie, pole jasny pryzmat); w CSS zostaje kontrast grafiki i biały połysk. Kolor karty na Holo nie jest widoczny (decyzja właściciela). Poza ekranem, na kartach do 150 px i przy `prefers-reduced-motion` bez ruchu. 40 kart Holo na 375×812 przy CPU 4× (Edge w tle): ok. 60 FPS.

## Sprawdzone
- `npm test`; przeglądarka: pięć kolorów, ramki zwykłe i ewolucji, zwykła obok Holo, 375×812, cyfry 0–9 obok wzoru.

- Partia na stole (przeglądarka): obniżony koszt w ręce, mana, wystawienie, Holo, lista zdolności w podglądzie; znak rzadkości wewnątrz kolorowego pola na 10 ramkach.
- `cardsOn` w server.mjs pamięta obietnicę, więc równoległe żądania grafik czytają zasady raz (test w card-art-route).

- Siła zmniejszona, mieści się w kolorowym polu (5 cyfr, 10 ramek).

- Rewers zakrytych kart: `rewers.png` obok ilustracji → `rewers.webp` (bez wpisu w manifeście); trasę sprawdza card-art-route. Komplet ilustracji: 289/289.

## Zostało
- Akceptacja wyglądu przez właściciela. Płynność na prawdziwym telefonie niesprawdzona. Test `cards-db` bywa niestabilny (losowania).
- Niebieska, czarna i zielona ramka ewolucji są w małej rozdzielczości.
