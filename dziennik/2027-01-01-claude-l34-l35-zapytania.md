# [L34][L35] Mniej zapytań w schowkach i przy Skrzyni Postaci

- [L34] Wyjęcie z magazynu porządkowało plecak trzy razy. Po ruchu robi to już `StorageService.view`, więc `moveStored` porządkuje drugi raz tylko dla kapsuły. Przeniesienie magazyn → plecak: 41 → 37 zapytań.
- [L35] Lista postaci do spakowania to jedno zapytanie z `EXISTS` na każdy warunek blokady, zbudowanym z tej samej listy co `packBlockers`. Samo pakowanie sprawdza warunki jak dotąd. Odpowiedź `boxCandidates` to teraz tylko `receipt` (klient nic więcej nie czytał), bez porządkowania i opisu ekwipunku. Całe żądanie: 36 zapytań przy 1 postaci i 64 przy 4 → 5 przy każdej liczbie.
- Bramka: `engine-v3/test/storage-box-queries-db.integration.mjs` (pada na starym kodzie).

Harness: engine-v3/test/storage-box-queries-db.integration.mjs
Nauka: warunki sprawdzane dla wielu postaci czytaj jednym zapytaniem z `EXISTS` budowanym z tej samej listy, a przed porządkowaniem plecaka sprawdź, czy widok zwracany na końcu akcji nie robi tego sam.
