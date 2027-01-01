# Lekcja z T-056: testy okien wieży i Kaio, nie tylko sesji

Harness: engine-v3/test/tower-dialogs.test.mjs, engine-v3/eslint.config.mjs
Nauka: Gdy poprawka siedzi w oknie, test uruchamia okno, bo test samej sesji przechodzi także wtedy, gdy okno jej nie używa.

Zrobione: test uruchamia oba okna na atrapie strony i pada, gdy wysyłka idzie własnym timerem, znika `acc=0` przy pełnej kolejce albo napis „Czekam na serwer…”. Lint odrzuca w grze drugi argument `runManualTowerPulse` i `autoSend` (podmieniony timer). Kod gry bez zmian.

Zostało: nic nie pilnuje, że `play.mjs` w ogóle woła `runManualTowerPulse` zamiast własnego `setInterval`; `play.mjs` nie da się uruchomić w teście.
