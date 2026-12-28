# [M9] Test wszystkich wyników walki w wojnie równolegle z rozliczeniem
Harness: AGENTS.md, engine-v3/test/pvp-war-db.integration.mjs
Nauka: przy zmianie blokad testuj każdy wynik akcji (tu wygraną, przegraną i remis) równolegle z rozliczeniem, przed i po zapisie, bo klucz obcy też blokuje wiersz.
`pvp-war-db` przechodzi sześć przypadków z prawdziwym `settleGuildWars`. Test pada na kodzie z pierwszej wersji M9 (63261e27, 40P01) i po usunięciu każdego z: warunku `ends_at` w UPDATE i w SELECT, `FOR KEY SHARE`, `SKIP LOCKED`; poprzedni test przechodził bez dwóch ostatnich. Kod gry bez zmian. Zostaje starsze zakleszczenie z recenzji PR #98 (L3): rozliczenie wysyła pocztę pod blokadami, a nowa walka dwóch członków tych gildii może dostać 40P01; to osobne zadanie w `character/guild-wars.mjs`.
