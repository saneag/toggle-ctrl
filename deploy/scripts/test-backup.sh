#!/usr/bin/env bash
# Round trip check: back up a scratch database, restore it into another, compare rows.
# Needs a local PostgreSQL. Override ADMIN_URL if the default does not fit.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
admin_url="${ADMIN_URL:-postgresql://postgres:postgres@localhost:5432/postgres}"
base="${admin_url%/*}"
work="$(mktemp -d)"
source_db="backup-source-scratch"
target_db="backup-target-scratch"

cleanup() {
  psql "$admin_url" -qc "DROP DATABASE IF EXISTS \"$source_db\"" -c "DROP DATABASE IF EXISTS \"$target_db\"" || true
  rm -rf "$work"
}
trap cleanup EXIT

psql "$admin_url" -qc "DROP DATABASE IF EXISTS \"$source_db\"" -c "DROP DATABASE IF EXISTS \"$target_db\""
psql "$admin_url" -qc "CREATE DATABASE \"$source_db\"" -c "CREATE DATABASE \"$target_db\""
psql "$base/$source_db" -qc "CREATE TABLE items (id int PRIMARY KEY, name text)" \
  -c "INSERT INTO items VALUES (1, 'one'), (2, 'two')"

echo "test-passphrase" > "$work/passphrase"
export BACKUP_PASSPHRASE_FILE="$work/passphrase"

file="$(DATABASE_URL="$base/$source_db" BACKUP_DIR="$work/backups" "$here/backup.sh")"
"$here/restore.sh" "$file" "$base/$target_db"

count="$(psql "$base/$target_db" -Atc "SELECT count(*) FROM items")"
[ "$count" = "2" ] || { echo "FAIL: expected 2 rows, found $count" >&2; exit 1; }

if "$here/restore.sh" "$file" "$base/postgres" 2>/dev/null; then
  echo "FAIL: restore into a non-scratch database was allowed" >&2
  exit 1
fi

echo "PASS: backup and restore round trip"
