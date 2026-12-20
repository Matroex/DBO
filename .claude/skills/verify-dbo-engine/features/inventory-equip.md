# Inventory and equipment

A player sees the bag (`Ekwipunek`) and two loadouts, `Wyposażenie (PvM)` and `Ekwipunek (PvP)`, and equips an item by clicking it in the bag.

## Sub-features

- `inv-open` opens the equipment page.
- `inv-loadout` switches PvM/PvP loadouts (`data-loadout="main"` / `"pvp"`).
- `inv-equip` moves an item from the bag to its slot.
- `inv-unequip` takes it off again (`#unequip`, `Zdejmij`).

## How to get to it (user POV)

- In game: `#nav` → `Postać` → `Ekwipunek`.

## Driving it with the built-in browser

Preconditions:

- In game ([enter-game](enter-game.md)). A fresh character has an empty bag, so put an item in first through the real GM tool ([gm-panel](gm-panel.md)), e.g. `Rękawice Młodych Sayan (pvp-saiyan-1-rekawice)`, quality `Pospolity`.

- **Open.** Click `button "Postać"`, then `button "Ekwipunek"`. Heading `Wyposażenie`, `0 / 15 założonych przedmiotów - PvM`, slots (`Rękawice`, `Buty`, ...), and the bag with page tabs `I`–`VI`.
- **Bag.** The granted item is a bag button named after it (`button "Rękawice Młodych Sayan"`, tooltip `... +0 · Pospolity ×1`).
- **Loadout.** PvP items go to the PvP set: click `button "Ekwipunek (PvP)"`, then `find` the item again (refs are stale).
- **Equip.** Click the bag item. Status `#eqSelection` reads `Założono: Rękawice Młodych Sayan` and the `Rękawice` slot shows the item.
- **Proof.** Screenshots of the bag before and the slot after; `psql -c "SELECT definition_id, quality_id, bag_slot, equipment_slot FROM inventory_items i JOIN characters c ON c.id=i.character_id WHERE c.name='<name>'"` shows `equipment_slot = pvp:rekawice`, `bag_slot` empty.

## Gotchas

- Without an item there is nothing to equip; the journey needs the GM grant (or a drop from play) first. Report it as blocked otherwise, do not insert rows.
- Switching loadouts re-renders the bag.
