# Rate limiting and usage metering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rate-limit SDK requests per key, count usage per key and environment, enforce the Free monthly quota, and expose usage to the dashboard.

**Architecture:** A new `apps/api/src/usage` module holds in-memory token buckets, usage counters, and quota state, all using an injectable `Clock`. Counters are flushed to PostgreSQL every 60 seconds and on shutdown. `SdkAuthGuard` calls the limiters; a `finish` hook on the response records the outcome. A members-only `GET /organizations/:orgId/usage` endpoint reads the data.

**Tech Stack:** NestJS, Prisma, PostgreSQL, Vitest, Supertest.

**Spec:** `docs/superpowers/specs/2026-12-07-05-rate-limiting-usage-design.md`

## Global Constraints

- Per key: 50 requests/s, burst 200. Per key and client IP: 10 requests/s, burst 30. Failed authentication per IP: 20 per minute. All configurable through environment variables.
- Free: 50,000 SDK requests per calendar month (UTC), summed over all keys of the workspace. Pro has no monthly quota.
- Counted requests: `POST /api/sdk/v1/flags` and `GET /api/sdk/v1/rules`, including `304`. `401`, `403`, `429` are not counted toward the quota; they go to the `rejected` and `rateLimited` columns.
- Buckets idle for 10 minutes are swept every minute. Flush every 60 seconds and on shutdown. Pending map capped at 100,000 entries. Usage rows kept 13 months.
- `429` errors use codes `RATE_LIMITED` / `QUOTA_EXCEEDED` with `Retry-After` in whole seconds.
- Client IP from `X-Forwarded-For` only when `TRUST_PROXY` is set.
- Usage endpoint: maximum range 93 days, any workspace member.
- Style: two-space indent, semicolons, double quotes, object types in dedicated type files, kebab-case file names. New migration folders are named `2026122005MM00_<name>`.
- Test commands run one at a time, one worker, wrapped in `../lock.sh` (the global test lock).

## File Structure

- `apps/api/src/usage/types/usage.types.ts`: shared types.
- `apps/api/src/usage/clock.ts`: `Clock` provider (`now(): number`).
- `apps/api/src/usage/usage.config.ts`: reads limits from environment variables.
- `apps/api/src/usage/token-bucket.ts` (+ spec): pure `TokenBucketLimiter`.
- `apps/api/src/usage/client-ip.util.ts` (+ spec): client IP resolution.
- `apps/api/src/usage/rate-limit.service.ts`: the three limiters plus sweep.
- `apps/api/src/usage/usage.service.ts` (+ spec): counters, flush, retention, month totals.
- `apps/api/src/usage/quota.service.ts` (+ spec): Free quota, notices.
- `apps/api/src/usage/usage.module.ts`: module.
- `apps/api/src/auth/usage.controller.ts`, `apps/api/src/auth/usage.service.ts`-style reading: the dashboard endpoint (`usage-report.service.ts`).
- `apps/api/prisma/models/sdk-usage-daily.prisma`, `usage-quota-notice.prisma` + migration.

---

### Task 1: Config, token bucket, client IP

**Files:** Create `usage/types/usage.types.ts`, `usage/clock.ts`, `usage/usage.config.ts`, `usage/token-bucket.ts`, `usage/token-bucket.spec.ts`, `usage/client-ip.util.ts`, `usage/client-ip.util.spec.ts`.

**Interfaces:**

- Produces: `class TokenBucketLimiter { constructor(config: BucketConfig, now: () => number); take(key: string): LimitResult; available(key: string): number; sweep(idleMs: number): void }` where `BucketConfig = { ratePerSecond: number; burst: number }` and `LimitResult = { allowed: boolean; retryAfterSeconds: number }`.
- Produces: `readUsageConfig(env = process.env): UsageConfig`, `clientIp(request, trustProxy: boolean): string`.

- [ ] Write failing specs: burst then deny, refill after clock advance, `retryAfterSeconds` is a whole number >= 1, sweep removes idle buckets; `clientIp` uses last `X-Forwarded-For` entry only when trusted.
- [ ] Run: `../lock.sh pnpm --filter api exec vitest run --maxWorkers=1 src/usage` (expect FAIL).
- [ ] Implement with a `Map<string, { tokens, updatedAt }>` and lazy refill.
- [ ] Run again (expect PASS), commit `feat(api): add token bucket limiter`.

### Task 2: Prisma models and migration

**Files:** Create `prisma/models/sdk-usage-daily.prisma`, `prisma/models/usage-quota-notice.prisma`, migration `20261220050100_add_sdk_usage`; modify `organization.prisma`, `environment.prisma`, `sdk-key.prisma` (relation fields).

- [ ] Add `SdkUsageDaily` (`organizationId`, optional `environmentId` and `sdkKeyId` with `onDelete: SetNull`, `date @db.Date`, `requests`, `rateLimited`, `rejected`, unique `(sdkKeyId, date)`, index `(organizationId, date)`) and `UsageQuotaNotice` (`organizationId`, `month` text `YYYY-MM`, `threshold` int, `sentAt`, primary key of the first three).
- [ ] Generate SQL with `pnpm --filter api exec prisma migrate diff` or `migrate dev` against `toggle-ctrl-05-local`, name folder as required, apply with `migrate deploy`.
- [ ] Run `pnpm --filter api typecheck`, commit `feat(api): add usage tables`.

### Task 3: UsageService (counters, flush, retention)

**Files:** Create `usage/usage.service.ts`, `usage/usage.service.spec.ts`.

**Interfaces:**

- Produces: `UsageService.record(key: AuthenticatedSdkKey, outcome: "counted" | "rateLimited" | "rejected"): void`, `flush(): Promise<void>`, `monthToDate(organizationId: string): Promise<number>`, `deleteOldRows(): Promise<void>`; starts a 60 s flush interval and a daily retention job on bootstrap; flushes in `onApplicationShutdown`.

- [ ] Failing specs with a mocked Prisma: counters add up per `sdkKeyId|date`; flush upserts with `increment` and sets `lastUsedAt`; a failed flush keeps counters and the next flush writes them; entries over 100,000 are dropped with an error log; counts for keys that no longer exist are dropped.
- [ ] Implement (swap map, restore on failure), run specs, commit `feat(api): add usage counters and flush`.

### Task 4: QuotaService and emails

**Files:** Create `usage/quota.service.ts`, `usage/quota.service.spec.ts`; modify `auth/email-templates.ts` (+ spec), `auth/types/email-message.ts` (`QuotaEmailInput`).

**Interfaces:**

- Produces: `QuotaService.check(organizationId: string): Promise<{ blocked: boolean; retryAfterSeconds: number }>`, `QuotaService.onCounted(organizationId: string): void`, `QuotaService.invalidate(organizationId: string): void`, `quotaEmail(input): EmailContent`.

- [ ] Failing specs: Pro org (any admin with `plan: PRO`) never blocked; Free org blocked at the limit with `retryAfterSeconds` until 00:00 UTC on the 1st; `invalidate` clears the block; notices at 80% and 100% claimed once per month (unique insert), email goes to admins; month rollover resets.
- [ ] Implement: per-org cached state `{ free, count, month }` loaded lazily (plan from admin members, count from `monthToDate`) and cleared hourly and by `invalidate`.
- [ ] Add `quotaEmail` using `renderActionEmail`. Run specs, commit `feat(api): add free quota and quota emails`.

### Task 5: Wire into the SDK guard

**Files:** Create `usage/rate-limit.service.ts`, `usage/usage.module.ts`; modify `sdk/sdk-auth.guard.ts` (+ spec), `sdk/sdk.module.ts`, `auth/auth.module.ts`, `.env.example` files, `packages/e2e/vitest.config.ts`; create `packages/e2e/tests/sdk-limits.e2e-spec.ts`.

- [ ] Guard order: failed-auth IP check (peek), authenticate, on failure take a failed-auth token and rethrow; on success attach key, register a response `finish` hook that records the outcome by status (`401/403` rejected, `429` rateLimited, other counted + `quota.onCounted`), then per-key and per-key-and-IP buckets, then quota. Unit spec for the guard with fakes.
- [ ] E2E: with tiny limits set through `process.env` before `createTestApp`: per-key limit returns `429` with `Retry-After`; Free org blocked at quota; Pro (via DB update of the admin's plan) not blocked; usage rows are flushed by calling `UsageService.flush()`.
- [ ] Give the shared e2e config generous limits so other specs are unaffected.
- [ ] Run unit specs and `sdk-api` and `sdk-limits` e2e one at a time, commit `feat(api): rate limit and meter SDK requests`.

### Task 6: Usage dashboard endpoint

**Files:** Create `auth/usage-report.service.ts`, `auth/usage.controller.ts`, `auth/types/usage-report.types.ts`; modify `auth/auth.module.ts`; extend `sdk-limits.e2e-spec.ts` or add `usage.e2e-spec.ts`.

- [ ] E2E first: members can read, non-members get 403, range over 93 days or bad dates give 400, response has `items` (per date and environment), `monthToDate`, `quota` (`null` for Pro), `resetsAt`.
- [ ] Implement with `requireWorkspaceRole` and a Prisma `groupBy`, adding unflushed counters through `UsageService.monthToDate`. Run e2e, commit `feat(api): add workspace usage endpoint`.

### Task 7: Docs and final checks

- [ ] Document new environment variables and behavior in `README.md`, `apps/api/README.md`, `apps/api/.env.example`, root `.env.example`, `compose.yaml` if variables are passed through, and `AGENTS.md` (current implementation paragraph).
- [ ] Run lint, format check, typecheck, unit tests per package, and e2e files one at a time (all under the lock). Fix findings, push, open PR, check `gh pr checks`.
