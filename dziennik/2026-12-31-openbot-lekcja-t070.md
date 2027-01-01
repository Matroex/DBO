# Lekcja T-070: test pilnuje, że limit wejść czyta sam sprzęt
Harness: engine-v3/test/dungeon-entries-db.integration.mjs
Nauka: wynik limitu z pełnego snapshotu i z samego sprzętu jest ten sam, więc test wartości nie widzi powrotu drogiego odczytu. Sprawdzaj zapytania klienta.

Zrobione: wejście do wieży i awaryjne liczenie limitu na mapie nie mogą czytać pełnego snapshotu; kontrola licznika pilnuje, że pełny odczyt jest rozpoznawany.
Sprawdzone: test:db tego pliku 3/3; po przywróceniu pełnego snapshotu (osobno w awaryjnym liczeniu i w zajęciu wejścia) pada. npm test 1283 pass, 0 fail, 1 skip.
Zostało: kod gry bez zmian.
