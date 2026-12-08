# React Native Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/react-native`, an AsyncStorage adapter plus `createNativeClient`, re-exporting `@toggle-ctrl/react`, with an Expo example.

**Architecture:** A thin package over `@toggle-ctrl/js` and `@toggle-ctrl/react`. The core already hydrates from asynchronous storage and falls back to `Math.random` when `crypto.getRandomValues` is missing, so no core change is needed (verified in `packages/sdk-js/src/client.ts` and `anonymous-key.ts`). The native devtools screen is version 1.1 and out of scope.

**Tech Stack:** TypeScript, tsup, Jest with the `react-native` preset, `@testing-library/react-native`, Expo (example only, not run).

**Spec:** `docs/superpowers/specs/2026-12-07-10-react-native-design.md`

## Global Constraints

- Package name `@toggle-ctrl/react-native`, directory `packages/sdk-react-native`.
- `@react-native-async-storage/async-storage` is a peer dependency.
- `createNativeClient` forces `devtools` off.
- Compatibility: React Native 0.72 and later, Expo SDK 50 and later, Hermes supported.
- Unit tests use Jest with the `react-native` preset (one worker, `--runInBand`).
- No simulators are run; manual device checks go in the PR.

---

### Task 1: Package scaffold and `asyncStorageAdapter`

**Files:**

- Create: `packages/sdk-react-native/{package.json,tsconfig.json,tsconfig.test.json,tsup.config.ts,eslint.config.js,jest.config.cjs,babel.config.cjs,.size-limit.json,README.md}`
- Create: `packages/sdk-react-native/src/async-storage-adapter.ts`, `src/types.ts`, `src/index.ts`
- Test: `packages/sdk-react-native/test/async-storage-adapter.spec.ts`

**Interfaces:**

- Produces: `asyncStorageAdapter(storage: AsyncStorageLike): StorageAdapter`; `AsyncStorageLike = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> }`.

- [ ] **Step 1:** Scaffold the package like `packages/sdk-react` and install dev dependencies.
- [ ] **Step 2:** Write failing tests: calls are forwarded; a rejecting `getItem` resolves `null`; rejecting `setItem` and `removeItem` do not throw.
- [ ] **Step 3:** Run `pnpm --filter @toggle-ctrl/react-native test` and see it fail.
- [ ] **Step 4:** Implement the adapter with try/catch around each call.
- [ ] **Step 5:** Run the test and see it pass, then commit and push.

### Task 2: `createNativeClient` and re-exports

**Files:**

- Create: `packages/sdk-react-native/src/create-native-client.ts`
- Modify: `packages/sdk-react-native/src/index.ts`, `src/types.ts`
- Test: `packages/sdk-react-native/test/native-client.spec.tsx`

**Interfaces:**

- Consumes: `asyncStorageAdapter` from Task 1.
- Produces: `createNativeClient(options: NativeClientOptions): ToggleCtrlClient` where `NativeClientOptions = Omit<ClientOptions, "storage" | "devtools"> & { storage?: AsyncStorageLike }`. `index.ts` has `export * from "@toggle-ctrl/react"`.

- [ ] **Step 1:** Write failing tests: with a mocked AsyncStorage holding cached flags, `ToggleCtrlProvider` and `useFlag` render the default first and the stored value after hydration; the client stores overrides into AsyncStorage; `useFlag` is importable from the package.
- [ ] **Step 2:** Run it and see it fail.
- [ ] **Step 3:** Implement `createNativeClient` (`createClient({ ...options, storage: adapter, devtools: false })`, using memory storage when none is given).
- [ ] **Step 4:** Run it and see it pass, then commit and push.

### Task 3: Build, lint, typecheck, CI and size

**Files:**

- Modify: `.github/workflows/ci.yml`, `pnpm-workspace.yaml` (if the example is added), `.github/workflows/release.yml` (only if packages are listed there)

- [ ] **Step 1:** Run `pnpm --filter @toggle-ctrl/react-native build`, `lint`, `typecheck`, `size`.
- [ ] **Step 2:** Add the package to the `sdk-react` CI job build and size steps.
- [ ] **Step 3:** Commit and push.

### Task 4: Expo example and docs

**Files:**

- Create: `examples/expo/{package.json,app.json,tsconfig.json,App.tsx,README.md}`
- Modify: `packages/sdk-react-native/README.md`, root `README.md` (package list, if present)

- [ ] **Step 1:** Create the Expo example (Expo SDK 50+, not run, kept out of the pnpm workspace so installs stay light).
- [ ] **Step 2:** Document install, quick start, compatibility, and the manual device checklist.
- [ ] **Step 3:** Commit and push.

### Task 5: Verification

- [ ] Run `verification-before-completion`, a code review on `git diff origin/main...HEAD`, merge the latest `origin/main`, run `pnpm install --frozen-lockfile`, open the PR, and check `gh pr checks`.
