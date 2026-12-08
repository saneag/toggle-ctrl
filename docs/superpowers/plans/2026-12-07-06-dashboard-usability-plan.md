# Dashboard Usability Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans or subagent-driven-development. Steps use checkbox syntax.

**Goal:** Delete confirmation, toggle search and filters, a "Connect your app" page, a usage chart, and a first-run checklist.

**Architecture:** Small API change (filters on the toggle list). Everything else is web: new components using existing shadcn components, TanStack Query, and URL search params. Snippets live in one data file.

**Tech Stack:** NestJS, Prisma, React, Vite, TanStack Query, Vitest, Recharts (via shadcn `chart`).

**Spec:** `docs/superpowers/specs/2026-12-07-06-dashboard-usability-design.md`

## Global Constraints

- Style: TypeScript, two-space indent, semicolons, double quotes, trailing commas, kebab-case files.
- Object types live in dedicated type files, not inline in signatures.
- Use shadcn components in `apps/web/src/components/ui`, `lucide-react` icons, React Router links.
- Keep code simple. No new abstractions beyond what a task needs.
- Test commands run one at a time, one worker, inside the global lock.
- Debounce for search: 300 ms. Dismissal key in `localStorage` is per user and workspace.

---

### Task 1: API toggle list filters

**Files:** Modify `apps/api/src/auth/feature-toggle.controller.ts`, `apps/api/src/auth/feature-toggle.service.ts`, `apps/api/src/auth/feature-toggle.service.spec.ts`, `apps/api/src/auth/types/feature-toggle.types.ts`; test `packages/e2e/tests/feature-toggles.e2e-spec.ts`.

**Interfaces:** Produces `GET .../feature-toggles?environmentId=&search=&state=on|off&targeted=true` and type `FeatureToggleListFilters = { search?: string; state?: string; targeted?: string }`.

- [ ] Write failing service spec and e2e cases (search by name and description case-insensitive, state, targeted, bad state returns 400, pagination total reflects filter).
- [ ] Implement a `where` built from the filters (`name`/`description` `contains` insensitive; `environmentStates.some` for state and targeting in the resolved environment).
- [ ] Run service spec and the feature-toggles e2e file; commit.

### Task 2: Web search and filters synced to the URL

**Files:** Create `apps/web/src/hooks/use-toggle-filters.ts`, `apps/web/src/components/feature-toggle-toolbar.tsx`; modify `utils/feature-toggles.ts`, `feature-toggle-panel.tsx`, `feature-toggle-list.tsx`, `feature-toggle-panel.types.ts`, `feature-toggle-panel.spec.tsx`.

**Interfaces:** `useToggleFilters()` returns `{ search, debouncedSearch, states, targeted, setSearch, setStates, setTargeted, clear, hasFilters }` backed by `search`, `state`, `targeted` URL params. `getFeatureToggles(orgId, page, environmentId, filters)`.

- [ ] Failing tests: typing updates the URL and calls the API after 300 ms only; filters call the API with params; empty result shows "No toggles match" with "Clear filters".
- [ ] Implement; run `feature-toggle-panel.spec.tsx`; commit.

### Task 3: Delete confirmation

**Files:** Create `apps/web/src/components/delete-feature-toggle-dialog.tsx`; modify list, panel, types, spec.

- [ ] Failing test: delete button opens a dialog with "Delete new-checkout? It is turned off in every environment and can be restored for 7 days." and lists environments where the toggle is on; the API is called only after confirming.
- [ ] Implement with the `Dialog` component; run spec; commit.

### Task 4: Connect page

**Files:** Create `apps/web/src/components/connect-snippets.ts` (data), `connect-page.tsx`, `connect-snippet-block.tsx`, `connect-page.spec.tsx`; modify `app.tsx`, `workspace.types.ts`, `dashboard.tsx`, `dashboard-section-cards.tsx`, `dashboard-section-header.tsx`, `feature-toggle-panel.tsx` (Keys tab selectable with `?view=keys`).

- [ ] Failing test: selecting an environment fills its client key into the JavaScript snippet; server tabs show a placeholder and a link to `?view=keys`; viewers see the page; local mode tab has no key; copy button copies the snippet.
- [ ] Implement route `/workspaces/:id/connect`; run spec; commit.

### Task 5: Usage chart

**Files:** Add shadcn `chart` (`ui/chart.tsx`, recharts dependency); create `utils/usage.ts`, `types/usage.ts`, `components/usage-card.tsx`, `usage-card.spec.tsx`; modify `dashboard.tsx`.

- [ ] Failing test: empty usage shows "No requests yet"; free workspace shows "X of Y requests this month" with progress bar and reset date; Pro shows no progress.
- [ ] Implement; run spec; commit.

### Task 6: First-run checklist

**Files:** Create `components/first-run-checklist.tsx`, `hooks/use-checklist-dismissal.ts`, spec; modify `dashboard.tsx`.

- [ ] Failing test: four items; first-request item auto-checks when usage is above zero; dismissal persists in `localStorage` per user and workspace.
- [ ] Implement; run spec; commit.

### Task 7: Docs, checks, screenshots, PR

- [ ] Update `AGENTS.md` and README shipped-behavior text.
- [ ] Run typecheck, lint, format check, web tests (per file), API specs, e2e (feature-toggles). Screenshot every new screen at desktop and mobile widths.
- [ ] Open PR, watch `gh pr checks`, fix failures.
