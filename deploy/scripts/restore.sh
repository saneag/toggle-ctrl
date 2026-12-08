#!/usr/bin/env bash
# Restore an encrypted backup into a database.
# Usage: restore.sh <backup-file> <target-database-url> [--force]
# Needs: BACKUP_PASSPHRASE_FILE. Without --force the database name must end in -scratch or -test.
set -euo pipefail

backup_file="${1:?Usage: restore.sh <backup-file> <target-database-url> [--force]}"
target_url="${2:?Usage: restore.sh <backup-file> <target-database-url> [--force]}"
: "${BACKUP_PASSPHRASE_FILE:?Set BACKUP_PASSPHRASE_FILE}"

database="${target_url##*/}"
database="${database%%\?*}"
if [ "${3:-}" != "--force" ] && [[ ! "$database" =~ -(scratch|test)$ ]]; then
  echo "Refusing to restore into '$database'. Use a name ending in -scratch or -test, or pass --force." >&2
  exit 1
fi

openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$backup_file" \
  | gunzip \
  | psql --set ON_ERROR_STOP=1 --quiet --dbname="$target_url" > /dev/null

echo "Restored $backup_file into $database"
