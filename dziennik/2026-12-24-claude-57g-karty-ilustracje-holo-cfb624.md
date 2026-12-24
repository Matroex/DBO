# [57g] Karty: ilustracje spoza gita, wygląd karty i Holo
Harness: engine-v3/test/card-art-route.test.mjs, engine-v3/test/card-text.test.mjs, engine-v3/test/card-game.test.mjs, engine-v3/test/card-table.test.mjs
Nauka: repo jest publiczne, więc grafiki kart idą poza gitem i serwer nie wydaje ich przy wyłączonym systemie kart, czego pilnuje test/card-art-route.test.mjs.

## Zrobione
- Ilustracje, ramki i tła: `python engine-v3/tools/card-art.py <folder z PNG i LISTA.md> [wyjście] [ramki]` → `assets/cards/` (poza gitem); kolejne grafiki bez zmian w kodzie, na serwer skopiować `assets/cards/`. `/engine-art/cards/*` daje 404, dopóki system kart jest wyłączony.
- Karta na kolorowych ramkach: cyfry kosztu, many i siły to własne kształty SVG, typ w pasku ramki, zdolności po wierszu z objaśnieniem kursywą (`public/card-text.mjs`), ta sama lista w powiększeniu w albumie i na stole.
- Holo: czerń ramki (brzeg, koszt, kółko many, klamra ewolucji) przykrywa złota warstwa `ramka-*-zloto.webp` z card-art.py, na ilustracji tęcza i iskry, reakcja na wskaźnik, przy `prefers-reduced-motion` bez ruchu.

## Sprawdzone
- `npm test`; przeglądarka: pięć kolorów, ramki zwykłe i ewolucji, zwykła obok Holo, 375×812, cyfry 0–9 obok wzoru.

- Partia na stole (przeglądarka): obniżony koszt w ręce, mana, wystawienie, Holo, lista zdolności w podglądzie; znak rzadkości wewnątrz kolorowego pola na 10 ramkach.
- `cardsOn` w server.mjs pamięta obietnicę, więc równoległe żądania grafik czytają zasady raz (test w card-art-route).

## Zostało
- Akceptacja wyglądu przez właściciela. Płynność na prawdziwym telefonie niesprawdzona. Test `cards-db` bywa niestabilny (losowania).
- Niebieska, czarna i zielona ramka ewolucji są w małej rozdzielczości.
