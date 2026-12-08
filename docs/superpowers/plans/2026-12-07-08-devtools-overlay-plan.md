# Devtools Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `<toggle-ctrl-devtools>` overlay in `@toggle-ctrl/js` that lets a developer override flags in their own browser.

**Architecture:** `createClient` registers itself in `globalThis.__TOGGLE_CTRL__.clients` and, when the console switch is on, dynamically imports a separate devtools chunk that mounts one Web Component with a Shadow DOM. The panel only uses the public client API (`getAll`, `getDetails`, `overrides`, `subscribe`, `status`) plus a small registry entry for environment info and reasons.

**Tech Stack:** TypeScript, tsup (ESM chunk splitting), Vitest with `happy-dom`, Playwright smoke script, size-limit.

**Spec:** `docs/superpowers/specs/2026-12-07-08-devtools-overlay-design.md`

## Global Constraints

- Off by default. Switch: `localStorage.toggleCtrlDevtools` is `"true"` or `"1"`. `createClient({ devtools: false })` disables it completely.
- Overrides are stored per environment (`overrides:<envId>` or `overrides:local`) and never sent to the service.
- Devtools chunk under 15 KB gzipped, no framework dependencies. Core stays under 6 KB gzipped.
- Shadow DOM, constructed stylesheet with `<style>` fallback, light and dark theme via `prefers-color-scheme`, Esc closes the panel, every control is a real button or input with a label.
- Browser only, nothing runs on the server. `localStorage` unavailable means the switch is off.
- Keep code simple: no framework, no clever abstractions. Run every command through `../toggle-ctrl-worktrees/lock.sh` style global lock, one worker.

## File structure

- `packages/sdk-js/src/devtools-registry.ts` (new): switch check, registry, loader.
- `packages/sdk-js/src/client.ts`: register the client, build the registry entry.
- `packages/sdk-js/src/keys.ts`: add the launcher corner key.
- `packages/sdk-js/src/devtools/index.ts` (new): defines and mounts the element.
- `packages/sdk-js/src/devtools/element.ts` (new): the custom element.
- `packages/sdk-js/src/devtools/styles.ts` (new): CSS string and stylesheet helper.
- `packages/sdk-js/src/devtools/rows.ts` (new): pure function that builds the row list.
- `packages/sdk-js/src/types.ts`: `DevtoolsEntry`, `DevtoolsInfo`, `DevtoolsRow` types.
- `packages/sdk-js/tsup.config.ts`, `package.json`, `.size-limit.json`: second entry, export, budget.
- `packages/sdk-js/test/devtools-registry.spec.ts`, `test/devtools-rows.spec.ts`, `test/devtools-element.spec.ts`.
- `packages/sdk-js/smoke/devtools.mjs`, `.github/workflows/ci.yml`, `README.md`, `.changeset/devtools-overlay.md`.

### Task 1: Switch, registry, and loader

**Files:** create `src/devtools-registry.ts`, `test/devtools-registry.spec.ts`; modify `src/types.ts`, `src/client.ts`, `src/keys.ts`.

**Interfaces:**

- Produces: `isDevtoolsSwitchOn(): boolean`, `registerClient(entry: DevtoolsEntry): () => void`, `getClients(): DevtoolsEntry[]`, `loadDevtools(logger): void`, event name `toggle-ctrl:clients` on `window`.

- [ ] Write failing tests (happy-dom): switch parsing for `"true"`, `"1"`, other values, and missing; `registerClient` adds to `globalThis.__TOGGLE_CTRL__.clients`, the returned function removes it; `createClient({ devtools: false })` does not register while the switch is on; the switch off does not register-load.
- [ ] Run `pnpm --filter @toggle-ctrl/js exec vitest run test/devtools-registry.spec.ts --maxWorkers=1`, expect FAIL.
- [ ] Implement the registry, wire it into `createClient` (register in browsers when switch on and `devtools !== false`, unregister in `destroy`), add types.
- [ ] Run the test, expect PASS, run the whole sdk-js unit suite, commit.

### Task 2: Client info for the panel

**Files:** modify `src/client.ts`, `src/types.ts`; test in `test/devtools-registry.spec.ts`.

**Interfaces:** `DevtoolsEntry = { client: ToggleCtrlClient; info(): DevtoolsInfo; loadReasons(): Promise<Record<string, string>> }`, `DevtoolsInfo = { environmentName?: string; mode: "local" | "client" | "server"; overrideNames: string[]; knownNames: string[] }`.

- [ ] Failing tests: after a client-mode fetch `info()` returns the environment name, known names (server, cached, defaults), override names; `loadReasons()` calls `POST /sdk/v1/flags?reasons=true` and returns `kind` strings, does not change `getAll()`; in local mode it returns `{}` without calling fetch.
- [ ] Implement, test, commit.

### Task 3: Row building

**Files:** create `src/devtools/rows.ts`, `test/devtools-rows.spec.ts`.

**Interfaces:** `buildRows(entry: DevtoolsEntry, reasons: Record<string, string>, search: string): { rows: DevtoolsRow[]; notOnServer: DevtoolsRow[] }`, `DevtoolsRow = { name; value; source; reason?; overridden }`.

- [ ] Failing tests: sorted by name, search filters case-insensitively, source passes through, reason attached, overrides for unknown names go to `notOnServer` outside local mode and stay in `rows` in local mode.
- [ ] Implement, test, commit.

### Task 4: The element

**Files:** create `src/devtools/element.ts`, `styles.ts`, `index.ts`; add devDependency `happy-dom`; test `test/devtools-element.spec.ts`.

- [ ] Failing component tests: launcher renders with override count badge; click opens panel; Esc closes; a row switch click calls `client.overrides.set` and subscribers see it; "Reset" clears one override; "Reset all overrides" clears all; search filters; "Add flag" only in local mode; client selector appears with two clients; the corner button persists the corner in `localStorage`; `mountDevtools()` mounts only one element.
- [ ] Implement with plain DOM rendering (re-render the panel on `subscribe` and on the `toggle-ctrl:clients` event), `adoptedStyleSheets` with `<style>` fallback.
- [ ] Test, lint, typecheck, commit.

### Task 5: Build, exports, size

**Files:** `tsup.config.ts` (entries `index` and `devtools`), `package.json` (`./devtools` export), `.size-limit.json`, client dynamic import `import("./devtools/index.js")`.

- [ ] Build, check `dist/index.js` has no devtools code and the devtools chunk is separate; add size-limit entries (core 6 KB, devtools 15 KB); `pnpm --filter @toggle-ctrl/js size`; commit.

### Task 6: Playwright demo test, CI, docs

**Files:** `smoke/devtools.mjs`, `package.json` smoke script, `.github/workflows/ci.yml`, `README.md`, `.changeset/devtools-overlay.md`.

- [ ] Smoke script: serve `dist/` and a demo page, set the switch, reload, open the panel, flip a flag, assert the page text changes and that no request other than the page and SDK files was made. Add it to CI after the browser smoke.
- [ ] README section (switch, `devtools: false`, CSP, security note), changeset, commit.

### Task 7: Verification

- [ ] Lint, typecheck, format check, unit tests for sdk-js, build, size, smoke. Code review of `git diff origin/main...HEAD`. Push, check `gh pr checks`.
