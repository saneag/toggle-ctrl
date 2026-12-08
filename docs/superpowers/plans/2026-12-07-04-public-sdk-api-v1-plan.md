# Public SDK API v1 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and superpowers:test-driven-development. Steps use checkbox syntax.

**Goal:** A versioned `/api/sdk/v1` HTTP API (`POST /flags`, `GET /rules`, `GET /health`) authenticated with SDK keys, open CORS for `/api/sdk/*` only, and deprecation headers on the old `/api/public/...` routes.

**Architecture:** New `apps/api/src/sdk` module with `SdkController`, `SdkAuthGuard` (wraps the existing `SdkKeyAuthService`), `RulesCacheService` (per-environment in-memory cache, invalidated by toggle and environment writes), and `SdkExceptionFilter` (error shape `{ error: { code, message } }`). One plain Express middleware, registered in `configureApp` before the dashboard CORS config, handles open CORS, the `405` rule, the 16 KB body limit, and request logging for `/api/sdk/*`.

**Tech Stack:** NestJS, Prisma, `@toggle-ctrl/evaluator`, Vitest, Supertest, autocannon.

**Spec:** `docs/superpowers/specs/2026-12-07-04-public-sdk-api-v1-design.md`

## Global Constraints

- Routes under `/api/sdk/v1`. Key in `Authorization: Bearer <key>`.
- Error shape exactly `{ "error": { "code": "INVALID_KEY", "message": "..." } }`; codes: `INVALID_REQUEST` 400, `MISSING_KEY` 401, `INVALID_KEY` 401, `KEY_TYPE_NOT_ALLOWED` 403, `ORIGIN_NOT_ALLOWED` 403, `RATE_LIMITED` 429, `QUOTA_EXCEEDED` 429, `INTERNAL` 500. Never a stack trace.
- CORS for `/api/sdk/*`: `Access-Control-Allow-Origin: *`, methods `GET, POST, OPTIONS`, headers `Authorization, Content-Type, If-None-Match`, exposed `ETag, Retry-After`, `Access-Control-Max-Age: 86400`. Dashboard CORS unchanged.
- `/rules`: server key only, `ETag: "env-<publicId>-v<rulesVersion>"`, `Cache-Control: no-cache`, `304` on matching `If-None-Match`.
- Cache entries expire after 60 s; invalidate after every write that changes toggles of an environment.
- Body limit 16 KB. Never log full keys or user attributes; log `keyId`, environment, status, latency.
- Old routes keep working with `Deprecation: true` and `Sunset` headers.
- Migrations (none expected) would use `2026122004MM00_<name>`.
- Run tests one file at a time with `--maxWorkers=1`, always inside the global lock.

## File Structure

- `apps/api/src/sdk/sdk-error.ts` (error class and codes), `sdk-exception.filter.ts`, `sdk-auth.guard.ts`, `rules-cache.service.ts`, `sdk.controller.ts`, `sdk.module.ts`, `sdk-http.middleware.ts`, `sdk-openapi.config.ts`, `types/sdk.types.ts`
- Modify: `auth/auth.module.ts`, `auth/feature-toggle.service.ts`, `auth/environment.service.ts`, `auth/feature-toggle.controller.ts`, `config/app.config.ts`, `config/swagger.config.ts`, their specs
- Tests: `apps/api/src/sdk/*.spec.ts`, `packages/e2e/tests/sdk-api.e2e-spec.ts`

---

### Task 1: Error type and exception filter

- [x] Write `sdk-exception.filter.spec.ts`: `SdkError` maps to its status and code; `BadRequestException` maps to `INVALID_REQUEST` with its message; unknown errors map to `500 INTERNAL` with a fixed message and no stack.
- [x] Implement `sdk-error.ts` (`SdkError extends HttpException`, `SdkErrorCode` union) and `sdk-exception.filter.ts`.
- [x] Verify: `pnpm --filter api exec vitest run src/sdk/sdk-exception.filter.spec.ts --maxWorkers=1`. Commit.

### Task 2: RulesCacheService and invalidation

- [x] Write `rules-cache.service.spec.ts`: first `get` loads from Prisma, second does not; `invalidate` reloads; entry older than 60 s reloads (fake timers).
- [x] Implement `rules-cache.service.ts` (`get(environmentId)`, `invalidate(environmentIds)`), returning `{ environment: { id: publicId, name }, version, toggles }`.
- [x] Wire `invalidate` after commit in `FeatureToggleService` (create, update when name changes, updateEnvironmentState, delete, restore) and `EnvironmentService` (update name, delete). Bump `rulesVersion` for every environment of the workspace when the set of active toggles or a name changes (create, rename, delete, restore), so ETags change. Update existing specs for the new constructor argument and expectations.
- [x] Verify the touched spec files one by one. Commit.

### Task 3: Guard, controller, module

- [x] Write `sdk-auth.guard.spec.ts`: no header gives `MISSING_KEY`; non-Bearer gives `INVALID_KEY`; `SdkKeyAuthService` unauthorized gives `INVALID_KEY`; forbidden gives `ORIGIN_NOT_ALLOWED`; success attaches the key to the request.
- [x] Implement guard, `SdkController` (`health`, `flags`, `rules`), `SdkModule` (provides `SdkKeyAuthService` and `RulesCacheService`, exports the cache), import it in `AuthModule` and remove `SdkKeyAuthService` from `AuthModule` providers, import `SdkModule` in `AppModule`.
- [x] Verify guard spec. Commit.

### Task 4: HTTP middleware (CORS, 405, size, logging)

- [x] Implement `sdk-http.middleware.ts` and register it in `configureApp` before `configureCors` with `app.use("/api/sdk", sdkHttpMiddleware)`.
- [x] Commit together with the e2e in Task 5.

### Task 5: E2E tests

- [x] Write `packages/e2e/tests/sdk-api.e2e-spec.ts`: every error code reachable now; health; flags for client and server key with and without `?reasons=true`; empty environment; `/rules` ETag and `304`; cache invalidation after toggle change, rename, delete, restore; CORS preflight from an arbitrary origin on `/api/sdk/v1/flags` succeeds while `/api/auth/login` preflight from the same origin has no allow-origin header and the dashboard origin still works; `HEAD` and wrong method give `405` with the error shape; malformed JSON and oversized body give `INVALID_REQUEST`.
- [x] Verify with `E2E_DATABASE_URL=.../toggle-ctrl-04-test pnpm --filter @toggle-ctrl/e2e exec vitest run tests/sdk-api.e2e-spec.ts --maxWorkers=1`. Fix failures. Commit.

### Task 6: Deprecation headers on old routes

- [x] Add a test in `sdk-api.e2e-spec.ts` that both old routes still answer and carry `Deprecation: true` and `Sunset`.
- [x] Add `@Header` decorators with a shared constant in `PublicFeatureToggleController`.
- [x] Verify the e2e file plus `targeting.e2e-spec.ts`. Commit.

### Task 7: OpenAPI

- [x] Add `@ApiTags("sdk")` and operation decorators to `SdkController`; add `sdk-openapi.config.ts` publishing JSON at `/api/sdk/v1/openapi.json`; call it from `configureApp`; assert in e2e that the JSON lists the three paths.
- [x] Commit.

### Task 8: Load check and finish

- [x] Seed 100 toggles in the local database, start the API on port 5104, run `npx autocannon` against `POST /api/sdk/v1/flags` with a client key, record requests per second in the PR.
- [x] Update `packages/e2e/tests/README.md` / docs if needed; run typecheck, lint, prettier check, unit and e2e files one at a time. Open PR; check `gh pr checks`.

## Load check results

Local laptop (not the home server), 100 toggles, 50 connections, 10 s, `POST /api/sdk/v1/flags` with a client key: about 3,800 requests per second, median latency 12 ms, 99th percentile 23 ms, no errors. Each request also does a throttled `lastUsedAt` check against the database.
