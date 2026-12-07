#!/bin/bash
# Secondary option (custom domain via Caddy is primary). Fetches/renews the Tailscale HTTPS cert for TS_HOSTNAME and reloads Caddy when it changed.
# Run by launchd (com.voyagerss.tailscale-cert.plist) daily; safe to run by hand.
set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)"
set -a; source "$DIR/.env"; set +a
: "${TS_HOSTNAME:?add TS_HOSTNAME (e.g. macmini-min.<tailnet>.ts.net) to .env}"
TS_CERT_DIR="${TS_CERT_DIR:-./certs}"
CERT_DIR="$DIR/${TS_CERT_DIR#./}"
[[ "$TS_CERT_DIR" = /* ]] && CERT_DIR="$TS_CERT_DIR"
TAILSCALE="$(command -v tailscale || echo /Applications/Tailscale.app/Contents/MacOS/Tailscale)"
mkdir -p "$CERT_DIR"

before="$(shasum "$CERT_DIR/$TS_HOSTNAME.crt" 2>/dev/null || true)"
"$TAILSCALE" cert --cert-file "$CERT_DIR/$TS_HOSTNAME.crt" --key-file "$CERT_DIR/$TS_HOSTNAME.key" "$TS_HOSTNAME"
after="$(shasum "$CERT_DIR/$TS_HOSTNAME.crt")"

if [[ "$before" != "$after" ]]; then
  docker compose -f "$DIR/docker-compose.yml" --env-file "$DIR/.env" exec -T caddy caddy reload --config /etc/caddy/Caddyfile \
    || echo "caddy not running; cert will be picked up on next start"
fi
