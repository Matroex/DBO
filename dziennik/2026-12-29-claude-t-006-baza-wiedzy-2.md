# [T-006] Baza wiedzy, etap 2: bonusy i ulepszenia
Harness: docs/adr/0013-baza-wiedzy-slowa-z-indeksu.md, engine-v3/test/knowledge.test.mjs, engine-v3/test/knowledge-db.integration.mjs
Nauka: nowe źródło bonusów dopisuje się w `knowledge-bonus-index.mjs`, a nowy klucz bonusu dostaje opis w `knowledge-bonuses.mjs`, inaczej test pada.
Zrobione: zakładka „Bonusy” (działy, opis, na czym i w jakim zakresie, mikstury i ryby), sekcja „Ulepszenia” na stronie przedmiotu (szansa, koszt, materiały jako linki), edycja nazw, opisów, widoczności i kolejności w kreatorze.
Sprawdzone: `npm test`, `npm run test:db -- test/knowledge-db.integration.mjs` (zmiana opisu widoczna po publikacji), przeglądarka komputer i telefon 375 px, zapis z formularza kreatora do szkicu.
Zostało: podnoszenie jakości na stronie przedmiotu (poza zakresem).
