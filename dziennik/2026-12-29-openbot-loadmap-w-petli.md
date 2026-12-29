# Lint: loadMap w pętli

Harness: engine-v3/eslint.config.mjs
Nauka: `loadMap` wołane dla każdego wiersza to N+1; lint to teraz odrzuca, dawne dwa miejsca są zamrożone w `eslint-suppressions.json`.

- Zrobione: `no-restricted-syntax` dla `src/**/*.mjs` (pętle i callbacki `map`/`filter`/…); wyjątek `world-map-names.mjs`.
- Zamrożone: `hunter.mjs` (idzie w M24) i `dragon-balls.mjs` (pamięta mapę po `mapId`). Po naprawie: `npm run lint -- --prune-suppressions`.
- Sprawdzone: na kodzie sprzed M22 reguła zgłasza `quest-service.mjs:344`, `:349` i `dragon-balls.mjs:73`.
- Nie łapie: wywołania przez funkcję pomocniczą w pętli ani pod inną nazwą.
