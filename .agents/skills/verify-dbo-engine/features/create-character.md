# Create a character

From the roster a player opens the creator, picks a race, names the character and gets a new roster card at level 1.

## Sub-features

- `create-open` opens the creator dialog (`#createDialog`).
- `create-race` selects one of the enabled races.
- `create-save` creates the character and shows its card.
- `create-cancel` closes the creator without creating anything.

## How to get to it (user POV)

- Roster (`Wybór postaci`) → card `+ Nowa postać`.

## Driving it with the built-in browser

Preconditions:

- Logged in on the roster via [auth](auth.md); the account has a free slot (new accounts: 0/5).

- **Open creator.** Click `button "+ Nowa postać"`. Dialog `Wybierz rasę wojownika` lists races in `#creatorRaces`; `Postacie na koncie: 0/5`.
- **Pick race.** Click `button "Wybierz Saiyan"` (or `Wybierz Ziemianin`). The card shows `Wybrano`.
- **Name.** `form_input` `#creatorName` = 3-20 characters, e.g. `Verify<Topic>`.
- **Create.** Click `button "Rozpocznij"`. The dialog closes; the roster shows a card with the name, race `Saiyan`, `Poziom 1`, buttons `Wejdź do gry` and `Usuń postać <name>`; counter `1/5`.
- **Cancel.** Reopen, then click `button "Anuluj"` (`#createCancel`). No new card.
- **Proof.** Screenshots of the filled creator and the roster card; `psql -c "SELECT name, race_id, level FROM characters WHERE name='<name>'"`.

## Gotchas

- `Demon Mrozu`, `Nameczanin`, `Majin` show `Wkrótce` and are disabled.
- Errors land in `#createError` (role alert) inside the dialog.
- The browser viewport grew after the dialog opened; take a fresh screenshot before any coordinate work.
