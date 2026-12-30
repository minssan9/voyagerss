#!/bin/bash
# Saves `grok usage --json` (weekly quota) for the ai-usage container. Runs on the host because
# the Grok CLI needs its macOS binary and login; the container never sees ~/.grok/auth.json.
# Run every 10 min by launchd (com.voyagerss.grok-quota.plist); safe to run by hand.
set -euo pipefail
export PATH="$HOME/.grok/bin:$HOME/.local/bin:$PATH"
OUT_DIR="${AI_USAGE_QUOTA_HOST_DIR:-/Users/Shared/voyagerss-ai-usage}"
OUT="$OUT_DIR/grok-quota.json"
mkdir -p "$OUT_DIR"
TMP="$(mktemp "$OUT_DIR/.quota.XXXXXX")"
trap 'rm -f "$TMP"' EXIT

if ! grok usage --json >"$TMP" </dev/null; then
  echo "$(date) grok usage failed (run: grok login)"; exit 1
fi
grep -q '"usedPercent"' "$TMP" || { echo "$(date) no usedPercent in grok output"; exit 1; }
chmod 644 "$TMP"
mv "$TMP" "$OUT"
echo "$(date) saved $OUT"
