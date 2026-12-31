# [T-062] Zakleszczenie przy wypowiadaniu wojny gildii

Harness: engine-v3/test/guild-war-declare-fight-db.integration.mjs
Nauka: kolejność blokad to postacie (po id), potem gildie. Kto już trzyma wiersz gildii, bierze kolejne postacie tylko przez `NOWAIT`, a po odmowie oddaje wszystko i zaczyna od nowa. Rozliczenie minionych wojen nie może siedzieć w transakcji, która potem czeka na kogoś spoza tych wojen.

Zrobione: `declareWar` blokował obie gildie, a postacie brał dopiero przez klucz obcy poczty, najpierw jednej gildii, potem drugiej. Dawało to 40P01 z pojedynkiem i z odejściem z gildii. Teraz blokuje wszystkich członków obu gildii naraz przed gildiami, ponawia to po zablokowaniu gildii (ktoś mógł dołączyć) i rozlicza minione wojny w osobnej transakcji. Skutek uboczny: gdy wypowiedzenie zostanie odrzucone (np. `war_limit`), rozliczenie minionej wojny i tak zostaje zapisane, jak przy odczycie zakładki wojen.

Sprawdzone: nowy test na PostgreSQL, na starym kodzie przypadki 1, 2 i 4 dają 40P01; przypadek 3 pilnuje ponownej blokady (pada bez niej). Test rozwiązania gildii z PR #194 przechodzi na tym kodzie.

Zostało: członek przyjęty w trakcie rozliczania wojny nadal nie jest objęty blokadą w `settleEndedWars` (zgłoszone w PR #192, poza tym zadaniem).
