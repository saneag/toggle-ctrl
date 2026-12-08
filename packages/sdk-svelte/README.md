# @toggle-ctrl/svelte

Svelte bindings for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature flags. A thin
wrapper over [`@toggle-ctrl/js`](../sdk-js/README.md): it turns `client.subscribe` into readable
stores. Supports Svelte 4 and 5 (Svelte 3 is not supported) and SvelteKit.

## Install

```sh
npm install @toggle-ctrl/svelte @toggle-ctrl/js
```

## Quick start

Create the client once and share it with `setToggleCtrl` in your root layout:

```svelte
<!-- +layout.svelte -->
<script lang="ts">
  import { createClient } from "@toggle-ctrl/js";
  import { setToggleCtrl } from "@toggle-ctrl/svelte";

  const client = createClient({
    key: import.meta.env.VITE_TOGGLE_CTRL_KEY,
    defaults: { "new-checkout": false },
  });
  setToggleCtrl(client);
</script>

<slot />
```

Read a flag anywhere below it with the `$` prefix (this works in Svelte 4 and 5):

```svelte
<script lang="ts">
  import { flag } from "@toggle-ctrl/svelte";
  const isNew = flag("new-checkout"); // Readable<boolean>
</script>

{#if $isNew}<NewCheckout />{:else}<OldCheckout />{/if}
```

A runnable app is in [`examples/sveltekit`](../../examples/sveltekit).

## API

| Export                  | Purpose                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `setToggleCtrl(client)` | Stores the client in the component context. Call it while a component initializes. |
| `getToggleCtrl()`       | The client, for `identify`, `refresh`, and overrides.                              |
| `flag(name)`            | `Readable<boolean>`. Updates only when this flag changes.                          |
| `flags()`               | `Readable<Record<string, boolean>>`.                                               |
| `status()`              | `Readable<ClientStatus>`: loading, ready, stale, local, or error.                  |

`flag`, `flags`, `status`, and `getToggleCtrl` read the context, so call them while a component
initializes (in the `<script>` block). Calling them without `setToggleCtrl` in a parent throws
`setToggleCtrl must be called in a parent component first`. A store listens to the client only
while it has subscribers, so there is nothing to clean up.

The client is not destroyed for you. Call `client.destroy()` yourself if you create it inside a
component that unmounts.

## SvelteKit

Create the client in `src/routes/+layout.ts`, check `browser` so the server never calls the
service with a browser key, and share it in `+layout.svelte`:

```ts
// src/routes/+layout.ts
import { browser } from "$app/environment";
import { createClient } from "@toggle-ctrl/js";

export function load({ data }) {
  const client = createClient({
    key: browser ? import.meta.env.VITE_TOGGLE_CTRL_KEY : undefined,
    defaults: { "new-checkout": false },
    bootstrap: data?.bootstrap,
  });
  return { client };
}
```

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { setToggleCtrl } from "@toggle-ctrl/svelte";

  let { data, children } = $props();
  setToggleCtrl(data.client);
</script>

{@render children()}
```

The server render and the first browser render both read bootstrap values or defaults, never
storage, so there is no hydration mismatch. To avoid a flash of default content, evaluate flags in
a server load function with a **server key** and pass the result as `bootstrap`:

```ts
// src/routes/+layout.server.ts
import { env } from "$env/dynamic/private";
import { createClient } from "@toggle-ctrl/js";

export async function load() {
  const server = createClient({ key: env.TOGGLE_CTRL_SERVER_KEY });
  await server.ready();
  return { bootstrap: server.getAll({ key: "user-123" }) };
}
```

The server key never reaches the browser: only the evaluated values and the public client key do.
Flags in the browser are not a security boundary; enforce access on the server.
