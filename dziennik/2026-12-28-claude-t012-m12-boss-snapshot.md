# [M12] Mapa z bossem czyta stan postaci raz
Harness: engine-v3/test/world-map-boss-db.integration.mjs
Nauka: kto ma już sprzęt z migawki PvM z tej samej transakcji i rewizji, podaje go do bossAvailability zamiast czytać postać drugi raz.

Podgląd mobów, respawn i limit bossa czytały migawkę postaci po kolei (3 odczyty stanu na GET world-map i na start walki). Teraz jest jeden, a start walki bierze limit i respawn z jednego wywołania bossAvailability.
Sprawdzone: world-map 33 -> 31 zapytań, start walki 19 -> 16; panel bossa w /play pokazuje 7/8 i odliczanie 25 min dla przedmiotu z bonusami +5 limit i -5 min (sprzęt, pozycję i zwycięstwo wstawiono do jednorazowej bazy).
Zostało: policzenie prędkości ruchu (loadMoveSpeedPct) przy zimnym cache nadal czyta migawkę osobno.
