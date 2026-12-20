#!/usr/bin/env bash
# Read-only: is this instance ours, current and worth driving? Exit 0 only when every check passes.
. "$(dirname "$0")/env.sh"
fail=0
ok(){ echo "ok   $*"; }
bad(){ echo "FAIL $*"; fail=1; }

docker info >/dev/null 2>&1 && ok "docker daemon" || bad "docker daemon not reachable"
label=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}} {{.State.Health.Status}}' "$PG_CONTAINER" 2>/dev/null)
[ "$label" = "$PROJECT healthy" ] && ok "postgres $PG_CONTAINER (project $PROJECT) healthy" || bad "postgres container: '${label:-missing}'"
applied=$(docker exec "$PG_CONTAINER" psql -U dboidle -d dboidle -tAc 'SELECT count(*) FROM schema_migrations' 2>/dev/null)
files=$(ls "$ENGINE/migrations" | grep -cE '^[0-9]{3}_[a-z0-9_]+\.sql$')
[ "$applied" = "$files" ] && ok "migrations $applied/$files" || bad "migrations applied '${applied:-?}' vs files $files (rerun node tools/migrate.mjs)"
pid=$(listener_pid "$APP_PORT") || exit 1
if [ -z "$pid" ]; then bad "nothing listens on $APP_PORT (start serve.sh)"
elif cmdline "$pid" | grep -q "$MARKER"; then ok "port $APP_PORT owned by our server (PID $pid)"
else bad "port $APP_PORT owned by PID $pid without marker $MARKER: not ours, do not drive or kill it"; fi
ready=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/v1/ready")
[ "$ready" = 200 ] && ok "/api/v1/ready 200" || bad "/api/v1/ready $ready"
runtime=$(curl -s "$BASE/api/v1/runtime")
node -e 'const r=JSON.parse(process.argv[1]);process.exit(r.databaseReady===true&&r.mode==="lab"?0:1)' "$runtime" 2>/dev/null && ok "/api/v1/runtime databaseReady, mode lab" || bad "/api/v1/runtime: ${runtime:-no answer}"
echo "rev  $(git -C "$ROOT" rev-parse --short HEAD) $(git -C "$ROOT" status --short | wc -l | tr -d ' ') uncommitted file(s)"
exit $fail
