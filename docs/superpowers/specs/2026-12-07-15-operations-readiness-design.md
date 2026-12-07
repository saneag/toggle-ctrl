# 15 Operations readiness

Status: Draft for review. Depends on: 04 (health endpoint). Blocks: taking paying customers.

## Goal

Run the hosted service reliably enough that customers can pay for it, and make problems visible
before customers report them.

## Current state

- API, web, and PostgreSQL run in Docker on a home server: Intel Pentium N3530 (4 cores),
  3.2 GB RAM with about 2.2 GB already used by other apps, load average 2–3, residential internet.
- Deployment is manual through the `~/bin/toggle-ctrl` helper on the server.
- Email goes through a personal Gmail account (limited to about 500 messages per day).
- No monitoring, error tracking, or automated off-machine backups specific to Toggle Ctrl.

## Requirements

### 1. Health checks

- `GET /api/health/live`: process is up.
- `GET /api/health/ready`: database reachable (simple `SELECT 1` with a 1 s timeout).
- `GET /api/sdk/v1/health` from spec 04.
- Docker `healthcheck` uses `ready`.

### 2. Monitoring and alerts

- External uptime monitor (for example UptimeRobot or Better Stack free tier) on the dashboard
  URL and `/api/sdk/v1/health`, every minute, alerts by email and phone notification.
- A public status page from the same tool, linked from the docs.

### 3. Error tracking and logs

- Sentry (free tier) or self-hosted GlitchTip for the API and the web app, with release tags from
  the git commit. Scrub SDK keys, emails, and attributes before sending.
- Structured JSON logs (`pino`) with a request ID, route, status, latency, and `keyId` for SDK
  routes. Rotate and keep 14 days.

### 4. Backups

- Nightly `pg_dump` of the production database, compressed and encrypted, copied off the machine
  (for example Backblaze B2 or another location). Keep 7 daily, 4 weekly, 6 monthly.
- The deploy script takes a backup before running migrations.
- A monthly restore test into a scratch database, as a checklist item with the date recorded.

### 5. Builds and deploys

- Build Docker images in GitHub Actions, push to GitHub Container Registry, and pull on the server.
  Building on the Pentium is slow and competes with live traffic.
- Deploy runs: backup, pull, migrate, restart, health check. Roll back by redeploying the previous
  image tag.

### 6. Hosting move (trigger: about 5 paying customers, or repeated home outages)

- Move the API and database to a small VPS (for example 2 vCPU, 4 GB RAM, about €4–5 per month).
  Keep the home server for development or the dashboard if preferred.
- Put the API behind Cloudflare. Serve SDK traffic from a dedicated hostname such as
  `api.toggle-ctrl.sanea.dev`, so it can move independently of the dashboard.
- Document the move as a runbook: restore the latest backup on the VPS, switch DNS, verify health,
  keep the old server read-only for 48 hours.

### 7. Scaling notes

The in-memory rules cache, rate limits, and usage counters (specs 04 and 05) assume one API
instance. Before running two or more instances, move rate limits and usage counters to Redis and
broadcast cache invalidation (Redis pub/sub). Not needed at launch.

### 8. Transactional email

Move from Gmail SMTP to a transactional provider (for example Brevo, Postmark, or Resend) before
launch. Gmail daily limits and spam filtering will hurt password reset and quota emails. Set up
SPF, DKIM, and DMARC for the sending domain.

## Testing and acceptance

- Kill the database container: `ready` fails, monitor alerts within 2 minutes, SDK clients keep
  serving cached values.
- Restore drill completes from the latest backup.
- A deploy with a failing health check is rolled back by the script.

## Out of scope

Multi-region hosting, Kubernetes, high-availability PostgreSQL.
