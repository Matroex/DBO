# [M29] Akcje magazynu odświeżają tylko to, co zmieniają
Harness: engine-v3/test/storage-refresh.test.mjs
Nauka: nowy plik w `engine-v3/public` nie jest dostępny, dopóki nie ma go na liście plików w `server.mjs` (404 i gra nie startuje, a `npm test` tego nie widzi). Kod dzielony z testem dodaj do modułu, który serwer już podaje, albo zgłoś wpis na listę działowi serwera.
Zrobione: przeniesienie magazyn–plecak pobiera ekwipunek i katalog misji, przestawienie w magazynie nie pobiera nic, płatne akcje i błędy odświeżają całą grę. Sprawdzone w przeglądarce na lokalnym stosie (żądania /api po każdej akcji, plecak w bazie zgodny z ekranem).
Nauka z recenzji: zanim zawęzisz pełne odświeżenie, sprawdź, co serwer liczy z danej rzeczy (z plecaka także postęp i oddanie misji). Test zachowania `bagReloader` pilnuje katalogu misji.
