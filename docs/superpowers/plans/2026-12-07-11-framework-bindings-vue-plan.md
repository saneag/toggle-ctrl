# Vue Bindings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/vue` (plugin and composables) plus an example Vite app with a Playwright smoke test.

**Architecture:** A thin wrapper over `@toggle-ctrl/js`. The plugin provides the client with `app.provide`. Composables read it with `inject` and keep `shallowRef` values updated from `client.subscribe`; the subscription stops with `onScopeDispose`.

**Tech Stack:** Vue 3.3+, tsup, Vitest, Vue Test Utils, jsdom, Playwright, Vite.

**Spec:** `docs/superpowers/specs/2026-12-07-11-framework-bindings-design.md` (Vue part only)

## Global Constraints

- Package `packages/sdk-vue` named `@toggle-ctrl/vue`; Vue 3.3 and later; Vue 2 is out of scope.
- Depends on `@toggle-ctrl/js`; `vue` is a peer dependency.
- No logic beyond adapting `subscribe` to Vue reactivity.
- API: `app.use(ToggleCtrlPlugin, { client })`, `useFlag(name)`, `useFlags()`, `useToggleCtrl()`, `useToggleCtrlStatus()`.
- Refs are `shallowRef` updated from `subscribe`; the subscription stops with the component scope (`onScopeDispose`).
- Server rendering reads bootstrap or defaults; the README shows a Nuxt plugin that creates the client only on the client, with bootstrap from a server route.
- Do not touch the Angular or Svelte packages.
- Repo style: two-space indentation, double quotes, semicolons, kebab-case modules, types in dedicated type files, `*.spec.ts` tests, one vitest worker.

## File Structure

- `packages/sdk-vue/src/types.ts`: plugin options and status types.
- `packages/sdk-vue/src/plugin.ts`: injection key, `ToggleCtrlPlugin`, `useClient` helper.
- `packages/sdk-vue/src/composables.ts`: the four composables.
- `packages/sdk-vue/src/index.ts`: exports.
- `packages/sdk-vue/test/*.spec.ts`: tests.
- `examples/vue-vite`: example app and Playwright smoke test.

### Task 1: Package scaffold, plugin, composables (test first)

**Files:** Create `packages/sdk-vue/{package.json,tsconfig.json,tsconfig.test.json,tsup.config.ts,vitest.config.ts,eslint.config.js,.size-limit.json,src/types.ts,src/plugin.ts,src/composables.ts,src/index.ts,test/helpers.ts,test/composables.spec.ts}`

**Produces:** `ToggleCtrlPlugin: Plugin<[ToggleCtrlPluginOptions]>`, `useFlag(name): Readonly<Ref<boolean>>`, `useFlags(): Readonly<Ref<FlagMap>>`, `useToggleCtrl(): ToggleCtrlClient`, `useToggleCtrlStatus(): { status: Readonly<Ref<ClientStatus>>; isReady: ComputedRef<boolean> }`.

- [ ] Write tests: value after fetch, override propagates to `useFlag` and `useFlags`, status and `isReady`, unsubscribes on unmount, composable without the plugin throws `useFlag must be used after app.use(ToggleCtrlPlugin)`.
- [ ] Run them and see them fail.
- [ ] Implement, modeled on `packages/sdk-react`; tsup externals `vue` and `@toggle-ctrl/js`.
- [ ] `pnpm install`, run test, typecheck, lint, build and size for the package; they pass.
- [ ] Commit and push.

### Task 2: SSR test

**Files:** Create `packages/sdk-vue/test/ssr.spec.ts`

- [ ] Test: `renderToString` (from `vue/server-renderer`) with bootstrap renders the bootstrap value and leaves no listener on the client.
- [ ] Run; fix the implementation if needed; commit and push.

### Task 3: Example app, CI, docs

**Files:** Create `examples/vue-vite/*`, `packages/sdk-vue/README.md`, `.changeset/vue-bindings.md`; modify `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `Dockerfile`, `AGENTS.md`, `package.json` (release filter).

- [ ] Example app: `App.vue` shows status, `v-if` on `useFlag("new-checkout")`, and a button that toggles the override. Playwright smoke test as in `examples/react-vite`.
- [ ] README: install, quick start, API table, SSR and Nuxt plugin example.
- [ ] CI job `sdk-vue`: build, size check, smoke test. Size budget 1 KB gzipped.
- [ ] Run `pnpm --filter vue-vite-example smoke`, `pnpm install --frozen-lockfile`, format check; commit and push.
