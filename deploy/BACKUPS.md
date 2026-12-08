# Backups

Scripts live in `deploy/scripts`. They need `pg_dump`, `psql`, `gzip`, and `openssl` on the host.
Use PostgreSQL client tools of the same major version as the server (18 on the home server).

## Setup

1. Create a passphrase file and keep a copy in your password manager. Without it backups cannot be read.

   ```bash
   install -m 600 /dev/null ~/.toggle-ctrl-backup-passphrase
   openssl rand -base64 32 > ~/.toggle-ctrl-backup-passphrase
   ```

2. Add to `.env` in the checkout:

   ```
   BACKUP_DIR=/var/backups/toggle-ctrl
   BACKUP_PASSPHRASE_FILE=/home/alex/.toggle-ctrl-backup-passphrase
   # Optional off-site copy, for example a Backblaze B2 bucket configured in rclone:
   # BACKUP_RCLONE_REMOTE=b2:toggle-ctrl-backups
   ```

3. Run once by hand: `set -a; . ./.env; set +a; deploy/scripts/backup.sh`.
4. Add a nightly cron entry (`crontab -e`):

   ```
   15 3 * * * cd /home/alex/toggle-ctrl && set -a && . ./.env && set +a && deploy/scripts/backup.sh >> /var/log/toggle-ctrl-backup.log 2>&1
   ```

## Retention

`daily/` keeps 7 days, `weekly/` (Sundays) 28 days, `monthly/` (first of the month) about 6
months. The rclone copy uses `copy`, so old files are not deleted off-site. Set a lifecycle rule
in the storage bucket to expire them.

## Restore

```bash
export BACKUP_PASSPHRASE_FILE=~/.toggle-ctrl-backup-passphrase
deploy/scripts/restore.sh <backup-file> postgresql://user:pass@host:5432/toggle-ctrl-restore-scratch
```

The script refuses a database name that does not end in `-scratch` or `-test`. To restore over
a real database, stop the API first and pass `--force` as a third argument.

## Monthly restore drill

Do this once a month and write the date in the table.

- [ ] Create an empty scratch database: `createdb toggle-ctrl-restore-scratch`.
- [ ] Restore the newest backup into it with `restore.sh`.
- [ ] Check it: `psql toggle-ctrl-restore-scratch -c 'SELECT count(*) FROM "User"'` returns a plausible number.
- [ ] Drop the scratch database: `dropdb toggle-ctrl-restore-scratch`.

| Date | Backup file | Result |
| ---- | ----------- | ------ |
|      |             |        |

## Self-test

`bash deploy/scripts/test-backup.sh` runs a backup and restore round trip against a local
PostgreSQL (default `postgresql://postgres:postgres@localhost:5432/postgres`, override with
`ADMIN_URL`).
