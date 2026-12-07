# 02 Shared evaluator package

Status: Draft for review. Depends on: none (can run in parallel with 01). Blocks: 04, 07.

## Goal

One implementation of flag evaluation, used by the API and by the JavaScript SDK. A server key
that evaluates rules locally (spec 07) must get exactly the same answer as the API for the same
toggle, user, and rules.

## Current state

`apps/api/src/auth/targeting.util.ts` evaluates targeting and uses
`createHash("sha256")` from `node:crypto` for rollout buckets.
`apps/api/src/auth/targeting-validation.util.ts` validates input and uses NestJS exceptions.
Neither can run in a browser or React Native: Node `crypto` is not available there, and Web
Crypto is asynchronous.

## Decisions

- New workspace package `packages/evaluator`, named `@toggle-ctrl/evaluator`, private (not
  published). SDK builds bundle it, so customers never install it directly.
- Pure TypeScript with no dependencies and no Node, DOM, or framework APIs. It must run in
  browsers, Node, Deno, Bun, edge workers, and React Native.
- Rollout hashing uses MurmurHash3 x86 32-bit, seed `0`, over the UTF-8 bytes of
  `` `${toggleId}:${userKey}` ``. Bucket is `hash % 10000`. Rollout percentage `p` includes the
  user when `bucket < round(p * 100)`.
- Changing from SHA-256 reassigns rollout buckets once. This is acceptable because no customer
  depends on rollouts yet. Record it in the release notes.
- Validation returns results, never throws framework exceptions. The API maps them to HTTP 400.

## Package contents

```text
packages/evaluator/
  src/
    index.ts             public exports
    types.ts             Targeting, TargetingRule, TargetingCondition, EvaluationUser,
                         EvaluationResult, EvaluationReason, ToggleRules
    murmurhash3.ts       murmurhash3_32(bytes, seed)
    utf8.ts              manual string to UTF-8 bytes, because TextEncoder is missing in some React Native engines
    bucket.ts            rolloutBucket(toggleId, userKey)
    evaluate.ts          evaluateToggle(rules, user)
    validate.ts          parseTargeting(input) and parseEvaluationUser(input)
                         returning { ok: true, value } | { ok: false, message }
    limits.ts            shared limits (rules, conditions, keys, text length, attributes)
  test/
    golden.json          fixed test vectors
    *.spec.ts
  package.json           "type": "module", exports with types, no build step for internal use
  tsconfig.json          extends @toggle-ctrl/typescript-config
```

`evaluateToggle(rules, user)` keeps today's order: disabled, deny list, allow list, first
matching rule, default rollout. It returns `{ value, reason }` with the same reason kinds as today.

## Golden test vectors

`test/golden.json` lists at least 200 cases: hash inputs with expected 32-bit outputs (including
non-ASCII keys such as `"ü"` and emoji), and full evaluation cases with rules, user, and expected
value and reason. The evaluator tests, the API tests, and the SDK tests all load this file. Any
change to hashing or evaluation that alters an expected value fails every suite, so a mismatch
between server and client cannot ship.

## API changes

- `apps/api` depends on `@toggle-ctrl/evaluator` through `workspace:*`.
- Delete `targeting.util.ts`. Keep a thin `targeting-validation.util.ts` that calls
  `parseTargeting` and throws `BadRequestException` with the returned message.
- Existing tests in `targeting.util.spec.ts` move to the package; API keeps its e2e tests.

## Edge cases

- Attribute values are compared as strings, as today. Numbers and booleans are converted with
  `String(value)`.
- Missing attributes never match any condition, including `notEquals`.
- User keys up to 256 characters. Empty keys are rejected during validation.
- Percentages accept up to two decimals (0.01% granularity) because of 10,000 buckets.

## Testing

- Hash against published MurmurHash3 reference vectors.
- Distribution test: 100,000 random keys at 30% roll out between 29% and 31%.
- Monotonic test: raising the percentage only adds users.
- Golden file consumed by package, API, and SDK tests.
- Typecheck the package with `lib: ["ES2020"]` and no `node` or `dom` types to prove it is
  runtime-neutral.

## Out of scope

Publishing the evaluator on its own, and evaluator versions other than v1.
