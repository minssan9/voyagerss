#!/bin/bash
# Installs or updates the ai-usage container on the Mac mini. Safe to run again after `git pull`.
# Touches only ai-usage, caddy (restarted to load the new route) and the grok-quota launchd job.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
LABEL=com.voyagerss.grok-quota
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
[ -f "$DIR/.env" ] || { echo "missing $DIR/.env (see DEPLOY-MACMINI.md)"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running"; exit 1; }

echo "== Grok quota job"
/bin/bash "$DIR/scripts/grok-quota.sh" || echo "WARN: Grok quota is unavailable for now; token counts still work"
mkdir -p "$HOME/Library/LaunchAgents"
sed "s#REPO_DIR#$REPO#" "$DIR/scripts/$LABEL.plist" > "$PLIST"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"

echo "== Containers"
export AI_USAGE_UID="$(id -u)" AI_USAGE_GID="$(id -g)"
compose() { docker compose -f "$DIR/docker-compose.yml" --env-file "$DIR/.env" "$@"; }
compose up -d --build --no-deps --wait ai-usage
compose up -d --no-deps --force-recreate caddy

echo "== Check"
SITE="$(sed -n 's/^SITE_DOMAIN=//p' "$DIR/.env" | tail -1 | tr -d "\"'")"
for _ in $(seq 1 15); do
  if curl -fsS --max-time 5 --resolve "$SITE:443:127.0.0.1" "https://$SITE/ai-usage.json"; then
    echo; echo "OK https://$SITE/ai-usage.json"; exit 0
  fi
  sleep 2
done
echo "FAILED: see 'docker compose -f $DIR/docker-compose.yml logs ai-usage caddy'"; exit 1
