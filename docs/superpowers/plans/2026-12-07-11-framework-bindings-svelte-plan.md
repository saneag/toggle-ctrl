# Svelte Bindings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/svelte` (context plus readable stores) and a SvelteKit example app with a Playwright smoke test.

**Architecture:** A thin wrapper over `@toggle-ctrl/js`. `setToggleCtrl(client)` stores the client in Svelte context. `flag`, `flags`, and `status` return `readable` stores that read from the client and subscribe with `client.subscribe` while the store has subscribers.

**Tech Stack:** Svelte 4 and 5 (peer), SvelteKit, tsup, Vitest, Svelte Testing Library, jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-11-framework-bindings-design.md` (Svelte part only)

## Global Constraints

- Package `packages/sdk-svelte` named `@toggle-ctrl/svelte`; Svelte 4 and 5 supported, Svelte 3 not; `svelte` is a peer dependency.
- Depends on `@toggle-ctrl/js`; no logic beyond adapting `subscribe` to stores.
- `setToggleCtrl(client)` in the root layout (context), then `flag(name)`, `flags()`, `status()` return readable stores; also `getToggleCtrl()` returns the client.
- Server rendering uses bootstrap or defaults on the server; SvelteKit guidance in the README (client created in `+layout.ts` with `browser` check, server load evaluates with a server key and passes bootstrap).
- Tests: reactive updates, cleanup on unmount, overrides. Example app `examples/sveltekit` with a Playwright smoke test.
- Repo style: two-space indentation, double quotes, semicolons, kebab-case modules, types in dedicated type files, `*.spec.ts` tests.

## File Structure

- `packages/sdk-svelte/src/context.ts`: `setToggleCtrl`, `getToggleCtrl`.
- `packages/sdk-svelte/src/stores.ts`: `flag`, `flags`, `status`.
- `packages/sdk-svelte/src/index.ts`: exports.
- `packages/sdk-svelte/test/*.spec.ts`, `test/*.svelte`: tests.
- `examples/sveltekit`: example app and smoke test.

### Task 1: Package scaffold, context, and stores (test first)

**Files:** Create `packages/sdk-svelte/{package.json,tsconfig.json,tsconfig.test.json,tsup.config.ts,vitest.config.ts,eslint.config.js,.size-limit.json,src/*,test/*}`

**Produces:** `setToggleCtrl(client): void`, `getToggleCtrl(): ToggleCtrlClient` (throws "getToggleCtrl must be used after setToggleCtrl in a parent component"), `flag(name): Readable<boolean>`, `flags(): Readable<FlagMap>`, `status(): Readable<ClientStatus>`.

- [ ] Write tests: a test component sets the client and renders `$flag("a")`; value updates after fetch and after an override; only the subscribed flag store notifies; client listener is removed on unmount; reading outside context throws.
- [ ] Run, see them fail; implement; run, see them pass.
- [ ] Lint, typecheck, build; commit and push.

### Task 2: Server rendering test

**Files:** Create `packages/sdk-svelte/test/ssr.spec.ts`

- [ ] Test: render with `svelte/server` using a client with bootstrap values and defaults; HTML contains bootstrap values.
- [ ] Commit and push.

### Task 3: SvelteKit example and smoke test

**Files:** Create `examples/sveltekit/*`; modify `pnpm-workspace.yaml`.

- [ ] Example app in local mode with `+layout.ts`/`+layout.svelte` using `setToggleCtrl` and a button using overrides; Playwright smoke test against `vite preview`.
- [ ] Lint, typecheck, run the smoke test; commit and push.

### Task 4: README, CI, docs, changeset

**Files:** Create `packages/sdk-svelte/README.md`, `.changeset/svelte-bindings.md`; modify `.github/workflows/ci.yml`, `AGENTS.md`, `package.json` (release filter), `packages/sdk-js/README.md` if it lists bindings.

- [ ] README with SvelteKit guidance and Svelte 4/5 notes.
- [ ] CI job for the size budget and example smoke test.
- [ ] Format check; commit and push.

### Final: verification, code review, merge origin/main, `pnpm install --frozen-lockfile`, PR, `gh pr checks`.
