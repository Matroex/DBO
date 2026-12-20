# GM panel

An account with role `gm` gets the `GM` menu item and `Panel GM`: send mail and items to characters, add items straight to an inventory, edit a character's inventory and stats.

## Sub-features

- `gm-visible` `GM` appears only for `gm`/`admin` accounts.
- `gm-search` finds characters and items (2+ characters).
- `gm-grant` adds items directly to a character's inventory (`#gmGrantItem`).
- `gm-mail` sends a message with an optional attachment (`Wyślij wiadomość`).
- `gm-creator` link `Kreator zawartości gry ↗` (`/creator`) needs role `admin`; not covered here.

## How to get to it (user POV)

- In game: `#nav` → `GM`.

## Driving it with the built-in browser

Preconditions:

- Account granted before login: `(. $S/env.sh && cd "$ENGINE" && node tools/grant-gm.mjs verify_<topic>)` prints `Rola gm nadana`. Logged in and in game.

- **Open.** Click `button "GM"`. Heading `Panel GM`, section `Poczta i przedmioty`.
- **Find character.** `form_input` `#gmMailCharacterQuery` = character name; click `button "Szukaj postaci"`. `#gmMailRecipient` lists `<name> · LV 1`; select it.
- **Find item.** `form_input` `#gmMailItemQuery` = `rękawice`; click `button "Szukaj przedmiotu"`. `#gmMailStatus` reads `Wyniki: N` (N > 0; 16 on 2026-12-20); `#gmMailItem` lists `Rękawice Młodych Sayan (pvp-saiyan-1-rekawice)`; select it.
- **Quality.** `#gmMailQuality` fills with `Pospolity`...`Legendarny`; select `common`.
- **Grant.** Click `button "Dodaj bezpośrednio do ekwipunku"`. `#gmMailStatus` reads `Przedmioty dodane do ekwipunku.`
- **Proof.** Screenshot of the status; `psql -c "SELECT action, details FROM admin_audit ORDER BY created_at"` shows `local_gm_granted` and `character.inventory.grant` with the definition id; the item appears in [inventory-equip](inventory-equip.md).
- **Negative.** A non-GM account has no `GM` button; the API answers 403 (`test/staging-smoke.mjs` covers it).

## Gotchas

- Granting the role after login does nothing until the roster reloads (log out and in).
- Search under 2 characters only prints `Wpisz przynajmniej 2 znaki.`
- Item and quality must both be chosen, else `Wybierz odbiorcę, przedmiot, jakość i prawidłową ilość.`
