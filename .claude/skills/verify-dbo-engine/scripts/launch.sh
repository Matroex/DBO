#!/usr/bin/env bash
# Prepares an empty, isolated stack: Postgres (compose project dbo-verify), deps, build, migrations.
# Starts no server: run serve.sh in the background afterwards.
set -euo pipefail
. "$(dirname "$0")/env.sh"

docker info >/dev/null 2>&1 || { echo "Docker daemon not reachable. Start Docker Desktop and retry." >&2; exit 1; }
if docker ps -a --format '{{.Names}}' | grep -qx "$PG_CONTAINER"; then
 echo "$PG_CONTAINER already exists: run doctor.sh to reuse it, or cleanup.sh to start over." >&2; exit 1
fi
for port in "$PG_PORT" "$APP_PORT"; do
 pid=$(listener_pid "$port")
 [ -z "$pid" ] || { echo "Port $port is taken by PID $pid (not ours). Set DBO_VERIFY_PG_PORT / DBO_VERIFY_PORT to free ports." >&2; exit 1; }
done

# compose.yaml publishes a fixed 5432, often taken; `run` skips service ports, so publish our own.
compose run -d --name "$PG_CONTAINER" --publish "127.0.0.1:$PG_PORT:5432" postgres
for i in $(seq 60); do
 [ "$(docker inspect -f '{{.State.Health.Status}}' "$PG_CONTAINER")" = healthy ] && break
 [ "$i" = 60 ] && { echo "$PG_CONTAINER not healthy after 60 s; see docker logs $PG_CONTAINER" >&2; exit 1; }
 sleep 1
done

cd "$ENGINE"
npm install --ignore-scripts --no-audit --no-fund --package-lock=false
npm run build
# Healthy can still mean the image's init server (socket only); retry until TCP migrations succeed.
for i in $(seq 10); do
 node tools/migrate.mjs && break
 [ "$i" = 10 ] && { echo "Migrations failed" >&2; exit 1; }
 sleep 2
done
echo "Launch prepared. Next: run serve.sh in the background, then doctor.sh."
