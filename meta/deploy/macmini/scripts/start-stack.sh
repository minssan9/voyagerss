#!/bin/bash
# Starts Docker (Docker Desktop or OrbStack) if needed, waits for it, then brings the stack up.
# Run at login by launchd (com.voyagerss.stack.plist); safe to run by hand.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"

if ! docker info >/dev/null 2>&1; then
  if [ -d /Applications/OrbStack.app ]; then open -ga OrbStack; else open -ga Docker; fi
fi
for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 5; done
docker info >/dev/null 2>&1 || { echo "$(date) docker did not start"; exit 1; }

cd "$REPO"
export AI_USAGE_UID="$(id -u)" AI_USAGE_GID="$(id -g)"   # ai-usage reads this user's log folders
docker compose -f "$DIR/docker-compose.yml" --env-file "$DIR/.env" up -d
echo "$(date) stack up"
