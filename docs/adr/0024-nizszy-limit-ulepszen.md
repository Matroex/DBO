# 0024. Niższy limit ulepszeń trwale obniża przedmioty graczy

Data: 2027-01-02. Status: przyjęte (decyzja właściciela).

## Decyzja

Publikacja (także przywrócenie starszej wersji) z niższym `item_scaling.maxUpgrade` obniża w tej samej transakcji przedmioty objęte limitem: plecak i wyposażenie, magazyn, otwarte oferty rynku i nieodebrane załączniki poczty. Dawnych poziomów nie zapisujemy, nie ma rekompensaty, cena oferty się nie zmienia. Pokazywany poziom jest tym, który działa.

## Odrzucone

Limit stosowany tylko przy liczeniu (pokazywałby inny poziom niż działający) i zapamiętanie dawnych poziomów do przywrócenia.

## Skutki

Pomyłki w limicie nie cofnie kolejna publikacja. Publikacja obniżająca limit bierze na chwilę blokady `EXCLUSIVE NOWAIT` na tabelach przedmiotów, więc przy ruchu może odpowiedzieć `content_runtime_busy`. Każda nowa ścieżka, która daje graczowi poziom z zapisanej wcześniej treści, przycina go przez `allowedUpgrade` z `engine-v3/src/content/upgrade-limit.mjs`.
