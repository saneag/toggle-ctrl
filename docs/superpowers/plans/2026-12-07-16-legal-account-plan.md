# Legal and Account Basics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Terms acceptance, placeholder legal pages, data export, and inactive-account warning emails.

**Architecture:** Plain additions to the existing NestJS `auth` module and React app. One shared `currentTermsVersion` constant in the API; the web app reads it from the current user. No new libraries.

**Tech Stack:** NestJS, Prisma, React, TanStack Query, Vitest, Supertest.

**Spec:** `docs/superpowers/specs/2026-12-07-16-legal-account-design.md`

## Global Constraints

- Legal pages contain clearly marked placeholder text only. Never write real legal terms.
- No decorative footer on the workspace home page.
- Migration folders: `2026122016MM00_<name>` (MM = 01, 02, ...). Never edit existing migrations.
- Data is never deleted automatically (no automatic workspace deletion is implemented; only warnings).
- Keep code simple, follow existing patterns, shadcn components, `lucide-react` icons, types in type files.
- Tests: one worker, inside the global test lock, only tests for changed code.

## Decisions

- One `currentTermsVersion` ("2026-12-09-draft") covers Terms and Privacy. A user must accept when `termsVersion !== currentTermsVersion`.
- Export is generated synchronously (JSON download, last 10,000 audit events), rate limited once per hour via `User.lastDataExportAt`. The background/emailed-link variant for large exports is deferred (Questions for Alex).
- "Inactive" = `User.lastActiveAt` (set on every login/sign-up/password set). Warnings go to users who own at least one workspace, 30 and 7 days before the 24-month mark. No deletion is performed.

## File Structure

- `apps/api/prisma/models/user.prisma` + two migrations.
- `apps/api/src/auth/terms.util.ts` (version constant), `auth.service.ts`, `auth.controller.ts`, `session.service.ts` (userView).
- `apps/api/src/auth/data-export.service.ts` (+ spec), `inactivity-warning.service.ts` (+ spec), email templates.
- Web: `components/legal/*`, `components/terms-acceptance-dialog.tsx`, `components/account-export-section.tsx`, `utils/accept-terms.ts`, `utils/export-data.ts`, route wiring in `main.tsx`.
- E2E: `packages/e2e/tests/legal-account.e2e-spec.ts`.

### Task 1: Terms acceptance in the API

**Files:** modify `user.prisma`; create migration `20261220160100_add_terms_acceptance`; create `terms.util.ts`; modify `auth.service.ts`, `auth.controller.ts`, `session.service.ts`, `request-payloads.ts`, e2e `support/test-app.ts`; test `packages/e2e/tests/legal-account.e2e-spec.ts`.

**Interfaces:** Produces `currentTermsVersion: string`; `userView` gains `termsAcceptedAt: Date | null`, `termsVersion: string | null`, `currentTermsVersion: string`; `POST /auth/accept-terms` (CSRF) returns the user view; sign-up requires `acceptTerms: true`.

- [ ] Add `termsAcceptedAt DateTime?`, `termsVersion String?` to `User`; write the migration SQL (two `ALTER TABLE "User" ADD COLUMN`).
- [ ] Write failing e2e tests: sign-up without `acceptTerms` returns 400; with it stores version; `accept-terms` on a user with null terms (set via prisma) updates fields.
- [ ] Implement; the e2e `signUp` helper sends `acceptTerms: true`.
- [ ] Run: `pnpm --filter api exec prisma migrate deploy --schema prisma` (test DB), then the e2e file; commit and push.

### Task 2: Legal pages, sign-up checkbox, acceptance dialog

**Files:** create `apps/web/src/components/legal/legal-page.tsx`, `legal-content.ts`, `legal-routes.tsx`, `legal.types.ts`, `support-email.ts`; create `terms-acceptance-dialog.tsx`, `utils/accept-terms.ts`; modify `main.tsx`, `app.tsx`, `sign-up-form.tsx`, `utils/sign-up.ts`, `types/auth.ts`, `types.ts` exports, `auth-screen.tsx`, `docs-layout.tsx`, `account-settings.tsx`; tests `legal-pages.spec.tsx`, `terms-acceptance-dialog.spec.tsx`.

- [ ] Failing tests: legal pages render with a placeholder banner without login; dialog shows when `termsVersion` differs and calls accept; sign-up form requires the checkbox.
- [ ] Implement routes `/terms`, `/privacy`, `/dpa`, `/subprocessors` in `main.tsx` (outside `App`), placeholder content listing the spec's topics, version date from API constant mirrored in `legal-content.ts`.
- [ ] Links in sign-in screen, docs header, account settings; support email constant.
- [ ] Run web tests for these files, commit and push.

### Task 3: Data export

**Files:** create `data-export.service.ts`, `data-export.service.spec.ts`; modify `auth.controller.ts`, `auth.module.ts`, `user.prisma`; migration `20261220160200_add_data_export_and_activity`; web `account-export-section.tsx`, `utils/export-data.ts`, `account-settings.tsx`; e2e tests.

**Interfaces:** `POST /auth/export` (CSRF) returns JSON `{ exportedAt, profile, memberships, ownedWorkspaces[{ id, name, environments, featureToggles[{ ..., environmentStates }] }], auditEvents }`; 429 if requested again within one hour.

- [ ] Failing e2e: contains the sections, excludes other users' workspaces and `passwordHash`, second call within an hour returns 429.
- [ ] Implement with an atomic `updateMany` on `lastDataExportAt` to claim the hour slot.
- [ ] Web button downloads the JSON through a Blob link.
- [ ] Run tests, commit and push.

### Task 4: Inactive-account warning emails

**Files:** `user.prisma` (`lastActiveAt DateTime @default(now())`, `inactivityWarning30SentAt`, `inactivityWarning7SentAt`) in the Task 3 migration; create `inactivity-warning.service.ts`, `.spec.ts`; modify `email-templates.ts`, `types/email-message.ts`, `auth.module.ts`, `session.service.ts` (reset on session create).

- [ ] Failing unit test: user inactive past the threshold with an owned workspace gets the 30-day email once, then the 7-day email once; active users and users with no owned workspace get nothing; session creation resets the markers.
- [ ] Implement a daily-interval service like `FeatureToggleRetentionService`.
- [ ] Run tests, commit and push.

### Task 5: Docs, links in emails, final verification

- [ ] Add Terms/Privacy links to the shared email layout.
- [ ] Update `AGENTS.md` product description; document nothing new in `.env.example` (no new env vars).
- [ ] `format:check`, lint, `pnpm exec turbo run typecheck`, relevant tests, code-review agent, open PR.
