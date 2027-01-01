# 2027-01-01 claude/l30-l31-sklep: Sklep Premium, indeks i mniej zapytań

- [L30] Migracja 245: indeks częściowy `(character_id, created_at DESC) WHERE action='premium_buy'` dla historii i „kupione”. Nic nie kasuje.
- [L31] Zakup czyta przed płatnością tylko oferty (ceny i blokady), a czasy efektów idą jednym zapytaniem z `GROUP BY item_id`. Odczyt sklepu: 14 → 11 zapytań; zakup zwoju: 41 → 31 (liczone z BEGIN/COMMIT). Odpowiedź API identyczna jak przed zmianą.

Harness: engine-v3/test/premium-shop-db.integration.mjs
Nauka: zakup nie składa całego widoku sklepu przed płatnością. Czyta tylko cenę i blokadę (`findOffer`), a test liczy, że portfel, efekty i historia są czytane raz na zakup.
