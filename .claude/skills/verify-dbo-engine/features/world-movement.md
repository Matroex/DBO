# Walk on the world map

A player walks the character around the map with WASD or the arrow keys; the server stores the position and the panel shows the tile (`Pozycja: X / Y`, `Gracze na polu (X, Y)`). In the database from `launch.sh` nobody can walk until an administrator approves the map geometry.

## Sub-features

- `world-approve` publishes and approves the world in the map editor (setup, once per database).
- `move-key` one key press moves one step (about 22 px; a tile is 32 px).
- `move-hold` a held key keeps walking.

## How to get to it (user POV)

- In game: `#nav` → `Świat`.

## Driving it with the built-in browser

Preconditions:

- A character is in game ([enter-game](enter-game.md)).
- Operator grants the account the admin role: `(. $S/env.sh && cd "$ENGINE" && node tools/grant-admin.mjs verify_<topic>)` prints `Administrator role granted`.

- **Confirm the block (optional).** On `Świat`, `document.getElementById('worldState').textContent` contains `Geometria niezatwierdzona — ruch zablokowany`; keys do nothing.
- **Open the editor.** `navigate` to `/world-editor-lab`, log in with the same account (`Login`, `Hasło`, `Zaloguj`).
- **Make a draft.** Publishing needs a change. Open `⚙️ Nazwa, wymiary i tło mapy`, append ` test` to `Nazwa`, press `Tab`, click `Zapisz mapy ●`.
- **Publish candidate.** Tab `Zapis i publikacja` → `Zapisz kandydata do publikacji`, then the same button again within a few seconds (it reads `Na pewno?`).
- **Approve.** `Sprawdź geometrię` (`Poprawne mapy: 26 / 26.`) → `Zatwierdź poprawne mapy`, twice the same way. Status: `Aktywowano zatwierdzoną wersję map.`
- **Back to the game.** `navigate` to `/play` (still logged in) → `Świat`. `#worldState` now reads `Geometria zatwierdzona`.
- **Read before.** `psql -c "SELECT c.name, l.map_id, l.position_x, l.position_y FROM character_world_location l JOIN characters c ON c.id=l.character_id"`. A fresh character stands at `720 / 550.4` (tile 22, 17).
- **Step.** `computer` `key` `d` once → `741.75 / 550.4`, `Pozycja: 23 / 17`. For more steps send separate `key` actions with `wait` 1 between them: three `s` presses moved y by 65.25.
- **Long walk (scripted, not player input).** To cross many tiles, hold a key with `javascript_tool`; 2 s of `a` moved about 8 tiles:

  ```js
  const fire=t=>document.body.dispatchEvent(new KeyboardEvent(t,{key:'a',bubbles:true,cancelable:true}));
  fire('keydown');await new Promise(r=>setTimeout(r,2000));fire('keyup');
  ```

  Say in the report that the walk was scripted.
- **Proof.** The `psql` read before and after, and a screenshot showing `Pozycja: X / Y`.

## Gotchas

- `key` with `repeat: 10` moves only one step: the presses arrive within milliseconds. Do not use `repeat` to walk.
- `#movementPad` is hidden when the pointer is a mouse (`any-pointer:fine`), so it is not available in the desktop pane.
- A short `key` press does work (`keydown` + immediate `keyup` still gives one step). If nothing moves, read `#worldState` before suspecting input.
