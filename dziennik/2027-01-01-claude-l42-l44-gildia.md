# [L42][L44][L43] Gildia: bilans wojen i ulepszenie Centrum edukacji
Harness: engine-v3/test/guild-war-totals-db.integration.mjs, engine-v3/test/guild-education-settle-db.integration.mjs
Nauka: filtr po `winner` w `guild_wars` dodawaj razem z `g.id IN (guild_a,guild_b)` (zwycięzca to zawsze jedna ze stron), wtedy idzie istniejącymi indeksami i nie trzeba migracji. Rozliczenie ducha dla całego składu to `settleSpiritJobs`, nie `settleSpiritJob` w pętli.
Zrobione: L44 i L42 (indeks) załatwia jeden warunek; L42 dodatkowo liczy bilans tylko dla karty głównej; L43 rozlicza jednym odczytem tylko medytujących. Blokady, kwoty i moment naliczania bez zmian.
Sprawdzone (20 000 wojen): karta główna 359 → 30 trafień w bufory, mediana 5,35 → 3,85 ms, Seq Scan zniknął. Ulepszenie przy 150 członkach bez treningów: 162 → 13 zapytań, ok. 196 → 20 ms; przy 10 medytujących 268 → 120, ok. 298 → 164 ms; stan ducha identyczny przed i po (skrót z 5 przebiegów).
Zostało: przy 150 medytujących czas bez zmian (zapisy rozliczeń, 1738 → 1590 zapytań); blokady wszystkich członków zostają.
