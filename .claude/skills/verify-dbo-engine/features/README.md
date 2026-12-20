# DBO Engine v3 verification map

The maintained source for verifying what a player sees in Engine v3. Read this index, then use the matching feature file as the recipe. Launch, Doctor, Evidence and Cleanup are in [`../SKILL.md`](../SKILL.md).

## Baseline preconditions

- `bash .claude/skills/verify-dbo-engine/scripts/doctor.sh` exits 0 (our server on `http://127.0.0.1:3100`, `<project>-postgres` migrated, mode `lab`; ports/project per `DBO_VERIFY_*` in `../SKILL.md`).
- The database is the empty one `launch.sh` made; accounts exist only if this run created them (the optional `staging-smoke.mjs` adds `smoke_*` accounts and characters).
- Never drive an instance that `doctor.sh` does not report as ours.

## Driving conventions

- Browser: built-in browser (`mcp__Claude_Browser__*`) on `http://127.0.0.1:3100/play`.
- Handles: element ids (`#creatorName`) and accessible names (`button "Zaloguj"`) as `read_page`/`find` show them. Click by `ref`, never by coordinates from an old screenshot.
- Re-run `find` after every click that changes the view; refs go stale.
- Set inputs with `form_input`.
- `$S` is `.claude/skills/verify-dbo-engine/scripts`. `psql -c "..."` in a recipe means the read-only DB view from `../SKILL.md` (Drive): `(. $S/env.sh && docker exec "$PG_CONTAINER" psql -U dboidle -d dboidle -c "...")`.
- Journeys build on each other: [auth](auth.md) → [create-character](create-character.md) → [enter-game](enter-game.md) → [inventory-equip](inventory-equip.md) / [gm-panel](gm-panel.md). Start a later journey by running the earlier ones with a fresh `verify_<topic>` login.

## Proof and skip reporting

- Capture the user action and the resulting state (screenshot pair), copied into `evidence/<YYYY-MM-DD>-<topic>/`.
- Mutations also need a read-only `psql` view of the stored rows.
- Record the feature file and entry point used with every artifact.
- Report an unreachable path with the attempted step and the unmet precondition. Do not report a skipped entry point as verified through another one.

## Feature entry contract

Each feature file: H1 title, one paragraph of user-visible behaviour, then `Sub-features`, `How to get to it (user POV)`, `Driving it with the built-in browser` (starts with `Preconditions:`), `Gotchas`.

## Features

- [Register and log in](auth.md): account creation, login, logout.
- [Create a character](create-character.md): race choice, name, roster card.
- [Enter the game](enter-game.md): roster → `/play` dashboard and the left menu.
- [Inventory and equipment](inventory-equip.md): bag, PvM/PvP loadouts, equipping an item.
- [GM panel](gm-panel.md): GM-only tools; granting an item to a character.
