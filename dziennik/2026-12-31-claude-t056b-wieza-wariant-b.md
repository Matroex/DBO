# [T-056] Ręczna wieża: paczka 10 ticków podczas zamachu bossa (wariant B)
Harness: engine-v3/test/tower-cadence.test.mjs, engine-v3/test/tower-dialog.test.mjs, engine-v3/test/online-process-db.integration.mjs
Nauka: okno minigry trzeba testować przez samo okno (atrapa DOM, czas z testu), bo test sesji nie widzi interwału, `acc` ani napisu; `acc=0` przy czekaniu przełączało interpolację co klatkę.

## Zrobione
- Decyzja właściciela 2026-12-31: wariant B. Gdy stan z serwera pokazuje zamach żywego bossa, klient wysyła paczkę 10 ticków zamiast 16; czas ponad paczkę przepada. Zwykli strażnicy, C i D bez zmian.
- Wspinaczka i Kaio: podczas „Czekam na serwer…” obraz stoi (`acc` = pełny takt, nie 0).
- Testy okien (interwał wysyłki, czekanie, napis, wznowienie) i pulsu; test przeglądarkowy sprawdza, że `play.mjs` przekazuje stan wieży do zegara.
- Poprawiona nazwa w poprzednim wpisie T-056.

## Pomiar w przeglądarce (Chromium, prawdziwy serwer i baza)
„Przed” = `manual-tower-view.mjs` z `Enginev3` (b85f6bf7), „po” = ta gałąź; na przemian po 5 przebiegów po 30 s. Łącze dławione opóźnieniem na żądaniu kroku (±10%), bez limitu przepustowości. Skrót pomiarowy: na piętrze sam dowódca, nie do zabicia, z obrażeniami bliskimi 0, regeneracja wyłączona. Gracz-automat naciska `k` 200–300 ms po zobaczeniu zamachu. Uniki: suma z 5 przebiegów (zakres przebiegów); tempo: mediana (zakres).

| dodane RTT | uniki przed | uniki po | tempo przed | tempo po |
|---|---|---|---|---|
| 0 ms | 15/50, 30% (10–50) | 21/49, 43% (30–56) | 1,00× | 0,99× (0,99–1,00) |
| 250 ms | 42/50, 84% (70–90) | 46/50, 92% (90–100) | 1,00× (0,99–1,01) | 0,96× (0,96–0,97) |
| 400 ms | 18/45, 40% (22–44) | 40/40, 100% | 0,93× (0,92–0,93) | 0,81× (0,78–0,82) |
| 600 ms | 12/30, 40% (0–50) | 25/25, 100% | 0,64× (0,63–0,64) | 0,53× (0,53–0,55) |

- Tempo ogranicza paczka: jedno żądanie naraz, więc na obieg przypada najwyżej tyle ticków, ile ma paczka.
- Przy 0 ms paczki w obu wersjach mają 5–11 ticków, limit nie działa; różnica uników to rozrzut i model gracza (naciska tak szybko, że odskok bywa za wcześnie).
- Koszt przy 400 ms jest nieco większy niż w symulacji (0,81× wobec 0,85×), bo w pomiarze boss zamachuje się sam, bez strażników. Przy 250 ms symulacja dawała 0,99×, pomiar daje 0,96×.

## Sprawdzone
- `npm test`: 1278 testów, 1277 zielonych, 0 czerwonych, 1 pominięty.
- `online-process-db.integration.mjs` z `DBO_TEST_BROWSER=1` lokalnie: zielony; bez przekazania stanu w `play.mjs` czerwony (`[16,16,16]` zamiast `[10,10,10]`).
- Mutacje testów okien i zegara (interwał 200 ms, brak `acc`, `acc=0`, brak napisu, puls 100 ms, brak limitu, limit zawsze, zamach strażnika, stary ubytek czasu): każda daje czerwony test.

## Nie sprawdzone
Prawdziwe łącze mobilne i utrata pakietów, prawdziwi gracze, dotyk, zamachy strażników (poza zakresem decyzji).
