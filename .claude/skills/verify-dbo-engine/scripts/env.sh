# Sourced by the other scripts. Disposable, local-only values: never point these at a real database.
ROOT=$(git rev-parse --show-toplevel)
ENGINE="$ROOT/engine-v3"
PROJECT=${DBO_VERIFY_PROJECT:-dbo-verify}
# Only dbo-verify* projects: never the default compose project, which may be the user's own data.
[[ "$PROJECT" =~ ^dbo-verify(-[a-z0-9]+)?$ ]] || { echo "DBO_VERIFY_PROJECT must be dbo-verify or dbo-verify-<a-z0-9 suffix>" >&2; exit 1; }
PG_CONTAINER="$PROJECT-postgres"
PG_PORT=${DBO_VERIFY_PG_PORT:-55432}
APP_PORT=${DBO_VERIFY_PORT:-3100}
# Marker in the server's command line: cleanup kills only a listener that carries it.
MARKER="$PROJECT-server"
export POSTGRES_PASSWORD=verify-disposable-only
export DATABASE_URL="postgresql://dboidle:verify-disposable-only@127.0.0.1:$PG_PORT/dboidle"
BASE="http://127.0.0.1:$APP_PORT"

compose(){ docker compose -p "$PROJECT" -f "$ENGINE/compose.yaml" "$@"; }

# PID listening on a TCP port, empty if none.
listener_pid(){
 if [ "${OS:-}" = Windows_NT ]; then
  netstat -ano | awk -v p=":$1" '$1=="TCP" && substr($2,length($2)-length(p)+1)==p && $4=="LISTENING"{print $5; exit}'
 else
  if command -v lsof >/dev/null; then lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | head -1
  elif command -v ss >/dev/null; then ss -Hltnp "sport = :$1" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2
  else echo "listener_pid needs lsof or ss" >&2; exit 1; fi
 fi
}
cmdline(){
 if [ "${OS:-}" = Windows_NT ]; then
  powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=$1').CommandLine"
 else
  ps -o args= -p "$1"
 fi
}
