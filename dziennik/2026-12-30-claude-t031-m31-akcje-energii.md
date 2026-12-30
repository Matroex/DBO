# [M31] Akcje na energii biorą ekwipunek z odpowiedzi, reszta gry czeka na zamknięcie okna kuli
Harness: engine-v3/test/storage-refresh.test.mjs
Nauka: okno modalne z serią akcji nie potrzebuje pełnego odświeżenia po każdej z nich. Użyj `deferredRefresh` z `inventory-view.mjs`: ekwipunek z odpowiedzi od razu, reszta raz po zamknięciu (każdą drogą, także Esc i w trakcie akcji).
Zrobione: Włóż, Wyjmij, Połącz, Ulepsz i Przepal wysyłają jeden POST; po zamknięciu okna idzie jedno pełne odświeżenie, a bez zmian żadne. Katalog misji i pozostałe widoki liczone z plecaka mieszczą się w tym odświeżeniu.
Sprawdzone w przeglądarce na lokalnym stosie: połączenie pary 13 zapytań przed, 1 po (bez odpytywania w tle), stan okna zgodny z bazą. Przekazanie punktów i podniesienie jakości kuli działają jak dawniej.
