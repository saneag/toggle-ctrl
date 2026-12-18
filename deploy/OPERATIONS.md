# Operations runbook

For the currently running home server, start with [current deployment](CURRENT-DEPLOYMENT.md).
Its isolated checkout and pinned images require the Compose selection documented there.
That guide also covers signup restrictions, maintenance mode, and the Belot handoff.

Spec: `docs/superpowers/specs/2026-12-07-15-operations-readiness-design.md`.

The code in this repository provides health endpoints, JSON logs, backups, and a deploy script.
The steps below need accounts or server access and are done by hand.

## Health endpoints

| URL                      | Meaning                                 |
| ------------------------ | --------------------------------------- |
| `GET /api/health/live`   | The API process is up.                  |
| `GET /api/health/ready`  | The database answers `SELECT 1` in 1 s. |
| `GET /api/sdk/v1/health` | Public SDK API is up. No key needed.    |

The Docker healthcheck of the `api` service uses `ready`. A failing `ready` returns HTTP 503.

## Uptime monitor and status page

1. Create a free account at UptimeRobot or Better Stack.
2. Add two HTTP monitors with a 1 minute interval:
   - the dashboard URL (`WEB_APP_URL`)
   - `<api origin>/api/sdk/v1/health`
3. Add email and phone push alerts. Do not alert on `/api/health/ready` from outside unless you want database outages to page you; SDK clients keep serving cached values when only the database is down.
4. Create the public status page in the same tool and link it from the docs.

Acceptance check: stop the database, confirm `ready` returns 503, and confirm the alert arrives
within 2 minutes.

## Error tracking

No error tracking code is added yet. When an account exists (Sentry free tier or self-hosted GlitchTip):

1. Add the DSN as an environment variable and document it in `apps/api/.env.example`.
2. Tag releases with `GIT_COMMIT` (already set in the images).
3. Scrub SDK keys (`Authorization` headers), emails, and user attributes before sending.

## Logs

The API writes one JSON object per line to stdout. Request lines have `requestId`, `method`,
`route`, `status`, `latencyMs`, and for SDK routes `keyId` and `environmentId`. Query strings are
never logged. Health checks are not logged. Set `LOG_LEVEL` (default `info`) to change verbosity.

Docker keeps at most 14 files of 10 MB per service (`compose.yaml`). That is a size limit, not a
time limit, so check how many days it covers:

```bash
docker compose logs --no-log-prefix --timestamps api | head -1
```

If it covers fewer than 14 days, raise `max-size` in `compose.yaml`.

Useful filters:

```bash
docker compose logs --no-log-prefix api | grep '"status":5'
docker compose logs --no-log-prefix api | grep '"requestId":"<id>"'
```

## Images and deploys

Images are built on the server from the checked-out repository (`docker compose build`, Dockerfile
targets `migration`, `api`, and `web`). Nothing is built in GitHub Actions or pulled from a registry,
so no registry login or token is needed. Images are named `toggle-ctrl-<service>:<full-commit-sha>`.

Deploy a ref (run in the checkout, as the normal user; default `main`):

```bash
deploy/scripts/deploy.sh [<branch|tag|full-commit-sha>]
```

The script runs: checkout (fast-forward for branches, detached for tags and SHAs), build, backup,
migrate, restart, health check. It refuses to run with uncommitted changes and saves the commit SHA
in `.deployed-tag`. If the health check fails it checks out the previous commit and starts its
images again (still local, no rebuild). Migrations are not undone, so write migrations that the
previous version can still run against.

Roll back by hand: `deploy/scripts/deploy.sh <previous-sha>` (rebuilds if the images were pruned).

Preview without changing anything: `deploy/scripts/deploy.sh --dry-run <ref>`.

The script reads `.env`, so values with spaces or special characters must be quoted. It does not
replace the existing `start-toggle-ctrl` helper, which still builds on the server and manages the
tunnel. Decide which one to use per server; do not mix them in one deploy.

## Transactional email

Gmail SMTP allows about 500 messages per day and may be filtered as spam. Before launch, pick a
provider (Brevo, Postmark, or Resend), set the `SMTP_*` variables, and add SPF, DKIM, and DMARC
records for the sending domain.

## Scaling notes

The rules cache, rate limits, and usage counters live in the memory of one API process. Before
running two or more API instances, move rate limits and usage counters to Redis and broadcast
cache invalidation with Redis pub/sub. Not needed at launch.
