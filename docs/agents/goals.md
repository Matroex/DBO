# Cele i mierniki

**SZKIC, nie obowiązuje.** To propozycja do decyzji właściciela. Dopóki ma ten nagłówek, nie uzasadniaj nią decyzji. Liczby z „?” nie są uzgodnione, a „brak” oznacza, że nie ma dziś narzędzia pomiaru.

## Cel projektu

Propozycja: nową grę (`engine-v3/`) da się udostępnić graczom zamiast starej, bez utraty ich dorobku i bez błędów ekonomii.

Miernik sukcesu: ? (pytania 1 i 2 w PR).

## Części

| Część | Sukces to (propozycja) | Jak zmierzyć |
|---|---|---|
| Walka i balans | walka PvP trwa co najmniej 5 rund, mało zabójstw jednym ciosem i remisów, żaden build nie wygrywa prawie zawsze (progi ?) | `engine-v3/tools/balance-sim.mjs`, `balance-bonuses.mjs`; cele pochodzą z [46], którego zmiany cofnięto |
| Postać i ekwipunek, ekonomia | żaden przedmiot ani złoto nie duplikują się i nie znikają | skill `verify-dbo-races` (tylko wypisane scenariusze); na żywej grze: brak |
| Świat i aktywności | krok i akcje odpowiadają szybko pod obciążeniem (próg ?) | budżet zapytań kroku ([ADR 0003](../adr/0003-bramka-kroku-po-blokadzie-postaci.md)); czas odpowiedzi: brak |
| Karty | gracze kończą rozpoczęte partie (próg ?) | brak |
| Frontend i UI | każdy ekran działa na telefonie i komputerze (lista urządzeń ?) | `verify-dbo-engine`, ręcznie |
| Baza i CI | zielone `Enginev3`, wdrożenie bez utraty danych | GitHub Actions; wdrożenie: brak |
| Harness | ta sama pomyłka nie wraca; mniej rund review na PR | przegląd tygodniowy z PR-ów, ocen i czerwonego CI |
| Gracze | wracają po 7 dniach (próg ?) | brak |
