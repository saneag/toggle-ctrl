# JavaScript core SDK Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/js` (`packages/sdk-js`), a small framework-agnostic SDK with local, client, and server modes.

**Architecture:** One `createClient` function in `client.ts` holds state (flags, cache, overrides, status). Small focused modules do the rest: `precedence.ts` (value resolution), `storage.ts` (adapters), `http.ts` (timeout, retry), `keys.ts` (storage key names). The evaluator is bundled by tsup. Code stays plain: no classes with inheritance, no plugin system.

**Tech Stack:** TypeScript, tsup, Vitest, size-limit, Changesets, Playwright (browser smoke test).

**Spec:** `docs/superpowers/specs/2026-12-07-07-js-core-sdk-design.md` (API contract in `2026-12-07-04-public-sdk-api-v1-design.md`).

## Global Constraints

- Package `packages/sdk-js`, name `@toggle-ctrl/js`; ESM + CJS + `.d.ts`, target ES2019, `sideEffects: false`.
- Evaluator bundled (`noExternal`). Core under 6 KB gzipped, enforced with `size-limit`.
- Precedence: local override, server value, last cached value, default, then `false`.
- Statuses: `loading | ready | stale | local | error`. Sources: `override | server | cache | default | missing`.
- Storage keys prefixed `toggle-ctrl:v1:`; cache user key is MurmurHash3 of the user key.
- Server key in a browser: log error, do not send the key, run local mode.
- Default `baseUrl` `https://toggle-ctrl.sanea.dev/api` is a placeholder (flagged for Alex), configurable.
- Never throw into host code. No polling. No publishing and no tokens in this PR.
- Style: two-space indent, semicolons, double quotes, kebab-case files, types in dedicated type files. Tests `*.spec.ts`.
- Test commands: Vitest with `--maxWorkers=1`, wrapped in the global lock.

## File Structure

- `packages/sdk-js/package.json`, `tsconfig.json`, `tsconfig.test.json`, `tsup.config.ts`, `vitest.config.ts`, `eslint.config.js`, `.size-limit.json`, `README.md`
- `src/types.ts` public types; `src/index.ts` exports
- `src/precedence.ts` `resolveFlag`
- `src/storage.ts` `memoryStorage`, `localStorageAdapter`, safe helpers
- `src/keys.ts` storage key builders
- `src/http.ts` `requestJson` (timeout, one retry on network/5xx)
- `src/client.ts` `createClient`
- `test/*.spec.ts`; `smoke/` runtime smoke scripts
- `packages/e2e/tests/sdk-js.e2e-spec.ts`
- `.changeset/`, `.github/workflows/release.yml`, CI additions

## Tasks

### Task 1: Scaffold package

- [ ] Create package files, add `@toggle-ctrl/evaluator` as a devDependency (bundled), `tsup`, `size-limit`, `@size-limit/file`. Add `pretypecheck`/`pretest`/`prebuild` that build the evaluator.
- [ ] Add a placeholder `src/index.ts` export; verify `pnpm --filter @toggle-ctrl/js build` and `typecheck`.
- [ ] Commit `chore(sdk-js): scaffold package`.

### Task 2: Types and precedence (TDD)

- Files: `src/types.ts`, `src/precedence.ts`, `test/precedence.spec.ts`.
- Produces: `resolveFlag(input: { override?: boolean; server?: boolean; cache?: boolean; fallback?: boolean }): { value: boolean; source: FlagSource }`.
- [ ] Table test covering every combination of present/absent inputs; run to fail; implement; run to pass; commit.

### Task 3: Storage (TDD)

- Files: `src/storage.ts`, `src/keys.ts`, `test/storage.spec.ts`.
- [ ] Tests: memory adapter round trip; localStorage adapter returns memory fallback when `localStorage` throws (Safari private mode) and swallows quota errors; JSON helpers return `undefined` on corrupt data. Implement; commit.

### Task 4: HTTP helper (TDD)

- Files: `src/http.ts`, `test/http.spec.ts`.
- [ ] Tests with fake fetch and fake timers: success, timeout aborts, retry once after 500 ms on network error and 5xx, no retry on 4xx, 304 returned as `{ status: 304 }`.
- [ ] Implement; commit.

### Task 5: Client, local mode and overrides (TDD)

- Files: `src/client.ts`, `test/client-local.spec.ts`.
- [ ] Tests: no network calls, defaults, `getDetails`, one-time warning for missing flag, overrides set/clear/clearAll persisted to `overrides:local`, `subscribe`/unsubscribe, `destroy`, `ready()` resolves, `bootstrap`, server key in browser guard (stubbed `window` and `document`).
- [ ] Implement; commit.

### Task 6: Client mode (TDD)

- Files: `src/client.ts`, `test/client-client-mode.spec.ts`.
- [ ] Tests: sends `POST /sdk/v1/flags` with Bearer key and user; anonymous key generated and stored; cache saved under `cache:<envId>:<hash>` and reused when the fetch fails (`stale`) or when no cache (`error`); retry once; 4xx no retry; `ready()` never rejects and resolves on timeout; `identify` refetches for the new user; `refresh`; bootstrap then fetch; overrides namespaced by `env:<keyId>` learned id.
- [ ] Implement; commit.

### Task 7: Server mode and contract test (TDD)

- Files: `src/client.ts`, `test/client-server-mode.spec.ts`, `test/contract.spec.ts`.
- [ ] Tests: `GET /sdk/v1/rules` with `If-None-Match` on refresh, `304` keeps rules, `isEnabled(name, user)` uses `evaluateToggle`, missing user warns once, rules not stored by default, stored when `storage` is given.
- [ ] Contract: run `packages/evaluator/test/golden.json` cases through server mode with a fake fetch serving the rules.
- [ ] Implement; commit.

### Task 8: Build output, size budget, README

- [ ] Finalize `src/index.ts` exports. `size-limit` config on `dist/index.js` (ESM, gzip, 6 KB). Add README (install, quick start per mode, API reference, security warning).
- [ ] Verify `pnpm --filter @toggle-ctrl/js build && pnpm --filter @toggle-ctrl/js size`; commit.

### Task 9: Runtime smoke tests

- Files: `packages/sdk-js/smoke/node.mjs`, `deno.ts`, `bun.ts`, `browser.spec.mjs`.
- [ ] Each script imports the built package, runs local mode with defaults and an override, and asserts values. The browser test uses Playwright to load the ESM build in a page. Run Node and browser locally; Deno and Bun are not installed on this machine, so they run only in CI.
- [ ] Add npm script `smoke`; commit.

### Task 10: End-to-end against the local API

- Files: `packages/e2e/tests/sdk-js.e2e-spec.ts`.
- [ ] Start the Nest app on an ephemeral port, create toggles and keys like `sdk-api.e2e-spec.ts`, then run the built SDK in client mode and server mode against it and assert flags match. Commit.

### Task 11: Changesets, publish workflow, CI, docs

- [ ] Add `.changeset/config.json` and a first changeset (minor, `@toggle-ctrl/js`). Add `.github/workflows/release.yml` (on push to `main`, `changesets/action`, npm provenance, `NPM_TOKEN` secret; no token committed). Add size and smoke steps to `ci.yml`. Update `AGENTS.md` project structure.
- [ ] Commit.

### Task 12: Verification

- [ ] Run typecheck, lint, format check, unit tests (per package, sequentially), e2e for the new spec, build. Code review of `git diff origin/main...HEAD`. Open PR; check `gh pr checks`.
