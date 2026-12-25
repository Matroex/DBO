#!/usr/bin/env bash
# Tears down only what launch.sh/serve.sh created. Never touches $ROOT/evidence.
. "$(dirname "$0")/env.sh"
docker info >/dev/null 2>&1 || { echo "Docker daemon not reachable: nothing was cleaned. Start Docker and rerun." >&2; exit 1; }
pid=$(listener_pid "$APP_PORT") || exit 1
if [ -n "$pid" ]; then
 if cmdline "$pid" | grep -q "$MARKER"; then
  if [ "${OS:-}" = Windows_NT ]; then taskkill //PID "$pid" //F; else kill "$pid"; fi
 else
  echo "Port $APP_PORT belongs to PID $pid without marker $MARKER: left running." >&2
 fi
fi
compose down -v --remove-orphans || { echo "compose down failed" >&2; exit 1; }
left=$(docker ps -a --filter "label=com.docker.compose.project=$PROJECT" --format '{{.Names}}')
vols=$(docker volume ls --filter "label=com.docker.compose.project=$PROJECT" --format '{{.Name}}')
[ -z "$left$vols" ] && echo "Cleanup done." || { echo "Left over: $left $vols" >&2; exit 1; }
