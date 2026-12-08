# @toggle-ctrl/vue

Vue bindings for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature flags. A thin
wrapper over [`@toggle-ctrl/js`](../sdk-js/README.md); all logic lives in that package. Supports
Vue 3.3 and later (Vue 2 is not supported).

## Install

```sh
npm install @toggle-ctrl/vue @toggle-ctrl/js
```

## Quick start

```ts
// main.ts
import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlPlugin } from "@toggle-ctrl/vue";
import { createApp } from "vue";

import App from "./App.vue";

const client = createClient({
  key: import.meta.env.VITE_TOGGLE_CTRL_KEY,
  defaults: { "new-checkout": false },
});

createApp(App).use(ToggleCtrlPlugin, { client }).mount("#app");
```

```vue
<script setup lang="ts">
import { useFlag } from "@toggle-ctrl/vue";

const isNew = useFlag("new-checkout"); // Readonly<Ref<boolean>>
</script>

<template><NewCheckout v-if="isNew" /><OldCheckout v-else /></template>
```

A runnable app is in [`examples/vue-vite`](../../examples/vue-vite).

## API

| Export                  | Purpose                                                                        |
| ----------------------- | ------------------------------------------------------------------------------ |
| `ToggleCtrlPlugin`      | `app.use(ToggleCtrlPlugin, { client })` makes the client available to the app. |
| `useFlag(name)`         | `Readonly<Ref<boolean>>`. Updates when the flag changes.                       |
| `useFlags()`            | `Readonly<Ref<Record<string, boolean>>>`.                                      |
| `useToggleCtrl()`       | The client, for `identify`, `refresh`, and overrides.                          |
| `useToggleCtrlStatus()` | `{ status, isReady }`. `isReady` is false while the first fetch is loading.    |

The refs are `shallowRef` values refreshed from `client.subscribe`. The subscription stops when
the component (or effect scope) that called the composable is disposed. Call composables inside
`setup` or another effect scope. Using one without `app.use(ToggleCtrlPlugin, { client })` throws
`useFlag must be used after app.use(ToggleCtrlPlugin)` (with the name of the composable).

The plugin does not destroy the client; you created it, so you own it. To change the user, call
`useToggleCtrl().identify(user)`.

## Server rendering and Nuxt

On the server the composables read the client once (bootstrap values or defaults, never storage)
and do not subscribe, so the first client render matches the server render.

In Nuxt, create the client only in a client plugin and pass bootstrap values evaluated on the
server. The server key stays on the server; only evaluated values and the public client key reach
the browser.

```ts
// server/api/flags.get.ts
import { createClient } from "@toggle-ctrl/js";

const server = createClient({ key: process.env.TOGGLE_CTRL_SERVER_KEY });

export default defineEventHandler(async () => {
  await server.ready();
  return server.getAll({ key: "user-123" });
});
```

```ts
// plugins/toggle-ctrl.client.ts
import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlPlugin } from "@toggle-ctrl/vue";

export default defineNuxtPlugin(async (nuxtApp) => {
  const bootstrap = await $fetch<Record<string, boolean>>("/api/flags");
  const client = createClient({ key: useRuntimeConfig().public.toggleCtrlKey, bootstrap });
  nuxtApp.vueApp.use(ToggleCtrlPlugin, { client });
});
```

Because this plugin runs only in the browser, render components that call the composables inside
`<ClientOnly>`, or they throw during the server render.

Flags in the browser are not a security boundary; enforce access on the server.

## Other frameworks

Solid, Preact, Lit, and plain JavaScript use `@toggle-ctrl/js` directly through
`client.isEnabled` and `client.subscribe`.
