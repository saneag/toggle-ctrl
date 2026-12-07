# Toggle Ctrl roadmap: overview and shared decisions

Status: Approved in design discussion on 2026-12-07. This file is the index for specs 01–16.
Read it before any individual spec. Every spec assumes the decisions recorded here.

## Product goal

Toggle Ctrl is a Split.io-style feature flag service. A team creates boolean feature toggles in a
workspace, configures them per environment (for example Development and Production), and reads
them from any JavaScript app through an npm package, or from any backend (for example a C# .NET
service) through a REST API. Access to the hosted service always requires an SDK key.

Customers who do not want to pay can either:

- use the free cloud plan (one workspace, with limits), or
- use the npm package without a key. In that "local mode" the SDK never calls the service. Flags
  come from defaults in code and are switched in the browser through local overrides.

## Current state (2026-12-07)

Shipped in `main`: accounts, sessions, password reset, workspaces, memberships with roles
(ADMIN, MANAGER, VIEWER), invitations, a super admin flag, FREE and PRO plans with a
one-admin-workspace limit on FREE, boolean toggles per workspace with history and 7-day soft
delete, one SDK key per workspace, and user targeting with percentage rollouts evaluated on the
server (`POST /api/public/workspaces/:id/evaluate`). There are no environments, no npm packages,
no rate limits, no usage tracking, and no billing.

## Decisions

| Topic                  | Decision                                                                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flag values            | Boolean only, permanently. No string, number, or JSON flags.                                                                                                                                                                  |
| Environments           | Custom per workspace. New workspaces start with Development and Production. Admins add, rename, and delete environments.                                                                                                      |
| Protected environments | Admins can mark an environment as protected. Production is protected by default. In a protected environment only admins change toggle state and targeting.                                                                    |
| Keys                   | Two key types per environment. Client keys are public, can only evaluate flags for a user, and support an allowed-origins list. Server keys are secret, can also download rules for local evaluation, and are shown once.     |
| Key format             | Self-identifying, so the key alone locates the environment. No workspace ID in SDK URLs.                                                                                                                                      |
| Update delivery        | The SDK fetches once at startup. `identify(user)` and `refresh()` fetch again on demand. No polling and no streaming.                                                                                                         |
| Local mode             | No key means no network calls. Values come from defaults in code plus local overrides in storage.                                                                                                                             |
| Flag precedence        | Local override, then server value, then last cached value, then the default in code.                                                                                                                                          |
| Devtools               | Off by default. Setting `localStorage.toggleCtrlDevtools = true` shows a launcher button that opens an overlay panel. `devtools: false` in code disables it completely. Overrides apply only to that browser and environment. |
| Evaluator              | One shared pure-TypeScript package used by the API and the SDK. Rollout hashing uses MurmurHash3, not Node `crypto`.                                                                                                          |
| Rate limits            | Per-key token bucket on every plan. Free also has 50,000 SDK requests per month. Pro has no monthly quota, under fair use.                                                                                                    |
| Free plan              | 1 owned workspace, 2 environments, 3 members, 50,000 SDK requests per month.                                                                                                                                                  |
| Pro plan               | $10 per month or $96 per year. Unlimited workspaces, environments, and members.                                                                                                                                               |
| Billing                | Provider-agnostic adapter. Stripe does not support Moldovan businesses, so the provider is likely Paddle or Polar, chosen at implementation time.                                                                             |
| npm packages           | `@toggle-ctrl/js` (core), `@toggle-ctrl/react`, `@toggle-ctrl/react-native`, `@toggle-ctrl/vue`, `@toggle-ctrl/angular`, `@toggle-ctrl/svelte`.                                                                               |
| Runtimes               | The core SDK runs in browsers, Node, Deno, Bun, edge workers, and React Native.                                                                                                                                               |

## Spec index and order

Build in this order. Each spec lists its own dependencies.

### Phase A: platform

1. [01 Environments](2026-12-07-01-environments-design.md)
2. [02 Shared evaluator package](2026-12-07-02-shared-evaluator-design.md)
3. [03 SDK keys v2](2026-12-07-03-sdk-keys-v2-design.md)
4. [04 Public SDK API v1](2026-12-07-04-public-sdk-api-v1-design.md)
5. [05 Rate limiting and usage metering](2026-12-07-05-rate-limiting-usage-design.md)
6. [06 Dashboard usability](2026-12-07-06-dashboard-usability-design.md)

### Phase B: SDKs

7. [07 JavaScript core SDK](2026-12-07-07-js-core-sdk-design.md)
8. [08 Devtools overlay](2026-12-07-08-devtools-overlay-design.md)
9. [09 React bindings](2026-12-07-09-react-bindings-design.md)
10. [10 React Native](2026-12-07-10-react-native-design.md)
11. [11 Vue, Angular, and Svelte bindings](2026-12-07-11-framework-bindings-design.md)
12. [12 REST API for backends](2026-12-07-12-rest-backend-docs-design.md)

### Phase C: commercial and operations

13. [13 Plans and limits](2026-12-07-13-plans-limits-design.md)
14. [14 Billing](2026-12-07-14-billing-design.md)
15. [15 Operations readiness](2026-12-07-15-operations-readiness-design.md)
16. [16 Legal and account basics](2026-12-07-16-legal-account-design.md)

## How the connection works

```text
Customer app ── @toggle-ctrl/react ── @toggle-ctrl/js (core)
                                         │
   no key ───────────────────────────────┼──> local mode: defaults + local overrides, no network
   client key (browser, mobile) ─────────┼──> POST /api/sdk/v1/flags  { user } -> evaluated flags
   server key (Node, edge) ──────────────┴──> GET  /api/sdk/v1/rules            -> local evaluation
   .NET, Java, curl ─────────────────────────> the same REST endpoints with a server key
```

1. `createClient({ key, user, defaults })` loads cached flags from storage first, so the app can
   render immediately, even offline. Then it fetches once and updates.
2. Each flag resolves through the precedence chain. A missing, slow, rate-limited, or failing
   service never throws in customer code. The SDK falls back to cache, then defaults.
3. The API resolves the environment from the key, loads that environment's rules from an
   in-memory cache, evaluates with the shared evaluator, counts usage in memory, and returns
   `{ flags: { [name]: boolean } }`.

## Cross-cutting rules

- Never put business logic in two places. Evaluation lives only in `packages/evaluator`.
- All SDK-facing errors use one JSON shape:
  `{ "error": { "code": "INVALID_KEY", "message": "..." } }`.
- All new public routes live under `/api/sdk/v1`. Breaking changes require `/v2`.
- The API runs as one instance. In-memory caches, rate limits, and usage counters rely on that.
  Running several instances requires a shared store such as Redis (see spec 15).
- Browser-side flags are never a security boundary. The docs must say that paid features in a
  customer's app need checks on that customer's server.

## Out of scope for this roadmap

Multivariate flags, real-time streaming or polling, reusable segments, experiments and metrics,
scheduled releases, and native SDKs for non-JavaScript languages. The REST API (spec 12) covers
other languages for now.
