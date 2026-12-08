# End-to-end tests

This workspace package contains cross-application tests, currently testing the API through its Nest application. Test files use the `*.e2e-spec.ts` naming pattern and live in this directory.

## Requirements and setup

- Node.js 24.20.0 or newer
- pnpm 11.24.0
- A running PostgreSQL server

The tests use their own database, `toggle-ctrl-test`, at `postgresql://postgres:postgres@localhost:5432/toggle-ctrl-test`. Set `E2E_DATABASE_URL` to use a different server or name. The database name must end in `-test` or `_test`; the suite refuses to run against anything else, so it cannot touch development or production data. Migrations are applied automatically before the tests start, and the database is created if it does not exist.

The tests start the real Nest application through `supertest`. Only email delivery is replaced with an in-memory fake, so the tests can read reset and invitation links. Each test file uses unique email addresses, so reruns do not need a cleanup step.

## Run tests

Run the complete end-to-end test suite from the repository root:

```sh
pnpm test:e2e
```

Run tests in watch mode while editing:

```sh
pnpm --filter @toggle-ctrl/e2e test:watch
```

Type-check the E2E package with:

```sh
pnpm --filter @toggle-ctrl/e2e typecheck
```

Shared helpers live in `tests/support/`. Add tests under `tests/` using the `*.e2e-spec.ts` suffix so Vitest includes them. Current coverage: sign-up, login and password flows, workspaces, members and invitations, environments and SDK keys (including the migration tests, which use scratch `<database>_migration_test` and `<database>_sdk_keys_migration_test` databases and need `psql` on the path), feature toggles, targeting, and super admin access.
