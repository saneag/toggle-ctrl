# Session 02: Shared evaluator package

Wave 1. Depends on: none. Start only after the PRs of those sessions are merged into main.

## Your task

Implement spec 02: `docs/superpowers/specs/2026-12-07-02-shared-evaluator-design.md`, end to end, on branch `shared-evaluator`, and open a pull request into main.

## Specific instructions

- Create `packages/evaluator` (`@toggle-ctrl/evaluator`, private). No Node, DOM, or framework APIs; typecheck it with `lib: ["ES2020"]` and no `node` or `dom` types.
- Implement MurmurHash3 x86 32-bit yourself and verify it against published reference vectors. Generate `test/golden.json` (at least 200 cases, including non-ASCII keys).
- Switch the API to the package and delete `apps/api/src/auth/targeting.util.ts`. Do not touch environments or SDK keys; session 01 changes those files in parallel, so keep your API edits limited to the evaluator call sites and validation wrapper to avoid merge conflicts.

## Already known "Needs Alex" items (add any you find)

- Release note: rollout buckets change once because of the new hash.

## Shared rules (all sessions)

Repository: /Users/end51160/Developer/me/toggle-ctrl (GitHub saneag/toggle-ctrl).
Work autonomously. Only stop to ask me when you are truly blocked.

### Setup

1. `cd /Users/end51160/Developer/me/toggle-ctrl && git fetch origin`
2. Create your worktree from the latest remote main:
   `git worktree add -b shared-evaluator ../toggle-ctrl-worktrees/shared-evaluator origin/main`
   Work only inside that worktree. Run `pnpm install` there.
   Create local env files from the examples (never copy the real `.env` files, so no real emails are sent and no remote database is used):
   `cp apps/api/.env.example apps/api/.env && cp apps/web/.env.example apps/web/.env 2>/dev/null || true`
   Start dev servers with: `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/toggle-ctrl-02-local PORT=5102 VITE_API_URL=http://localhost:5102/api WEB_ORIGINS=http://localhost:3102 WEB_APP_URL=http://localhost:3102 pnpm exec turbo run dev --env-mode=loose --ui=stream` (Turborepo drops these variables without `--env-mode=loose`; pass `--port 3102` to Vite if it does not pick the port up). Apply migrations to that database first with `pnpm --filter api exec prisma migrate deploy --schema prisma`.
3. Read `AGENTS.md`, `docs/superpowers/specs/2026-12-07-00-roadmap-overview.md`, and your spec. Do not change the spec's decisions. If something is ambiguous, choose the safest option, continue, and list it under "Questions for Alex" in the PR.

### Plan, then build

4. Use the superpowers `writing-plans` skill to write `docs/superpowers/plans/2026-12-07-02-shared-evaluator-plan.md`: small test-first tasks with exact files and verification commands. Commit it as the first commit on your branch. Copy it to the server:
   `tar -C docs/superpowers -cf - plans/2026-12-07-02-shared-evaluator-plan*.md | ssh home-server 'tar -C "/DATA/All Data/toggle-ctrl" -xf -'`
   If the server is unreachable (it is on the home network), skip the copy and mention it in your final message.
5. Implement the plan with the `subagent-driven-development` (or `executing-plans`) and `test-driven-development` skills. After each completed task, commit and push the branch (`git push -u origin shared-evaluator`), so a crash or a reinstall loses at most one task.
6. Before finishing: `verification-before-completion` skill, then a code-review agent on `git diff origin/main...HEAD`. Fix real findings.

### Machine safety (strict)

- Other sessions run at the same time. Never run the full test suite in one command, never run tests in parallel, and use one worker (`vitest --maxWorkers=1`).
- Wrap every test, typecheck, lint, and build command in the global lock:
  `until mkdir /tmp/toggle-ctrl-test.lock 2>/dev/null; do [ -n "$(find /tmp/toggle-ctrl-test.lock -maxdepth 0 -mmin +30 2>/dev/null)" ] && rmdir /tmp/toggle-ctrl-test.lock; sleep 5; done; <command>; rc=$?; rmdir /tmp/toggle-ctrl-test.lock; exit $rc`
- Local PostgreSQL only. Your e2e database is `toggle-ctrl-02-test` (set `E2E_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/toggle-ctrl-02-test`); your manual-testing database is `toggle-ctrl-02-local`. Never connect to the home server databases or any dev or prod database.
- Dev servers: web on port 3102, API on port 5102 (set `PORT`, `VITE_API_URL`, `WEB_ORIGINS`, `WEB_APP_URL` accordingly). Stop every server you start before finishing.
- Prisma migrations: name new migration folders `2026122002MM00_<name>`, where MM is 01, 02, ... in order. Never edit existing migrations.

### Git and GitHub

- Pre-approved: committing on your branch, pushing your branch, and opening a PR into main.
- Not allowed: pushing or merging to main, force-pushing, deleting branches, deploying, changing GitHub settings, SSH commands other than the plan copy above, global installs, creating external accounts, publishing packages.
- Branch name `shared-evaluator` (no prefix). Concise imperative commit subjects; conventional prefixes are fine. Git identity saneag. No Co-authored-by trailer.
- PR description: behavior, migrations, new environment variables, checks run, screenshots for UI changes, "Questions for Alex", and "Needs Alex".

### Hand off when the session gets large (chaining)

Long sessions get slow and lose detail. Hand off to a fresh session when any of these is true:

- The conversation has been compacted or summarized at least once (a checkpoint appeared).
- You notice you are slow, repeating work, or unsure about earlier details.
- You finished about 8 plan tasks in this session.

To hand off:

1. Reach a clean point: finish or revert the task in progress, make sure the tests for completed tasks pass, and commit.
2. Tick the completed tasks in the plan file, commit, and push the branch `shared-evaluator` (pre-approved).
3. Stop every dev server you started and release the test lock if you hold it. Keep the worktree.
4. Write the next prompt to `docs/superpowers/handoffs/shared-evaluator-part-<N>.md` inside your worktree using this template, filled in, then commit it and push the branch so it survives a reinstall:

   ```markdown
   # Session 02, part <N>: continue shared-evaluator

   Read and follow every rule in /Users/end51160/Developer/me/toggle-ctrl-sessions/docs/superpowers/sessions/02-shared-evaluator.md,
   except Setup steps 1–2 (the worktree exists) and step 4 (the plan exists).

   - Worktree: /Users/end51160/Developer/me/toggle-ctrl-worktrees/shared-evaluator
   - Branch: shared-evaluator, last pushed commit: <hash>
   - Plan: <path>. Completed tasks: <list>. Next task: <number and title>.
   - Decisions made so far: <list>
   - Known problems or failing checks: <list or "none">
   - Questions for Alex so far: <list>
   - Needs Alex so far: <list>

   If the worktree is missing (for example after a reinstall), follow RESTORE.md in
   /Users/end51160/Developer/me/toggle-ctrl-sessions/docs/superpowers/sessions/ first.

   Start by running `git status` and the tests for the last completed task to confirm the state,
   then continue with the next task. Apply the same hand-off rule if this session also gets large.
   ```

5. Tell me exactly: "This session is getting large and slow. Start a new session with this prompt:" followed by one line in a code block: `Read /Users/end51160/Developer/me/toggle-ctrl-worktrees/shared-evaluator/docs/superpowers/handoffs/shared-evaluator-part-<N>.md and continue the work it describes.` Then stop.

### Finish

- Only in the session that opens the PR: first delete `docs/superpowers/handoffs/` (if it exists) in its own commit, so hand-off notes never reach main. Then remove your worktree after the PR is open and your servers are stopped: `git worktree remove ../toggle-ctrl-worktrees/shared-evaluator` (keep the branch).
- Final message to me: the PR link and the "Needs Alex" list. Nothing else.
