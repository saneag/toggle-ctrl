# Operations Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add health endpoints, JSON logging, backup/restore/deploy scripts, an image build workflow, and runbooks.

**Architecture:** A small `HealthController` (live and ready), a `pino` logger plus one request-logging middleware, plain bash scripts in `deploy/scripts`, and a GitHub Actions workflow that pushes three images to GHCR. Compose gets `image:` names so the server can pull instead of build.

**Tech Stack:** NestJS 12, Prisma, pino, bash, Docker Compose, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-07-15-operations-readiness-design.md`

## Global Constraints

- Code-only session. No accounts, DNS, or work on the home server. Account steps become runbooks in `deploy/`.
- Style: TypeScript, two-space indent, semicolons, double quotes, object types in type files.
- Tests: Vitest, one worker, wrapped in the global test lock. E2E database `toggle-ctrl-15-test`.
- Keep code simple; follow existing patterns.

---

### Task 1: Health endpoints

**Files:**

- Create: `apps/api/src/health/health.controller.ts`, `apps/api/src/health/health.controller.spec.ts`, `apps/api/src/health/health.types.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `packages/e2e/tests/health.e2e-spec.ts`

**Interfaces:**

- Produces: `GET /api/health/live` -> `{status:"ok"}`; `GET /api/health/ready` -> `{status:"ok"}` or HTTP 503 when `SELECT 1` fails or takes over 1 s.

- [ ] **Step 1: Write failing unit spec** (ready ok, ready fails on error, ready fails on timeout).
- [ ] **Step 2: Run** `pnpm --filter api exec vitest run --maxWorkers=1 src/health` — expect FAIL.
- [ ] **Step 3: Implement controller** using `PrismaService.$queryRaw\`SELECT 1\``raced with a 1 s timer; throw`ServiceUnavailableException` on failure.
- [ ] **Step 4: Add e2e spec** for both routes; run it with `E2E_DATABASE_URL` set.
- [ ] **Step 5: Commit** `feat(api): add live and ready health endpoints`.

### Task 2: Structured pino logging

**Files:**

- Create: `apps/api/src/logging/logger.ts`, `apps/api/src/logging/pino-nest-logger.ts`, `apps/api/src/logging/request-logging.middleware.ts`, `apps/api/src/logging/request-logging.middleware.spec.ts`
- Modify: `apps/api/package.json` (add `pino`), `apps/api/src/main.ts`, `apps/api/src/config/app.config.ts`, `apps/api/src/sdk/sdk-http.middleware.ts` (remove its own log line)

**Interfaces:**

- Produces: one JSON line per request with `requestId`, `method`, `route`, `status`, `latencyMs`, and `keyId`/`environmentId` for SDK routes. `X-Request-Id` response header. Query strings are never logged. Health routes are not logged.

- [ ] **Step 1: Failing spec** for the middleware (sets header, logs on finish, skips health, no query string).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement**; register the middleware first in `configureApp`; pass the pino-backed Nest logger in `main.ts`.
- [ ] **Step 4: Run unit specs for `src/logging` and `src/sdk`; run e2e `sdk-api`.**
- [ ] **Step 5: Commit** `feat(api): log structured JSON with request IDs`.

### Task 3: Docker healthcheck, image names, log rotation

**Files:** Modify `compose.yaml`.

- [ ] **Step 1:** Point the API healthcheck at `/api/health/ready`.
- [ ] **Step 2:** Add `image: ghcr.io/saneag/toggle-ctrl-{migrate,api,web}:${IMAGE_TAG:-local}` to `migrate`, `api`, `web`.
- [ ] **Step 3:** Add `json-file` logging with `max-size: 10m` and `max-file: "14"` to `api` and `web`.
- [ ] **Step 4:** Verify `docker compose config -q` (needs `DATABASE_URL` and `WEB_APP_URL` set).
- [ ] **Step 5: Commit** `feat: use ready health check, image names and log rotation in compose`.

### Task 4: Backup and restore scripts

**Files:** Create `deploy/scripts/backup.sh`, `deploy/scripts/restore.sh`, `deploy/scripts/test-backup.sh` (round trip against a scratch local database).

**Interfaces:** `backup.sh` reads `DATABASE_URL`, `BACKUP_DIR`, `BACKUP_PASSPHRASE_FILE`, optional `BACKUP_RCLONE_REMOTE`. Writes `daily/toggle-ctrl-<UTC timestamp>.sql.gz.enc`; copies to `weekly/` on Sundays and `monthly/` on the 1st; prunes to 7 / 4 / 6; uploads with `rclone copy` when the remote is set. `restore.sh <file> <target-database-url>` decrypts and restores, and refuses a URL whose database name does not end in `-scratch` or `-test` unless `--force` is passed.

- [ ] **Step 1:** Write `test-backup.sh` first (create scratch DB on local PostgreSQL, backup, restore into a second scratch DB, compare a table count). Run it; expect FAIL (scripts missing).
- [ ] **Step 2:** Implement both scripts (`set -euo pipefail`).
- [ ] **Step 3:** Run `bash deploy/scripts/test-backup.sh`; expect PASS. Run `shellcheck` if installed.
- [ ] **Step 4: Commit** `feat(deploy): add encrypted backup and restore scripts`.

### Task 5: Deploy script

**Files:** Create `deploy/scripts/deploy.sh`.

**Interfaces:** `deploy.sh <image-tag>`: backup, `docker compose pull`, migrate, `up -d`, poll the API container health up to 120 s; on failure redeploy the tag in `.deployed-tag` (previous) and exit 1. Records the tag after success. `deploy.sh --dry-run` prints the steps without running them (used for verification).

- [ ] **Step 1:** Implement with a `run` helper that honours `--dry-run`.
- [ ] **Step 2:** Run `bash -n` and `--dry-run abc123`; verify the step order in the output.
- [ ] **Step 3: Commit** `feat(deploy): add deploy script with backup, health check and rollback`.

### Task 6: GitHub Actions image build

**Files:** Create `.github/workflows/images.yml`.

- [ ] **Step 1:** On push to `main`, build `migration`, `api`, `web` targets for `linux/amd64`, push to `ghcr.io/saneag/toggle-ctrl-<name>` tagged with the commit SHA and `latest`, with `GIT_COMMIT` and `BUILT_AT` build args. Permissions: `contents: read`, `packages: write`.
- [ ] **Step 2:** Validate YAML (`pnpm exec prettier --check`).
- [ ] **Step 3: Commit** `ci: build and push images to GitHub Container Registry`.

### Task 7: Runbooks and docs

**Files:** Create `deploy/OPERATIONS.md` (monitoring, status page, error tracking with scrubbing rules, logs, transactional email, scaling notes), `deploy/BACKUPS.md` (cron, off-site, restore drill checklist), `deploy/VPS-MOVE.md`. Modify `deploy/README.md` (links), `.env.example` is unchanged (no new API variables).

- [ ] **Step 1:** Write the runbooks.
- [ ] **Step 2:** `pnpm exec prettier --check` on changed files.
- [ ] **Step 3: Commit** `docs: add operations runbooks`.

### Task 8: Final verification

- [ ] Run, one at a time under the lock: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, API unit tests, relevant e2e specs, `pnpm build`.
- [ ] Code review of `git diff origin/main...HEAD`; fix real findings.
- [ ] Open the PR; check `gh pr checks` and fix failures.
