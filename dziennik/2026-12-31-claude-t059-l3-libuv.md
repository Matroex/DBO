# [T-059] Skróty haseł nie wstrzymują plików i DNS (UV_THREADPOOL_SIZE=8)

Harness: engine-v3/test/auth-threadpool.test.mjs
Nauka: scrypt, odczyt plików i DNS dzielą pulę wątków libuv, więc limit równoległych skrótów musi być mniejszy niż `UV_THREADPOOL_SIZE` w obrazie silnika.

Zrobione: `engine-v3/Dockerfile` ustawia `UV_THREADPOOL_SIZE=8` (obejmuje oba pliki Compose, które go nie nadpisują). Limit 4 w `src/auth/http.mjs` bez zmian, tylko nazwany `scryptSlots`, żeby test brał go z kodu. README mówi, co ustawić bez Dockera.

Pomiar (obraz z Dockerfile, na przemian po 5 przebiegów, mediany; maszyna deweloperska z innym obciążeniem, Docker Desktop):

| CPU kontenera | odczyt pliku p50 / p95 przed | po | DNS p50 przed → po |
|---|---|---|---|
| 1 | 278 / 377 ms | 0,8 / 75 ms | 75 → 0,2 ms |
| 2 | 160 / 185 ms | 0,7 / 49 ms | 42 → 0,2 ms |
| 4 | 64 / 87 ms | 0,7 / 1,1 ms | 6 → 0,3 ms |
| 20 | 65 / 91 ms | 0,7 / 1,0 ms | 8 → 0,3 ms |

Prawdziwy serwer i 4 pętle logowań, `GET /play.mjs` p50 / p95: 2 CPU 51 / 84 → 3,8 / 48 ms, 4 CPU 9 / 35 → 2,3 / 3,5 ms. Logowania na sekundę: 2 CPU 34,2 → 32,6, 4 CPU 67,5 → 68,3. Przy 1–2 CPU ogon p95 zostaje, bo tam brakuje procesora, nie wątków.

Pamięć (120 s serii skrótów, po 3 przebiegi): RSS po serii 85–91 → 98–99 MB, szczyt procesu 218–220 → 227 MB, szczyt cgroup 176–177 → 185 MB, bez wzrostu w czasie. Wątków 11 → 15.

Sprawdzone: nowy test pada bez `ENV`, przy `ENV=4` i przy `scryptSlots=8`. `npm test`: 1271 pass, 0 fail, 1 skip. `test:db -- test/auth-db.integration.mjs`: 2 pass.

Zostało: nie mierzone na serwerze produkcyjnym ani przez Caddy. `.claude/skills/verify-dbo-engine/scripts/serve.sh` startuje grę bez Dockera z domyślną pulą (dział harnessu).
