# [M29] Akcje magazynu odświeżają tylko to, co zmieniają
Harness: engine-v3/test/storage-refresh.test.mjs
Nauka: nowy plik w `engine-v3/public` nie jest dostępny, dopóki nie ma go na liście plików w `server.mjs` (404 i gra nie startuje, a `npm test` tego nie widzi). Kod dzielony z testem dodaj do modułu, który serwer już podaje, albo zgłoś wpis na listę działowi serwera.
Zrobione: przeniesienie magazyn–plecak pobiera sam ekwipunek, przestawienie w magazynie nie pobiera nic, płatne akcje i błędy odświeżają całą grę. Sprawdzone w przeglądarce na lokalnym stosie (żądania /api po każdej akcji, plecak w bazie zgodny z ekranem). Nie sprawdzone: ulepszenie i zakup kapsuły w przeglądarce (ścieżka pełnego odświeżenia bez zmian).
