# Map audit baseline

Audit executed against engine-v2 commit 0fdbb6bdfd22b93df4d385f2eb00c76ac5e6bb46 using the retrieved pure JavaScript modules in an isolated V8 runtime. Imports/exports were adapted and structuredClone was substituted with a JSON clone for these JSON-compatible definitions. This is a diagnostic execution, not the Node test suite or database CI.

- 26 maps: 25 draft geometries, one missing (island).
- 23 spawn positions walkable in draft geometry; stadium blocked; island geometry missing; nowa-mapa-7 has no spawn.
- 13 directed portal definitions; 13 draft arrival positions walkable.
- One portal marker (highTowerForest, x=320, y=475.2) is itself blocked. This does not necessarily prevent use, because legacy interaction is strictly within 58 pixels, not on the marker.
- No geometry approved for production.

Do not silently change spawn or portal coordinates. Check reachable interaction range separately from marker collision. Obtain the island raster using original browser sampling; preserve the intentionally absent spawn on a linked-portal-only map unless game design specifies otherwise.

Legacy nativePaint declarations are empty and extraBlocked has no additional assignments in the inspected world.js. Future edits must be audited again. Conservative closed rectangle boundaries may differ from legacy point tests.
