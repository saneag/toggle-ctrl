#!/usr/bin/env bash
# Deploy a pushed image tag: backup, pull, migrate, restart, health check.
# On a failed health check the previous tag is deployed again. Migrations are not undone.
# Usage: deploy/scripts/deploy.sh [--dry-run] <image-tag>
# Reads .env in the repository root (DATABASE_URL, WEB_APP_URL, BACKUP_DIR, BACKUP_PASSPHRASE_FILE).
set -euo pipefail

dry_run=false
if [ "${1:-}" = "--dry-run" ]; then
  dry_run=true
  shift
fi
tag="${1:?Usage: deploy.sh [--dry-run] <image-tag>}"

scripts_dir="$(cd "$(dirname "$0")" && pwd)"
cd "$scripts_dir/../.."
tag_file=".deployed-tag"
previous_tag="$(cat "$tag_file" 2>/dev/null || true)"

run() {
  echo "+ $*"
  if [ "$dry_run" = false ]; then "$@"; fi
}

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi

deploy_tag() {
  export IMAGE_TAG="$1"
  run docker compose pull migrate api web
  run docker compose run --rm migrate
  run docker compose up -d --no-build api web edge
}

wait_healthy() {
  [ "$dry_run" = true ] && { echo "+ wait for the api container to report healthy"; return 0; }
  for _ in $(seq 1 24); do
    container="$(docker compose ps -q api)"
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$container" 2>/dev/null || true)"
    [ "$status" = "healthy" ] && return 0
    sleep 5
  done
  return 1
}

run "$scripts_dir/backup.sh"
deploy_tag "$tag"

if wait_healthy; then
  [ "$dry_run" = true ] || echo "$tag" > "$tag_file"
  echo "Deployed $tag (dry run: $dry_run)"
  exit 0
fi

echo "Health check failed for $tag." >&2
if [ -n "$previous_tag" ]; then
  echo "Rolling back to $previous_tag." >&2
  deploy_tag "$previous_tag"
  wait_healthy || echo "The previous tag is not healthy either. Check the logs." >&2
else
  echo "No previous tag is recorded, so there is nothing to roll back to." >&2
fi
exit 1
