# Cele i mierniki

Ustalił właściciel (2026-12-28). Cele i mierniki zmienia tylko właściciel. Liczby z „?” nie są uzgodnione, a „brak” oznacza, że nie ma dziś narzędzia pomiaru.

## Cel projektu

Na najbliższe 3 miesiące: zamknięte testy nowej gry (`engine-v3/`) z graczami.

Miernik sukcesu: właściciel akceptuje funkcje.

## Uzgodnione warunki

- **Walki PvP:** trwają co najmniej 5 rund, nikt nie ginie od jednego ciosu, nie ma remisów i nikt nie jest nie do pokonania. To cztery cele z [46] w brzmieniu z [raportu z 2026-12-23](../raporty/2026-12-23-balans-bonusow.md). Gra ich nie spełnia: 2026-12-28 na poziomie 500 `balance-bonuses.mjs` dał 46,1% walk krótszych niż 5 rund, 23,3% jednym ciosem i 44,8% remisów. Jego wiersz „Cały cel” nie wystarcza za dowód, bo dopuszcza mały procent remisów i ma próg zaproponowany w kodzie. zmiany liczb walki nadal wymagają prośby właściciela ([zasady](principles.md)).
- **Ekonomia:** zduplikowany lub znikający przedmiot albo złoto wstrzymuje wydanie.

## Części

| Część | Sukces to | Jak zmierzyć |
|---|---|---|
| Walka i balans | walki PvP spełniają uzgodnione warunki (wyżej) | `engine-v3/tools/balance-sim.mjs`, `balance-bonuses.mjs` |
| Postać i ekwipunek, ekonomia | żaden przedmiot ani złoto nie duplikują się i nie znikają | skill `verify-dbo-races` (tylko wypisane scenariusze); na żywej grze: brak |
| Świat i aktywności | krok i akcje odpowiadają szybko pod obciążeniem (próg ?) | budżet zapytań kroku ([ADR 0003](../adr/0003-bramka-kroku-po-blokadzie-postaci.md)), `engine-v3/tools/load-test.mjs` (p95, [wyniki](../../engine-v3/docs/online.md)) |
| Karty | gracze kończą rozpoczęte partie (próg ?) | brak |
| Frontend i UI | każdy ekran działa na telefonie i komputerze (lista urządzeń ?) | `verify-dbo-engine`, ręcznie |
| Baza i CI | zielone `Enginev3`, wdrożenie bez utraty danych | GitHub Actions, w tym odtwarzanie kopii bazy; wdrożenie produkcyjne: brak |
| Harness | ta sama pomyłka nie wraca; mniej rund review na PR | przegląd tygodniowy z PR-ów, ocen i czerwonego CI |
