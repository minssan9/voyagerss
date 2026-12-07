#!/bin/bash
# Keeps the SITE_DOMAIN A record (default local.voyagerss.com) pointed at this network's public IPv4.
# Run by launchd every 5 minutes (com.voyagerss.ddns.plist); safe to run by hand.
# Config: meta/deploy/macmini/.env (DDNS_PROVIDER=digitalocean|url). macOS bash 3.2 compatible, no jq.
set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${DDNS_ENV_FILE:-$DIR/.env}"
set -a; source "$ENV_FILE"; set +a
STATE="${DDNS_STATE_FILE:-$HOME/Library/Caches/voyagerss-ddns-ip}"
DO_API="${DO_API_BASE:-https://api.digitalocean.com/v2}"
CURL=(curl -sS --max-time 15)
# Records that belong to DO production (159.223.35.219) — never modified by this script.
PROTECTED="${DDNS_PROTECTED_RECORDS:-@ www api}"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') ddns: $*"; }

public_ip() {
  local src ip opt=()
  [ -n "${DDNS_INTERFACE:-}" ] && opt=(--interface "$DDNS_INTERFACE")
  for src in ${DDNS_IP_SOURCES:-https://api.ipify.org https://ifconfig.me/ip https://icanhazip.com}; do
    ip="$("${CURL[@]}" -f -4 ${opt[@]+"${opt[@]}"} "$src" 2>/dev/null | tr -d '[:space:]')" || continue
    if [[ "$ip" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then echo "$ip"; return 0; fi
  done
  return 1
}

IP="$(public_ip)" || { log "could not determine public IP"; exit 1; }
case "$IP" in
  10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|100.6[4-9].*|100.[7-9][0-9].*|100.1[01][0-9].*|100.12[0-7].*)
    log "refusing private/CGNAT address $IP"; exit 1 ;;
esac

if [ "$(cat "$STATE" 2>/dev/null || true)" = "$IP" ] && [ -z "${DDNS_FORCE:-}" ]; then
  exit 0
fi

case "${DDNS_PROVIDER:-digitalocean}" in
  digitalocean)
    : "${SITE_DOMAIN:?SITE_DOMAIN is required}" "${DO_DNS_ZONE:?DO_DNS_ZONE is required}"
    case "$SITE_DOMAIN" in
      "$DO_DNS_ZONE") NAME="@" ;;
      *."$DO_DNS_ZONE") NAME="${SITE_DOMAIN%."$DO_DNS_ZONE"}" ;;
      *) log "SITE_DOMAIN $SITE_DOMAIN is not in zone $DO_DNS_ZONE"; exit 1 ;;
    esac
    for p in $PROTECTED; do
      [ "$NAME" = "$p" ] && { log "refusing to modify protected record '$NAME' in $DO_DNS_ZONE"; exit 1; }
    done
    TOKEN="${DO_API_TOKEN:-}"
    if [ -z "$TOKEN" ] && command -v security >/dev/null 2>&1; then
      TOKEN="$(security find-generic-password -s "${DO_API_TOKEN_KEYCHAIN_SERVICE:-voyagerss-do-dns}" -w 2>/dev/null || true)"
    fi
    [ -n "$TOKEN" ] || { log "no DO_API_TOKEN in .env or Keychain"; exit 1; }
    AUTH=(-H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json")

    LIST="$("${CURL[@]}" "${AUTH[@]}" "$DO_API/domains/$DO_DNS_ZONE/records?type=A&name=$SITE_DOMAIN")"
    printf '%s' "$LIST" | grep -q '"domain_records"' || { log "DigitalOcean list failed: $LIST"; exit 1; }
    RECORD_ID="$(printf '%s' "$LIST" | grep -oE '"id": *[0-9]+' | head -1 | grep -oE '[0-9]+$' || true)"
    CURRENT="$(printf '%s' "$LIST" | grep -oE '"data": *"[^"]*"' | head -1 | cut -d'"' -f4 || true)"
    BODY="{\"type\":\"A\",\"name\":\"$NAME\",\"data\":\"$IP\",\"ttl\":${DDNS_TTL:-60}}"

    if [ -n "$RECORD_ID" ] && [ "$CURRENT" = "$IP" ]; then
      log "$SITE_DOMAIN already $IP"
    elif [ -n "$RECORD_ID" ]; then
      RES="$("${CURL[@]}" -X PUT "${AUTH[@]}" --data "$BODY" "$DO_API/domains/$DO_DNS_ZONE/records/$RECORD_ID")"
      printf '%s' "$RES" | grep -q '"domain_record"' || { log "DigitalOcean update failed: $RES"; exit 1; }
      log "$SITE_DOMAIN $CURRENT -> $IP"
    else
      RES="$("${CURL[@]}" -X POST "${AUTH[@]}" --data "$BODY" "$DO_API/domains/$DO_DNS_ZONE/records")"
      printf '%s' "$RES" | grep -q '"domain_record"' || { log "DigitalOcean create failed: $RES"; exit 1; }
      log "$SITE_DOMAIN created -> $IP"
    fi
    ;;
  url)
    : "${DDNS_UPDATE_URL:?DDNS_UPDATE_URL is required}"
    RES="$("${CURL[@]}" -f "${DDNS_UPDATE_URL//\{ip\}/$IP}")"
    log "provider response: $RES"
    ;;
  *) log "unknown DDNS_PROVIDER=${DDNS_PROVIDER}"; exit 1 ;;
esac

mkdir -p "$(dirname "$STATE")"
echo "$IP" > "$STATE"
