# Enter the game

A player enters the game with a character and sees the HUD (name, level, HP/KI, wallets) and the dashboard `Pulpit` with the left game menu.

## Sub-features

- `enter-play` opens the game view for the chosen character.
- `enter-nav` switches pages through the left menu (`#nav`).
- `enter-switch` returns to the roster with `Zmień postać`.

## How to get to it (user POV)

- Roster card → `Wejdź do gry`.

## Driving it with the built-in browser

Preconditions:

- A character exists ([create-character](create-character.md)).

- **Enter.** Click `button "Wejdź do gry"`, wait ~3 s. The HUD shows the character name and `Poziom 1`, HP `301 / 301`, KI `500 / 500` for a fresh Saiyan; the main panel is `Pulpit` with `PULPIT WOJOWNIKA`.
- **Menu.** `#nav` (`Menu gry`) holds buttons `Świat`, `Postać`, `Aktywności`, `Wzmocnienia`, `Społeczność`, `Gildia`, `Poczta`, `Baza wiedzy`, and `GM` for GM accounts only. Categories with `›` open a submenu; e.g. `Postać` → `Ekwipunek`.
- **Back.** Click `button "Zmień postać"` (`#switchCharacter`). The roster returns.
- **Proof.** Screenshot of the dashboard with the HUD name visible.

## Gotchas

- `GM` appears only if the account had the role when the roster loaded.
- `Baza wiedzy` is always disabled; do not click it or wait for it.
