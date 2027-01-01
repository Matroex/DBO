# [L26] [L27] Retencja dziennych i kowalskich tabel
Harness: engine-v3/test/history-retention-db.integration.mjs
Nauka: po dodaniu kolumny, po której coś filtruje, uruchom w migracji ANALYZE. Bez statystyk DELETE z LIMIT skanował całą tabelę mimo nowego indeksu.

Zrobione:
- [L26] (30 dni): `character_hunter_quests` i wiersze `character_daily_activities` z `claimed_mask=0`. Decyzja właściciela mówi o „nieodebranych” dniach, więc dzień z choć jedną odebraną nagrodą zostaje.
- [L27] (90 dni): `upgrade_attempts`, `craft_attempts` poza `pending`, `smith_experience_awards`. Wiek próby kowalstwa liczy się od odbioru lub wyrzucenia (`resolved_at`), inaczej odebrana po długim czekaniu znikałaby od razu i ponowienie odbioru dostawałoby błąd.
- Po 90 dniach ponowione żądanie z tym samym `operationId` nie znajdzie próby: płatna kończy się `Upgrade operation conflict` (księga portfela zostaje), darmowa wykonałaby się drugi raz.

Sprawdzone: test na PostgreSQL (pada bez ochrony odebranych dni, bez `resolved_at` i bez ochrony `pending`); plany na 110 tys. dni, 548 tys. zadań łowcy, 300 tys. prób ulepszania.

Zostało: czas migracji 243/244 na prawdziwych danych. Przed wdrożeniem kopia bazy.
