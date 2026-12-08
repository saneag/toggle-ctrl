# 11 Vue, Angular, and Svelte bindings

Status: Draft for review. Depends on: 07. Blocks: none. One spec, three separate plans.

## Goal

The core already works in any JavaScript app through `client.isEnabled` and `client.subscribe`.
These packages make it feel native in the three most common frameworks besides React. Other
frameworks (Solid, Preact, Lit, plain JS) use the core directly. The README shows a 10-line
example for each.

## Shared rules

- Each package depends on `@toggle-ctrl/js` and has the framework as a peer dependency.
- No logic beyond adapting `subscribe` to the framework's reactivity.
- Same concepts in each: install the client once, read one flag reactively, read all flags, read
  status, access the client.
- Server-side rendering uses `bootstrap` or defaults on the server, like React (spec 09).

## Vue (`@toggle-ctrl/vue`)

Vue 3.3 and later.

```ts
app.use(ToggleCtrlPlugin, { client });
```

```vue
<script setup lang="ts">
import { useFlag } from "@toggle-ctrl/vue";

const isNew = useFlag("new-checkout"); // Readonly<Ref<boolean>>
</script>
<template><NewCheckout v-if="isNew" /></template>
```

- `useFlag(name)`, `useFlags()`, `useToggleCtrl()`, `useToggleCtrlStatus()`.
- Refs are `shallowRef` updated from `subscribe`; the subscription stops with the component
  scope (`onScopeDispose`).
- Nuxt: README shows a plugin file that creates the client only on the client, with bootstrap from
  a server route.

## Angular (`@toggle-ctrl/angular`)

Angular 17 and later, standalone APIs, signals.

```ts
bootstrapApplication(AppComponent, { providers: [provideToggleCtrl(client)] });
```

```ts
export class CheckoutComponent {
  private readonly flags = inject(ToggleCtrlService);
  readonly isNew = this.flags.flag("new-checkout"); // Signal<boolean>
}
```

```html
<new-checkout *tcFeature="'new-checkout'; else oldCheckout" />
```

- `ToggleCtrlService`: `flag(name): Signal<boolean>`, `flag$(name): Observable<boolean>` for
  RxJS users, `flags(): Signal<Record<string, boolean>>`, `status`, `client`.
- `TcFeatureDirective` structural directive with `else` template support.
- Signals update inside `NgZone.run` so zone-based apps see the change; zoneless apps work
  without it.
- Build with `ng-packagr` (Angular Package Format), not `tsup`. This package therefore needs its
  own build setup in the monorepo, which the plan covers.

## Svelte (`@toggle-ctrl/svelte`)

Svelte 4 and 5, SvelteKit.

```svelte
<script lang="ts">
  import { flag } from "@toggle-ctrl/svelte";
  const isNew = flag("new-checkout"); // Readable<boolean>
</script>
{#if $isNew}<NewCheckout />{/if}
```

- `setToggleCtrl(client)` in the root layout (context), then `flag(name)`, `flags()`,
  `status()` return readable stores. Stores work in Svelte 5 with the `$` prefix.
- SvelteKit: create the client in `+layout.ts` with `browser` checks; server load functions can
  evaluate with a server key and pass bootstrap data.

## Testing

Per package: unit tests with the framework's testing library (Vue Test Utils, Angular TestBed,
Svelte Testing Library) covering reactive updates, cleanup on unmount, and overrides. One example
app per framework under `examples/` with a Playwright smoke test.

## Out of scope

Vue 2, AngularJS, Angular versions before 17, Svelte 3.
