#!/usr/bin/env bash
# Deploy a git ref: check it out, build the images locally, backup, migrate, restart, health check.
# Images are tagged with the full commit SHA. On a failed health check the previous tag (its
# images are still local) is deployed again without a rebuild. Migrations are not undone.
# Usage: deploy/scripts/deploy.sh [--dry-run] [<git-ref>]   (default: main)
# Reads .env in the repository root (DATABASE_URL, WEB_APP_URL, BACKUP_DIR, BACKUP_PASSPHRASE_FILE).
set -euo pipefail

dry_run=false
if [ "${1:-}" = "--dry-run" ]; then
  dry_run=true
  shift
fi
ref="${1:-main}"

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

checkout_ref() {
  run git fetch origin --tags
  if git rev-parse --verify --quiet "refs/remotes/origin/$1" >/dev/null; then
    run git checkout "$1"
    run git merge --ff-only "origin/$1"
  else
    run git checkout --detach "$1"
  fi
}

deploy_tag() {
  export IMAGE_TAG="$1"
  if [ "${2:-}" = "build" ]; then
    export GIT_COMMIT="$1"
    BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    export BUILT_AT
    run docker compose build migrate api web
  fi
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

if [ "$dry_run" = false ] && [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "The working tree has uncommitted changes. Commit or stash them first." >&2
  exit 1
fi

checkout_ref "$ref"
if [ "$dry_run" = true ]; then
  tag="$(git rev-parse --verify --quiet "refs/remotes/origin/$ref^{commit}" || git rev-parse --verify "$ref^{commit}")"
else
  tag="$(git rev-parse HEAD)"
fi

run "$scripts_dir/backup.sh"
deploy_tag "$tag" build

if wait_healthy; then
  [ "$dry_run" = true ] || echo "$tag" > "$tag_file"
  echo "Deployed $tag (dry run: $dry_run)"
  exit 0
fi

echo "Health check failed for $tag." >&2
if [ -n "$previous_tag" ]; then
  echo "Rolling back to $previous_tag." >&2
  run git checkout --detach "$previous_tag"
  deploy_tag "$previous_tag"
  wait_healthy || echo "The previous tag is not healthy either. Check the logs." >&2
else
  echo "No previous tag is recorded, so there is nothing to roll back to." >&2
fi
exit 1
