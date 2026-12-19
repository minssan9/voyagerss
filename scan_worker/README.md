# scan_worker

Turns HEIC photos uploaded from `/vision/scan` into 3D models on the Mac mini, using RealityKit Object Capture (`PhotogrammetrySession`).
Runs on the host, not in Docker: Object Capture needs Metal.

```
iPhone (HEIC) ─▶ backend POST /api/vision/scans ─▶ /Users/Shared/voyagerss-scans/<id>/images/*.heic + status.json (queued)
                                                     │
                                  scan_worker (polls every 5 s)
                                                     ▼
                     <id>/model.usdz   AR Quick Look preview (detail: reduced)
                     <id>/model.zip    model/ → OBJ + MTL + PNG textures (detail: full), for Blender/ZBrush
                     <id>/status.json  processing (progress) → done | failed (error)
```

- **Background removal:** `isObjectMaskingEnabled` separates the object from the background and the surface it stands on. It works best with a plain background and photos taken from every side.
- **Depth:** HEICs from LiDAR iPhones carry depth and gravity data, which Object Capture reads automatically. That gives true scale and better geometry. JPEGs lose this data, so the backend rejects them.
- The original photos stay in `<id>/images`. To rebuild a scan with other settings, set its `status.json` `state` back to `queued`.

## Requirements

macOS 14+ on Apple Silicon (check with `PhotogrammetrySession.isSupported`, which the worker does at start-up), and the Xcode command line tools.

## Install

```bash
mkdir -p /Users/Shared/voyagerss-scans            # SCAN_STORAGE_HOST_DIR in meta/deploy/macmini/.env
cd ~/voyagerss/scan_worker && swift build -c release

sed "s#REPO_DIR#$HOME/voyagerss#" com.voyagerss.scan-worker.plist > ~/Library/LaunchAgents/com.voyagerss.scan-worker.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.voyagerss.scan-worker.plist
tail -f /tmp/voyagerss-scan-worker.log
```

After `git pull`: run `swift build -c release`, then `launchctl kickstart -k gui/$(id -u)/com.voyagerss.scan-worker`.

To run it by hand: `.build/release/ScanWorker [/path/to/scans]` (defaults to `$SCAN_STORAGE_DIR`, then `/Users/Shared/voyagerss-scans`).

For local development without Docker, set `SCAN_STORAGE_DIR=/Users/Shared/voyagerss-scans` in the repo-root `.env` so the backend and the worker share the same folder.
