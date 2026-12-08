<p align="center">
  <img src="assets/logo.png" alt="Toggle Ctrl logo" width="393">
</p>

# Toggle Ctrl

Toggle Ctrl is a feature flag application for controlling the rollout of features in your products. Define boolean flags, integrate the client npm package into an application, and check a flag to decide whether a gated feature is shown to a user. You can switch flags on or off without changing the application code.

## Getting started

For the Ubuntu home server, see [Docker deployment and the ~/bin helper](deploy/README.md).
For an independent rebuild, use [the beginner setup guide](deploy/SETUP-FROM-ZERO.md)
and [the command cheatsheet](deploy/COMMANDS-CHEATSHEET.md).

### Requirements

- Node.js 24.20.0 or newer
- pnpm 11.24.0 (the version declared by this repository)
- PostgreSQL for the API

### Install dependencies

Clone the repository, change into its root directory, then install the workspace dependencies:

```sh
pnpm install
```

### Configure the API database

The API reads `DATABASE_URL` from `apps/api/.env`. Copy the checked-in example and update it to match your local PostgreSQL user, password, host, and database:

```sh
# Run from the repository root
cp apps/api/.env.example apps/api/.env
```

The example value is:

```dotenv
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/toggle-ctrl"
```

Make sure PostgreSQL is running and create the database named in the URL. For example:

```sh
createdb -h localhost -U postgres toggle-ctrl
```

You can also create the database through `psql`:

```sql
CREATE DATABASE "toggle-ctrl";
```

Prisma Client generation runs automatically before the API's build, dev, start, and typecheck scripts; it does not apply migrations. After configuring `DATABASE_URL` and creating the PostgreSQL database, apply migrations with `pnpm --filter api exec prisma migrate deploy --schema prisma`. The API needs a reachable PostgreSQL database when it starts.

### Run the applications

Start both workspace applications in development mode from the repository root:

```sh
pnpm dev
```

This starts the web app at [http://localhost:3000](http://localhost:3000) and the API at [http://localhost:5000](http://localhost:5000), with the API routes under `/api`. The API enables browser requests from the local web app on port 3000.

To start either app separately:

```sh
pnpm --filter web dev
pnpm --filter api dev
```

### Build

Build all workspace packages and applications from the repository root:

```sh
pnpm build
```

To build one app only:

```sh
pnpm --filter web build
pnpm --filter api build
```

The web production build is written to `apps/web/dist`; the API build is written to `apps/api/dist`. After building, the API can be started in production mode with `pnpm --filter api start:prod`.

## Environments

Each workspace has environments, for example Development and Production (every new workspace starts with both). A toggle keeps one name and description for the whole workspace, but has its own on/off state and targeting in every environment, so it can be on in Development while it stays off in Production. Switch environments with the tabs above the toggle list; the choice is kept in the URL (`?env=`) and remembered per workspace.

Admins add, rename, reorder, protect, and delete environments in the workspace settings. In a protected environment (Production by default) only admins change toggle state and targeting. Managers can delete a toggle only if it is off in every protected environment. Each environment has a `rulesVersion` that increases on every state or targeting change.

Until SDK keys become per environment, the existing public endpoints read the Production environment (the one named Production, otherwise the last one in order).

## Feature toggles, targeting, and rollouts

Each workspace has boolean feature toggles. In each environment the on/off switch is a master switch: when a toggle is off it is off for everyone. When it is on, optional targeting decides who gets it, in this order:

1. The user key is on the deny list, so the toggle is off.
2. The user key is on the allow list, so the toggle is on.
3. The first matching rule applies. A rule has one or more conditions (`is`, `is not`, `is one of`, `contains`, `starts with`, `ends with` on a user attribute; all must match) and serves on, off, or a percentage rollout. A condition on an attribute the user does not have never matches.
4. Otherwise the default rollout percentage applies (100% by default).

Percentages use a stable hash of the toggle and the user key, so a user always gets the same answer and raising a percentage only adds users. Targeting is edited from the people icon on a toggle (managers and admins), where you can also test a user before saving.

Applications ask the API for a user's flags with the workspace SDK key (admins can copy it from the toggles page):

```sh
curl -X POST "$API_URL/api/public/workspaces/$WORKSPACE_ID/evaluate" \
  -H "x-workspace-sdk-key: $SDK_KEY" -H "Content-Type: application/json" \
  -d '{"user":{"key":"user-123","attributes":{"country":"US","plan":"pro"}}}'
# {"flags":{"new-checkout":{"value":true,"reason":{"kind":"RULE_MATCH","ruleIndex":0,"bucket":3634}}}}
```

User attributes are used only for that evaluation and are not stored. `GET /api/public/workspaces/:id/feature-toggles` still lists toggles with their master switch state and does not include targeting rules.

## Workspace commands

Run these commands from the repository root:

| Command              | Purpose                                  |
| -------------------- | ---------------------------------------- |
| `pnpm dev`           | Start apps in development mode           |
| `pnpm build`         | Build the workspace                      |
| `pnpm lint`          | Lint workspace projects                  |
| `pnpm typecheck`     | Type-check workspace projects            |
| `pnpm test`          | Run unit tests                           |
| `pnpm test:coverage` | Run unit tests with coverage             |
| `pnpm test:e2e`      | Run end-to-end tests                     |
| `pnpm format`        | Format files with Prettier               |
| `pnpm format:check`  | Check formatting without writing changes |

For API-specific commands, run them through the workspace filter, for example `pnpm --filter api test`, `pnpm --filter api lint`, or `pnpm --filter api typecheck`. For the web app, use `pnpm --filter web test`, `pnpm --filter web lint`, or `pnpm --filter web typecheck`.

## Environment files

Local development uses `apps/api/.env.example`; copy it to `apps/api/.env` and set `DATABASE_URL` as described above. Docker deployment uses the root `.env.example` instead. Keep secrets in ignored `.env` files.

### Email and password reset

The sign-in page links to a password reset flow that emails a one-hour link. Invitations use the same SMTP settings. To send through Gmail, turn on 2-step verification, create an [App Password](https://myaccount.google.com/apppasswords), and set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` and `SMTP_FROM` to your address, and `SMTP_PASSWORD` to the App Password. Outside production, if sending fails the API logs the reset link instead.
