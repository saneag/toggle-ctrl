# Repository Guidelines

## Product Purpose

Toggle Ctrl is a feature management and experimentation platform inspired by Split.io. It is for
software teams that need to manage feature flags, control who receives a change, stage releases, and
run experiments. Keep product language and UI focused on feature flags, targeted rollouts, and
experimentation. Do not describe the product as a generic project or productivity workspace.

The current implementation supports accounts, sessions, organizations, memberships, invitations,
password setup and reset, boolean feature toggles per workspace (with history and soft delete),
per-workspace environments (Development and Production by default, with protected environments),
per-environment client and server SDK keys (managed in the dashboard; the public SDK API that
accepts them is not built yet), per-key SDK rate limits with usage counting and a 50,000 requests
per month quota for Free workspaces, and user targeting with percentage rollouts evaluated on the server. Billing is provider-agnostic (`apps/api/src/billing`, `BILLING_PROVIDER`) with a fake provider only; real payments are not integrated. The dashboard has toggle search and filters stored in the URL, delete confirmation, a "Connect
your app" page, a 30-day usage chart, and a first-run checklist. Sign-up requires accepting the Terms and Privacy Policy (`User.termsAcceptedAt`, `termsVersion`; bump `currentTermsVersion` in `apps/api/src/auth/terms.util.ts` to ask everyone again), and the public pages `/terms`, `/privacy`, `/dpa`, `/subprocessors` hold draft placeholder text only (`apps/web/src/components/legal`). Account settings has "Download my data" (once per hour), and owners of accounts inactive for 24 months get 30- and 7-day warning emails (nothing is deleted automatically). Experiments,
reusable segments, and scheduled releases are not implemented yet. Treat those as
product direction, not existing functionality, unless the code has since added them. Keep
documentation clear about the difference between the product goal and shipped behavior.

## Project Structure

This pnpm workspace contains `apps/api` (NestJS, Prisma, PostgreSQL) and `apps/web` (React, Vite). Shared TypeScript and ESLint configuration lives in `packages/typescript-config` and `packages/eslint-config`; the shared evaluator is `packages/evaluator`; the JavaScript SDK (`@toggle-ctrl/js`, built with tsup, size budget 6 KB gzipped, versioned with Changesets) is `packages/sdk-js`; the React bindings (`@toggle-ctrl/react`, `useSyncExternalStore`, size budget 2 KB gzipped) are `packages/sdk-react`, with a runnable example in `examples/react-vite` (a workspace package with a Playwright smoke test, `pnpm --filter react-vite-example smoke`); the Vue bindings (`@toggle-ctrl/vue`, plugin and composables, size budget 1 KB gzipped) are `packages/sdk-vue`, with the example `examples/vue-vite` (`pnpm --filter vue-vite-example smoke`); the Svelte bindings (`@toggle-ctrl/svelte`, readable stores, size budget 1 KB gzipped) are `packages/sdk-svelte`, with a SvelteKit example in `examples/sveltekit` (`pnpm --filter sveltekit-example smoke`); the Angular bindings (`@toggle-ctrl/angular`, signals, built with ng-packagr in Angular Package Format, size budget 2 KB gzipped) are `packages/sdk-angular`, with an example in `examples/angular` (`pnpm --filter angular-example smoke`); end-to-end tests live in `packages/e2e`. API source is under `apps/api/src`, API unit specs sit beside their modules, web source and tests are under `apps/web/src`, and static assets are in `assets`. Prisma's generator and datasource are in `apps/api/prisma/schema.prisma`; put each model in a clearly named file under `apps/api/prisma/models`. Keep migrations in `apps/api/prisma/migrations`.

The web app keeps page components in `apps/web/src/components`, shadcn/ui components in
`apps/web/src/components/ui`, and focused API request functions in `apps/web/src/utils`. Use TanStack
Query for server state and mutations. App-specific public assets, including exported brand logos, live
in `apps/web/public`.

Public backend docs live at `/docs` in the web app (no login). Their code samples are the files in
`examples/` (curl, C# .NET, Node.js, Python), imported with Vite `?raw`; the e2e test
`packages/e2e/tests/backend-examples.e2e-spec.ts` runs them against a local API. The web build
needs the `examples` folder (see `Dockerfile`). `apps/web/public/docs/golden.json` must equal
`packages/evaluator/test/golden.json` (a web unit test checks it); copy it when the vectors change.

The "Connect your app" snippets are one data file, `apps/web/src/components/connect-snippets.ts`.
Update it whenever an SDK README changes its install command or quick start.

## Build, Test, and Development

Run commands from the repository root unless noted:

- `pnpm install` installs workspace dependencies.
- `pnpm dev` starts the API and web app in watch/development mode.
- `pnpm build` builds all workspace packages and apps.
- `pnpm lint` and `pnpm typecheck` run workspace linting and TypeScript checks.
- `pnpm test` runs unit tests; `pnpm test:e2e` runs API end-to-end tests.
- Turbo builds workspace dependencies once, in order: `typecheck`, `test`, and `build` depend on `^build` and on the API's `prisma:generate` task. Do not add `pre*` npm hooks that build other packages (they race under Turbo); to build a package and its dependencies without Turbo, use `pnpm --filter "<pkg>..." build`. New packages should depend on `^build` and need no hooks.
- `pnpm --filter api exec prisma migrate deploy --schema prisma` applies API migrations. API scripts generate Prisma Client with `--schema prisma`.

## Style and Naming

Use TypeScript, two-space indentation, semicolons, double quotes, and trailing commas. Prettier uses a 100-character print width and sorts imports; ESLint enforces shared workspace rules. Name React components in PascalCase, other TypeScript modules in kebab-case, and tests `*.spec.ts` or `*.e2e-spec.ts`. Keep Prisma models and enums in focused, descriptively named `.prisma` files.

Keep object types and interfaces in dedicated type files, grouped by domain or feature. Do not define
component props, form values, API request/response shapes, or domain objects inline in function
signatures or generic arguments. Avoid one catch-all types file; use focused files and import the
types where they are needed. Leave inferred local values and third-party configuration objects
inline when they are not reusable contracts.

## Testing

Use Vitest for unit and web tests, Testing Library for React behavior, and Supertest for API integration. Name unit files `*.spec.ts`; place end-to-end specs in `packages/e2e/tests` with the `*.e2e-spec.ts` suffix. Run the relevant package test command while developing and the root command before submitting. No repository-wide coverage threshold is configured.

## Commits and Pull Requests

Recent commits use concise imperative subjects, sometimes with Conventional Commit prefixes such as `feat(api):` and `docs:`. Keep changes focused and describe the area affected. PRs should explain the behavior and any migration or configuration changes, link related work when applicable, and report relevant checks. Include screenshots for visible web changes.

## Configuration and Data

Copy `apps/api/.env.example` to the ignored `apps/api/.env` for local settings; never commit secrets. Add schema changes as Prisma migrations and document any new required environment variables.

## UI and Navigation Conventions

- Build user-facing controls and common interaction patterns from the shared shadcn/ui components in `apps/web/src/components/ui` (for example buttons, inputs, selects, dialogs, and tabs). If a needed component is missing, add it using the repository's shadcn conventions before creating a one-off control. Compose product-specific UI from these components; use semantic HTML for layout and content.
- Use React Router links and navigation for in-app routes so navigation does not trigger a full page reload.
- Keep the home page focused on the list of workspaces the signed-in user can access. Keep the shared sidebar available on both the home page and workspace pages.
- Keep the sidebar visually light and translucent, with the brand at the top and centered help and account panels at the bottom.
- Let users search accessible workspaces when adding favorites. Show up to five favorites by default, allow expanding the list, and persist favorites per user.
- A workspace page should show its members and each member's access role. Only show member management actions when the current user's role allows them.
- Use `lucide-react` for interface icons. Do not use Unicode symbols as substitutes for icons; plain punctuation is fine when the design calls for it, such as a question mark inside a CSS-drawn circle.
- Keep workspace page backgrounds consistent through the shared `AppPage` wrapper and the `--app-background` token in `apps/web/src/style.css`.
- Use Plus Jakarta Sans as the app's global font. The user selected it for its polished, softly rounded look.
- Avoid adding decorative footers or extra home-page content that distracts from the workspace list.
- Keep commits compact and group related changes together.
