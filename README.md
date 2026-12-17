<p align="center">
  <img src="assets/logo.png" alt="Toggle Ctrl logo" width="393">
</p>

# Toggle Ctrl

Toggle Ctrl is a feature flag application for controlling the rollout of features in your products. Define boolean flags, integrate the client npm package into an application, and check a flag to decide whether a gated feature is shown to a user. You can switch flags on or off without changing the application code.

## Getting started

For the Ubuntu home server, see [Docker deployment and the ~/bin helper](deploy/README.md).
For an independent rebuild, use [the beginner setup guide](deploy/SETUP-FROM-ZERO.md)
and [the command cheatsheet](deploy/COMMANDS-CHEATSHEET.md).

### Requirements

- Node.js 24.20.0 or newer
- pnpm 11.24.0 (the version declared by this repository)
- PostgreSQL for the API

### Install dependencies

Clone the repository, change into its root directory, then install the workspace dependencies:

```sh
pnpm install
```

### Configure the API database

The API reads `DATABASE_URL` from `apps/api/.env`. Copy the checked-in example and update it to match your local PostgreSQL user, password, host, and database:

```sh
# Run from the repository root
cp apps/api/.env.example apps/api/.env
```

The example value is:

```dotenv
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/toggle-ctrl"
```

Make sure PostgreSQL is running and create the database named in the URL. For example:

```sh
createdb -h localhost -U postgres toggle-ctrl
```

You can also create the database through `psql`:

```sql
CREATE DATABASE "toggle-ctrl";
```

Prisma Client generation runs automatically before the API's build, dev, start, and typecheck scripts; it does not apply migrations. After configuring `DATABASE_URL` and creating the PostgreSQL database, apply migrations with `pnpm --filter api exec prisma migrate deploy --schema prisma`. The API needs a reachable PostgreSQL database when it starts.

### Run the applications

Start both workspace applications in development mode from the repository root:

```sh
pnpm dev
```

This starts the web app at [http://localhost:3000](http://localhost:3000) and the API at [http://localhost:5000](http://localhost:5000), with the API routes under `/api`. The API enables browser requests from the local web app on port 3000.

To start either app separately:

```sh
pnpm --filter web dev
pnpm --filter api dev
```

### Build

Build all workspace packages and applications from the repository root:

```sh
pnpm build
```

To build one app only:

```sh
pnpm --filter web build
pnpm --filter api build
```

The web production build is written to `apps/web/dist`; the API build is written to `apps/api/dist`. After building, the API can be started in production mode with `pnpm --filter api start:prod`.

## Environments

Each workspace has environments, for example Development and Production (every new workspace starts with both). A toggle keeps one name and description for the whole workspace, but has its own on/off state and targeting in every environment, so it can be on in Development while it stays off in Production. Switch environments with the tabs above the toggle list; the choice is kept in the URL (`?env=`) and remembered per workspace.

Admins add, rename, reorder, protect, and delete environments in the workspace settings. In a protected environment (Production by default) only admins change toggle state and targeting. Managers can delete a toggle only if it is off in every protected environment. Each environment has a `rulesVersion` that increases on every state or targeting change.

The deprecated public endpoints below still read the Production environment (the one named Production, otherwise the last one in order).

## SDK keys

Every environment has its own keys, so a key alone identifies its environment. Open the Keys tab next to the toggle list to manage them.

- **Client keys** (`tc_client_<keyId>_<secret>`) are public and safe in browser and mobile apps. Every environment starts with one. All workspace members can see the full key; admins can add more, set allowed origins, rotate, and revoke. Allowed origins stop other websites from using the key in a browser (an exact origin such as `https://app.example.com`, or one leading wildcard such as `https://*.example.com`, up to 20). They are checked only when a request has an `Origin` header and do not stop scripts or servers.
- **Server keys** (`tc_server_<keyId>_<secret>`) are secret and meant for backends. Admins create them; the full key is shown once and only a SHA-256 hash is stored, like a GitHub token. A server key that arrives with an `Origin` header still works but is flagged in the dashboard so you can rotate it.
- **Rotation** creates a replacement with the same settings. The old key keeps working for 24 hours, or stops immediately if you choose to revoke it. Revoking a key or deleting an environment takes effect right away. Create, rotate, and revoke are recorded with the actor and time (never the key).

The new keys are not accepted by any public endpoint yet; the public SDK API that uses them is planned in roadmap spec 04. Workspaces that already had a legacy `tc_live_` key keep it for the deprecated endpoints below, but the dashboard no longer shows or rotates it.

## Feature toggles, targeting, and rollouts

Each workspace has boolean feature toggles. In each environment the on/off switch is a master switch: when a toggle is off it is off for everyone. When it is on, optional targeting decides who gets it, in this order:

1. The user key is on the deny list, so the toggle is off.
2. The user key is on the allow list, so the toggle is on.
3. The first matching rule applies. A rule has one or more conditions (`is`, `is not`, `is one of`, `contains`, `starts with`, `ends with` on a user attribute; all must match) and serves on, off, or a percentage rollout. A condition on an attribute the user does not have never matches.
4. Otherwise the default rollout percentage applies (100% by default).

The toggle list has a search box (name and description) and filters for state in the selected environment and "has targeting". They are kept in the URL, so a filtered view can be shared; the API accepts them as `search`, `state=on|off`, and `targeted=true` on `GET /api/organizations/:id/feature-toggles`. Deleting a toggle asks for confirmation first.

The workspace page also has a "Connect your app" section (`/workspaces/:id/connect`) with install commands and snippets per framework, pre-filled with the selected environment's client key (the snippets live in `apps/web/src/components/connect-snippets.ts` and must match the SDK READMEs). The overview shows a 30-day SDK request chart, the monthly quota for Free workspaces, and a dismissible first-run checklist.

Percentages use a stable hash of the toggle and the user key, so a user always gets the same answer and raising a percentage only adds users. Targeting is edited from the people icon on a toggle (managers and admins), where you can also test a user before saving.

Applications ask the public SDK API for a user's flags with an environment SDK key (client or server). CORS is open for `/api/sdk/*`, and the OpenAPI document is at `/api/sdk/v1/openapi.json`:

```sh
curl -X POST "$API_URL/api/sdk/v1/flags" \
  -H "Authorization: Bearer $SDK_KEY" -H "Content-Type: application/json" \
  -d '{"user":{"key":"user-123","attributes":{"country":"US","plan":"pro"}}}'
# {"environment":{"id":"Dev3kP9xQ2aL","name":"Production"},"flags":{"new-checkout":true},"evaluatedAt":"2026-12-07T19:00:00.000Z"}
```

Add `?reasons=true` to include why each flag has its value. Server keys can also call `GET /api/sdk/v1/rules` (with `ETag` and `If-None-Match` support) to evaluate locally, and `GET /api/sdk/v1/health` needs no key. Errors always look like `{"error":{"code":"INVALID_KEY","message":"..."}}`.

User attributes are used only for that evaluation and are not stored.

### Rate limits and usage

Every key has a token-bucket rate limit (default 50 requests per second with a burst of 200), every key and client IP pair has a smaller one (10 per second, burst 30), and an IP that sends too many invalid keys is blocked briefly (20 per minute). Over a limit the API answers `429` with `{"error":{"code":"RATE_LIMITED"}}` and a `Retry-After` header in seconds. Free workspaces also have 50,000 SDK requests per calendar month (UTC) summed over all their keys; after that the API answers `429` with `QUOTA_EXCEEDED` until the 1st of next month. A workspace counts as Free unless its owner is on Pro (see Plans and limits). Workspace admins get an email at 80% and 100% of the quota, once per month each. SDKs should keep using cached values and defaults on `429`.

Requests (`POST /flags` and `GET /rules`, including `304`) are counted per key and day in memory and written to PostgreSQL every 60 seconds and on shutdown, so a crash can lose up to a minute of counts. Rows are kept for 13 months. Members read daily totals per environment with `GET /api/organizations/:id/usage?from=YYYY-MM-DD&to=YYYY-MM-DD` (at most 93 days), which also returns `monthToDate`, `quota` (`null` for Pro), and `resetsAt`. Limits are in-process, so they are per API instance.

| Variable                                | Default | Meaning                                                                           |
| --------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `SDK_RATE_LIMIT_KEY_PER_SECOND`         | `50`    | Refill rate of the per-key bucket.                                                |
| `SDK_RATE_LIMIT_KEY_BURST`              | `200`   | Burst size of the per-key bucket.                                                 |
| `SDK_RATE_LIMIT_KEY_IP_PER_SECOND`      | `10`    | Refill rate of the per-key-and-IP bucket.                                         |
| `SDK_RATE_LIMIT_KEY_IP_BURST`           | `30`    | Burst size of the per-key-and-IP bucket.                                          |
| `SDK_RATE_LIMIT_FAILED_AUTH_PER_MINUTE` | `20`    | Invalid-key attempts per IP per minute.                                           |
| `SDK_FREE_MONTHLY_QUOTA`                | `50000` | SDK requests per month for Free workspaces.                                       |
| `TRUST_PROXY`                           | unset   | Set to `true` behind a reverse proxy to use the client IP from `X-Forwarded-For`. |

### Plans and limits

Limits live in one file, `apps/api/src/plans/plan-limits.ts`. A workspace uses the plan of its owner (`Organization.ownerId`, the workspace admin); super admins' workspaces count as Pro.

| Limit                                                 | Free   | Pro                |
| ----------------------------------------------------- | ------ | ------------------ |
| Owned workspaces                                      | 1      | Unlimited          |
| Environments per workspace                            | 2      | Unlimited          |
| Members per workspace (including pending invitations) | 3      | Unlimited          |
| SDK requests per month per workspace                  | 50,000 | No quota, fair use |

Creating something over a limit answers `402` with `{ "code": "PLAN_LIMIT", "limit": "environments", "max": 2, "message": "..." }`. After a downgrade nothing is deleted: the oldest owned workspace stays editable, and the other owned workspaces become read-only in the dashboard API (`402` with `WORKSPACE_READ_ONLY` for toggle, environment, and member changes). Their SDK keys keep working within the Free quota. `GET /api/plan` returns the plan, limits, and usage per owned workspace for the `/settings/plan` page. `POST /api/organizations/:id/transfer-ownership` with `{ "userId": "..." }` makes another active member the admin and owner and turns the previous owner into a manager. An account that owns workspaces cannot be deleted until they are transferred or deleted. See Billing below.

### Billing

Pro costs $10 per month or $96 per year. Billing goes through the `BillingProvider` interface in `apps/api/src/billing`; only `FakeBillingProvider` exists, so no real payments are possible yet. `BILLING_PROVIDER` selects the provider: unset disables billing (the billing routes answer `503`), `fake` simulates one for development and tests and is refused when `NODE_ENV=production`. The fake provider requires `BILLING_FAKE_WEBHOOK_SECRET` and reads `BILLING_FAKE_API_URL` (optional); its checkout page needs the signed-in session of the user who started it.

| Route                              | Purpose                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET /api/billing/subscription`    | Plan, status, interval, and renewal or end date.                                                 |
| `POST /api/billing/checkout`       | Body `{ "interval": "month" \| "year" }`. Returns `{ "url" }`. `409` if already subscribed.      |
| `POST /api/billing/portal`         | Returns `{ "url" }` to manage the subscription at the provider.                                  |
| `POST /api/billing/webhooks/:name` | Provider webhook. Raw body, no session, signature verified, idempotent by the provider event ID. |

`BillingService.syncPlan` sets `User.plan` from the subscription (Active and Trialing are Pro; Past due stays Pro for 7 days after the period end; Canceled stays Pro until the period end; everything else is Free). It never changes users whose plan was set by an administrator (`planSource = MANUAL`). A daily job re-checks subscriptions in case a webhook was missed. To try it locally set `BILLING_PROVIDER="fake"` and click Upgrade on `/settings/plan`.

Release checklist for a real provider: implement the adapter, run a sandbox checkout, cancel, and failed-payment cycle, configure the webhook URL and secret, and confirm the business registration and tax setup with an accountant.

The old `POST /api/public/workspaces/:id/evaluate` and `GET /api/public/workspaces/:id/feature-toggles` routes (legacy `x-workspace-sdk-key`) still work and answer with `Deprecation` and `Sunset` headers. They resolve to the Production environment.

## Workspace commands

Run these commands from the repository root:

| Command              | Purpose                                  |
| -------------------- | ---------------------------------------- |
| `pnpm dev`           | Start apps in development mode           |
| `pnpm build`         | Build the workspace                      |
| `pnpm lint`          | Lint workspace projects                  |
| `pnpm typecheck`     | Type-check workspace projects            |
| `pnpm test`          | Run unit tests                           |
| `pnpm test:coverage` | Run unit tests with coverage             |
| `pnpm test:e2e`      | Run end-to-end tests                     |
| `pnpm format`        | Format files with Prettier               |
| `pnpm format:check`  | Check formatting without writing changes |

For API-specific commands, run them through the workspace filter, for example `pnpm --filter api test`, `pnpm --filter api lint`, or `pnpm --filter api typecheck`. For the web app, use `pnpm --filter web test`, `pnpm --filter web lint`, or `pnpm --filter web typecheck`.

## Environment files

Local development uses `apps/api/.env.example`; copy it to `apps/api/.env` and set `DATABASE_URL` as described above. Docker deployment uses the root `.env.example` instead. Keep secrets in ignored `.env` files.

### Email and password reset

The sign-in page links to a password reset flow that emails a one-hour link. Invitations use the same SMTP settings. To send through Gmail, turn on 2-step verification, create an [App Password](https://myaccount.google.com/apppasswords), and set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` and `SMTP_FROM` to your address, and `SMTP_PASSWORD` to the App Password. Outside production, if sending fails the API logs the reset link instead.
