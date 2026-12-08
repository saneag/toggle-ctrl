# Restore on a new or wiped computer

Use this guide to continue the Toggle Ctrl roadmap after reinstalling macOS or moving to another
machine. Everything you need is on GitHub except your SSH keys and secrets.

## What is stored where

| Item                                      | Location                                                  |
| ----------------------------------------- | --------------------------------------------------------- |
| Code, specs, merged work                  | GitHub `saneag/toggle-ctrl`, branch `main`                |
| Session prompts and this guide            | GitHub, branch `session-prompts`                          |
| Work in progress and hand-off notes       | GitHub, one branch per session (pushed after every task)  |
| Production settings, including Gmail SMTP | Home server, `~/toggle-ctrl/.env`                         |
| SSH keys and the `home-server` SSH entry  | Only your own backup (password manager or encrypted disk) |

## 1. Install the tools

1. Xcode command line tools: `xcode-select --install`
2. Node.js 24.20 or newer (for example through `nvm`), then pnpm 11.24:
   `corepack enable && corepack prepare pnpm@11.24.0 --activate`
3. PostgreSQL running on `localhost:5432` with user `postgres` and password `postgres`
   (for example Postgres.app or `brew install postgresql@17`).
4. GitHub CLI: `brew install gh`, then `gh auth login` as `saneag`.
5. GitHub Copilot CLI with the superpowers plugin.

## 2. Restore SSH access

Restore `~/.ssh` from your backup, including the key for GitHub and the `Host home-server` entry in
`~/.ssh/config`. Check both:

```sh
ssh -T git@github.com
ssh home-server true
```

## 3. Clone to the same paths

The prompts use absolute paths, so keep this layout exactly:

```sh
mkdir -p ~/Developer/me && cd ~/Developer/me
git clone git@github.com:saneag/toggle-ctrl.git
cd toggle-ctrl
git config user.name "saneag"
git config user.email "garstea2002@mail.ru"
pnpm install
git worktree add ../toggle-ctrl-sessions session-prompts
```

## 4. Local environment files

```sh
cp apps/api/.env.example apps/api/.env
```

Edit `apps/api/.env` and set `DATABASE_URL` to a local database, for example
`postgresql://postgres:postgres@localhost:5432/toggle-ctrl-local`. Add the Gmail SMTP values from
`~/toggle-ctrl/.env` on the home server only if you need real emails locally. Never commit them.

## 5. Recreate the session worktrees

List the session branches on GitHub:

```sh
git fetch origin
git branch -r | grep -v -E "origin/(main|HEAD|session-prompts)"
```

For each branch still in progress (no merged PR yet), recreate its worktree and install
dependencies:

```sh
git worktree add ../toggle-ctrl-worktrees/<branch> <branch>
cd ../toggle-ctrl-worktrees/<branch> && pnpm install && cp apps/api/.env.example apps/api/.env
```

## 6. Continue each session

For each worktree, find the newest hand-off note:

```sh
ls ../toggle-ctrl-worktrees/<branch>/docs/superpowers/handoffs/
```

- If a hand-off note exists, start a new Copilot session with:
  `Read /Users/end51160/Developer/me/toggle-ctrl-worktrees/<branch>/docs/superpowers/handoffs/<branch>-part-<N>.md and continue the work it describes.`
- If there is no hand-off note (the session was interrupted before handing off), start a new session
  with:
  `Read /Users/end51160/Developer/me/toggle-ctrl-sessions/docs/superpowers/sessions/<file>.md and do exactly what it says. The worktree and branch already exist with work in progress: skip Setup steps 1–2, read the plan and git log to find the next unfinished task, and continue from there.`

Local databases and dev servers are recreated by the sessions themselves.

## 7. Check progress

Open the pull requests on GitHub and `README.md` in this folder to see which wave you are in.
