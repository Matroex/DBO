# [T-080] Poczta: przycisk „Odbierz wszystkie”
Harness: engine-v3/test/mail-claim-all-db.integration.mjs
Nauka: hurtowa operacja na poczcie to pętla po pojedynczym `claimMailAttachment` (osobna transakcja na wiadomość), a nie druga kopia zasad odbioru. Przy pełnym plecaku trzeba jeszcze scalić stosy (`restackBag`), bo pojedynczy odbiór w grze robi to między kliknięciami.

`POST /characters/:id/mail/claim-all` odbiera załączniki ze wszystkich zakładek, najpierw te z terminem; zwraca `{claimed,left}`. Skrzynka zwraca `claimable`, więc przycisk widać tylko, gdy jest co odebrać. Nagłówek poczty zawija się na telefonie.

Sprawdzone: test bazy (pełna część plecaka, zepsuta i wygasła przesyłka, dwa żądania i pojedynczy odbiór naraz) pada po usunięciu każdego z zabezpieczeń; `npm test`; testy poczty i zakładek plecaka; headless Edge 1366 i 390 px.
