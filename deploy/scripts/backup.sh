#!/usr/bin/env bash
# Encrypted PostgreSQL backup with 7 daily, 4 weekly and 6 monthly copies.
# Needs: DATABASE_URL, BACKUP_DIR, BACKUP_PASSPHRASE_FILE. Optional: BACKUP_RCLONE_REMOTE.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL}"
: "${BACKUP_DIR:?Set BACKUP_DIR}"
: "${BACKUP_PASSPHRASE_FILE:?Set BACKUP_PASSPHRASE_FILE}"

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly" "$BACKUP_DIR/monthly"
name="toggle-ctrl-$(date -u +%Y%m%dT%H%M%SZ).sql.gz.enc"
file="$BACKUP_DIR/daily/$name"

pg_dump --no-owner --dbname="$DATABASE_URL" \
  | gzip \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass "file:$BACKUP_PASSPHRASE_FILE" -out "$file.partial"
mv "$file.partial" "$file"

# Sunday (7) and the first of the month also keep a longer-lived copy.
if [ "$(date -u +%u)" = "7" ]; then cp "$file" "$BACKUP_DIR/weekly/$name"; fi
if [ "$(date -u +%d)" = "01" ]; then cp "$file" "$BACKUP_DIR/monthly/$name"; fi

find "$BACKUP_DIR/daily" -name '*.enc' -mtime +7 -delete
find "$BACKUP_DIR/weekly" -name '*.enc' -mtime +28 -delete
find "$BACKUP_DIR/monthly" -name '*.enc' -mtime +186 -delete

if [ -n "${BACKUP_RCLONE_REMOTE:-}" ]; then
  rclone copy "$BACKUP_DIR" "$BACKUP_RCLONE_REMOTE"
fi

echo "$file"
