# [M48] Rozliczenie walki nie przepisuje tego, co się nie zmieniło
Harness: engine-v3/test/world-settle-writes-db.integration.mjs
Nauka: `character_current_vitals.updated_at` to zegar regeneracji poza walką: zapis bez zmiany HP/KI wolno pominąć tylko w trwającej walce, koniec walki musi go przesunąć. Przy odpytywaniu co 1 s prawie każde rozliczenie ma zdarzenie (zegar fasolek), więc pomijanie zapisu `state` nic tu nie daje; zysk jest na HP/KI.

Zrobione: `state` nie jest zapisywany, gdy przesunął się sam `processedThrough`; te same HP/KI w trwającej walce nie tworzą nowej wersji wiersza; autovacuum dla `active_world_battles` i jej TOAST (migracja 239; 238 ma PR #164).
Sprawdzone: 600 rozliczeń co 1 s, silna postać: zapisy HP/KI 600 → 0; słaba: 370 → 170; zapisy `state` bez zmian; WAL na rozliczenie o 1–2% mniej; skrót stanu, HP/KI, złota i plecaka identyczny przed i po.
Nie zrobione: skrócenie logu (gracz go widzi, czeka na decyzję). Zwarty zapis logu nie zmniejsza rozmiaru po kompresji (2143 B przy 2144 B), usunięcie `clockRules` dałoby ok. 7% (2144 → 1992 B) kosztem odczytu zasad z rewizji we wszystkich czytelnikach, więc zostały.
