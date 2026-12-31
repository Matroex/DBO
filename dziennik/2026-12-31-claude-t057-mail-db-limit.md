# [T-057] Losowy błąd `mail-db` (limit wysyłki 5 !== 4): już naprawiony w T-016

Harness: bez zmian (bramka już jest w `engine-v3/test/mail-db.integration.mjs`)
Nauka: Limit wysyłki liczy różne `created_at`, więc każdy zapis poczty liczony do limitu pojedynczo musi brać `clock_timestamp()`, a nie domyślne `now()` (czas startu transakcji). Pilnuje tego test „a send that waited for the account lock is stamped when it is saved”.

Przyczyna: przed `74170d5c` (T-016, 30.12) `deliverMail` zapisywał `created_at = now()`. Równoległe wysyłki startowały czasem z tym samym znacznikiem i liczyły się jako jedna, więc limit dało się przekroczyć także w grze. Oba widziane błędy (PR #139 i przebieg CI PR #145, 29.12) były na kodzie sprzed tej poprawki.

Pomiar (PostgreSQL 17 w Dockerze, 3000 rund po 7 równoległych wysyłek, limit dopuszcza 4):

| `mail.mjs` | rundy ponad limit | przyjętych w rundzie: 4 / 5 / 6 | rundy z powtórzonym `created_at` |
|---|---|---|---|
| sprzed `74170d5c` | 282 (9,4%) | 2718 / 265 / 17 | 282 |
| obecny | 0 | 3000 / 0 / 0 | 0 |

Sprawdzone: po zamianie `clock_timestamp()` na `now()` w obecnym `deliverMail` bramka padła w 3 przebiegach z 3; po przywróceniu `mail-db` 8/8. Kodu gry i testów nie zmieniałem.

Zostało: wysyłka grupowa gildii (`guild-group.mjs`) nadal bierze `now()`. Jeden jej insert ma celowo liczyć się jako jedna wiadomość, a dwie osobne wysyłki gildyjne czekające na te same blokady mogłyby teoretycznie dostać ten sam znacznik; tego nie mierzyłem i nie ruszałem (inny dział). Indeks po nadawcy to osobne [L45].
