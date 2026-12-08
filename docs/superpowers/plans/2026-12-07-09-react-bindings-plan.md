# React Bindings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/react` (provider, hooks, `Feature`) plus an example Vite app with a Playwright smoke test.

**Architecture:** A thin wrapper over `@toggle-ctrl/js`. Hooks use `useSyncExternalStore` with `client.subscribe`. Object snapshots (`useFlags`, `useFlagDetails`) are cached so React sees stable references.

**Tech Stack:** React 18/19, tsup, Vitest, Testing Library, jsdom, Playwright, Vite.

**Spec:** `docs/superpowers/specs/2026-12-07-09-react-bindings-design.md`

## Global Constraints

- React 18 and 19 supported; React 17 not supported; `react` is a peer dependency.
- All logic stays in `@toggle-ctrl/js` (dependency of this package).
- Hooks outside the provider throw "useFlag must be used inside ToggleCtrlProvider" (hook name varies).
- Server snapshot uses bootstrap or defaults, never storage.
- Build: tsup, ESM and CJS, `"use client"` banner, size budget under 2 KB gzipped on top of the core (core is external).
- Repo style: two-space indentation, double quotes, semicolons, kebab-case modules, types in dedicated type files, `*.spec.ts(x)` tests.

## File Structure

- `packages/sdk-react/src/types.ts`: prop and context types.
- `packages/sdk-react/src/context.ts`: context and `useClient` helper.
- `packages/sdk-react/src/provider.tsx`: `ToggleCtrlProvider`.
- `packages/sdk-react/src/hooks.ts`: hooks.
- `packages/sdk-react/src/feature.tsx`: `Feature`.
- `packages/sdk-react/src/index.ts`: exports.
- `packages/sdk-react/test/*.spec.tsx`: tests.
- `examples/react-vite`: example app and Playwright smoke test.

### Task 1: Package scaffold and context

**Files:** Create `packages/sdk-react/{package.json,tsconfig.json,tsconfig.test.json,tsup.config.ts,vitest.config.ts,eslint.config.js,.size-limit.json,src/types.ts,src/context.ts,src/index.ts}`

- [ ] Create the package files, modeled on `packages/sdk-js`; add `"use client"` banner in tsup (`banner: { js: '"use client";' }`), `external: ["react", "@toggle-ctrl/js"]`.
- [ ] `pnpm install`, then run typecheck for the package.
- [ ] Commit.

### Task 2: Provider and hooks (test first)

**Files:** Create `src/provider.tsx`, `src/hooks.ts`, `test/hooks.spec.tsx`

**Produces:** `ToggleCtrlProvider({ client?, options?, user?, children })`, `useFlag(name): boolean`, `useFlags(): FlagMap`, `useFlagDetails(name): FlagDetails`, `useToggleCtrl(): ToggleCtrlClient`, `useToggleCtrlStatus(): { status, isReady }`.

- [ ] Write tests: value after fetch/override, only the changed flag's component re-renders, `user` prop calls `identify`, hook outside the provider throws, `options` creates and destroys a client.
- [ ] Run, see them fail; implement; run, see them pass.
- [ ] Commit and push.

### Task 3: `Feature` and SSR test

**Files:** Create `src/feature.tsx`, `test/feature.spec.tsx`, `test/ssr.spec.tsx`

- [ ] Tests: `Feature` children vs. fallback; `renderToString` with bootstrap, then `hydrateRoot` in jsdom with no console errors.
- [ ] Implement, run, commit and push.

### Task 4: Example app, CI, docs

**Files:** Create `examples/react-vite/*`, `packages/sdk-react/README.md`, `.changeset/react-bindings.md`; modify `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `AGENTS.md`, `package.json` (release filter).

- [ ] Example app in local mode with a toggle button using overrides; Playwright smoke test against `vite preview`.
- [ ] README with Next.js bootstrap guidance and `isReady` loader note.
- [ ] CI job for size budget and example smoke test.
- [ ] Run lint, typecheck, tests, build, format check; commit and push.

### Final: verification, code review, PR.
