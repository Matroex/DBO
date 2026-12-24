# [57f] Karty: interaktywny stół i animacje gry
Harness: engine-v3/test/card-table.test.mjs, engine-v3/test/card-game.test.mjs, engine-v3/test/card-play-db.integration.mjs, GLOSSARY.md
Nauka: po własnym ruchu stół rysuje się tylko raz, bo drugie przerysowanie kasuje animację; spóźniona odpowiedź i drugi palec są odrzucane, a pilnuje tego test/card-table.test.mjs.

## Zrobione
- Wymiana kart startowych 0–5 (30 s, pilnuje serwer) i zdarzenia partii jako dane bez ukrytych kart przeciwnika.
- Stół z przeciąganiem i strzałką ataku (klikanie działa dalej), animacje (kliknięcie pomija, `prefers-reduced-motion` wyłącza), okno szukania z „Anuluj”.
- Tło `pole-bitwy` z mechanizmu [57g] (bez pliku gradient), strefy w ramkach grafiki, na telefonie w pionie środek grafiki pod polami bitwy.
- Po review: rękę na telefonie można przewijać, przewinięcie zostaje po zmianie stanu, gest przejęty przez przewijanie nie przebudowuje stołu.
- Pliki: src/cards/game.mjs, public/card-table.mjs, public/card-fx.mjs, public/card-table.css (style stołu wyjęte z cards.css); wygląd karty bez zmian.

## Sprawdzone
- `npm test`; testy bazy card-play, cards, card-decks (pojedynczo, przed zmianą tła).
- Przeglądarka, dwóch graczy: cała partia, przeciąganie (mana, pole, atak), odświeżenie; po zmianach układu i po review 1280×800 i 375×812.

## Zostało
- Dotyk na prawdziwym telefonie i tryb ograniczonego ruchu niesprawdzone.
- Grafika tła pojawi się po zmergowaniu PR 60 i wgraniu `assets/cards` na serwer.
- PR 60 i 62 mają konflikty w cards.css, game.mjs i card-game.test.mjs: zostawić obie strony, z cards.css usunąć blok stołu, w createGame dodać `holo:[]`.
- System kart nadal wyłączony.
