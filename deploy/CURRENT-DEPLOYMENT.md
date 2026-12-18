# Current home server deployment

Last verified: 2026-12-18. This file records the current deployment; the setup guides
describe fresh installations. Use these commands for this server instead of the older
`~/bin/start-toggle-ctrl` helper.

## Live state

- Website: https://toggle-ctrl.sanea.dev, serving the full app over HTTPS.
- Public signup is closed. Login is allowed only for `alexandrgarstea@gmail.com`.
- API and web images: `0782011f74a73a58cff471c42a5e7f704f4d2722`.
- Edge configuration: commit `901bd236826fbc2e501e6f92dbac676c455e3dac`.
- Active checkout: `~/toggle-ctrl-pilot`. Private environment: `~/toggle-ctrl/.env`.
- Compose project: `toggle-ctrl`, using the external Docker network `home-apps`.
- Production database: `toggle-ctrl-prod`, owned by `toggle_ctrl_prod`.
- Cloudflare connector: `sanea-tunnel`, using host networking and the existing tunnel.
- Local edge ports: website `127.0.0.1:5002`, API `127.0.0.1:5003`.
- Additional origin configuration: `~/.local/state/toggle-ctrl-pilot/private-origin.yaml`.
- A database dump was created and restored into a scratch database before the seven
  pending migrations were applied to production. Dumps are under
  `~/.local/state/toggle-ctrl-pilot/`. This does not establish scheduled backups.

The original `~/toggle-ctrl` checkout still contains staged construction-page changes.
Preserve them when consolidating the deployment. Do not deploy that checkout accidentally.
The API image has a local permission repair so its files are readable by the `node`
runtime user. Before deploying rebuilt images, check runtime readability and readiness.
The active edge directory must be readable inside Nginx (`755` directories, `644` configs).

## Select the active Compose configuration

Run after `ssh home-server`, in a Bash shell. Define this function again in each session:

```bash
tc() {
  sudo env IMAGE_TAG=0782011f74a73a58cff471c42a5e7f704f4d2722 docker compose \
    -p toggle-ctrl --env-file "$HOME/toggle-ctrl/.env" \
    -f "$HOME/toggle-ctrl-pilot/compose.yaml" \
    -f "$HOME/toggle-ctrl-pilot/deploy/compose.home-server.yaml" \
    -f "$HOME/.local/state/toggle-ctrl-pilot/private-origin.yaml" "$@"
}
tc ps
curl -f https://toggle-ctrl.sanea.dev/api/health/ready
curl -f https://toggle-ctrl.sanea.dev/api/sdk/v1/health
```

Update the image tag in this function when deploying a new release. Do not run a full
`tc up` with these tags: only API and web were built at this tag, not the migration image.
Apply future migrations with a separately built migration image and a verified backup.
Use `tc logs --tail=100 api web edge` for diagnostics. Never share complete environment
or container inspection output; those can include database, SMTP, SDK, and tunnel secrets.

## Reopen signup or allow other accounts

Edit `~/toggle-ctrl/.env` privately. Current values are:

```dotenv
AUTH_SIGNUP_ENABLED=false
AUTH_LOGIN_ALLOWLIST=alexandrgarstea@gmail.com
VITE_SIGNUP_ENABLED=false
```

To reopen signup, set both signup values to `true`. To permit login for all existing
accounts, set `AUTH_LOGIN_ALLOWLIST=` to empty. To admit selected accounts, use a comma
separated list of email addresses. Existing accounts still need their correct passwords.

After changing API settings, recreate the API. After changing the web signup setting,
rebuild and recreate the web service:

```bash
tc up -d --no-deps --no-build --force-recreate api
tc build web
tc up -d --no-deps --no-build --force-recreate web
```

API enforcement is in `apps/api/src/auth/auth.service.ts`; signup visibility is in
`apps/web/src/components/auth-screen.tsx`. Both contain comments explaining these switches.
The allowlist controls password login. It does not revoke existing sessions or restrict
SDK keys. If other accounts already have sessions, revoke those sessions before relying
on this setting as an exclusive account-access policy.

## Switch to the under-construction page

This blocks Cloudflare requests to both website and API ports, including SDK requests.
SDK consumers such as Belot can lose flag refreshes. Local requests without `CF-Ray`
continue to work. Ports must remain bound to loopback, and Cloudflare must supply that header.

Generate a separate maintenance config from the active normal config. This preserves
the tracked app configuration and requires no app rebuild:

```bash
mkdir -p "$HOME/.local/state/toggle-ctrl-pilot/maintenance-edge"
python3 - <<'PY'
from pathlib import Path
root = Path.home()
source = root / "toggle-ctrl-pilot/deploy/edge/default.conf"
target = root / ".local/state/toggle-ctrl-pilot/maintenance-edge/default.conf"
config = source.read_text()
marker = "  location / {\n"
assert config.count(marker) == 2, "Review the changed edge config before generating maintenance rules"
rules = '''  location / {
    default_type text/html;
    if ($http_cf_ray != "") {
      return 503 '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Toggle Ctrl - Under construction</title></head><body><h1>We are building something new</h1><p>Please check back later.</p></body></html>';
    }
'''
target.write_text(config.replace(marker, rules))
target.chmod(0o644)
target.parent.chmod(0o755)
PY
cat > "$HOME/.local/state/toggle-ctrl-pilot/maintenance.yaml" <<YAML
services:
  edge:
    volumes:
      - ${HOME}/.local/state/toggle-ctrl-pilot/maintenance-edge:/etc/nginx/conf.d:ro
YAML
tc -f "$HOME/.local/state/toggle-ctrl-pilot/maintenance.yaml" run --rm --no-deps --entrypoint nginx edge -t
tc -f "$HOME/.local/state/toggle-ctrl-pilot/maintenance.yaml" up -d --no-deps --no-build --force-recreate edge
curl -I https://toggle-ctrl.sanea.dev/
```

Expect HTTP `503` publicly. `curl -f http://127.0.0.1:5002/api/health/ready` should
still succeed from the server. The generated page is a simple replacement; edit its
HTML in the generated config if a custom design is wanted. Avoid changing Cloudflare
routes or tunnel credentials to switch this page.

## Switch back to the normal app

Recreate the edge with the base configuration, omitting the maintenance override:

```bash
tc up -d --no-deps --no-build --force-recreate edge
curl -I https://toggle-ctrl.sanea.dev/
curl -f https://toggle-ctrl.sanea.dev/api/health/ready
curl -f https://toggle-ctrl.sanea.dev/api/sdk/v1/health
```

Expect HTTP `200`. Signup and login restrictions remain controlled by the auth settings.
After restarting the Docker daemon, containers retain their last configuration. For
future Compose operations, include the maintenance override whenever maintenance should
remain enabled; a base edge recreation restores the normal app.

## Belot handoff

Belot's integration is prepared on branch `feat/toggle-ctrl-pilot`, commit
`d64e6f562d952a38bd383434321ade4e2ee73467`. Server checkout: `~/belot-toggle-ctrl-pilot`.
Pilot API/web images are built but Belot's live deployment has not been switched.

Remaining work: create the Belot workspace and four flags (`settings-screen`,
`backend-game-init`, `points-type`, `max-score-selector`), create a Production server
SDK key, configure it privately in Belot's API, then activate and verify the integration.
The key must never be shipped to browser or mobile clients. An updated mobile build
must be installed to replace the legacy local flag behavior on existing devices.
