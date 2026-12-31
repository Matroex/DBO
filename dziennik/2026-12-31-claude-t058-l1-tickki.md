# [L1] tickKi: bez kuli jeden odczyt zamiast transakcji
Harness: engine-v3/test/ki-tick-db.integration.mjs
Nauka: `tickKiEnergy` stoi przed routingiem każdego żądania postaci. Bez założonej kuli z kołem ma kończyć na jednym SELECT bez transakcji; koło wolno zapisać tylko na podstawie odczytu spod `FOR UPDATE`.

Problem był nadal na Enginev3 (da5ee291). Zapytania do bazy na jeden sygnał, prawdziwy serwer i PostgreSQL:
- bez kuli albo z kulą bez koła: było 3 (BEGIN, SELECT FOR UPDATE, COMMIT), jest 1;
- z kulą z kołem: było 4, jest 5 (dodatkowy odczyt przed transakcją).
Naliczanie czasu, limity i throttle 30 s bez zmian. Test pada na starym kodzie i po usunięciu `FOR UPDATE`.
Nie sprawdzone: czas odpowiedzi pod obciążeniem (liczone są tylko zapytania). [L36] jest osobnym zadaniem.
