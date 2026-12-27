---
name: verify-dbo-races
description: Check that concurrent player actions in engine-v3 never create or destroy items or gold. Runs the real service code on a throwaway PostgreSQL in every SQL-statement order (bounded). Use after any change to market, warehouse/capsule storage, inventory, mail claim, wallet, character delete, their row or advisory locks, or their transaction boundaries, and when a player reports a duplicated or vanished item or gold.
---

# Concurrent item and gold safety

**Promise:** two player actions that run at the same time give the same result as running them one after the other, so nothing is duplicated, lost or spent twice.

The check is a stateless model checker over the real code, not a model of it (why: `docs/adr/0004-wyscigi-na-prawdziwym-kodzie.md`). One step is one `client.query()` call. `explore.mjs` holds every query of each action and releases them one at a time, depth-first, with a limit on preemptions (switching away from an action that could continue). It watches `pg_blocking_pids` to know when an action really waits on a lock. Every order must satisfy:

0. Each action succeeds in at least one one-after-the-other run. An action that always fails checks nothing (the failure reads `nie udała się w żadnej kolejności`).
1. Action results and final database state equal those of some one-after-the-other run.
2. Gold (wallets + market commission + paid warehouse openings) and item quantities (bag, equipment, warehouse, capsule, open offers, unclaimed mail) stay the same. The `destroy` scenario skips this rule (`spendsItems`).
3. One bag cell never holds two different stacks.

## Run

Needs Docker running. From `engine-v3/` (after `npm ci`):

```bash
npm run test:db -- ../.claude/skills/verify-dbo-races/races.mjs
```

`test:db` builds, starts `postgres:17` on a free port, migrates, runs and removes the container. `RACE_PREEMPTIONS` (default 2) sets the bound and must be at least 1 (with 0 the self-test fails); 1 takes about a minute. 2 took 452 s for 4143 orders on the developer PC (2026-12-27). `RACE_ONLY=<part of a scenario name>` runs one scenario (the self-test always runs). In PowerShell: `$env:RACE_PREEMPTIONS=1`.

A pass prints, per scenario, how many orders ran and `wszystkie` (all orders within the bound). `UCIĘTE na limicie` means the 20000 cap cut the search, so that scenario is not verified. This is not part of CI or `npm test`.

## Read a failure

The output is the counterexample: which action ran which SQL, in order, then each action's result, the state before and after, and the allowed one-after-the-other results.

- **Real bug:** every step is a query the product sends, so the order can happen in production. Find the first place where one action acts on a row it read before the other changed it, and report it with the steps in plain words. Do not edit the scenario, the invariant or the bound to make it pass. Say what is actually wrong by comparing the state: a different error code with the same gold and items is a changed outcome, not duplication.
- **Harness error:** `replay diverged` (an action's queries depend on randomness or time), `operations did not settle` (an action waits on something other than a database lock or a query), a failure that already appears in a one-after-the-other run with an empty "Dozwolone" list (either the invariant is wrong for this scenario or the bug needs no race; check by hand which), or an error from seeding after a schema or content-rule change.
- A new failure outcome such as `deadlock` is a finding too: no serial run produces it.

## Coverage

Confirmed against commit `94607254`. Move this forward only after you have read the diff of the files below since that commit and confirmed the scenarios and `totals()` still describe them:

```bash
git diff 94607254 -- engine-v3/migrations \
  engine-v3/src/battle/world-gameplay-lock.mjs \
  engine-v3/src/character/character-box.mjs \
  engine-v3/src/character/mail.mjs \
  engine-v3/src/character/market.mjs \
  engine-v3/src/character/premium-effects.mjs \
  engine-v3/src/character/service.mjs \
  engine-v3/src/character/shop.mjs \
  engine-v3/src/character/spirit-session.mjs \
  engine-v3/src/character/storage.mjs \
  engine-v3/src/character/travel.mjs \
  engine-v3/src/content/chest-rules.mjs \
  engine-v3/src/content/content-cache.mjs \
  engine-v3/src/content/fishing-rules.mjs \
  engine-v3/src/content/market-rules.mjs \
  engine-v3/src/content/storage-rules.mjs \
  engine-v3/src/content/usable-rules.mjs \
  engine-v3/src/economy/wallet.mjs \
  engine-v3/src/inventory/equipment.mjs \
  engine-v3/src/inventory/inventory-http.mjs \
  engine-v3/src/inventory/item-view.mjs \
  engine-v3/src/inventory/ki-energy.mjs \
  engine-v3/src/inventory/repository.mjs \
  engine-v3/src/client/inventory-view.mjs \
  engine-v3/src/client/item-categories.mjs
```

| Code | Actions in `races.mjs` |
|---|---|
| `character/market.mjs` `changeMarket` | list, buy, cancel (items only, not cards) |
| `character/storage.mjs` `StorageService.move`, `.unlock`, `CapsuleService.move`, `moveStored` | warehouse and capsule move, warehouse opening |
| `character/mail.mjs` `claimMailAttachment` | claim |
| `inventory/inventory-http.mjs` `inventoryHandler` | equip, destroy |
| `character/service.mjs` `CharacterService.remove`, `detachCharacter` | delete the seller |
| `economy/wallet.mjs` `changeWallet`; `inventory/repository.mjs` `grantItem`, `restackBag`, `destroyBagItem`, `nextBagCell`; `inventory/equipment.mjs` `equipItem` | through the actions above |

**Not covered:** NPC shop, smithing and upgrades, usable items and chests, card listings, quest and battle rewards, the battle settlement worker, tournaments, guild deposits, GM tools, character box transfer, three or more actions at once, orders that need more preemptions than the bound, and failures such as a dropped connection or a server crash.

## Add a scenario

Add one entry to `scenarios` in `races.mjs`: seed with `w.player`, `w.item`, `w.offer`, `w.stored`, `w.mail`, `w.storage`, then return `[names, operations]`. An operation is `pool => Promise<string>` that calls the product entry point with that pool; never copy the product's SQL or transaction into the scenario. New kinds of item or gold storage go into `state()` and `totals()`. Then prove it can fail: remove the lock it depends on, run with `RACE_ONLY`, see it fail, restore.

Proven this way: dropping the seller from the character lock and `FOR UPDATE` on the offer in `changeMarket` duplicates items in "kupno i wycofanie tej samej oferty" (3 become 6; "dwóch kupuje tę samą ofertę" only changes the second buyer's error code); dropping the account advisory lock in `StorageService.change` fails the shared-warehouse scenario.
