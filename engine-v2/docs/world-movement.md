# World movement geometry foundation

Internal, pure validation of a single straight segment in trusted pixel-space geometry. Rejects invalid coordinates, map boundaries, overlong steps and intersections with closed obstacle rectangles, including crossing an obstacle with both endpoints outside it. No public route is enabled.

The normalized geometry contract is not yet a legacy map importer. Existing published maps contain explicit blocked rectangles, edgeBlock scenery and portal/quest data; all collision sources, actor dimensions, spawn validation and legacy movement timing must be audited before enabling movement. The per-step distance is not itself a speed/rate limit. Server-derived timing, serialized position persistence, authenticated commands, encounter proximity, portal authorization and recovery remain prerequisites. No gameplay constants have been selected.
