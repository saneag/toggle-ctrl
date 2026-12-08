# Move to a VPS

Trigger: about 5 paying customers, or repeated home outages.

## Target

A small VPS (2 vCPU, 4 GB RAM, about 4–5 EUR per month) running the API and PostgreSQL. The home
server may keep the dashboard or development. Serve SDK traffic from a dedicated hostname such as
`api.toggle-ctrl.sanea.dev` behind Cloudflare so it can move independently of the dashboard.

## Steps

1. Create the VPS, install Docker, PostgreSQL 18, and the repository checkout. Copy `.env` and the
   backup passphrase file.
2. `docker login ghcr.io` with a `read:packages` token.
3. Lower the DNS TTL of the API hostname to 60 seconds a day before the move.
4. Put the API in maintenance: stop the API on the home server (`docker compose stop api web`).
5. Take a final backup there: `deploy/scripts/backup.sh`. Copy it to the VPS.
6. Restore on the VPS into an empty database: `deploy/scripts/restore.sh <file> <url> --force`.
7. Deploy the current commit: `deploy/scripts/deploy.sh <full-commit-sha>`.
8. Check `/api/health/ready` and `/api/sdk/v1/health` on the VPS directly.
9. Switch DNS (Cloudflare proxy on) to the VPS. Verify health through the public hostname and
   sign in on the dashboard.
10. Update the uptime monitor if the URLs changed.
11. Keep the old server read-only (API stopped, database untouched) for 48 hours, then remove it.
12. Set up the nightly backup cron and off-site copy on the VPS, and do a restore drill.
