# [57j] Karty: atak strzałkami na żywo, blok, tarcze i Shield Trigger
Harness: GLOSSARY.md, engine-v3/test/card-game.test.mjs, engine-v3/test/card-table.test.mjs, engine-v3/test/card-play-db.integration.mjs
Nauka: celowanie (`aim`) to tylko podgląd: nie podnosi wersji partii, nie rusza zegara i nie przebudowuje stołu; atak czeka na ostatnie `aim`. Puszczenie strzałki nie jest już akcją, zatwierdza guzik. Odpowiedź na pytanie gry (`pick`) odsyła numer pytania, bo puste `ids` pasuje do każdego opcjonalnego i spóźnione „Nie blokuj” odrzucało Shield Trigger.

## Zrobione
- Atak: klik (albo przeciągnięcie) wskazuje cel, atak rusza po „Atakuj”. Przeciwnik widzi strzałkę w ciągu ok. 1 s (stół odpytuje co 1 s zamiast 1,5 s).
- Blok na polu bitwy, pytanie w nagłówku, odliczanie na guziku.
- Strzałki na tarcze (2 i 3 dla DB/TB), reszta wg tabeli z taska (`fillShields`). Gdy żadna wskazana tarcza nie została, serwer pyta po staremu.
- Tarcza pęka na dwie połówki; Shield Trigger stoi nad stołem, czekające w kolejce nie są widoczne w ręce.

## Sprawdzone
- `npm test`, `npm run test:db -- test/card-play-db.integration.mjs`; zabezpieczenia z listy review usuwane pojedynczo wywracają test (pierwszy przebieg pominął cztery, review je wskazał).
- Edge przez CDP, dwóch graczy: 1400×800, 390×844 i 844×390 z dotykiem. Scena (karty na polu, tarcze) ustawiona w jednorazowej bazie, wszystkie ruchy przez interfejs. Zrzuty i GIF-y: `evidence/2026-12-25-57j-atak/`.

## Zostało
- Prawdziwy telefon niesprawdzony.
- Na telefonie w pionie długie pytanie o blok łamie nagłówek na dwa wiersze.
- Właściciel ogląda zrzuty i GIF-y przed merge'em.

Po zrzutach: siła wojownika stoi w polu siły karty (nie nachodzi na kółko many), a dziennik ruchów na komputerze jest przypięty pod okrągłym guzikiem. Zrzuty: `evidence/2026-12-25-57j-atak/v2/`.
