# Shared Evaluator Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** One runtime-neutral flag evaluator (`@toggle-ctrl/evaluator`) used by the API.

**Architecture:** Pure TypeScript package compiled with `tsc` to `dist` (Node cannot strip types inside `node_modules`). API depends on it via `workspace:*` and builds it before typecheck/test/build.

**Tech Stack:** TypeScript, Vitest, pnpm workspace, Turborepo.

**Spec:** `docs/superpowers/specs/2026-12-07-02-shared-evaluator-design.md`

## Global Constraints

- No Node, DOM, or framework APIs; typecheck with `lib: ["ES2020"]`, no `node`/`dom` types.
- MurmurHash3 x86 32-bit, seed 0, UTF-8 bytes of `${toggleId}:${userKey}`; bucket = hash % 10000; in rollout when `bucket < round(p * 100)`.
- Validation returns `{ ok: true, value } | { ok: false, message }`, never throws.
- `test/golden.json` has at least 200 cases including non-ASCII keys.
- API edits limited to evaluator call sites and the validation wrapper.

---

### Task 1: Package scaffold, types, limits

- [ ] Create `packages/evaluator/{package.json,tsconfig.json,tsconfig.build.json,vitest.config.ts}`, `src/types.ts`, `src/limits.ts`, `src/index.ts`.
- [ ] Verify: `pnpm install` then `pnpm --filter @toggle-ctrl/evaluator typecheck`.
- [ ] Commit.

### Task 2: UTF-8 and MurmurHash3 (test first)

- [ ] Write `test/murmurhash3.spec.ts` with published reference vectors (e.g. "" seed 0 = 0, seed 1 = 0x514E28B7, seed 0xFFFFFFFF = 0x81F16F39; "The quick brown fox jumps over the lazy dog" seed 0 = 0x2E4FF723) and utf8 cases; see it fail.
- [ ] Implement `src/utf8.ts`, `src/murmurhash3.ts`; run `pnpm --filter @toggle-ctrl/evaluator test`.
- [ ] Commit.

### Task 3: Bucket and evaluate (test first)

- [ ] Port `targeting.util.spec.ts` to `test/evaluate.spec.ts`, add distribution (100k keys at 30% within 29-31%) and monotonic tests; see fail.
- [ ] Implement `src/bucket.ts`, `src/evaluate.ts`; run tests.
- [ ] Commit.

### Task 4: Validation (test first)

- [ ] Write `test/validate.spec.ts` (`parseTargeting`, `parseEvaluationUser`, empty key rejected); implement `src/validate.ts`; run tests.
- [ ] Commit.

### Task 5: Golden vectors

- [ ] Generate `test/golden.json` (>=200 cases) via a one-off script, hash vectors cross-checked with an independent implementation; add `test/golden.spec.ts`.
- [ ] Commit.

### Task 6: Switch the API

- [ ] Add `@toggle-ctrl/evaluator` dependency; make `pretest`/`pretypecheck`/`prebuild`/`predev`/`prestart` build it; add turbo dependencies; e2e package prebuild.
- [ ] Replace `targeting-validation.util.ts` with a thin wrapper, update `feature-toggle.service.ts` imports, delete `targeting.util.ts`, `targeting.util.spec.ts`, `types/targeting.types.ts` (re-export types from package).
- [ ] Verify API typecheck, lint, targeted unit tests, targeted e2e.
- [ ] Commit.

### Task 7: Docs, CI, finish

- [ ] Update Dockerfile/CI if they need the package; note rollout bucket change.
- [ ] Verification, code review, PR.
