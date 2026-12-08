# SDK Keys v2 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and superpowers:test-driven-development. Steps use checkbox syntax.

**Goal:** Per-environment `CLIENT` and `SERVER` SDK keys (`tc_client_<keyId>_<secret>`, `tc_server_<keyId>_<secret>`), dashboard management with one-time reveal for server keys, and a key authentication service for spec 04.

**Architecture:** New `SdkKey` and `SdkKeyAuditEvent` Prisma models. Plain functions in `sdk-key.util.ts` (generate, parse, hash, compare, active check) and `sdk-key-origin.util.ts` (origin validation and matching). `SdkKeyService` handles dashboard CRUD, `SdkKeyAuthService` authenticates a presented key (used by spec 04). The old `FeatureToggleSdkKey` table stays read-only for the deprecated `/api/public/...` routes, which keep resolving to Production. The web app gets a "Keys" tab next to the toggle list, reusing the environment switcher.

**Tech Stack:** NestJS, Prisma, PostgreSQL, React, TanStack Query, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-03-sdk-keys-v2-design.md`

## Global Constraints

- Key format: keyId is 12 base62 characters, secret is 32 random bytes in base64url (43 characters). Parse with a strict regex, never by splitting on `_` (base64url contains `_`).
- Client secrets are stored in plain text, server secrets as a SHA-256 hex hash. Both are compared with `timingSafeEqual`.
- Never log or return a full server key after creation. Never log a full key; log only `keyId`.
- Migration folder: `2026122003MM00_<name>`. Never edit existing migrations.
- Legacy routes and `FeatureToggleSdkKey` stay for spec 04 to remove; the dashboard endpoints for the legacy key are removed.
- Run tests one file at a time with `--maxWorkers=1`, always inside the global lock.

---

### Task 1: Key utilities (test first)

- [ ] Write `apps/api/src/auth/sdk-key.util.spec.ts`: generate then parse round trip for both types, parse rejects bad prefix, short or long keyId, secrets with `_` and `-`, hash/compare accepts the right secret and rejects wrong or different-length input, `isKeyActive` for null, future, past `expiresAt` and `revokedAt`.
- [ ] Implement `apps/api/src/auth/sdk-key.util.ts` and `apps/api/src/auth/types/sdk-key.types.ts`.
- [ ] Verify: `pnpm --filter api exec vitest run src/auth/sdk-key.util.spec.ts --maxWorkers=1`.
- [ ] Commit.

### Task 2: Allowed origins (test first)

- [ ] Write `apps/api/src/auth/sdk-key-origin.util.spec.ts`: validation (trim, lowercase, dedupe, max 20, rejects paths, trailing slash, non-http schemes, wildcard not at the start, two wildcards), matching (exact, port mismatch, wildcard subdomain, wildcard does not match the bare domain or a lookalike suffix, malformed or `null` origin with a non-empty list, empty list allows anything).
- [ ] Implement `apps/api/src/auth/sdk-key-origin.util.ts`.
- [ ] Verify with vitest for that file. Commit.

### Task 3: Schema and migration

- [ ] Add `apps/api/prisma/models/sdk-key.prisma` (`SdkKey`, `SdkKeyType`, `SdkKeyAuditEvent`), relations on `Environment` and `Organization`. Keep `feature-toggle-sdk-key.prisma`.
- [ ] Add migration `apps/api/prisma/migrations/20261220030100_add_sdk_keys/migration.sql`: create tables, indexes, foreign keys, and one client key for every existing environment (random `keyId` and secret built in SQL).
- [ ] Write `packages/e2e/tests/sdk-keys-migration.e2e-spec.ts` modeled on `environments-migration.e2e-spec.ts`: one client key per environment, key matches the format, unique keyIds, legacy table untouched.
- [ ] Verify: `pnpm --filter api run prisma:generate`, then the migration e2e file. Commit.

### Task 4: Key creation for new environments and workspaces

- [ ] `environment.util.ts`: `defaultEnvironmentData(createdById)` nests a client key; `EnvironmentService.create` creates a client key in the same transaction; `EnvironmentService.delete` revokes the environment's keys and writes audit events in the same transaction before deleting it. Update `organization.service.ts` and `auth.service.ts` callers and unit specs.
- [ ] Verify: affected unit specs (`environment.util.spec.ts`, `environment.service.spec.ts`, `auth.service.spec.ts`). Commit.

### Task 5: Dashboard service and controller (test first)

- [ ] Write `packages/e2e/tests/sdk-keys.e2e-spec.ts`: list (client key full, server key never), create server key (returned once, hint only afterwards), viewer can list but cannot create, patch label and origins (validation errors), rotate with grace, immediate rotate and revoke, rotating an inactive key conflicts, audit events written, keys of another workspace or environment return 404, environment delete revokes keys.
- [ ] Implement `sdk-key.service.ts`, `sdk-key.controller.ts` (`organizations/:organizationId/environments/:environmentId/keys`), register in `auth.module.ts`.
- [ ] Remove the legacy dashboard endpoints (`FeatureToggleSdkKeyController`, `getSdkKey`, `rotateSdkKey`, `ensureSdkKey`, `generateSdkKey`); keep `assertSdkKey` for the legacy public routes.
- [ ] Verify: the new e2e file. Commit.

### Task 6: Key authentication service (test first)

- [ ] Write `apps/api/src/auth/sdk-key-auth.service.spec.ts` and extend the e2e file: valid client and server keys, wrong secret, unknown keyId, wrong type for the endpoint, revoked key, expired key (old key works during grace, fails after `expiresAt` passes), origin enforced for client keys only when an `Origin` header exists, server key used with an `Origin` header sets `usedFromBrowserAt` but still succeeds, `lastUsedAt` updated at most once per minute.
- [ ] Implement `sdk-key-auth.service.ts`, register as provider.
- [ ] Verify the new unit and e2e files. Commit.

### Task 7: Update legacy e2e tests

- [ ] The deprecated public routes still use `FeatureToggleSdkKey`. Add a test helper that inserts a legacy key with Prisma, and update `feature-toggles`, `targeting`, and `environments` e2e tests to use it (rotation test is replaced by the new key tests).
- [ ] Update the legacy unit test in `feature-toggle.service.spec.ts` if needed.
- [ ] Verify: each of the three e2e files, one at a time. Commit.

### Task 8: Web API client and types

- [ ] `apps/web/src/types/sdk-key.ts` (export from `types/index.ts`), `apps/web/src/utils/sdk-keys.ts` (list, create, update, rotate, revoke), remove the legacy `FeatureToggleSdkKey` type and request functions.
- [ ] Verify: `pnpm --filter web typecheck`. Commit.

### Task 9: Keys tab UI (test first for the reveal)

- [ ] Write `apps/web/src/components/sdk-key-reveal-dialog.spec.tsx`: the dialog cannot be closed by clicking outside or pressing Escape, the Done button stays disabled until "I copied this key" is checked, then closes.
- [ ] Add `sdk-keys-section.tsx` (client key card with copy, allowed origins editor with the explanation text, last used; server key list with hint, creator, last used, grace expiry, browser-use warning, rotate and revoke), `create-sdk-key-dialog.tsx`, `sdk-key-reveal-dialog.tsx`, `rotate-sdk-key-dialog.tsx` (checkbox "Revoke the old key immediately", unchecked), `sdk-key.types.ts`, `use-sdk-keys.ts` hook.
- [ ] Wire a Toggles / Keys tab switch into `feature-toggle-panel.tsx`; delete `feature-toggle-sdk-key-card.tsx`; update `feature-toggle-panel.spec.tsx`.
- [ ] Verify: web unit tests for the changed files, `pnpm --filter web typecheck`, `pnpm --filter web lint`. Commit.

### Task 10: Docs, checks, review

- [ ] Update `AGENTS.md` product summary, `apps/api/README.md` and e2e README if they mention SDK keys, add CORS header notes if any change.
- [ ] Run format check, lint, typecheck for api, web, e2e; unit tests per package; each e2e file one at a time; manual check in the browser on ports 3103 / 5103 with screenshots.
- [ ] `verification-before-completion`, code review of `git diff origin/main...HEAD`, fix findings.
- [ ] Delete `docs/superpowers/handoffs/` if present, push, open PR, check `gh pr checks`, fix failures.
