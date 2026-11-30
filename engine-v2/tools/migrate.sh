#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
{
 printf '%s\n' 'BEGIN;' 'SELECT pg_advisory_xact_lock(21472026);' 'CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());'
 printf '%s\n' 'CREATE TEMP TABLE known_migrations(version text PRIMARY KEY) ON COMMIT DROP;'
 for file in migrations/[0-9][0-9][0-9]_*.sql; do
  version=$(basename "$file" .sql)
  case "$version" in *[!a-zA-Z0-9_]*) exit 1;; esac
  printf '%s\n' "INSERT INTO known_migrations VALUES ('$version');"
 done
 printf '%s\n' "DO \$\$ BEGIN IF EXISTS (SELECT version FROM schema_migrations EXCEPT SELECT version FROM known_migrations) THEN RAISE EXCEPTION 'Unknown database migration; refusing downgrade'; END IF; END \$\$;"
 for file in migrations/[0-9][0-9][0-9]_*.sql; do
  version=$(basename "$file" .sql)
  case "$version" in *[!a-zA-Z0-9_]*) exit 1;; esac
  printf '%s\n' "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version='$version') AS pending" '\gset' '\if :pending'
  cat "$file"
  printf '%s\n' "INSERT INTO schema_migrations(version) VALUES ('$version');" '\endif'
 done
 printf '%s\n' 'COMMIT;'
} | docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U dboidle -d dboidle
