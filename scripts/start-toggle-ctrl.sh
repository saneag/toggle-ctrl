#!/usr/bin/env bash
set -euo pipefail

# Set this to the absolute checkout path when installing in ~/bin.
APP_DIR="${TOGGLE_CTRL_DIR:-$HOME/toggle-ctrl}"
action="${1:-start}"
case "$action" in
    start|stop|restart|status|logs|db-status|tunnel) ;;
    *) echo "Usage: $0 [start|stop|restart|status|logs|db-status|tunnel]" >&2; exit 2 ;;
esac
[[ -f "$APP_DIR/compose.yaml" && -f "$APP_DIR/.env" ]] || {
    echo "Set TOGGLE_CTRL_DIR to your checkout and configure its .env first: $APP_DIR" >&2
    exit 1
}
cd -- "$APP_DIR"
# Serialize updates for this checkout.
exec 9>.deploy.lock
flock -n 9 || { echo "Another Toggle Ctrl command is running." >&2; exit 1; }
if [[ "$action" == start || "$action" == restart ]]; then
    git_cmd=(git -C "$APP_DIR")
    repo_owner=$(stat -c %u "$APP_DIR")
    if (( EUID == 0 && repo_owner != 0 )); then
        git_cmd=(runuser -u "$(stat -c %U "$APP_DIR")" -- "${git_cmd[@]}")
    fi
    GIT_TERMINAL_PROMPT=0 "${git_cmd[@]}" fetch --prune origin
    GIT_TERMINAL_PROMPT=0 "${git_cmd[@]}" checkout --force -B main origin/main
    GIT_TERMINAL_PROMPT=0 "${git_cmd[@]}" reset --hard origin/main
fi
env_port() {
    local value
    value=$(sed -n "s/^$1=//p" .env | tail -n 1)
    printf '%s' "${value:-$2}"
}
WEB_PORT="${WEB_PORT:-$(env_port WEB_PORT 5002)}"
API_PORT="${API_PORT:-$(env_port API_PORT 5003)}"
[[ "$WEB_PORT" =~ ^[0-9]+$ && "$API_PORT" =~ ^[0-9]+$ ]] || {
    echo "WEB_PORT and API_PORT must be numeric (got $WEB_PORT, $API_PORT)." >&2
    exit 1
}
export WEB_PORT API_PORT
docker_cmd=(docker)
if ! docker info >/dev/null 2>&1; then
    sudo systemctl start docker
    docker_cmd=(sudo docker)
fi
compose=("${docker_cmd[@]}" compose --project-directory "$APP_DIR" --env-file "$APP_DIR/.env" -f "$APP_DIR/compose.yaml")
if [[ -f "$APP_DIR/compose.override.yaml" ]]; then
    compose+=(-f "$APP_DIR/compose.override.yaml")
fi
"${compose[@]}" config --quiet
tunnel() {
    python3 "$APP_DIR/scripts/toggle-ctrl-tunnel.py" "$APP_DIR" "$WEB_PORT" "$API_PORT" "$1"
}
case "$action" in
    start|restart)
        command -v python3 >/dev/null || { echo "Install python3 first." >&2; exit 1; }
        GIT_COMMIT=$("${git_cmd[@]}" rev-parse --short HEAD)
        BUILT_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
        export GIT_COMMIT BUILT_AT
        "${compose[@]}" build
        "${compose[@]}" stop api web
        python3 - "$WEB_PORT" "$API_PORT" "${docker_cmd[@]}" <<'PY'
import json, socket, subprocess, sys
ports = [int(p) for p in sys.argv[1:3]]
docker = sys.argv[3:]
ids = subprocess.check_output(docker + ['ps', '-q'], text=True).split()
containers = json.loads(subprocess.check_output(docker + ['inspect', *ids], text=True)) if ids else []
reserved = {int(b['HostPort']) for c in containers
            for bindings in (c.get('NetworkSettings', {}).get('Ports') or {}).values()
            for b in (bindings or []) if b.get('HostPort')}
busy = []
for port in ports:
    sock = socket.socket()
    try:
        if port in reserved:
            raise OSError('reserved by Docker')
        sock.bind(('0.0.0.0', port))
    except OSError:
        busy.append(port)
    finally:
        sock.close()
if busy:
    sys.exit('Required port(s) already in use: ' + ', '.join(map(str, busy)) + '. Not choosing another port.')
PY
        "${compose[@]}" up -d --wait --wait-timeout 180
        "${compose[@]}" ps
        echo "Website/tunnel origin: http://127.0.0.1:$WEB_PORT"
        echo "API check: http://127.0.0.1:$API_PORT/api"
        if [[ "${TOGGLE_CTRL_TUNNEL:-auto}" != off ]]; then
            tunnel start
        fi
        ;;
    tunnel) tunnel start ;;
    db-status) "${compose[@]}" run --rm --build --no-deps migrate pnpm exec prisma migrate status --schema prisma ;;
    stop) "${compose[@]}" stop; tunnel stop ;;
    status) "${compose[@]}" ps; tunnel status ;;
    logs) flock -u 9; "${compose[@]}" logs --follow --tail=100 ;;
esac
