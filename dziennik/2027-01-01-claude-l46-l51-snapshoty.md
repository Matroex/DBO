# [L46][L51] Snapshot świata tylko wtedy, gdy jest potrzebny

Harness: engine-v3/test/world-destinations-snapshot-db.integration.mjs, engine-v3/test/world-status-snapshot-db.integration.mjs, engine-v3/test/world-editor-http.test.mjs

Nauka: wynik liczony z publikacji świata trzymaj pod kluczem publikacji i zatwierdzonych map (`createPublicationMemo`), a same identyfikatory czytaj bez kolumny `snapshot`.

## Zrobione
- [L46] Cele teleportu GM liczone raz na publikację; przed użyciem pamięci jedno zapytanie o nagłówek, bez snapshotu.
- [L51] `GET /api/v1/gm/world-editor/published` czyta same identyfikatory (`WorldEditorPublication.status()`).

## Sprawdzone
- Pełny świat z repo, lokalnie, 50 wywołań: cele teleportu 169 kB snapshotu i mediana 9,8 ms → 0 B i 4,0 ms; status publikacji 338 kB i 9,7 ms → 0 B i 1,3 ms.
- Oba nowe testy padają na kodzie z Enginev3 i przechodzą po zmianie.
- `npm test`; `test:db` dla testów świata, limitu poziomu i wydania kreatora.
- Przeglądarka: w panelu GM przed zatwierdzeniem świata brak lokacji, po zatwierdzeniu w edytorze 25 lokacji i teleport na wyspę (zapis w bazie i audycie); edytor po przeładowaniu pokazuje aktywny świat.

## Nie sprawdzone
- Produkcyjne rozmiary świata i czasy pod obciążeniem.
- `online-process-db` i `starter-journey-db` wymagają osobnych baz; sprawdza je CI.
