# REST API for Backends Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and superpowers:test-driven-development. Steps use checkbox syntax.

**Goal:** Public `/docs` pages in the web app (no login) that explain how to use the SDK API v1 from any backend, a published evaluation algorithm with a downloadable `golden.json`, and runnable curl and C# .NET examples that are tested against the local API.

**Architecture:** Plain React pages under `/docs/*`, registered in `main.tsx` next to `/version` so they skip the session request. The REST reference table of endpoints is built from `/api/sdk/v1/openapi.json`; everything else is hand-written. Guide code for curl and C# is imported with Vite `?raw` from `examples/`, so the docs show exactly the files that the e2e test runs. `golden.json` is copied to `apps/web/public/docs/golden.json`, and a unit test keeps the copy equal to the evaluator's file. An e2e spec starts the Nest app on a real port, creates a server key, then runs the curl script and `dotnet test` against it (the .NET part is skipped when `dotnet` is not installed).

**Tech Stack:** React, React Router, TanStack Query, Vitest, .NET 8 (xunit), bash, curl.

**Spec:** `docs/superpowers/specs/2026-12-07-12-rest-backend-docs-design.md`

## Global Constraints

- Keep code simple, follow existing patterns, no clever abstractions (the owner maintains it without AI).
- Product language: feature flags, rollouts. Do not describe unbuilt features as shipped. Rate limiting (spec 05) and the dashboard connect page (spec 06) are not built yet: the docs describe `429` and `Retry-After` handling as the contract, without exact numbers.
- Web: shadcn/ui components from `apps/web/src/components/ui`, `lucide-react` icons, React Router links, types in dedicated `*.types.ts` files, 2-space indent, double quotes.
- No migrations, no new environment variables.
- Run tests one file at a time with `--maxWorkers=1`, always inside the global lock.

## File Structure

- Create: `examples/dotnet/ToggleCtrl.Example/*` (client, extension, sample `Program.cs`), `examples/dotnet/ToggleCtrl.Example.Tests/*`, `examples/curl/flags.sh`
- Create: `packages/e2e/tests/backend-examples.e2e-spec.ts`
- Create: `apps/web/src/components/docs/*` (layout, pages, code block, types), `apps/web/src/utils/get-sdk-openapi.ts`
- Create: `apps/web/public/docs/golden.json`, `apps/web/src/components/docs/golden-copy.spec.ts`
- Modify: `apps/web/src/main.tsx`, `apps/web/src/hooks/use-page-title.ts` (not needed: docs set their own title), `.github/workflows/ci.yml`, `AGENTS.md`, `.prettierignore` if needed

---

### Task 1: curl and C# examples

- [x] Write `examples/curl/flags.sh`: reads `TOGGLE_CTRL_URL` and `TOGGLE_CTRL_SERVER_KEY`, calls `/health`, `POST /flags`, `GET /rules`, and a second `GET /rules` with `If-None-Match` expecting `304`. Exits non-zero on any failure.
- [x] Write `examples/dotnet/ToggleCtrl.Example` (`ToggleCtrlClient`, `ToggleCtrlOptions`, `ToggleCtrlUser`, `AddToggleCtrl` extension, `Program.cs` sample minimal API).
- [x] Write `examples/dotnet/ToggleCtrl.Example.Tests` (xunit) that reads `TOGGLE_CTRL_URL`, `TOGGLE_CTRL_SERVER_KEY`, `TOGGLE_CTRL_FLAG` and checks `IsEnabledAsync` for an enabled flag, an unknown flag (default), a bad key (default), and the cache.
- [x] Verify: `dotnet build examples/dotnet`. Commit.

### Task 2: e2e that runs the examples

- [x] Write `packages/e2e/tests/backend-examples.e2e-spec.ts`: sign up, create toggle `example-flag` enabled in Production, create server key, listen on a random port, run `bash examples/curl/flags.sh` and `dotnet test` (skipped when `dotnet --version` fails) with the env variables.
- [x] Verify: `E2E_DATABASE_URL=.../toggle-ctrl-12-test pnpm --filter @toggle-ctrl/e2e exec vitest run tests/backend-examples.e2e-spec.ts --maxWorkers=1`. Commit.

### Task 3: golden.json download

- [x] Write `golden-copy.spec.ts`: the public copy equals `packages/evaluator/test/golden.json`.
- [x] Copy the file to `apps/web/public/docs/golden.json`. Verify with the spec. Commit.

### Task 4: Docs pages

- [x] Write `docs-pages.spec.tsx`: each route renders its heading without a session request; the REST reference lists endpoints from a mocked openapi response; the golden link points to `/docs/golden.json`; internal links stay inside `/docs`.
- [x] Implement `DocsLayout` (header, side navigation), `CodeBlock` (copy button), pages: overview, REST reference, evaluation algorithm, guides (curl, C#, Node, Python tabs). Register `/docs/*` in `main.tsx`.
- [x] Verify the spec, `typecheck`, `lint`. Commit.

### Task 5: CI, docs, checks

- [x] Add `actions/setup-dotnet` (8.0.x) to the e2e CI job. Update `AGENTS.md` (public docs and examples).
- [x] Verify: format check, lint, typecheck, unit tests of changed packages one by one, the e2e spec. Check the page in a browser on port 3107 for screenshots.
- [x] Push, open the PR, watch `gh pr checks`, fix failures.
