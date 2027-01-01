#!/usr/bin/env bash
# Runs the engine in the foreground. Start it with the Bash tool's run_in_background and keep the task id.
set -euo pipefail
. "$(dirname "$0")/env.sh"
cd "$ENGINE"
# Same runtime as compose's staging profile and test/staging-smoke.mjs: mode "lab", every module on.
# Same libuv pool as the engine image (T-059), read from its Dockerfile so that the two cannot drift.
pool=$(sed -n 's/^ENV UV_THREADPOOL_SIZE=\([0-9][0-9]*\).*/\1/p' Dockerfile)
[ -n "$pool" ] || { echo "engine-v3/Dockerfile no longer sets UV_THREADPOOL_SIZE" >&2; exit 1; }
# The trailing marker is ignored by the server and lets cleanup.sh recognise this process.
PORT="$APP_PORT" DBO_WORLD_RUNTIME=staging DBO_WORLD_LAB=1 UV_THREADPOOL_SIZE="$pool" node src/server.mjs "$MARKER"
