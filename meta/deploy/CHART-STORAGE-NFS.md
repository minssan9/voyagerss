# FAA chart PDF storage (`CHART_STORAGE_DIR`, optional NFS)

The FAA chart browser (`/aviation/charts`) fetches d-TPP PDFs from `aeronav.faa.gov` on demand.
Set `CHART_STORAGE_DIR` and the backend keeps a copy of every PDF it serves:

```
$CHART_STORAGE_DIR/
  .voyagerss-chart-storage   ← sentinel, create it once on the share
  2612/00913IL31.PDF         ← <d-TPP cycle>/<pdf_name>
  2613/...
```

| Behaviour | Detail |
|---|---|
| Unset | Every PDF is streamed from FAA (default; DigitalOcean today) |
| Cache hit | Served from storage, response header `X-Chart-Source: storage` |
| Cache miss | Fetched from FAA (`X-Chart-Source: faa`), written atomically (tmp file + rename) |
| Share not mounted | An unmounted mount point is an empty local dir, so without the **sentinel file** storage is treated as down — nothing is written to local disk |
| Share hung / slow | Every storage op has a 3 s timeout. On failure the backend logs one `WARN Chart storage ... streaming charts from FAA`, serves from FAA, and re-checks the sentinel after 60 s |

Old cycles are not pruned; delete `<cycle>/` directories older than the current cycle when you like (a cycle is ~1 MB per airport browsed).

## 1. Export a directory from the Mac mini (NFS server, over Tailscale)

```bash
sudo mkdir -p /Users/Shared/voyagerss-charts
sudo chown "$(id -un)":staff /Users/Shared/voyagerss-charts
touch /Users/Shared/voyagerss-charts/.voyagerss-chart-storage

# Only the client's Tailscale IP (tailscale ip -4 on the client), all access mapped to your user.
echo "/Users/Shared/voyagerss-charts -mapall=$(id -u):$(id -g) 100.x.y.z" | sudo tee -a /etc/exports
sudo nfsd checkexports && sudo nfsd enable && sudo nfsd restart
showmount -e localhost
```

- macOS privacy (TCC) can block `nfsd` from serving folders under `/Users`. If clients get `Permission denied` / stale handles, add `/sbin/nfsd` under **System Settings → Privacy & Security → Full Disk Access**, or export from an external volume.
- If the macOS firewall is on, allow incoming connections for `nfsd`.
- Allow several clients by listing more IPs, or the whole tailnet with `-network 100.64.0.0 -mask 255.192.0.0` (less strict).

## 2. Mount it on the app host (NFS client)

### Linux / DigitalOcean droplet (no compose change needed)

`meta/deploy/docker-compose.prod.yml` already bind-mounts `/data/voyagerss/data` → `/app/data`, so mount the share **inside** it:

```bash
sudo apt-get install -y nfs-common
sudo mkdir -p /data/voyagerss/data/charts
sudo mount -t nfs -o vers=3,proto=tcp,soft,timeo=50,retrans=2,nolock \
  macmini-min:/Users/Shared/voyagerss-charts /data/voyagerss/data/charts
ls -a /data/voyagerss/data/charts   # must show .voyagerss-chart-storage
```

Persist in `/etc/fstab` (`nofail` so the droplet still boots when the Mac is offline):

```
macmini-min:/Users/Shared/voyagerss-charts /data/voyagerss/data/charts nfs vers=3,proto=tcp,soft,timeo=50,retrans=2,nolock,bg,nofail,_netdev,x-systemd.after=tailscaled.service 0 0
```

- Use `soft` (not the default `hard`): with `hard`, a dead Mac blocks I/O forever; the backend times out either way, but `soft` frees the stuck threads.
- If `macmini-min` doesn't resolve, use the Mac's `100.x` Tailscale IP.

Point the backend at it (the droplet `.env` survives deploys) and restart so the container sees the mount:

```bash
echo 'CHART_STORAGE_DIR=/app/data/charts' | sudo tee -a /data/voyagerss/.env
cd /data/voyagerss && sudo docker compose -f docker-compose.yml up -d --force-recreate backend
```

Re-mounting the share later also needs a backend restart (Docker bind mounts do not pick up a new mount underneath). Until then the backend falls back to FAA.

### macOS client

```bash
sudo mkdir -p /Volumes/voyagerss-charts
sudo mount -t nfs -o resvport,soft,timeo=50,retrans=2,nolocks macmini-min:/Users/Shared/voyagerss-charts /Volumes/voyagerss-charts
```

With Docker Desktop, add the path under **Settings → Resources → File sharing**, then set `CHART_STORAGE_HOST_DIR=/Volumes/voyagerss-charts` in `meta/deploy/macmini/.env`.

### Running the backend without Docker

`CHART_STORAGE_DIR=/mnt/voyagerss-charts` in the repo-root `.env` / `.env.local`.

## 3. Verify

```bash
curl -s -o /dev/null -D - "https://<host>/api/aviation/charts/pdf/2612/00913IL31.PDF" | grep -i x-chart-source
# first: faa, second: storage
docker logs <backend> 2>&1 | grep 'Chart storage'
```

## Troubleshooting

- `Chart storage /app/data/charts unavailable (ENOENT ...)` — share not mounted in the container, or the sentinel is missing.
- `... read failed (timed out after 3000 ms)` — the Mac is asleep/offline or Tailscale is down; `tailscale ping macmini-min` from the client.
- The Mac mini also runs the **AXGATE** corporate VPN client, which can capture routes or DNS (including `100.64.0.0/10` / MagicDNS) and break NFS over Tailscale. See the AXGATE section of [DEPLOY-MACMINI.md](DEPLOY-MACMINI.md#corporate-vpn-axgate).
