# Billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users upgrade to Pro, manage or cancel the subscription, and `User.plan` follows the subscription through a provider-agnostic adapter, tested with a fake provider.

**Architecture:** A new `apps/api/src/billing` Nest module holds the `BillingProvider` interface, a `FakeBillingProvider`, a pure plan-from-subscription function, a `BillingService` (checkout, portal, webhook handling, `syncPlan`), a controller, and a daily sync job. The web app's `/settings/plan` page gets working upgrade buttons, a status block, a past-due banner, and post-checkout polling.

**Tech Stack:** NestJS 12, Prisma 7, PostgreSQL, Vitest, Supertest, React, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-12-07-14-billing-design.md`

## Global Constraints

- Provider-agnostic adapter and `FakeBillingProvider` only. No Paddle, Polar, or other real provider.
- Provider selected with `BILLING_PROVIDER`. Unset means billing is disabled (routes answer 503). `fake` is refused when `NODE_ENV=production`.
- Pro is $10 per month or $96 per year. Price IDs and secrets come from configuration, never from the client. Never log webhook payloads in full.
- Webhook route: no session, no CSRF, raw body, signature verified before anything is stored, idempotent by `(provider, providerEventId)`, `200` after storing a valid event.
- `syncPlan` never touches users with `planSource = MANUAL`. Plan changes invalidate the quota cache.
- Plan table: ACTIVE/TRIALING -> PRO; PAST_DUE within 7 days of `currentPeriodEnd` -> PRO; CANCELED before `currentPeriodEnd` -> PRO; anything else or no subscription -> FREE.
- Migration folder name: `20261220140100_add_billing`. Never edit existing migrations.
- Code style: TypeScript, two spaces, double quotes, semicolons, kebab-case files, object types in `types/` files, shadcn/ui components, `lucide-react` icons. Keep code simple, follow existing patterns.
- Machine safety: wrap test/lint/typecheck commands in the global lock (see session file), one worker, never the whole suite at once. E2E DB `toggle-ctrl-14-test`.

## File Structure

- `apps/api/prisma/models/subscription.prisma`, `billing-event.prisma` (new), `user.prisma` (relation), migration.
- `apps/api/src/billing/types/billing.types.ts`: interfaces and types.
- `apps/api/src/billing/subscription-plan.ts` (+ spec): pure plan table.
- `apps/api/src/billing/fake-billing-provider.ts` (+ spec): HMAC-signed fake.
- `apps/api/src/billing/billing-provider.factory.ts`: reads `BILLING_PROVIDER`.
- `apps/api/src/billing/billing.service.ts` (+ spec): checkout, portal, webhook, `syncPlan`, `syncDue`.
- `apps/api/src/billing/billing.controller.ts`, `billing.module.ts`, `billing-sync.service.ts`.
- `apps/api/src/auth/email-templates.ts`: three new emails.
- `apps/api/src/main.ts`, `packages/e2e/tests/support/test-app.ts`: raw body.
- `packages/e2e/tests/billing.e2e-spec.ts`: plan-sync table end to end.
- Web: `utils/get-subscription.ts`, `start-checkout.ts`, `open-billing-portal.ts`, `hooks/use-subscription.ts`, `components/subscription-section.tsx` (+ spec), `plan-page.tsx`, `types.ts`.
- Docs/config: `apps/api/.env.example`, `.env.example`, `compose.yaml`, `README.md`, `AGENTS.md`.

---

### Task 1: Schema and migration

**Files:** Create `apps/api/prisma/models/subscription.prisma`, `billing-event.prisma`, migration `apps/api/prisma/migrations/20261220140100_add_billing/migration.sql`; modify `user.prisma`.

- [ ] **Step 1:** Add models. `SubscriptionStatus` enum (`ACTIVE TRIALING PAST_DUE CANCELED EXPIRED`), `BillingInterval` enum (`MONTH YEAR`). `Subscription`: `id`, `userId @unique` (relation to User, cascade), `provider`, `providerCustomerId`, `providerSubscriptionId`, `status`, `interval`, `currentPeriodEnd DateTime`, `cancelAtPeriodEnd Boolean @default(false)`, `createdAt`, `updatedAt`. `BillingEvent`: `id`, `provider`, `providerEventId`, `type`, `payload Json`, `processedAt DateTime`, `@@unique([provider, providerEventId])`. Add `subscription Subscription?` to `User`.
- [ ] **Step 2:** `pnpm --filter api exec prisma migrate dev --schema prisma --name add_billing` against `toggle-ctrl-14-local`, then rename the folder to `20261220140100_add_billing` and re-apply on a fresh DB with `migrate deploy`.
- [ ] **Step 3:** `pnpm --filter api prisma:generate`, typecheck, commit `feat(api): add subscription and billing event models`.

### Task 2: Plan-from-subscription function (TDD)

**Files:** Create `apps/api/src/billing/subscription-plan.ts`, `subscription-plan.spec.ts`, `types/billing.types.ts`.

**Produces:** `planForSubscription(subscription: PlanSubscription | null, now: Date): Plan`, `PAST_DUE_GRACE_MS = 7 days`.

- [ ] **Step 1:** Write spec covering every table row: ACTIVE, TRIALING, PAST_DUE inside and outside grace, CANCELED before and after period end, EXPIRED, null.
- [ ] **Step 2:** Run `pnpm --filter api exec vitest run --maxWorkers=1 src/billing/subscription-plan.spec.ts` (fails), implement, rerun (passes).
- [ ] **Step 3:** Commit `feat(api): add the subscription to plan table`.

### Task 3: Provider interface and fake provider (TDD)

**Files:** Create `billing.types.ts` additions, `fake-billing-provider.ts`, `fake-billing-provider.spec.ts`, `billing-provider.factory.ts`.

**Produces:** `BillingProvider` and `NormalizedBillingEvent` exactly as in the spec (with `status` as `SubscriptionStatus`, `interval` as `BillingInterval`, `currentPeriodEnd: Date`), `FakeBillingProvider` with `signBody(body: string): string` for tests, header `x-fake-signature` (hex HMAC-SHA256 with `BILLING_FAKE_WEBHOOK_SECRET`, default `fake-webhook-secret`), `createBillingProvider(): BillingProvider | null`.

- [ ] **Step 1:** Spec: valid signature normalizes the event; wrong signature throws; unknown event type throws; malformed JSON throws; checkout URL contains the success URL and the user id; portal returns the return URL.
- [ ] **Step 2:** Implement, run spec, commit `feat(api): add the billing provider adapter and fake provider`.

### Task 4: BillingService (TDD, mocked Prisma)

**Files:** Create `billing.service.ts`, `billing.service.spec.ts`; modify `email-templates.ts` and `types/email-message.ts` (three templates: payment failed with portal link, subscription canceled with end date, Pro ended).

**Produces:** `BillingService` with `getSubscription(userId)`, `createCheckout(userId, interval)`, `createPortal(userId)`, `handleWebhook(providerName, rawBody, headers)` (returns `{ duplicate: boolean }`), `syncPlan(userId)`, `syncDue()`.

Rules: `handleWebhook` throws 404 for an unknown provider name and 400 on a bad signature; stores the event and updates the subscription in one transaction; a unique-violation on the event means duplicate; unknown user stores only the event. After commit: `syncPlan`, and emails for `payment.failed` and `subscription.canceled`. `syncPlan` skips `MANUAL` users, sets `plan` and `planSource` (`SUBSCRIPTION` for Pro, `DEFAULT` for Free), invalidates the quota cache of owned workspaces, and sends the Pro-ended email on a PRO to FREE change. `createCheckout` rejects users with ACTIVE, TRIALING, or PAST_DUE subscriptions (409) and MANUAL users (409).

- [ ] **Step 1:** Spec: duplicate event ignored, bad signature rejected and nothing stored, MANUAL user untouched, PRO to FREE sends the Pro-ended email, checkout rejected for active subscription.
- [ ] **Step 2:** Implement, run spec, commit `feat(api): add the billing service`.

### Task 5: Controller, module, raw body, daily job

**Files:** Create `billing.controller.ts`, `billing.module.ts`, `billing-sync.service.ts`; modify `app.module.ts`, `main.ts`, `packages/e2e/tests/support/test-app.ts`.

Routes (all under `/api`): `GET /billing/subscription`, `POST /billing/checkout` (CSRF, body `{ interval: "month" | "year" }`), `POST /billing/portal` (CSRF), `POST /billing/webhooks/:provider` (raw body, no session), and `GET /billing/fake/checkout` (404 unless the provider is fake; creates a signed `subscription.created` event, processes it, redirects to the success URL). `NestFactory.create(AppModule, { rawBody: true })` and `createNestApplication({ rawBody: true })` in e2e. The sync job follows `FeatureToggleRetentionService` (run on bootstrap and every 24 hours, `unref`).

- [ ] **Step 1:** Implement, `pnpm exec turbo run typecheck`, lint.
- [ ] **Step 2:** Commit `feat(api): add billing routes and the daily plan sync`.

### Task 6: E2E plan-sync table

**Files:** Create `packages/e2e/tests/billing.e2e-spec.ts`; modify `packages/e2e/vitest.config.ts` (`BILLING_PROVIDER: "fake"`).

Cases: checkout returns a URL and rejects a second checkout once subscribed; webhook `subscription.created` upgrades to Pro and Pro limits apply; cancel keeps Pro until period end; canceled past period end plus `syncDue` downgrades; past due inside grace stays Pro, past due after grace goes Free; expired goes Free; duplicate event ignored (one `BillingEvent` row); bad signature rejected with nothing stored; MANUAL plan untouched; unauthenticated subscription route is 401; webhook needs no CSRF.

- [ ] **Step 1:** Write tests, run `E2E_DATABASE_URL=... pnpm --filter @toggle-ctrl/e2e exec vitest run --maxWorkers=1 tests/billing.e2e-spec.ts` under the lock, fix, commit `test(e2e): cover billing plan sync`.

### Task 7: Dashboard

**Files:** Create `utils/get-subscription.ts`, `start-checkout.ts`, `open-billing-portal.ts`, `hooks/use-subscription.ts`, `components/subscription-section.tsx`, `subscription-section.spec.tsx`; modify `types.ts`, `plan-page.tsx`.

Behavior: Free users see "Upgrade monthly ($10)" and "Upgrade yearly ($96, two months free)"; buttons call checkout and set `window.location`. Pro users with a subscription see status, renewal or end date, and "Manage subscription". Past-due shows "Your payment failed. Update your card by <date> to keep Pro." `?checkout=success` polls `GET /billing/subscription` every 2 seconds for up to 30 seconds until the plan is PRO, then invalidates the `plan` and `current-user` queries. MANUAL users see no upgrade buttons. Disabled billing shows a short notice.

- [ ] **Step 1:** Spec: upgrade buttons for Free, manage button for Pro, past-due banner. Run, implement, run.
- [ ] **Step 2:** Commit `feat(web): add upgrade and subscription management to the plan page`.

### Task 8: Docs, config, verification

**Files:** `apps/api/.env.example`, `.env.example`, `compose.yaml`, `README.md`, `AGENTS.md`.

- [ ] **Step 1:** Document `BILLING_PROVIDER`, `BILLING_FAKE_WEBHOOK_SECRET`; AGENTS.md shipped behavior; release checklist (real provider sandbox run).
- [ ] **Step 2:** `format:check`, lint, `pnpm exec turbo run typecheck`, related unit tests, billing e2e plus plans-limits e2e, each under the lock.
- [ ] **Step 3:** Merge `origin/main`, `pnpm install --frozen-lockfile`, push, open PR, check `gh pr checks`.

## Release checklist (real provider, later)

Implement the adapter for the chosen provider, run a sandbox checkout, webhook, cancel, and failed-payment cycle, confirm the webhook URL and secret, and confirm business registration and tax setup with an accountant.
