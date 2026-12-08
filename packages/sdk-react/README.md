# @toggle-ctrl/react

React bindings for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature flags. A thin
wrapper over [`@toggle-ctrl/js`](../sdk-js/README.md); all logic lives in that package. Supports
React 18 and 19 (React 17 is not supported).

## Install

```sh
npm install @toggle-ctrl/react @toggle-ctrl/js
```

## Quick start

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

A runnable app is in [`examples/react-vite`](../../examples/react-vite).

## API

| Export                  | Purpose                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ToggleCtrlProvider`    | Props: `client`, or `options` to create one (created once, destroyed on unmount). Optional `user`: when it changes, the provider calls `identify`. |
| `useFlag(name)`         | `boolean`. Re-renders only when this flag changes.                                                                                                 |
| `useFlags()`            | `Record<string, boolean>`.                                                                                                                         |
| `useFlagDetails(name)`  | `{ value, source, reason? }`.                                                                                                                      |
| `useToggleCtrl()`       | The client, for `identify`, `refresh`, and overrides.                                                                                              |
| `useToggleCtrlStatus()` | `{ status, isReady }`. `isReady` is false while the first fetch is loading.                                                                        |
| `Feature`               | Renders `children` when the flag is on and `fallback` when it is off.                                                                              |

Using a hook outside the provider throws `useFlag must be used inside ToggleCtrlProvider` (with
the name of the hook you called).

If you pass `client`, set its initial user in `createClient`. The provider calls `identify` only
when the `user` prop changes after the first render. When the provider creates the client from
`options`, the `user` prop is used as the initial user.

Without bootstrap values, the first render uses defaults (or the browser cache), then updates when
the fetch completes. Use `useToggleCtrlStatus().isReady` to show a loader if you need one.

## Server rendering and Next.js

The server render and the first client render both read bootstrap values or defaults, never
storage, so there is no hydration mismatch. The package has a `"use client"` banner, so import it
from Client Components in the Next.js App Router.

To avoid a flash of default content, evaluate flags on the server and pass them as `bootstrap`:

```tsx
// app/page.tsx (Server Component)
import { createClient } from "@toggle-ctrl/js";

import { Flags } from "./flags";

export default async function Page() {
  const server = createClient({ key: process.env.TOGGLE_CTRL_SERVER_KEY });
  await server.ready();
  const bootstrap = server.getAll({ key: "user-123" });
  return <Flags bootstrap={bootstrap} />;
}
```

```tsx
// app/flags.tsx
"use client";

import { ToggleCtrlProvider } from "@toggle-ctrl/react";

export function Flags({ bootstrap }: { bootstrap: Record<string, boolean> }) {
  return (
    <ToggleCtrlProvider
      options={{ key: process.env.NEXT_PUBLIC_TOGGLE_CTRL_KEY, bootstrap }}
      user={{ key: "user-123" }}
    >
      {/* your app */}
    </ToggleCtrlProvider>
  );
}
```

The server key never reaches the browser: only the evaluated values and the public client key do.
Flags in the browser are not a security boundary; enforce access on the server.
