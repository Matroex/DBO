# Lekcja po M12: limit zwycięstw, podgląd bossa i droga do bossa w przeglądarce

Harness: engine-v3/test/world-map-boss-db.integration.mjs, .claude/skills/verify-dbo-engine/features/boss.md, .claude/skills/verify-dbo-engine/features/README.md

Test bossa przechodził, gdy limit zwycięstw ignorował bonus z przedmiotu i gdy zapasowa ścieżka podglądu gubiła ekwipunek. Teraz oba przypadki są sprawdzane.

Przy okazji: `economy/` w `engine-v3/tools/owners.json` należy do działu Postać i ekwipunek, jak w `docs/agents/goals.md`.

Nauka: Stan postaci pod test w przeglądarce ustawiaj narzędziami GM, nie ręcznymi wpisami w bazie.
