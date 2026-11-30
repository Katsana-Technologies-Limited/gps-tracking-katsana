# Katsana GPS tracking frontend

React 19 + Vite. Customer vehicle-tracking dashboard.

## Build targets

| Command | API | Use |
|---|---|---|
| `npm run dev` / `npm run build` | `VITE_API_URL` in `.env.local` | existing Katsana backend |
| `npm run dev:vps` | proxied to 138.252.125.236 | develop against the live GPS server |
| `npm run build:vps` | same origin | deploy to 138.252.125.236 |

`VITE_BARIKOI_API_KEY` must be in `.env.local` (not committed). It is visible in
the browser, so restrict it by domain in the Barikoi console.

`.env.vps`: `VITE_POLL_MS` (backup polling), `VITE_LIVE_SOCKET` (positions over
`/ws`), `VITE_MAP_MATCH` (road snapping). The last two are off in other builds.

## Live map

- `src/utilits/vehicleMotion.js`: marker motion. Plays GPS fixes back 3-12 s
  late at constant speed, rejects impossible jumps, ignores parked drift, and
  uses a snapped path only if it agrees with the GPS points.
- `src/services/vtsSocket.js`: shared `/ws` connection, event `LOCATION_UPDATE`.
- `src/components/Vehicles/LiveVehicleLayer.jsx`: markers, info card, trail and
  camera follow, used by both maps. Dragging the map stops following; clicking
  a vehicle resumes it.

## Deploy to 138.252.125.236

Serves on port 8090 beside the existing site. It does not touch port 80, PM2,
MariaDB or `/var/www/vts-katsana`.

First time, on the server:

1. Back up Apache config, then copy `deploy/apache-tracking.conf` to
   `/usr/local/apps/apache2/etc/conf.d/01_katsana_tracking.conf`.
2. Enable `mod_rewrite`, `mod_proxy`, `mod_proxy_http`, `mod_proxy_wstunnel`,
   `mod_headers`.
3. Open TCP 8090 in the firewall.

Every release, from this repo:

```bash
VPS=root@138.252.125.236 deploy/deploy-vps.sh            # build, upload, switch
VPS=root@138.252.125.236 deploy/deploy-vps.sh rollback   # previous release
```

After the first release: check the config (`apachectl configtest`), then reload
Apache gracefully. Open `http://138.252.125.236:8090`.

Do not move this to port 80 until it has the pages the current site has: most
reports, vehicle route, geofence and engine lock are still placeholders here.
