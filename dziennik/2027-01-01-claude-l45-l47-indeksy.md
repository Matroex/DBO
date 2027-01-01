# [L45][L47] Indeksy limitu poczty i historii GM
Harness: engine-v3/test/mail-sender-index-db.integration.mjs, engine-v3/test/gm-history-index-db.integration.mjs
Nauka: limit wysyłki poczty i historia operacji GM mają indeksy (`character_mail_sender_idx`, `admin_audit_target_idx`); testy sprawdzają plan prawdziwego zapytania z `sendPlayerMail` i `getGmHistory`. Po wdrożeniu migracji nie cofaj jej revertem (`tools/migrate.mjs` odrzuca bazę z nieznaną migracją); indeks zdejmuje nowa migracja.
Zrobione: migracje 246 (L45) i 247 (L47), bez zmian kodu gry i danych. PostgreSQL 17, 5000 postaci, mediana z 7 przebiegów na stronę. Zapytanie limitu: 3,10 → 0,34 ms przy 200 tys. listów i 41,30 → 0,35 ms przy 1 mln. Całe `sendPlayerMail`: 9,88 → 7,43 ms i 51,73 → 12,64 ms. Zapytanie historii GM: 0,98 → 0,06 ms przy 20 tys. wpisów i 7,73 → 0,09 ms przy 200 tys.
Koszt: indeks poczty 4 i 19 MB, dziennika 1,7 i 16 MB; budowa ok. 44 i 300 ms oraz 20 i 200 ms, na ten czas (i do końca transakcji migracji) wstrzymane zapisy tej tabeli.
Zostaje: limit nadal czyta całą tabelę `characters` przez `OR deleted_account_id` (0,3 z 0,35 ms przy 5000 postaci); to osobna zmiana.
Niesprawdzone: liczba wierszy na produkcji (to założenia), zimna pamięć podręczna, pomiar pod równoległym ruchem, koszt zapisu z nowym indeksem. Bez zmian w UI i regułach, więc bez testu w przeglądarce.
