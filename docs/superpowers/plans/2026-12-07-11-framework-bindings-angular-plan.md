# Angular Bindings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@toggle-ctrl/angular` (`provideToggleCtrl`, `ToggleCtrlService`, `TcFeatureDirective`) plus an example Angular app with a Playwright smoke test.

**Architecture:** A thin wrapper over `@toggle-ctrl/js`. The service subscribes to the client once and bumps a `version` signal inside `NgZone.run`; `flag`, `flags`, and `status` are `computed` signals that read the client when `version` changes. `flag$` wraps `client.subscribe` in an RxJS `Observable`. The package is built with `ng-packagr` (Angular Package Format) with its own `tsconfig.lib*.json`, so no other package's build changes.

**Tech Stack:** Angular 22 (dev), peer range 17+, signals, ng-packagr, Vitest (JIT, no Angular Vite plugin), Playwright, Angular CLI (`@angular/build`) for the example.

**Spec:** `docs/superpowers/specs/2026-12-07-11-framework-bindings-design.md` (Angular section and shared rules). Roadmap: `docs/superpowers/specs/2026-12-07-00-roadmap-overview.md`.

## Global Constraints

- Angular 17 and later, standalone APIs, signals. Older Angular versions are out of scope.
- Depends on `@toggle-ctrl/js`; Angular is a peer dependency. No logic beyond adapting `subscribe` to Angular reactivity.
- Same concepts as other bindings: install the client once, read one flag reactively, read all flags, read status, access the client.
- API: `provideToggleCtrl(client)`, `ToggleCtrlService` with `flag(name): Signal<boolean>`, `flag$(name): Observable<boolean>`, `flags(): Signal<Record<string, boolean>>`, `status`, `client`; `TcFeatureDirective` structural directive with `else` template support (`*tcFeature="'new-checkout'; else oldCheckout"`).
- Signals update inside `NgZone.run` so zone-based apps see the change; zoneless apps work without it.
- Server-side rendering uses `bootstrap` or defaults on the server (the core already does this).
- Build with `ng-packagr`, not `tsup`. Other packages' builds stay unchanged.
- Tests: Angular TestBed covering reactive updates, cleanup, and overrides. One example app under `examples/angular` with a Playwright smoke test.
- Repo style: two-space indentation, double quotes, semicolons, trailing commas, kebab-case modules, types in dedicated type files, `*.spec.ts` tests.
- Test commands run with `vitest --maxWorkers=1`, one at a time, inside the global test lock.

## File Structure

- `packages/sdk-angular/package.json`, `ng-package.json`, `tsconfig.json`, `tsconfig.lib.json`, `tsconfig.lib.prod.json`, `vitest.config.ts`, `eslint.config.js`, `.size-limit.json`, `README.md`.
- `packages/sdk-angular/src/tokens.ts`: `TOGGLE_CTRL_CLIENT` injection token.
- `packages/sdk-angular/src/provide.ts`: `provideToggleCtrl`.
- `packages/sdk-angular/src/service.ts`: `ToggleCtrlService`.
- `packages/sdk-angular/src/feature.directive.ts`: `TcFeatureDirective`.
- `packages/sdk-angular/src/index.ts`: public exports.
- `packages/sdk-angular/test/setup.ts`, `service.spec.ts`, `feature.spec.ts`.
- `examples/angular/*`: example app and `smoke/browser.mjs`.

### Task 1: Package scaffold and ng-packagr build

**Files:** Create the package files listed above (except `src/*` beyond `index.ts`); modify `pnpm-workspace.yaml` (`allowBuilds` for `@parcel/watcher: false`).

- [x] Create `package.json` (`name` `@toggle-ctrl/angular`, version `0.0.0`, `type: module`, `sideEffects: false`, `publishConfig: { access: public, provenance: true, directory: dist }`, dependency `@toggle-ctrl/js: workspace:*`, peers `@angular/core: >=17.0.0`, `rxjs: ^6.5.3 || ^7.4.0`, dev dependencies Angular 22, `ng-packagr`, `typescript ~6.0`, `vitest`, `jsdom`, `zone.js`, `tslib`, shared configs). Scripts: `build` = `ng-packagr -p ng-package.json -c tsconfig.lib.prod.json`, `pretest`/`pretypecheck`/`prebuild` build `@toggle-ctrl/js` first, `test` = `vitest run --maxWorkers=1`, `typecheck` = `tsc --noEmit`, `lint`, `size`.
- [x] `ng-package.json` with `dest: dist`, `allowedNonPeerDependencies: ["@toggle-ctrl/js"]`, `lib.entryFile: src/index.ts`.
- [x] `tsconfig.json` (includes `src`, `test`, and the Vitest config, so tests get the decorator settings) extends `@toggle-ctrl/typescript-config/base.json` with `experimentalDecorators: true`, `useDefineForClassFields: false`, ES2022. `tsconfig.lib.json` adds `angularCompilerOptions` (`compilationMode: partial`, `strictTemplates: true`).
- [x] `vitest.config.ts` (jsdom, `test/setup.ts`) and `test/setup.ts` (import `@angular/compiler`, `zone.js`, `zone.js/testing`; `getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting())`). Tests run in JIT mode, so the Angular Vite plugin is not needed.
- [x] Verify: `pnpm --filter @toggle-ctrl/angular build` produces `dist/fesm2022` and `dist/package.json`.
- [x] Commit.

### Task 2: Token, provider, and service signals (test first)

**Files:** Create `src/tokens.ts`, `src/provide.ts`, `src/service.ts`, `src/index.ts`, `test/service.spec.ts`

**Produces:**

```ts
export const TOGGLE_CTRL_CLIENT: InjectionToken<ToggleCtrlClient>;
export function provideToggleCtrl(client: ToggleCtrlClient): EnvironmentProviders;
export class ToggleCtrlService {
  readonly client: ToggleCtrlClient;
  readonly status: Signal<ClientStatus>;
  flag(name: string): Signal<boolean>;
  flags(): Signal<FlagMap>;
  flag$(name: string): Observable<boolean>;
}
```

- [x] Write tests (`createClient({ defaults: { "new-checkout": false } })`, local mode, `TestBed.configureTestingModule({ providers: [provideToggleCtrl(client)] })`): `flag` signal reflects `client.overrides.set` and `clear`; `flags()` reflects all flags; `status` signal returns `client.status`; `service.client` is the client; the service unsubscribes from the client when the injector is destroyed (spy on `client.subscribe` return); injecting the service without `provideToggleCtrl` throws a message containing `provideToggleCtrl`.
- [x] Run, see them fail; implement; run, see them pass.
- [x] Commit and push.

Implementation sketch for `service.ts`:

```ts
@Injectable()
export class ToggleCtrlService implements OnDestroy {
  readonly client = inject(TOGGLE_CTRL_CLIENT);
  private readonly zone = inject(NgZone);
  private readonly version = signal(0);
  private readonly flagSignals = new Map<string, Signal<boolean>>();
  private readonly unsubscribe = this.client.subscribe(() =>
    this.zone.run(() => this.version.update((value) => value + 1)),
  );
  readonly status = computed(() => (this.version(), this.client.status));
  ...
  ngOnDestroy() { this.unsubscribe(); }
}
```

### Task 3: `flag$` and zone behavior (test first)

**Files:** Modify `src/service.ts`, `test/service.spec.ts`

- [x] Tests: `flag$` emits the current value on subscribe and then each change (with `distinctUntilChanged`); unsubscribing stops the client subscription; with `provideZoneChangeDetection()`, a change made inside `ngZone.runOutsideAngular` is delivered to `flag$` subscribers and to the `flag` signal with `NgZone.isInAngularZone()` true; zoneless (`provideZonelessChangeDetection()`) still updates.
- [x] Implement `flag$` (`new Observable`, emit `client.isEnabled(name)`, subscribe to the client, emit inside `zone.run`), run, commit and push.

### Task 4: `TcFeatureDirective` (test first)

**Files:** Create `src/feature.directive.ts`, `test/feature.spec.ts`; modify `src/index.ts`

**Interfaces:** Consumes `ToggleCtrlService.flag(name)`. Produces standalone `TcFeatureDirective` with selector `[tcFeature]`, inputs `tcFeature: string` and `tcFeatureElse: TemplateRef<unknown> | null` (the `else` microsyntax).

- [x] Tests (host component with an inline template): content is rendered when the flag is on and removed when off; `else` template shows when off; changing the bound flag name re-evaluates; override changes re-render after `fixture.detectChanges()` / `await fixture.whenStable()`; no else template renders nothing when off.
- [x] Implement with `@Input()` setters writing to signals and an `effect` that clears the container and creates the matching embedded view inside `untracked`.
- [x] Run, commit and push.

### Task 5: Example app and smoke test

**Files:** Create `examples/angular/{package.json,angular.json,tsconfig.json,tsconfig.app.json,eslint.config.js,src/index.html,src/main.ts,src/styles.css,src/app/app.component.ts,smoke/browser.mjs}`; modify `pnpm-workspace.yaml` (add `examples/angular`), `package.json` (workspaces unaffected).

- [x] App: standalone `AppComponent` shows status, `*tcFeature="'new-checkout'; else oldCheckout"` with "New checkout" / "Old checkout", and a button "Turn new-checkout on/off" calling `client.overrides.set`. `main.ts` uses `bootstrapApplication(AppComponent, { providers: [provideToggleCtrl(client)] })` with `createClient({ key: import.meta.env... , defaults })` (local mode without a key). `tsconfig.json` maps `@toggle-ctrl/angular` to `../../packages/sdk-angular/dist` via `paths`.
- [x] Scripts: `build` = `ng build`, `typecheck`, `lint`, `smoke` = `node smoke/browser.mjs` (build the library first via `pretypecheck`/`presmoke`, serve `dist/browser` with a tiny Node static server, drive with Playwright: "Old checkout" visible, click the button, "New checkout" visible, no console errors).
- [x] Run `pnpm --filter angular-example smoke`; commit and push.

### Task 6: CI, docs, changeset

**Files:** Modify `.github/workflows/ci.yml`, `AGENTS.md`, `package.json` (release filter), `.prettierignore` if needed; create `.changeset/angular-bindings.md`, `packages/sdk-angular/README.md`, `packages/sdk-angular/.size-limit.json`, `packages/sdk-angular/eslint.config.js`.

- [x] README: install, 10-line quick start (provider, service, directive, RxJS), API table, zone/zoneless note, SSR note, link to the example.
- [x] CI: add an `sdk-angular` job (build `@toggle-ctrl/angular...`, size budget, Playwright smoke), modeled on `sdk-react`.
- [x] `AGENTS.md`: mention the package and example. Changeset: minor bump for `@toggle-ctrl/angular`. Release script builds the Angular package too.
- [x] Run for the touched packages only: lint, typecheck, test, build, size; `pnpm format:check`.
- [x] Commit and push.

## Self-Review

- Spec coverage: provider (Task 2), `flag`/`flags`/`status`/`client` (Task 2), `flag$` (Task 3), `NgZone.run` and zoneless (Task 3), directive with else (Task 4), ng-packagr build without touching other packages (Task 1), example and Playwright smoke test (Task 5), README with a short example and SSR note (Task 6).
- Types used in later tasks match Task 2 (`flag(name)`, `flag$(name)`, `flags()`, `status`, `client`).
