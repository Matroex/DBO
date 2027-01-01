# [L9] Błąd ruchu nie ściąga mapy co krok, a chodzenie zgadza się z serwerem

Harness: engine-v3/test/wall-walk.test.mjs, engine-v3/test/online-process-db.integration.mjs

Nauka: `walkPace` liczy czas kroku od ostatniego ruchu potwierdzonego przez serwer (`settled`), bo serwer przesuwa `position_at` tylko po prawdziwym kroku. Dzięki temu skręt od ściany po kontrolnym żądaniu nie przewiduje dłuższego kroku niż serwer, a ruch wbrew przewidywanej ścianie zdejmuje czekanie na kontrolne żądanie i klient dogania nową geometrię. Błąd ruchu inny niż `world_movement_too_soon` i `world_publication_busy` czyści trzymane klawisze i wymaga nowego naciśnięcia; powtórki `keydown` (`event.repeat`) nie wznawiają ruchu.

Zrobione: `public/play.mjs` (`clearMovement` po błędzie, ignorowanie powtórek klawisza, `pace.settled`), `src/client/movement-input.mjs` (czas od potwierdzonego ruchu, natychmiastowy kolejny krok po ruchu wbrew przewidywanej ścianie), test pętli w `wall-walk.test.mjs` (stara geometria, skręt 250–600 ms po kontrolnym żądaniu), test przeglądarkowy w `online-process-db.integration.mjs` (409 `world_movement_busy` przerywa trzymanie, jedno `world-map`, ponowne naciśnięcie rusza).

Sprawdzone: `npm test` (1293 testów), `wall-walk.test.mjs` pada na kodzie sprzed poprawki (`przejechane px w 10 s: 130.5`, `cofnięcie po 300 ms: przewidziano 50.75, serwer 21.75`), test przeglądarkowy `online-process-db.integration.mjs` z `DBO_TEST_BROWSER=1` na jednorazowej bazie ze stosu weryfikacyjnego przechodzi, a na starym `public/play.mjs` pada (`błąd ruchu nie zatrzymał trzymanego kierunku`).

Co zostało: nic w zakresie zadania. Nie sprawdzano na fizycznym urządzeniu dotykowym ani przy realnych opóźnieniach sieci — pętla i serwer są symulowane w `wall-walk.test.mjs`, a przeglądarka działa lokalnie bez opóźnień.
