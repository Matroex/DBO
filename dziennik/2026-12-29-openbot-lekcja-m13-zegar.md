# Lekcja M13: zegar walki w Wieży ma test
Harness: engine-v3/test/tower-cadence.test.mjs
Nauka: kolejność warunków w pętli gry to też logika: własne żądanie zerowało zegar walki (tempo ok. 0,25× przy RTT 150 ms), a testy tego nie widziały. Zegar jest teraz w `createManualTowerClock` i test z opóźnieniem sieci pada na tym dawnym błędzie.

Bez zmiany zasad gry. Test nie pilnuje samego pulsu 25 ms w `play.mjs` ani wysyłki co 1 s we wspinaczce. Unik przy wolnym łączu ma osobne zadanie.
