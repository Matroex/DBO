## 2027-01-01 — Claude — Id z panelu admina a prototyp obiektu

Harness: engine-v3/test/own-key-ids.test.mjs
Nauka: mapę po id z panelu admina czytaj przez `ownValue` z `src/domain/own.ts`; `mapa[id]??x` dla id „constructor” zwraca funkcję zamiast `x`. Pilnuje `local/own-key`.

- Zrobione: odczyty w `src/` przez `ownValue`, w `public/` przez `Object.hasOwn`. Test `own-key-ids.test.mjs` (7 przypadków) pada na starym kodzie. Dług `local/own-key` zmalał; zasady gry i dane bez zmian.
- Sprawdzone: `npm test`, `test:db` dla dotkniętych usług, w przeglądarce ładowanie zmienionych modułów i `sellTotal` oraz nazwy wiedzy z id „constructor”.
- Zostało: w długu są odczyty po stałych listach (planety gildii, kategorie odrodzenia, układ walki, sety, pule form). `local/own-key` nie widzi kluczy o innych nazwach (`key`, `slot`) ani `public/`. Panel admina nadal przyjmuje takie id.
