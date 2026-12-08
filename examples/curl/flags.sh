#!/usr/bin/env bash
# Calls every endpoint of the Toggle Ctrl SDK API v1 with curl.
# Usage: TOGGLE_CTRL_URL=http://localhost:5000 TOGGLE_CTRL_SERVER_KEY=tc_... bash flags.sh
set -euo pipefail

base="${TOGGLE_CTRL_URL:?Set TOGGLE_CTRL_URL}/api/sdk/v1"
key="${TOGGLE_CTRL_SERVER_KEY:?Set TOGGLE_CTRL_SERVER_KEY}"

echo "Health:"
curl --fail --silent --show-error "$base/health"
echo

echo "Flags for one user:"
curl --fail --silent --show-error -X POST "$base/flags" \
  -H "Authorization: Bearer $key" \
  -H "Content-Type: application/json" \
  -d '{"user":{"key":"user-123","attributes":{"country":"US","plan":"pro"}}}'
echo

echo "Rules for local evaluation:"
etag=$(curl --fail --silent --show-error --dump-header - --output /dev/null "$base/rules" \
  -H "Authorization: Bearer $key" | grep -i '^etag:' | cut -d' ' -f2- | tr -d '\r')
echo "ETag: $etag"

echo "Rules again with If-None-Match (expect 304):"
status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "$base/rules" \
  -H "Authorization: Bearer $key" \
  -H "If-None-Match: $etag")
echo "$status"
[ "$status" = "304" ]
