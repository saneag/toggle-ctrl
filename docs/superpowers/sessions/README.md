# Session prompts and run order

Each file in this folder is a complete prompt for one Copilot session. To start a session, paste
this one line (with the right file name) into a new Copilot session:

```text
Read /Users/end51160/Developer/me/toggle-ctrl-sessions/docs/superpowers/sessions/01-environments.md and do exactly what it says.
```

Sessions in the same wave run in parallel. Start the next wave only after you have
merged every PR from the previous wave into `main`.

Every session plans first, then implements, then opens a pull request. Every session also copies its
plan to `/DATA/All Data/toggle-ctrl/plans/` on the home server.

## Run order

| Wave | Sessions (run in parallel)                                                                    | Start after merging |
| ---- | --------------------------------------------------------------------------------------------- | ------------------- |
| 1    | `01-environments`, `02-shared-evaluator`                                                      | nothing             |
| 2    | `03-sdk-keys-v2`                                                                              | 01                  |
| 3    | `04-public-sdk-api-v1`                                                                        | 02, 03              |
| 4    | `05-rate-limiting-usage`, `07-js-core-sdk`, `12-rest-backend-docs`, `15-operations-readiness` | 04                  |
| 5    | `06-dashboard-usability`, `13-plans-limits`, `09-react-bindings`, `08-devtools-overlay`       | 05 and 07           |
| 6    | `11a-vue-bindings`, `11b-angular-bindings`, `11c-svelte-bindings`, `14-billing`               | 07 and 13           |
| 7    | `10-react-native`, `16-legal-account`                                                         | 09, 13, 14          |

At most four sessions run at the same time. They share one global lock
(`/tmp/toggle-ctrl-test.lock`), so only one test, lint, typecheck, or build command runs at a time.

## Dependencies per session

| Session                      | Depends on |
| ---------------------------- | ---------- |
| 01 Environments              | none       |
| 02 Shared evaluator          | none       |
| 03 SDK keys v2               | 01         |
| 04 Public SDK API v1         | 02, 03     |
| 05 Rate limiting and usage   | 04         |
| 06 Dashboard usability       | 05         |
| 07 JavaScript core SDK       | 04         |
| 08 Devtools overlay          | 07         |
| 09 React bindings            | 07         |
| 10 React Native              | 09         |
| 11a/b/c Vue, Angular, Svelte | 07         |
| 12 REST API for backends     | 04         |
| 13 Plans and limits          | 05         |
| 14 Billing                   | 13         |
| 15 Operations readiness      | 04         |
| 16 Legal and account basics  | 13, 14     |

## What each session is allowed to do

- Create its own git worktree and branch, commit, push that branch, and open a PR into `main`.
- Use only local PostgreSQL databases named after the session (`toggle-ctrl-<id>-test` and
  `toggle-ctrl-<id>-local`) and its own ports (web 31xx, API 51xx).
- Copy its plan to the home server. No other SSH commands.

Sessions never push to `main`, force-push, deploy, publish npm packages, create external accounts,
or touch dev or production databases. Merging and deploying stay with you.

## Chaining long sessions

A large task can outgrow one session. When a session's conversation gets compacted, slows down, or
finishes about 8 plan tasks, it stops at a clean point and pushes its branch. It then saves a
continuation prompt to `docs/superpowers/handoffs/<branch>-part-<N>.md` in its branch, commits
and pushes it, gives you a
one-line prompt that points to that file, and asks you to start a new session with it. The new session continues in the same worktree
and branch and follows the same rule, so a task can span several sessions. Only the last session in
the chain opens the PR, after deleting the hand-off notes. Sessions also push their branch after every
completed task, so a crash or a reinstall loses at most one task. See [RESTORE.md](RESTORE.md) to
continue on a new or wiped computer.

## Your checklist per wave

1. Start the wave's sessions in parallel.
2. When each one finishes, it replies with a PR link and a "Needs Alex" list.
3. Review the PRs, merge them into `main`, and handle the "Needs Alex" items that block the next wave.
4. Start the next wave.

## Decisions only you can make

| Session | Decision                                                                           |
| ------- | ---------------------------------------------------------------------------------- |
| 01      | Test the environments migration on a copy of production before deploying.          |
| 04      | Sunset date for the deprecated `/api/public/...` routes.                           |
| 07      | Public API base URL for the SDK; create the `toggle-ctrl` npm org and `NPM_TOKEN`. |
| 14      | Payment provider (Paddle or Polar), its account and keys, business and tax setup.  |
| 15      | Monitoring, error-tracking, and backup accounts; VPS move; email provider.         |
| 16      | Real legal texts and the support email address.                                    |
