# [M36] Gildia pobiera tylko dane otwartej karty

Harness: engine-v3/test/guild-tab-data.test.mjs
Nauka: nowa karta gildii albo nowe pole czytane w karcie trafia do `tabParts` w `public/guild-view.mjs`, inaczej test karty pada. Członkowie są pobierani zawsze, bo nagłówek pokazuje nazwę przywódcy.
Zrobione: `refreshGuild` pobiera gildię, członków i dane otwartej karty (2-4 żądania zamiast 10), heartbeat na karcie Członkowie tylko listę (1 zamiast 10). Sprawdzone w przeglądarce: 12 kart, heartbeat, dołączenie członka, wpłata. Zostaje: po przekazaniu przywództwa przez inną osobę otwarta karta Członkowie pokazuje starego przywódcę do zmiany karty lub akcji (lista członków tego nie niesie).
