# 09 React bindings (`@toggle-ctrl/react`)

Status: Draft for review. Depends on: 07. Blocks: 10.

## Goal

Idiomatic React access to flags: a provider, hooks that re-render when values change, and safe
server-side rendering for Next.js and other SSR frameworks.

## Decisions

- Supports React 18 and 19 (`useSyncExternalStore`). React 17 is not supported.
- Thin wrapper. All logic stays in `@toggle-ctrl/js`, which is a dependency of this package.
- The app creates the client, or lets the provider create it from props.

## API

```tsx
import { createClient } from "@toggle-ctrl/js";
import { Feature, ToggleCtrlProvider, useFlag } from "@toggle-ctrl/react";

const client = createClient({
  key: import.meta.env.VITE_TOGGLE_CTRL_KEY,
  defaults: { "new-checkout": false },
});

<ToggleCtrlProvider client={client}>
  <App />
</ToggleCtrlProvider>;

function Checkout() {
  const isNew = useFlag("new-checkout");
  return isNew ? <NewCheckout /> : <OldCheckout />;
}

<Feature name="new-checkout" fallback={<OldCheckout />}>
  <NewCheckout />
</Feature>;
```

| Export                  | Purpose                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ToggleCtrlProvider`    | Props: `client`, or `options` to create one (created once with `useState`, destroyed on unmount). Optional `user`: when it changes, calls `client.identify`. |
| `useFlag(name)`         | `boolean`. Re-renders only when this flag changes.                                                                                                           |
| `useFlags()`            | `Record<string, boolean>`.                                                                                                                                   |
| `useFlagDetails(name)`  | `{ value, source, reason? }`.                                                                                                                                |
| `useToggleCtrl()`       | The client, for `identify`, `refresh`, and overrides.                                                                                                        |
| `useToggleCtrlStatus()` | `status` and `isReady`.                                                                                                                                      |
| `Feature`               | Renders `children` when on, `fallback` when off.                                                                                                             |

Using a hook outside the provider throws a clear error in development
("useFlag must be used inside ToggleCtrlProvider").

## Rendering and SSR

- Hooks use `useSyncExternalStore(client.subscribe, getSnapshot, getServerSnapshot)`.
  `getSnapshot` reads the specific flag, so unrelated changes do not re-render.
- Server snapshot uses `bootstrap` values or defaults, never storage, so server HTML and the first
  client render match.
- Next.js guidance in the README: in a Server Component or route handler, create a server-key
  client, evaluate the flags for the request's user, and pass them as `bootstrap` to a Client
  Component that renders the provider. This avoids a flash of default content. The server key
  never reaches the browser.
- Without bootstrap, the first render uses defaults (or cache in the browser), then updates when
  the fetch completes. Document `useToggleCtrlStatus().isReady` for showing a loader if needed.

## Build

`packages/sdk-react`, `tsup`, ESM and CJS, `react` as a peer dependency, `"use client"` banner on
the entry so it works in Next.js App Router. Size budget: under 2 KB gzipped on top of the core.

## Testing

- Testing Library: hook updates after fetch, only the changed flag's component re-renders, override
  updates propagate, provider `user` prop triggers `identify`, `Feature` fallback.
- SSR: `renderToString` with bootstrap matches the hydrated client render (no hydration warning).
- Example app in `examples/react-vite` used by Playwright smoke tests.

## Out of scope

React class component helpers, higher-order components, React 17.
