# 05 Rate limiting and usage metering

Status: Draft for review. Depends on: 03, 04. Blocks: 06 (usage chart), 13.

## Goal

Protect the single small API server from runaway or abusive SDK traffic. Count usage per key and
per environment so customers can see it and the Free plan's monthly quota can be enforced.

## Decisions

- Every plan has a per-key rate limit. It exists to stop abuse, never normal traffic.
- Free workspaces have 50,000 SDK requests per calendar month (UTC), summed over all their keys.
  Pro has no monthly quota under fair use. Super admins' workspaces follow their plan.
- Everything runs in memory in the single API process and is flushed to PostgreSQL every
  60 seconds. Losing up to one minute of counts on a crash is acceptable.

## What counts as a request

Each `POST /api/sdk/v1/flags` and `GET /api/sdk/v1/rules` call, including `304` responses.
Requests rejected with `401`, `403`, or `429` are not counted toward the quota, but are counted in
separate columns for diagnostics.

## Rate limits

Token buckets, all values configurable through environment variables:

| Bucket                           | Default                  | Purpose                                        |
| -------------------------------- | ------------------------ | ---------------------------------------------- |
| Per key                          | 50 requests/s, burst 200 | Caps total traffic from one key.               |
| Per key and client IP            | 10 requests/s, burst 30  | Stops one machine abusing a public client key. |
| Per IP for failed authentication | 20 per minute            | Stops key guessing.                            |

- Implemented with a `Map` of buckets and lazy refill (no timers per bucket). Entries idle for
  10 minutes are removed by a sweep every minute.
- Client IP comes from `X-Forwarded-For` only when `TRUST_PROXY` is set (the app runs behind a
  reverse proxy in Docker). Otherwise use the socket address.
- Over the limit: `429 RATE_LIMITED` with `Retry-After` in whole seconds.
- Defaults are tuned with the load test from spec 04 before launch.

## Usage storage

New model `SdkUsageDaily` in `sdk-usage-daily.prisma`:

| Field                                         | Notes                                                               |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `organizationId`, `environmentId`, `sdkKeyId` |                                                                     |
| `date`                                        | `DateTime @db.Date`, UTC day.                                       |
| `requests`                                    | Counted requests.                                                   |
| `rateLimited`                                 | `429` responses.                                                    |
| `rejected`                                    | `401` and `403` responses for this key (when the key row is known). |

Unique `(sdkKeyId, date)`. Index `(organizationId, date)`.

`UsageService`:

- `record(keyRow, outcome)` increments an in-memory counter keyed by `sdkKeyId|date`.
- Every 60 seconds and on graceful shutdown (`enableShutdownHooks` is already on), upsert all
  counters with `requests = requests + n` in one transaction, then update `SdkKey.lastUsedAt`.
- Keep rows for 13 months. A daily job deletes older rows.

## Monthly quota (Free)

- On startup and once per hour, load month-to-date totals per Free organization into memory.
  Increment in memory on every counted request.
- When a Free organization reaches 50,000, return `429 QUOTA_EXCEEDED` with `Retry-After` until
  00:00 UTC on the 1st of next month.
- Upgrading to Pro (spec 13) clears the block immediately through a cache invalidation call.
- Send an email to workspace admins at 80% and at 100% of the quota, once per month each. Reuse
  the email templates from the password reset work.
- SDKs keep working on cached values and defaults while blocked, so customer apps never break.

## Dashboard API

`GET /organizations/:orgId/usage?from=YYYY-MM-DD&to=YYYY-MM-DD` (members) returns daily totals
per environment, plus `monthToDate`, `quota` (`null` for Pro), and `resetsAt`. Maximum range
93 days. The chart itself is part of spec 06.

## Edge cases

- Clock: dates are UTC everywhere.
- Deleting a key or environment keeps its usage rows for billing history (no cascade; set the
  foreign key to `SET NULL` and keep `organizationId`).
- If the database is unavailable during a flush, keep the counters and retry next minute. Cap the
  pending map at 100,000 entries and log an error if reached.
- A Pro workspace that downgrades mid-month starts counting toward the quota from its
  month-to-date total.

## Testing

- Unit: token bucket refill and burst with an injected clock; quota threshold and reset date.
- Integration: flush writes correct totals and survives a failed flush.
- E2E: hitting the per-key limit returns `429` with `Retry-After`; Free organization blocked at
  the quota (use a small quota through configuration in tests); Pro is never quota-blocked.

## Out of scope

Distributed rate limiting (needs Redis, spec 15), per-customer custom limits, usage-based pricing.
