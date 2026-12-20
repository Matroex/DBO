#!/usr/bin/env bash
# Runs the engine in the foreground. Start it with the Bash tool's run_in_background and keep the task id.
set -euo pipefail
. "$(dirname "$0")/env.sh"
cd "$ENGINE"
# Same runtime as compose's staging profile and test/staging-smoke.mjs: mode "lab", every module on.
# The trailing marker is ignored by the server and lets cleanup.sh recognise this process.
PORT="$APP_PORT" DBO_WORLD_RUNTIME=staging DBO_WORLD_LAB=1 node src/server.mjs "$MARKER"
