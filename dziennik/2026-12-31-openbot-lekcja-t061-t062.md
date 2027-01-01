# Lekcje T-061 i T-062: odczyt po id z prototypu, blokada w declareWar

Harness: engine-v3/tools/own-key-rule.mjs, engine-v3/test/guild-war-declare-fight-db.integration.mjs
Nauka: id z bazy i treści admina może brzmieć `constructor`, więc `obj[x.id] ?? 0` na zwykłym obiekcie oddaje funkcję z prototypu (PR 199). Test wyścigu, który sprawdza tylko brak błędu, nie widzi, że blokada zniknęła, gdy ratuje ją ponawianie (PR 201).

Zrobione: lint `local/own-key` zgłasza domyślany (`??`, `||`) odczyt po `.id`/`*Id`/`*_id` w `src/`. Stare miejsca są zamrożone w `eslint-suppressions.json`, nowe nie przejdą. Test wojen ma przypadek 5: wypowiedzenie czeka na zajętego członka i nie trzyma wtedy gildii.

Sprawdzone: bez pierwszej blokady członków w pętli `declareWar` przypadek 5 pada; z nią przechodzi 3/3. Reguła zgłasza linię medali z PR 199.

Zostało: błąd w `medals.mjs` (osobne zlecenie; po poprawce `npm run lint -- --prune-suppressions`). Lint nie widzi odczytów bez `??`/`||` ani `public/`.
