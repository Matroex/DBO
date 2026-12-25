# [57i] Karty: mana do góry nogami i ręczne płacenie
Harness: GLOSSARY.md, engine-v3/test/card-game.test.mjs, engine-v3/test/card-table.test.mjs, engine-v3/test/card-play-db.integration.mjs
Nauka: za zagranie z ręki płaci gracz (`mana` w ruchu `play`), serwer sprawdza. `moves.play` to karty, które można spróbować zagrać; `pay` mówi, czy many wystarczy.

## Zrobione
- Mana leży odwrócona o 180°; zaznaczone karty tworzą stos, zapłacone obracają się na bok i wracają na początku tury.
- Odmowy: „Za mało many” i „Brak many żywiołu” na 3 s, karta zostaje w ręce, zaznaczenie zostaje.
- Nadmiar many zostaje wolny (od ostatnio dodanej, nigdy jedyna w kolorze karty).
- Test ewolucji dla `actionButton` z review [57h].

## Po uwagach właściciela
- Mana ma własny rząd na całą szerokość pod tarczami, talią i cmentarzem (u przeciwnika nad nimi); przy wielu kartach maleją i zachodzą, „1” w większym kółku.
- Zaznaczona mana: stosy po 5, bez przesuwania stołu. Na telefonie w pionie guzik stoi na linii między polami, nie na cmentarzu.
- Zrzuty z 15 kartami many po obu stronach (stan ustawiony w bazie testowej): 1280×800, 1400×800, 390×844, 844×390 w `evidence/2026-12-25-57i-mana/v2/`.

## Sprawdzone
- `npm test`, `npm run test:db -- test/card-play-db.integration.mjs`; każde zabezpieczenie usunięte osobno i test padł.
- Edge przez CDP, partia dwóch graczy: 1400×800 i telefon 390×844 z dotykiem. „Brak many żywiołu” przez podmianę koloru karty w bazie testowej (talia startowa ma jeden kolor).

## Zostało
- Ewolucja z efektu karty (`quickEvolve`) nadal płaci się sama; do decyzji właściciela.
- Telefon w poziomie i prawdziwy telefon niesprawdzone.
- Właściciel ogląda zrzuty (`evidence/2026-12-25-57i-mana/`) przed merge'em.
