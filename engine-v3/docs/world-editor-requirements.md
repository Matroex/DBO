# World editor requirement

All maps, including original story maps, must be editable in engine-v3. Existing maps are working content; preserve their current definitions on import and allow authorized GM editing rather than blocking engine development on minor geometry discrepancies.

The version 2 draft format exports all maps with stable IDs and collision geometry. No built-in map is permanently read-only. The editor must eventually expose background/terrain, dimensions, spawn, obstacles (including special shapes), NPCs, objects, encounter markers, enemy references, portals and quest references. Missing geometry is represented explicitly, not fabricated. Changes must be staged, validated and published with revision history and rollback; draft exports never enable gameplay automatically. The current code provides the draft model, not a complete graphical editor or persistence API.
