# Plans and limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce Free and Pro limits in one place (`plan-limits.ts` + `PlanLimitsService`), make over-limit workspaces read-only after a downgrade, support ownership transfer, and show plans and usage in the dashboard.

**Architecture:** A new `apps/api/src/plans` module holds the limits table, `PlanLimitsService` (owner resolution, `assertCanCreate`, `assertWritable`), and `PlanLimitException` (402). Services in `auth` call it before creating things. The quota service asks it whether a workspace is Free. A `GET /plan` endpoint feeds the new `/settings/plan` page. SDK routes never check read-only state.

**Tech Stack:** NestJS, Prisma, PostgreSQL, React, TanStack Query, Vitest, Supertest.

**Spec:** `docs/superpowers/specs/2026-12-07-13-plans-limits-design.md`

## Global Constraints

- Free: 1 owned workspace, 2 environments, 3 members (members plus pending invitations), 50,000 SDK requests per month. Pro: unlimited. Super admins' workspaces count as Pro.
- A workspace's plan is its owner's plan (`Organization.ownerId`).
- Limit errors: HTTP `402` with `{ code: "PLAN_LIMIT", limit, max, message }`. Read-only errors: `402` with `{ code: "WORKSPACE_READ_ONLY", message }`.
- Read-only rule: for a Free (non-super-admin) owner, every owned workspace except the oldest (by `createdAt`, then `id`) is read-only in the dashboard API: toggles, targeting, environments, and members cannot change. SDK keys, SDK traffic, renaming, deleting, and ownership transfer still work.
- Migration folders are named `2026122013MM00_<name>`. Never edit existing migrations.
- Existing `PRO` users get `planSource = MANUAL` in the migration so billing never overrides them.
- Style: two-space indent, semicolons, double quotes, object types in dedicated type files, kebab-case file names. Keep code simple, no clever abstractions.
- Test commands run one at a time, one worker, wrapped in the global lock.

## File Structure

- `apps/api/prisma/models/plan.prisma`, `organization.prisma`, `user.prisma` + migration `20261220130100_add_workspace_owner_and_plan_source`.
- `apps/api/src/plans/plan-limits.ts` (+ spec): limits table and message helpers.
- `apps/api/src/plans/plan-limit.exception.ts`: `PlanLimitException`, `WorkspaceReadOnlyException`.
- `apps/api/src/plans/plan-limits.service.ts` (+ spec): owner plan, `assertCanCreate`, `assertWritable`.
- `apps/api/src/plans/plans.module.ts`.
- `apps/api/src/auth/plan-report.service.ts`, `plan.controller.ts`: `GET /plan`.
- `apps/api/src/auth/organization.service.ts`: owner on create, transfer, `getById` fields.
- `apps/web/src/components/plan-page.tsx`, `plan-badge.tsx`, `workspace-read-only-banner.tsx`, `plan-limit.ts` helpers.

---

## Task 1: Schema and migration

- [ ] Add `enum PlanSource { DEFAULT MANUAL SUBSCRIPTION }` and `User.planSource`; add `Organization.ownerId` (required, relation `OwnedOrganizations`, `onDelete: Restrict`, indexed).
- [ ] Write the migration: add nullable column, fill from the earliest-created admin (fallback: earliest member, then earliest user), set `NOT NULL`, add FK and index, set `planSource = MANUAL` for existing PRO users.
- [ ] Set `ownerId` in `OrganizationService.create` and `AuthService.createFirstOrganization`; fix specs that create organizations.
- [ ] Verify: `pnpm --filter api exec prisma migrate deploy --schema prisma` on the local database, then `pnpm --filter api typecheck`.

## Task 2: Limits table and service (test first)

- [ ] Write `plan-limits.spec.ts` for the table values and message helper, then `plan-limits.ts`.
- [ ] Write `plan-limits.service.spec.ts` (Free blocked at the limit, Pro and super admin unlimited, pending invitations count, oldest owned workspace stays writable, others read-only) then the service, exceptions, and module.
- [ ] Pass `code`, `limit`, `max` through `ApiExceptionFilter`; add a filter spec case.
- [ ] Verify: `pnpm --filter api exec vitest run src/plans src/config --maxWorkers=1`.

## Task 3: Enforce create limits

- [ ] Workspace create: replace the inline check with `assertCanCreate("workspaces", ...)` inside the existing user-row lock.
- [ ] Environment create: check after `lockOrganization`.
- [ ] Member add and invitation create: lock the organization, then check members plus pending invitations.
- [ ] Verify: affected unit specs.

## Task 4: Read-only workspaces and quota

- [ ] Call `assertWritable` in feature toggle writes (create, update, state, delete, restore), environment writes, and member add/remove/invite.
- [ ] `QuotaService` decides Free through `PlanLimitsService` (owner plan) instead of counting PRO admins; default quota comes from `plan-limits.ts`.
- [ ] Verify: `quota.service.spec.ts` and feature toggle specs.

## Task 5: Ownership transfer and account deletion

- [ ] `POST /organizations/:id/transfer-ownership` `{ userId }`: owner or super admin only; target must be an active admin of the workspace; Free target who already owns a workspace gets `402`.
- [ ] `deleteAccount` refuses while the user owns workspaces (message lists them), before the "another admin" rule.
- [ ] Verify: unit specs.

## Task 6: Plan report and workspace fields

- [ ] `GET /plan`: plan, plan source, limits, owned workspace count, and per owned workspace usage (environments, members, SDK requests this month, read-only flag).
- [ ] `OrganizationService.getById` returns `ownerId`, `isOwner`, `readOnly`, `plan`.
- [ ] `/auth/me` already returns `plan`; add `planSource`.

## Task 7: E2E tests

- [ ] `packages/e2e/tests/plans-limits.e2e-spec.ts`: each limit returns 402 with the right `limit`; transfer; read-only after downgrade still serves SDK requests; account deletion blocked while owning.
- [ ] Fix existing e2e specs that exceed Free limits (use a Pro user).
- [ ] Verify with `E2E_DATABASE_URL=.../toggle-ctrl-13-test`, one spec file at a time.

## Task 8: Web

- [ ] Types and request utils for the plan report, transfer, and `PLAN_LIMIT` errors (`ApiRequestError` keeps `code`).
- [ ] `/settings/plan` page, plan badge in account settings and the sidebar account panel, "Coming soon" upgrade buttons.
- [ ] Replace `workspaceLimitMessage` with messages from the web copy of the limits; tooltips on disabled create buttons linking to the plan page.
- [ ] Read-only banner and disabled controls in read-only workspaces; transfer ownership in workspace settings.
- [ ] Web specs for the plan page numbers and the tooltip.
- [ ] Verify: `pnpm --filter web exec vitest run <files> --maxWorkers=1`, typecheck, lint.

## Task 9: Docs and finish

- [ ] Update `apps/api/README.md`/docs that mention the one-workspace limit.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check` (per package, locked), code review, PR, `gh pr checks`.
