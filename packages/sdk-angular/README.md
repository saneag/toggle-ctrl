# @toggle-ctrl/angular

Angular bindings for [Toggle Ctrl](https://github.com/saneag/toggle-ctrl) feature flags. A thin
wrapper over [`@toggle-ctrl/js`](../sdk-js/README.md); all logic lives in that package. Supports
Angular 17 and later (standalone APIs and signals), with or without zone.js.

## Install

```sh
npm install @toggle-ctrl/angular @toggle-ctrl/js
```

## Quick start

```ts
import { bootstrapApplication } from "@angular/platform-browser";
import { provideToggleCtrl } from "@toggle-ctrl/angular";
import { createClient } from "@toggle-ctrl/js";

const client = createClient({ key: "<client SDK key>", defaults: { "new-checkout": false } });

bootstrapApplication(AppComponent, { providers: [provideToggleCtrl(client)] });
```

```ts
@Component({
  imports: [TcFeatureDirective],
  template: `
    <new-checkout *tcFeature="'new-checkout'; else oldCheckout" />
    <ng-template #oldCheckout><old-checkout /></ng-template>
  `,
})
export class CheckoutComponent {
  private readonly flags = inject(ToggleCtrlService);
  readonly isNew = this.flags.flag("new-checkout"); // Signal<boolean>
}
```

A runnable app is in [`examples/angular`](../../examples/angular).

## API

| Export               | Purpose                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| `provideToggleCtrl`  | `provideToggleCtrl(client)` in the application providers. Installs the client once.    |
| `ToggleCtrlService`  | Inject it with `inject(ToggleCtrlService)`.                                            |
| `flag(name)`         | `Signal<boolean>` for one flag.                                                        |
| `flag$(name)`        | `Observable<boolean>` for RxJS users. Emits the current value first, then each change. |
| `flags()`            | `Signal<Record<string, boolean>>` with all flags.                                      |
| `status`             | `Signal` with the client status (`loading`, `ready`, `stale`, `local`, `error`).       |
| `client`             | The client, for `identify`, `refresh`, and overrides.                                  |
| `TcFeatureDirective` | `*tcFeature="'name'; else template"` renders the content when the flag is on.          |

Injecting `ToggleCtrlService` without `provideToggleCtrl` throws an error that names
`provideToggleCtrl`.

## Zones and server rendering

Updates run inside `NgZone.run`, so zone-based apps refresh automatically. Zoneless apps work
because the values are signals. For server-side rendering, create the client with `bootstrap`
values or `defaults`; the first render uses them (see the core README).

## Build

The package is built with `ng-packagr` (Angular Package Format) using partial compilation, so it
works with the Angular linker in applications from Angular 17 on. Run
`pnpm --filter @toggle-ctrl/angular build`.
