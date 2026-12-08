# Environments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Move toggle `enabled` and `targeting` into per-environment state so each workspace has custom environments (Development and Production by default).

**Architecture:** New `Environment` and `FeatureToggleEnvironmentState` Prisma models, one SQL migration that backfills both environments with today's values, an `EnvironmentService` plus controller in the existing auth module, and a refactored `FeatureToggleService`. Every state or targeting change bumps `Environment.rulesVersion` in the same transaction. The dashboard gets an environment switcher, per-environment dots, and an Environments section for admins.

**Tech Stack:** NestJS, Prisma 7 (PostgreSQL), Vitest, Supertest, React, TanStack Query, shadcn/ui (`radix-ui`), react-router-dom.

**Spec:** `docs/superpowers/specs/2026-12-07-01-environments-design.md` (read `2026-12-07-00-roadmap-overview.md` first).

## Global Constraints

- Environment `name`: 1–40 characters, unique per workspace, case-insensitive.
- `publicId`: 12 base62 characters, never changes on rename.
- New workspaces get Development (position 0, unprotected) and Production (position 1, protected).
- Only admins manage environments. In a protected environment only admins change state and targeting. Managers delete a toggle only if it is off in every protected environment. Super admins act as admins.
- The last environment in a workspace cannot be deleted. Delete body `{ name }` must match.
- Migration folder: `20261220010100_add_environments`. Never edit existing migrations.
- Style: TypeScript, two-space indent, semicolons, double quotes, trailing commas, kebab-case files. Object types live in dedicated type files. `lucide-react` icons only. shadcn components from `apps/web/src/components/ui`.
- Test commands run under the global lock, one worker, never in parallel, never the whole suite at once.

`LOCK=/Users/end51160/.copilot/session-state/f479bf5e-7890-46bc-b711-b37251205dd6/files/locked.sh` (implements the lock one-liner from the session rules).
Databases: e2e `postgresql://postgres:postgres@localhost:5432/toggle-ctrl-01-test`, manual `.../toggle-ctrl-01-local`.

Decisions for ambiguities (listed in the PR): the public evaluate endpoint and calls without `environmentId` use the "default environment" = the one named Production (case-insensitive), else the last by position. The plan limit check (spec 13) is not implemented yet. Archiving a toggle turns it off in every environment (as today) and bumps `rulesVersion` of environments where it was on.

---

### Task 1: Schema and SQL migration

**Files:**

- Create: `apps/api/prisma/models/environment.prisma`, `apps/api/prisma/models/feature-toggle-environment-state.prisma`
- Modify: `apps/api/prisma/models/feature-toggle.prisma`, `feature-toggle-audit-event.prisma`, `organization.prisma`, `user.prisma`
- Create: `apps/api/prisma/migrations/20261220010100_add_environments/migration.sql`
- Test: `packages/e2e/tests/environments-migration.e2e-spec.ts`

**Interfaces:**

- Produces Prisma models `Environment`, `FeatureToggleEnvironmentState`; `FeatureToggle` has no `enabled`/`targeting`; `FeatureToggleAuditEvent.environmentId String?`.

- [x] **Step 1: Write the failing migration test.** It uses `psql` against a scratch database named `<e2e db>_migration_test`: create it, apply every migration before `20261220010100_add_environments` in order, seed two organizations and toggles (enabled with targeting JSON, disabled, archived) plus an audit event, apply the new migration, and assert: two environments per organization (Development 0 unprotected, Production 1 protected, 12-char base62 `publicId`, `rulesVersion` 1), every toggle has a state in both environments with the old values, `FeatureToggle` has no `enabled`/`targeting` columns, existing audit events have `environmentId IS NULL`, and a case-insensitive duplicate name insert fails. Drop the scratch database in `afterAll`.
- [x] **Step 2: Run, expect FAIL** (migration missing): `$LOCK pnpm --filter @toggle-ctrl/e2e exec vitest run tests/environments-migration.e2e-spec.ts --maxWorkers=1`
- [x] **Step 3: Write models and migration SQL.** Create tables (`Environment` with unique `publicId`, FK cascade to `Organization`, index `(organizationId, position)`, unique index on `("organizationId", lower("name"))`; `FeatureToggleEnvironmentState` composite PK, cascade FKs, nullable `updatedById` FK to `User`, index on `environmentId`); `ALTER TABLE "FeatureToggleAuditEvent" ADD COLUMN "environmentId"` with FK `ON DELETE SET NULL` and index; temporary `pg_temp.gen_public_id()` for base62; insert environments per organization; insert state rows for every toggle (archived included) in both environments copying `enabled`/`targeting`; drop the two columns.
- [x] **Step 4: Run test, expect PASS.**
- [x] **Step 5: Seeded-copy check.** Seed the manual database `toggle-ctrl-01-local` through the previous schema, `pg_dump` into a scratch `_migration_test` database, run `prisma migrate deploy` there, and compare counts with psql.
- [x] **Step 6: Commit** `feat(api): add environments schema and migration`.

### Task 2: Environment helpers and permission rules

**Files:**

- Create: `apps/api/src/auth/environment.util.ts`, `environment.util.spec.ts`, `apps/api/src/auth/types/environment.types.ts`

**Interfaces:**

- Produces: `generatePublicId(): string`, `readEnvironmentName(value: unknown): string`, `pickDefaultEnvironment<T extends {name: string; position: number}>(environments: T[]): T`, `canChangeEnvironmentState(role: MemberRole, environment: {isProtected: boolean}): boolean`, `canDeleteToggle(role, protectedStates: {enabled: boolean}[]): boolean`. Types `EnvironmentView`, `EnvironmentInput`.

- [x] **Step 1: Write failing unit tests** for the permission matrix, delete rule, name validation, `generatePublicId` format, `pickDefaultEnvironment`.
- [x] **Step 2: Run, expect FAIL:** `$LOCK pnpm --filter api exec vitest run src/auth/environment.util.spec.ts --maxWorkers=1`
- [x] **Step 3: Implement** with `randomInt(62)` over the base62 alphabet.
- [x] **Step 4: Run, expect PASS.**
- [x] **Step 5: Commit** `feat(api): add environment helpers and permission rules`.

### Task 3: Environment service, controller, and workspace seeding

**Files:**

- Create: `apps/api/src/auth/environment.service.ts`, `environment.service.spec.ts`, `environment.controller.ts`
- Modify: `apps/api/src/auth/auth.module.ts`, `apps/api/src/auth/organization.service.ts`

**Interfaces:**

- Produces `EnvironmentService`: `list`, `create`, `update`, `reorder`, `delete`, and exported `createDefaultEnvironments(tx, organizationId)`. Routes as in the spec (`order` route declared before `:envId`).

- [x] **Step 1: Write failing unit tests:** create inserts an off state row per existing toggle; non-admin gets 403; duplicate name gives 409; reorder rejects a wrong ID set; delete rejects a mismatched name and the last environment.
- [x] **Step 2: Run, expect FAIL.**
- [x] **Step 3: Implement** service, controller (session + CSRF), module registration, seeding in `OrganizationService.create`.
- [x] **Step 4: Run unit tests and `$LOCK pnpm --filter api typecheck`, expect PASS.**
- [x] **Step 5: Commit** `feat(api): manage workspace environments`.

### Task 4: Per-environment feature toggle service

**Files:**

- Modify: `apps/api/src/auth/feature-toggle.service.ts`, `feature-toggle.controller.ts`, `feature-toggle.util.ts`, `feature-toggle-access.util.ts`, `types/feature-toggle.types.ts`, `feature-toggle.service.spec.ts`

**Interfaces:**

- Produces: `FeatureToggleView` gains `environmentId`, `enabled`, `targeting` (for the requested environment) and `states: { environmentId; enabled; hasTargeting }[]`. `FeatureToggleAuditView` gains `environmentId`, `environmentName` (nullable). New `updateEnvironmentState(user, orgId, toggleId, envId, { enabled?, targeting? })`. `PATCH .../:toggleId` accepts only `name`/`description`. `create` accepts `enabledIn: string[]`. `evaluateDraft` requires `environmentId`. Public routes use the default environment.

- [x] **Step 1: Write failing unit tests:** create makes off state rows and honors `enabledIn` (manager rejected for protected); `updateEnvironmentState` increments `rulesVersion` in the same transaction and writes an audit event with `environmentId`; no-op patch does not bump; manager blocked on protected, viewer everywhere; manager delete blocked when on in a protected environment; `list` returns `states`.
- [x] **Step 2: Run, expect FAIL.**
- [x] **Step 3: Implement.** Audit snapshots keep the shape `{ name, description, enabled, targeting }`.
- [x] **Step 4: Run unit tests and typecheck, expect PASS.**
- [x] **Step 5: Commit** `feat(api): per-environment toggle state and targeting`.

### Task 5: End-to-end tests

**Files:**

- Modify: `packages/e2e/tests/feature-toggles.e2e-spec.ts`, `targeting.e2e-spec.ts`, `packages/e2e/tests/README.md`
- Create: `packages/e2e/tests/environments.e2e-spec.ts`

- [x] **Step 1: Adapt existing e2e tests** to the Production environment routes.
- [x] **Step 2: Write `environments.e2e-spec.ts`:** defaults; create, rename, protect, reorder, delete (name match, last rejected); Development toggle leaves Production off; manager blocked in Production only; `rulesVersion` increments.
- [x] **Step 3: Run each e2e file separately** under the lock with `E2E_DATABASE_URL`. Expect PASS.
- [x] **Step 4: Commit** `test(e2e): cover environments`.

### Task 6: Web data layer, switcher, and toggle list

**Files:**

- Create: `apps/web/src/types/environment.ts`, `utils/environments.ts`, `hooks/use-selected-environment.ts`, `components/environment-switcher.tsx`, `components/ui/tooltip.tsx`
- Modify: `types/feature-toggle.ts`, `types/index.ts`, `utils/feature-toggles.ts`, `components/feature-toggle-list.tsx`, `feature-toggle-panel.tsx`, `feature-toggle-panel.types.ts`, `feature-toggle-panel.spec.tsx`, `hooks/use-feature-toggle-form.ts`

**Interfaces:**

- `useSelectedEnvironment(organizationId, environments)` reads `?env=`, then `localStorage`, then the default environment; writes both.

- [x] **Step 1: Failing web tests:** switcher persists `?env=`; manager sees disabled controls with tooltip "Only admins can change Production"; dots per environment; create sends `enabledIn`.
- [x] **Step 2: Run, expect FAIL:** `$LOCK pnpm --filter web exec vitest run <file> --maxWorkers=1`
- [x] **Step 3: Implement** (`Tabs` up to 5, `Select` above; `ShieldCheck` for protected).
- [x] **Step 4: Run specs, typecheck, lint. Expect PASS.**
- [x] **Step 5: Commit** `feat(web): environment switcher and per-environment toggle list`.

### Task 7: Environment-aware targeting and history dialogs

**Files:**

- Modify: `components/targeting-dialog.tsx`, `targeting-dialog.types.ts`, `targeting-dialog.spec.tsx`, `hooks/use-targeting-editor.ts`, `components/feature-toggle-history-dialog.tsx`, `types/feature-toggle.ts`

- [x] **Step 1: Failing tests:** targeting dialog shows the environment name and saves per environment; history shows environment name per event.
- [x] **Step 2–4: Fail, implement, pass.** **Step 5: Commit** `feat(web): environment-aware targeting and history`.

### Task 8: Environments settings section

**Files:**

- Create: `components/environments-section.tsx`, `components/environment-delete-dialog.tsx`, spec file
- Modify: `components/dashboard.tsx` (render for admins)

- [x] **Step 1: Failing tests:** admin list with add, rename, up/down, protect switch; delete dialog requires typing the name and shows the keys warning; hidden for non-admins.
- [x] **Step 2–4: Fail, implement, pass.** **Step 5: Commit** `feat(web): manage environments`.

### Task 9: Docs, verification, review, PR

- [x] Update `apps/api/README.md`, `packages/e2e/tests/README.md`, and the AGENTS.md current-state paragraph.
- [x] `verification-before-completion`: typecheck, lint, unit, e2e per file, build; one at a time under the lock.
- [x] Manual smoke test on ports 5101/3101 against `toggle-ctrl-01-local`, screenshots, stop servers.
- [x] Code-review agent on `git diff origin/main...HEAD`; fix real findings.
- [x] Push `environments`, open PR with behavior, migration, checks, screenshots, "Questions for Alex", "Needs Alex". Remove the worktree.
