# [15f] Skrzynia Postaci: karty w skrzyni, blokada podczas gry, liczba kart w dymku
Harness: engine-v3/test/card-box-db.integration.mjs, .github/workflows/engine-v3-db.yml
Nauka: `SELECT ... FOR ... UPDATE` po czekaniu na blokadę może nie zwrócić postaci spakowanej w międzyczasie, więc trzeba sprawdzić liczbę wierszy; postacie blokuj przed zaproszeniem.
Zrobione: trwająca gra i szukanie przeciwnika blokują pakowanie, pakowanie usuwa zaproszenia do gry, dymek pokazuje „Karty: x/y” (tylko przy włączonym systemie kart). Album, talie, Pył i ranking jadą z postacią bez zmian w kodzie, potwierdza to test. Poprawione przy okazji: wyścig startu szukania, zaproszenia i przyjęcia z pakowaniem.
Sprawdzone: nowy test pada po usunięciu każdego z zabezpieczeń; `card-play-db`, `character-box-db`, `npm test`; dymek w przeglądarce.
Zostało: nic.
