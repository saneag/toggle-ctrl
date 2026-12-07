# 07 JavaScript core SDK (`@toggle-ctrl/js`)

Status: Draft for review. Depends on: 02, 04. Blocks: 08, 09, 10, 11.

## Goal

A small, framework-agnostic package that any JavaScript app installs from npm to read Toggle Ctrl
flags. It runs in browsers, Node, Deno, Bun, edge workers, and React Native. It never breaks the
host app: every failure falls back to cached values, then to defaults in code.

## Modes

| Mode   | Chosen by                    | Behavior                                                                                                         |
| ------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Local  | No `key`                     | No network calls ever. Values come from local overrides, then defaults.                                          |
| Client | Key starts with `tc_client_` | Fetches `POST /sdk/v1/flags` for the current user once at startup and on `identify`/`refresh`.                   |
| Server | Key starts with `tc_server_` | Fetches `GET /sdk/v1/rules` once and evaluates locally with the bundled evaluator. One client serves many users. |

A server key in a browser (`typeof window !== "undefined" && typeof document !== "undefined"`)
is a leak. The SDK logs an error, does not send the key, and runs in local mode.

## Public API

```ts
import { createClient } from "@toggle-ctrl/js";

const client = createClient({
  key: "tc_client_…",                 // omit for local mode
  user: { key: "user-123", attributes: { country: "US" } }, // client mode, optional
  defaults: { "new-checkout": false, "dark-mode": true },
  baseUrl: "https://toggle-ctrl.sanea.dev/api", // final URL decided in the plan
  timeoutMs: 3000,
  storage: undefined,                 // default: localStorage if available, else memory
  bootstrap: undefined,               // flags rendered on the server, to avoid flicker
  devtools: undefined,                // false disables the devtools switch completely
  fetch: undefined,                   // custom fetch for old runtimes or tests
  logger: console,
});

await client.ready();                         // resolves after the first fetch or timeout, never rejects
client.isEnabled("new-checkout");             // boolean, synchronous
client.isEnabled("new-checkout", user);       // server mode: evaluate for this user
client.getAll();                              // Record<string, boolean>
client.getDetails("new-checkout");            // { value, source, reason? }
const off = client.subscribe(() => {...});    // called after any value change
await client.identify({ key: "user-456" });   // client mode: refetch for another user
await client.refresh();                       // fetch again
client.status;                                // "loading" | "ready" | "stale" | "local" | "error"
client.overrides.set("new-checkout", true);   // local override, this device only
client.overrides.clear("new-checkout");
client.overrides.clearAll();
client.destroy();
```

`source` is one of `override`, `server`, `cache`, `default`, or `missing`. A flag that is
`missing` everywhere returns `false` and logs a one-time warning naming the flag.

## Precedence

For every flag: local override, then server value, then last cached value, then default, then
`false`. This matches the overview and is implemented in one function with unit tests for every
combination.

## Startup sequence (client mode)

1. Synchronously apply `bootstrap` if given.
2. Hydrate cache and overrides from storage (may be async in React Native). `status = "loading"`.
3. Fetch flags with `timeoutMs`. On success, save to cache, `status = "ready"`, notify.
4. On network error or `5xx`, retry once after 500 ms. On final failure or any `4xx`, keep cached
   values, `status = "stale"` if a cache exists, else `"error"`, log once, notify.
5. `ready()` resolves at the end of step 3 or 4, or when `timeoutMs` passes, whichever is first.

## Users

- Client mode without `user.key` generates an anonymous key (random UUID from
  `crypto.getRandomValues`) and stores it, so rollouts stay stable for that device.
- `identify(user)` replaces the user and refetches. Use it after login and logout.
- Server mode does not use a default user. Calling `isEnabled(name)` without a user evaluates for
  an anonymous user and logs a one-time warning.

## Storage

```ts
interface StorageAdapter {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}
```

Built-ins: `localStorageAdapter` (browsers, guarded for Safari private mode and quota errors) and
`memoryStorage`. React Native uses an AsyncStorage adapter from spec 10.

Storage keys, all prefixed `toggle-ctrl:v1:`:

| Key                            | Content                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `anon`                         | Anonymous user key.                                                                                                              |
| `env:<keyId>`                  | Environment `publicId` learned from the last response.                                                                           |
| `cache:<envId>:<userHash>`     | Last flags and `evaluatedAt` for that user. `userHash` is MurmurHash3 of the user key, so user IDs are not stored in plain text. |
| `overrides:<envId or "local">` | Local overrides map.                                                                                                             |

## Server mode details

- `GET /sdk/v1/rules` with `If-None-Match`. Keeps the rules in memory; `refresh()` revalidates.
- `isEnabled(name, user)` runs `evaluateToggle` from `@toggle-ctrl/evaluator`.
- Rules are not written to storage in Node by default (memory only). An optional `storage` lets
  serverless functions reuse rules between cold starts.

## Build and publishing

- Location: `packages/sdk-js`, package name `@toggle-ctrl/js`.
- `tsup` builds ESM and CJS with `.d.ts`, target ES2019, `sideEffects: false`. The evaluator is
  bundled (`noExternal`). Devtools is a separate entry, `@toggle-ctrl/js/devtools`, loaded only
  through dynamic `import()` (spec 08).
- Size budget: core under 6 KB gzipped, checked in CI with `size-limit`.
- Versioning with Changesets. A GitHub Actions workflow publishes on merge to `main` with npm
  provenance. The user creates the `toggle-ctrl` npm org and adds `NPM_TOKEN` to repository
  secrets.
- README with install, quick start per mode, API reference, and the security warning: flags in
  the browser are not a security boundary.

## Testing

- Unit (Vitest): precedence table, startup sequence with a fake fetch and fake timers, retry,
  timeout, anonymous key, server-key-in-browser guard, storage failures.
- Contract: run the evaluator golden file through server mode.
- Integration: e2e against a local API (`packages/e2e`) with a real client key and server key.
- Runtime smoke tests in CI: Node 20 and 24, Deno, Bun, and a browser (Playwright) loading the ESM
  build.

## Open item for the plan

The public API base URL (`https://toggle-ctrl.sanea.dev/api` or a dedicated subdomain such as
`api.toggle-ctrl.sanea.dev`). It becomes the default `baseUrl` and is hard to change later.

## Out of scope

Polling, streaming, analytics events, multivariate flags.
