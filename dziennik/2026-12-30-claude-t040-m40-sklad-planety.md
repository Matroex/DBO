# [M40] Atak na planetę czyta skład zbiorczo
Harness: engine-v3/test/guild-conquest-queries-db.integration.mjs
Nauka: atak na planetę i boss gildyjny rozliczają sesje ducha przez `settleSpiritJobs`, a skład czytają przez `loadSquad`; test liczy zapytania i pada, gdy wróci pętla po wojownikach.
Zbudowane na #171 (M37), scalać po nim. Napastnicy i obrońcy są rozliczani osobnymi wywołaniami, żeby kolejność blokad i losowań została jak przy pętli.
Sprawdzone: 50 na 50 bez sesji ducha 227→30 zapytań na `Enginev3` (1427→831, gdy medytują wszyscy); cała bitwa starym i nowym kodem z tym samym ziarnem (7 na 7, 3 ziarna) daje ten sam zapis walki, postęp ducha i kontrolę planety. Zmian w UI nie ma.
