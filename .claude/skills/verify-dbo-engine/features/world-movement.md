# Walk on the world map

A player walks the character around the map with WASD or the arrow keys; the server stores the position and the panel shows the tile (`Pozycja: X / Y`, `Gracze na polu (X, Y)`). In the database from `launch.sh` nobody can walk until an administrator approves the map geometry.

## Sub-features

- `world-approve` publishes and approves the world in the map editor (setup, once per database).
- `move-key` a key press moves at most one step (about 22 px; a tile is 32 px).
- `move-hold` a held key keeps walking.

## How to get to it (user POV)

- In game: `#nav` → `Świat`.

## Driving it with the built-in browser

Preconditions:

- A character is in game ([enter-game](enter-game.md)).
- A second account `verify_<topic>_admin` for the editor, registered via [auth](auth.md) (no character needed), so the player keeps no GM badge in screenshots. The operator grants it the role: `(. $S/env.sh && cd "$ENGINE" && node tools/grant-admin.mjs verify_<topic>_admin)` prints `Administrator role granted`.
- `navigate` needs the full address with the port from `DBO_VERIFY_PORT` (default 3100); a bare path fails, and port 3000 is the user's dev server.

- **Confirm the block (optional).** On `Świat`, `document.getElementById('worldState').textContent` contains `Geometria niezatwierdzona — ruch zablokowany`; keys do nothing.
- **Open the editor.** `navigate` to `http://127.0.0.1:3100/world-editor-lab`, log in with the admin account (`Login`, `Hasło`, `Zaloguj`).
- **Make a draft.** Publishing needs a change. Open `⚙️ Nazwa, wymiary i tło mapy`, `form_input` `#mapName` = `Błękitna Laguna test`, click `Zapisz mapy ●`.
- **Publish candidate.** Tab `Zapis i publikacja` → `Zapisz kandydata do publikacji`, `wait` 1, then the same button again (it reads `Na pewno?`). A second click sooner than 700 ms is ignored, also inside `browser_batch`; much later the confirmation expires.
- **Approve.** `Sprawdź geometrię` (`Poprawne mapy: 26 / 26.`) → `Zatwierdź poprawne mapy`, twice the same way (`wait` 1 between). Status: `Aktywowano zatwierdzoną wersję map.`
- **Back to the game.** `navigate` to `http://127.0.0.1:3100/play` (the player is still logged in) → `Wejdź do gry` if the roster shows → `Świat`. `#worldState` now reads `Geometria zatwierdzona`.
- **Read before.** `psql -c "SELECT c.name, l.map_id, l.position_x, l.position_y FROM character_world_location l JOIN characters c ON c.id=l.character_id"`. A fresh character stands at `720 / 550.4` (tile 22, 17).
- **Step.** `computer` `key` `d`, `wait` 1, then read `#worldState`: a step gives `742 / 550` (database `741.75 / 550.4`, `Pozycja: 23 / 17`). A short press is often lost: if the position did not change, press again. One key per action, check after each.
- **Scripted walk (not player input).** If several presses in a row are lost, or to cross many tiles, hold a key with `javascript_tool`. 200 ms of `d` gave one step; 2 s of `a` moved about 8 tiles:

  ```js
  const fire=t=>document.body.dispatchEvent(new KeyboardEvent(t,{key:'d',bubbles:true,cancelable:true}));
  fire('keydown');await new Promise(r=>setTimeout(r,200));fire('keyup');
  ```

  Say in the report that the walk was scripted.
- **Proof.** The `psql` read before and after, and a screenshot showing `Pozycja: X / Y`. In the report say that a second account got the admin role and that the map is now named `Błękitna Laguna test`.

## Gotchas

- `key` with `repeat: 10` moves only one step: the presses arrive within milliseconds. Do not use `repeat` to walk.
- `#movementPad` is hidden when the pointer is a mouse (`any-pointer:fine`), so it is not available in the desktop pane.
- Why a short press gets lost: `keydown` plans the step with `setTimeout(…, 0)` and `keyup`, sent under 1 ms later, removes the key. The step happens only if the timer fires first; in one run it fired about 50 ms later and 9 presses in a row did nothing. This is not a movement bug.
- Two separate causes of "nothing moves": unapproved geometry (`#worldState` says so) and the lost press above (`#worldState` says `Geometria zatwierdzona`).
