# 04 Public SDK API v1

Status: Draft for review. Depends on: 01, 02, 03. Blocks: 05, 07, 12.

## Goal

A small, stable, versioned HTTP API that every SDK and every backend uses with an SDK key. It must
work from browsers on any domain, from mobile apps, and from servers in any language.

## Current state

`GET /api/public/workspaces/:id/feature-toggles` and `POST /api/public/workspaces/:id/evaluate`
take a workspace ID in the URL and the key in `x-workspace-sdk-key`. CORS allows only the
dashboard origin, so browsers on other domains are blocked.

## Decisions

- Routes live under `/api/sdk/v1`. Breaking changes require `/api/sdk/v2`.
- The key goes in `Authorization: Bearer <key>`.
- CORS is open (`*`, no credentials) for `/api/sdk/*` only. All other routes keep the dashboard
  allowlist.
- Responses carry only what the SDK needs. Rules are available to server keys only.

## Endpoints

### `POST /api/sdk/v1/flags`

Client or server key. Evaluates every active toggle in the key's environment for one user.

Request:

```json
{ "user": { "key": "user-123", "attributes": { "country": "US", "plan": "pro" } } }
```

Query `?reasons=true` adds reasons (used by devtools, spec 08).

Response `200`:

```json
{
  "environment": { "id": "Dev3kP9xQ2aL", "name": "Production" },
  "flags": { "new-checkout": true, "dark-mode": false },
  "reasons": { "new-checkout": { "kind": "RULE_MATCH", "ruleIndex": 0 } },
  "evaluatedAt": "2026-12-07T19:00:00.000Z"
}
```

`environment.id` is the environment `publicId`. SDKs use it to separate caches and overrides.

### `GET /api/sdk/v1/rules`

Server key only. Returns everything needed to evaluate locally with `@toggle-ctrl/evaluator`.

```json
{
  "environment": { "id": "Dev3kP9xQ2aL", "name": "Production" },
  "version": 42,
  "toggles": [
    { "id": "uuid", "name": "new-checkout", "enabled": true, "targeting": { "...": "..." } }
  ]
}
```

- `ETag: "env-<publicId>-v<rulesVersion>"`. A request with a matching `If-None-Match` gets `304`
  with no body.
- `Cache-Control: no-cache` (always revalidate).

### `GET /api/sdk/v1/health`

No key. Returns `{ "status": "ok" }`. Used by SDK diagnostics and uptime monitoring (spec 15).

## Errors

Every non-2xx response uses:

```json
{ "error": { "code": "INVALID_KEY", "message": "The SDK key is not valid." } }
```

| HTTP | Code                   | When                                                                                      |
| ---- | ---------------------- | ----------------------------------------------------------------------------------------- |
| 400  | `INVALID_REQUEST`      | Bad body, missing user key, too many attributes.                                          |
| 401  | `MISSING_KEY`          | No `Authorization` header.                                                                |
| 401  | `INVALID_KEY`          | Unknown, revoked, or expired key.                                                         |
| 403  | `KEY_TYPE_NOT_ALLOWED` | Client key on `/rules`.                                                                   |
| 403  | `ORIGIN_NOT_ALLOWED`   | Origin not in the client key's list.                                                      |
| 429  | `RATE_LIMITED`         | Spec 05. Includes `Retry-After`.                                                          |
| 429  | `QUOTA_EXCEEDED`       | Free monthly quota reached (spec 05). Includes `Retry-After` until the 1st of next month. |
| 500  | `INTERNAL`             | Unexpected error. Never includes stack traces.                                            |

SDKs treat any error as "use cache, then defaults" and never throw into customer code.

## Server design

- New NestJS module `apps/api/src/sdk` with `SdkController`, `SdkAuthGuard`, `RulesCacheService`,
  and `SdkExceptionFilter` (maps errors to the shape above, only for this module).
- `SdkAuthGuard`: parses the key (spec 03), checks type and origin, attaches
  `{ keyRowId, keyType, environmentId, organizationId, plan }` to the request, records "seen"
  for `lastUsedAt` (spec 05 flushes).
- `RulesCacheService`: `Map<environmentId, { version, toggles }>`. Loaded on first use. Every write
  that increments `Environment.rulesVersion` (spec 01) calls `invalidate(environmentId)` after the
  transaction commits. Entries also expire after 60 seconds as a safety net.
- Evaluation uses `evaluateToggle` from spec 02 for each cached toggle.
- Body size limit 16 KB for `/api/sdk/*`. Attribute limits come from the evaluator `limits.ts`.
- CORS for `/api/sdk/*`: `Access-Control-Allow-Origin: *`, methods `GET, POST, OPTIONS`, headers
  `Authorization, Content-Type, If-None-Match`, exposed headers `ETag, Retry-After`,
  `Access-Control-Max-Age: 86400`. Implement as a route-scoped middleware registered before the
  global CORS config, so the dashboard CORS rules stay unchanged.
- Logs record `keyId`, environment, status, and latency. Never the full key or user attributes.

## Deprecation of the old routes

- `/api/public/workspaces/:id/feature-toggles` and `/evaluate` keep working, answer with
  `Deprecation: true` and `Sunset: <date>` headers, and resolve to the Production environment.
- Remove them and `FeatureToggleSdkKey` one release after `@toggle-ctrl/js` 1.0 is published.

## OpenAPI

Document `/api/sdk/v1` with the existing Swagger setup under a separate `sdk` tag and publish the
JSON at `/api/sdk/v1/openapi.json`. Spec 12 builds the human docs from it.

## Edge cases

- A toggle soft-deleted in the dashboard disappears from responses immediately (cache
  invalidated on delete and restore).
- An environment with no toggles returns `flags: {}` with `200`.
- User keys are not stored. Attributes are never stored or logged.
- `HEAD` and unknown methods return `405` with the error shape.

## Testing

- E2E: every error code; CORS preflight from an arbitrary origin succeeds for `/api/sdk/*` and
  still fails for dashboard routes; `/rules` ETag and `304`; cache invalidation after a toggle
  change; deprecated routes still answer with deprecation headers.
- Unit: guard and exception filter mapping.
- Load check: `autocannon` against `/flags` on the home server hardware with 100 toggles. Record
  requests per second in the plan to size rate limits (spec 05).

## Out of scope

Streaming, batch evaluation for many users in one call, webhooks on flag change.
