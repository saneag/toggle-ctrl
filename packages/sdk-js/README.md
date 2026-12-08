# @toggle-ctrl/js

Framework-agnostic JavaScript SDK for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature
flags. It runs in browsers, Node, Deno, Bun, and edge workers, and never throws into your app:
every failure falls back to cached values, then to the defaults you pass in code.

> Flags in the browser are not a security boundary. Anything a client can read, a user can read
> or change. Never use a flag to protect data or an action; enforce that on the server.

## Install

```sh
npm install @toggle-ctrl/js
```

## Quick start

### Local mode (no key, no network)

```ts
import { createClient } from "@toggle-ctrl/js";

const client = createClient({ defaults: { "new-checkout": false } });
await client.ready();
client.isEnabled("new-checkout"); // false
client.overrides.set("new-checkout", true); // this device only
```

### Client mode (browsers and apps, `tc_client_` key)

```ts
const client = createClient({
  key: "tc_client_…",
  user: { key: "user-123", attributes: { country: "US" } },
  defaults: { "new-checkout": false },
});
await client.ready();
client.isEnabled("new-checkout");
await client.identify({ key: "user-456" }); // after login or logout
```

Without `user.key` the SDK creates an anonymous key and stores it, so percentage rollouts stay
stable on that device.

### Server mode (Node, Deno, Bun, edge, `tc_server_` key)

```ts
const client = createClient({ key: process.env.TOGGLE_CTRL_SERVER_KEY });
await client.ready();
client.isEnabled("new-checkout", { key: user.id, attributes: { plan: user.plan } });
```

The SDK downloads the rules once and evaluates them locally. `refresh()` revalidates them with
`If-None-Match`. A server key is a secret. In a browser the SDK refuses to use it, logs an error,
and runs in local mode.

## Options

| Option      | Description                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `key`       | SDK key. Omit it for local mode.                                                                |
| `user`      | Client mode user: `{ key?, attributes? }`.                                                      |
| `defaults`  | Values used when the service has none, for example `{ "dark-mode": true }`.                     |
| `baseUrl`   | API base URL. Default `https://toggle-ctrl.sanea.dev/api` (placeholder until the URL is final). |
| `timeoutMs` | Request timeout and the longest `ready()` waits. Default `3000`.                                |
| `storage`   | `{ getItem, setItem, removeItem }`. Default `localStorageAdapter()` in browsers, memory else.   |
| `bootstrap` | Flags rendered on the server, applied immediately to avoid flicker.                             |
| `fetch`     | Custom `fetch` for old runtimes or tests.                                                       |
| `logger`    | Object with `warn` and `error`. Default `console`.                                              |

`devtools` is accepted and reserved for the devtools overlay.

## API

- `await client.ready()` resolves after the first fetch or the timeout. It never rejects.
- `client.isEnabled(name, user?)` returns a boolean. `user` is used in server mode only.
- `client.getAll(user?)` returns `Record<string, boolean>`.
- `client.getDetails(name, user?)` returns `{ value, source, reason? }`. `source` is `override`,
  `server`, `cache`, `default`, or `missing`. A flag that is `missing` returns `false` and logs a
  warning once.
- `client.subscribe(listener)` returns an unsubscribe function.
- `await client.identify(user)` refetches for another user (client mode).
- `await client.refresh()` fetches again.
- `client.status` is `loading`, `ready`, `stale`, `local`, or `error`.
- `client.overrides.set(name, value)`, `.clear(name)`, `.clearAll()` change local overrides.
- `client.destroy()` removes all subscribers.
- `memoryStorage()` and `localStorageAdapter()` create storage adapters.

## Precedence

Local override, then server value, then last cached value, then your default, then `false`.

## Releasing

Versions are managed with Changesets (`pnpm changeset`). The release workflow publishes from
`main` with npm provenance.
