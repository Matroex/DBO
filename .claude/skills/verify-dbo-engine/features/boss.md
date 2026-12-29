# Fight a map boss

A player walks up to a map boss, presses E, sees the boss panel with the wins left today and starts the fight. A GM prepares the character in the game, so no row is written to the database by hand.

## Sub-features

- `boss-prepare` GM adds levels and teleports the character to the boss map.
- `boss-panel` prompt `Naciśnij E — <boss>`, panel with `Pozostałe zwycięstwa dzisiaj: N/M`.
- `boss-fight` `Walcz`, the preparation window, the battle summary.

## How to get to it (user POV)

- `Świat` on `Las centralny` → walk to the boss → `E`.

## Driving it with the built-in browser

Preconditions:

- A character is in game ([enter-game](enter-game.md)) on an account with the admin role (`node tools/grant-admin.mjs verify_<topic>`, run as in [world-movement](world-movement.md), before that account logs in, or log in again after it); it gives both the GM menu and the map editor.
- The world geometry is approved (editor steps in [world-movement](world-movement.md)); without it the character cannot walk.

- **Pick the character.** `GM` → `#gmMailCharacterQuery` = character name → `#gmMailCharacterSearch` → select the character in `#gmMailRecipient`. The same choice drives the character tools.
- **Levels.** `#gmLevelCount` = `99` → the button in `#gmLevelsForm`. `#gmCharacterStatus` reads `Dodano poziomy: 99 · Poziom postaci: 100`.
- **Teleport.** `#gmDestination` = `centralForest` → the button in `#gmTeleportForm`: `Teleportowano do lokacji Las centralny.` Then `Świat`; the character stands at `Pozycja: 10 / 36`.
- **Reach the boss.** It stands still at tile 15.8 / 32 (`boss:` in `engine-v3/src/battle/world-legacy-maps.mjs`). Hold keys toward it ([world-movement](world-movement.md), scripted walk): from `10 / 36`, 1200 ms of `w` and then 1200 ms of `d` reached `15 / 30`. Stop when the prompt `Naciśnij E — Leśny Wojownik (Boss)` shows.
- **Panel.** `key` `e`. `#worldInteraction` shows the boss, level, `Pozostałe zwycięstwa dzisiaj: 3/3 · reset o 00:00` and `#forestBossFight`.
- **Fight.** Click `#forestBossFight`, then `⚔ Walcz` in the `Przygotowanie do walki` window. The summary reads `Walka zakończona!`; `Ukryj okno` (`#battleHide`) closes it.
- **Proof.** Screenshots of the panel and the summary, and `psql -c "SELECT encounter_id, state->>'outcome' AS outcome FROM active_world_battles"`.

## Gotchas

- A level 100 character without gear loses to the first hit (`outcome` = `loss`), and a loss does not use up a daily win. This recipe does not reach a victory, chests or an exhausted limit; report those as not verified in the browser.
- The summary of a lost boss fight shows zeros under monster-farm labels; read `outcome` from the database.
