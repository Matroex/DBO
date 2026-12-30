# [M49] Porzucone walki na expie rozliczamy co 5 minut
Harness: engine-v3/test/world-worker-db.integration.mjs, engine-v3/test/world-worker.test.mjs
Nauka: kontekst walki (przemiana, bonusy kwatery i serii) liczy się z chwili rozliczenia, a medal „Wytrwały” gubi porcję zakończoną śmiercią, więc dłuższy odstęp rozliczeń wymaga osłon i testu parzystości z częstym rozliczaniem.
Konto bez `characters.last_seen_at` od 5 minut ma walkę rozliczaną po 5 minutach zamiast po 30 s. Po staremu zostają World Boss, walka po limicie czasu (pilnuje tego test limitu 12 h w `power-tower-db`), przemiana sięgająca poza rozliczony czas i 5 minut przed i po północy w Warszawie. Po śmierci medal liczy obrażenia do ostatniego pełnego odcinka 30 s porcji.

Pomiar (jednorazowy PostgreSQL, 20 walk, 30 minut symulowanego czasu, po 3 przebiegi na stronę na przemian): rozliczenia 1020 → 100, zapytania ok. 25 900 → 3 700, czas workera 10,6–11,2 s → 2,4–3,1 s, te same 9000 zabójstw.

Walka nie trwa miesiącami: kończy ją `world_clock.maxDurationMs` (domyślnie 12 h, w kreatorze najwyżej 24 h), więc zysk dotyczy walk porzuconych w tym oknie. Limit czasu offline czeka na decyzję właściciela.

Skutki uboczne: inni widzą poziom i HP porzuconej postaci sprzed najwyżej 5 minut, poległa może tyle jeszcze być „w walce”, a ulepszenie gildii kupione w tym czasie obejmie też te 5 minut.
