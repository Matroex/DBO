# [M34] Szybkie sloty czytają jeden lekki endpoint

Harness: engine-v3/test/quick-slots-reads-db.integration.mjs
Nauka: ekran, który po każdej akcji potrzebuje kilku pól, dostaje własny lekki odczyt; pełny widok (GET /travel, GET /techniques) zostaje dla swojej strony.

- `refreshQuickSlots` wołał GET /travel (tylko `unlocked`) i GET /techniques (tylko przemiany i Devil form). Teraz jedno GET `/quick-slots` (`src/character/quick-slots.mjs`): bez transakcji, blokady postaci i snapshotu.
- Zapytania na jedno odświeżenie, razem ze sprawdzeniem sesji: przed 36–44, po 3 (`test/quick-slots-reads-db.integration.mjs`).
- Ten sam test porównuje odpowiedź z pełnymi odczytami: bez chmurki, z chmurką, przemiana włączona i wygasła, tytuł GM, Devil form.
- Sloty nie rozliczają już lotu przy okazji. Robi to licznik panelu podróży i pozostałe żądania, które wołają `settle_travel`.
