# [CI] Losowe padanie testu edytora świata (zapis po konflikcie)
Harness: engine-v3/test/browser-page.test.mjs, engine-v3/test/online-process-db.integration.mjs, engine-v3/eslint.config.mjs, AGENTS.md
Nauka: gdy w teście przeglądarkowym znika ostatnia trasa (`{times:1}` po użyciu, `unroute`), Playwright wyłącza przechwytywanie i żądanie wysłane w tej chwili potrafi utknąć w przeglądarce. Karty otwieramy przez `isolatedPage()` z `engine-v3/test/browser-page.mjs`.

Objaw: `#status` pusty, „Zapisz mapy ●” zablokowany przez 12 s (runy 51687282759 i 51754489316). Gra i serwer działały poprawnie: `GET /api/v1/gm/world-editor`, wysyłany zaraz po podstawionym 409, nigdy nie docierał do serwera.

Dowód (runner `ubuntu-24.04`, Playwright 1.56.1, mała strona: zapis z 409, potem GET i drugi zapis):
- `{times:1}`: 5 zawieszeń w pierwszych 590 próbach, każde na GET, serwer nic nie dostał ([run 51846590433](https://github.com/Matroex/DBO/actions/runs/51846590433));
- stała trasa zamiast `{times:1}`: 0 na 3000 (ten sam run);
- `{times:1}` w karcie z `isolatedPage()`: 0 na 3000 ([run 51847039292](https://github.com/Matroex/DBO/actions/runs/51847039292)).

Lokalnie w Edge na Windows błąd nie wystąpił (1600 prób), więc trzeba go sprawdzać na runnerze.

Zrobione: `isolatedPage()` trzyma na kontekście trasę, która nic nie łapie, więc przechwytywanie nie jest wyłączane (obejmuje też karty otwarte przez stronę); reguła lintu zabrania w testach `browser.newPage` oraz `newContext`/`launchPersistentContext` na dowolnym obiekcie; `test/browser-page.test.mjs` (w `npm test`) pada bez trasy na kontekście; z testu usunięty diagnostyczny `catch`. Timeoutów nie zmieniałem. Cały `online-process-db` z poprawką przeszedł lokalnie (Edge).
