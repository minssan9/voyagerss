# Self-host a dev server on the Mac mini (`macmini-min`, Apple Silicon M4)

Additive to [DEPLOY-DIGITALOCEAN.md](DEPLOY-DIGITALOCEAN.md) — the droplet, `docker-compose.prod.yml` and the GitHub deploy workflow are unchanged.

```
phone ──Tailscale──▶ macmini-min:443  Caddy ─┬─ /api/*, /socket.io/*, /health ─▶ backend:9002 ─▶ FAA / MySQL / redis
                                             └─ everything else ─────────────▶ frontend (nginx, SPA)
```

Files: [`meta/deploy/macmini/`](macmini/) — `docker-compose.yml`, `Caddyfile`, `.env.example`, `scripts/renew-tailscale-cert.sh`, `scripts/com.voyagerss.tailscale-cert.plist`.

Images are built locally for arm64 (the GHCR images are built for the droplet). FE and API share one origin, so the frontend is built with `VITE_API_BASE_URL=/api` and needs no CORS.

## 1. One-time Mac setup

- **Docker**: Docker Desktop (Settings → General → *Start Docker Desktop when you sign in*) or OrbStack.
- **Always on**: System Settings → Energy → *Prevent automatic sleeping* and *Start up automatically after a power failure*; `sudo pmset -a sleep 0 disksleep 0`. Docker Desktop only runs in a logged-in session, so enable automatic login for this account (Users & Groups) or the stack will not come back after a reboot.
- **Tailscale**: install the standalone Tailscale app (from tailscale.com; the CLI must be able to write cert files) and log in. In the admin console → DNS enable **MagicDNS** and **HTTPS Certificates**. Find the full name:

  ```bash
  tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))'
  # macmini-min.<tailnet>.ts.net
  ```

## 2. Configure and start

```bash
git clone https://github.com/minssan9/voyagerss.git ~/voyagerss && cd ~/voyagerss

# Backend secrets: same keys as the droplet .env (DATABASE_URL must be reachable from this Mac)
cp .env.example .env   # then fill in (or copy the droplet /data/voyagerss/.env)

cp meta/deploy/macmini/.env.example meta/deploy/macmini/.env   # set TS_HOSTNAME / PUBLIC_ORIGIN

# Chart PDF storage (local on this Mac; see CHART-STORAGE-NFS.md for NFS)
mkdir -p /Users/Shared/voyagerss-charts && touch /Users/Shared/voyagerss-charts/.voyagerss-chart-storage

# First Tailscale cert (Caddy will not start without it)
meta/deploy/macmini/scripts/renew-tailscale-cert.sh

docker compose -f meta/deploy/macmini/docker-compose.yml --env-file meta/deploy/macmini/.env up -d --build
```

Open `https://macmini-min.<tailnet>.ts.net/aviation/charts` on any device in the tailnet.

Update after `git pull`: re-run the `up -d --build` command. Logs: `docker compose -f meta/deploy/macmini/docker-compose.yml logs -f backend`.

## 3. HTTPS

### (a) Tailscale MagicDNS + `tailscale cert` (default)

`tailscale cert` issues a Let's Encrypt cert for the `*.ts.net` name (90 days). Caddy loads it from `TS_CERT_DIR`. Renew daily with launchd (it only reloads Caddy when the cert changed):

```bash
sed "s#REPO_DIR#$HOME/voyagerss#" meta/deploy/macmini/scripts/com.voyagerss.tailscale-cert.plist \
  > ~/Library/LaunchAgents/com.voyagerss.tailscale-cert.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.voyagerss.tailscale-cert.plist
tail /tmp/voyagerss-tailscale-cert.log
```

Only tailnet members can reach it.

### (b) Optional custom domain

**Caddy + Let's Encrypt** — needs public inbound 80/443 to this Mac (router port-forward; does not work behind CGNAT):
1. DNS `A dev.example.com → <home public IP>`.
2. Uncomment the `dev.example.com { import app }` block in `meta/deploy/macmini/Caddyfile`, set your name.
3. `docker compose ... up -d caddy` — Caddy obtains and renews the cert automatically (stored in the `caddy-data` volume).

**Cloudflare Tunnel** — outbound-only, no open ports (works behind CGNAT and most VPNs):
1. Cloudflare Zero Trust → Networks → Tunnels → create a tunnel (Docker connector), copy the token into `CLOUDFLARE_TUNNEL_TOKEN`.
2. Public hostname `dev.example.com` → service `http://caddy:8080`.
3. `docker compose -f meta/deploy/macmini/docker-compose.yml --env-file meta/deploy/macmini/.env --profile tunnel up -d`

If the custom domain becomes the main URL, set `PUBLIC_ORIGIN` to it and rebuild the frontend; add it to `ALLOWED_ORIGINS` in `system_config` if other origins call the API. OAuth redirect URLs in `system_config` still point at the production domain.

## Corporate VPN (AXGATE)

The Mac mini also runs the **AXGATE** corporate VPN client. When connected it may:
- install a full-tunnel default route or routes overlapping Tailscale's `100.64.0.0/10`, so tailnet peers (phone, droplet NFS client) cannot reach `macmini-min`;
- replace DNS resolvers, breaking MagicDNS (`*.ts.net` via `100.100.100.100`) and `tailscale cert`;
- block or inspect outbound traffic to `aeronav.faa.gov`, the MySQL host, Let's Encrypt or Cloudflare.

Check while the VPN is connected:

```bash
netstat -rn -f inet | grep -E '^(default|100)'   # which utun owns default / 100.64/10
scutil --dns | grep nameserver
tailscale netcheck && tailscale ping <phone-or-droplet>
curl -sI https://aeronav.faa.gov/d-tpp/ | head -1
```

Mitigations: ask IT for split tunnelling that excludes `100.64.0.0/10` and `*.ts.net`; disconnect AXGATE while serving; prefer Cloudflare Tunnel for public access since it needs no inbound path. Tailscale falls back to DERP relays when direct UDP is blocked (slower but works).

## Chart storage

The compose file sets `CHART_STORAGE_DIR=/charts` and mounts `CHART_STORAGE_HOST_DIR` there. See [CHART-STORAGE-NFS.md](CHART-STORAGE-NFS.md) for the sentinel file, fallback behaviour, and exporting this directory over NFS to the droplet.
