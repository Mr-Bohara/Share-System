# Deployment Guide (VPS)

This guide deploys BeatSync Plus on a Linux VPS with:

- Bun backend on `127.0.0.1:8080`
- Next.js frontend on `127.0.0.1:3000`
- Nginx (or Caddy) reverse proxy with HTTPS
- Secure WebSocket (WSS) at `/ws`
- systemd process management with graceful shutdown
- Health checks and resource limits

> Do not deploy the backend to a serverless platform. Rooms are long-lived
> WebSocket connections stored in one process memory.

## 1. Server requirements

- Ubuntu 22.04/24.04 (or similar Linux), 1 vCPU, 1 GB RAM minimum
- A domain name (for example `listen.example.com`) pointing to the VPS IP
- Open firewall ports: `22` (SSH), `80` (HTTP), `443` (HTTPS)
- Do not expose ports `3000` or `8080` publicly

Example with UFW:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Install packages

Run as a user with sudo:

```bash
sudo apt update
sudo apt install -y curl git unzip nginx certbot python3-certbot-nginx
curl -fsSL https://bun.sh/install | bash
```

Make Bun available to all users:

```bash
sudo ln -sf "$HOME/.bun/bin/bun" /usr/local/bin/bun
bun --version
```

For Caddy instead of Nginx, follow the official Caddy install guide and use
`deploy/caddy/Caddyfile.example`.

## 3. Create a service user and folders

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin beatsync
sudo mkdir -p /opt/beatsync-plus /etc/beatsync-plus
sudo chown -R beatsync:beatsync /opt/beatsync-plus
```

## 4. Get the code

Clone your repository (or copy the project) into `/opt/beatsync-plus`:

```bash
sudo -u beatsync git clone <your-repository-url> /opt/beatsync-plus
cd /opt/beatsync-plus
```

If you copy an existing checkout, make sure `node_modules`, `.env`, `.next`,
`dist`, and `local/` are not copied.

## 5. Install and configure

```bash
cd /opt/beatsync-plus
sudo -u beatsync /usr/local/bin/bun install --frozen-lockfile --ignore-scripts
```

### Backend environment

```bash
sudo cp deploy/server.env.example /etc/beatsync-plus/server.env
sudo chmod 600 /etc/beatsync-plus/server.env
sudo chown beatsync:beatsync /etc/beatsync-plus/server.env
sudo nano /etc/beatsync-plus/server.env
```

Set at least:

```env
PORT=8080
HOST=127.0.0.1
TRUST_PROXY=1
CORS_ORIGIN=https://listen.example.com
YOUTUBE_API_KEY=your-key-or-empty
```

Keep `ENABLE_PERSISTENT_BACKUP=0` for temporary in-memory sessions.

### Frontend environment (build time)

Next.js embeds `NEXT_PUBLIC_*` values at build time:

```bash
sudo -u beatsync cp deploy/client.env.example apps/client/.env.production
sudo -u beatsync nano apps/client/.env.production
```

Set your domain:

```env
NEXT_PUBLIC_API_URL=https://listen.example.com
NEXT_PUBLIC_WS_URL=wss://listen.example.com/ws
NEXT_PUBLIC_ENABLE_ANALYTICS=0
```

### Build

```bash
cd /opt/beatsync-plus
sudo -u beatsync NODE_ENV=production /usr/local/bin/bun run build
```

This creates `apps/client/.next` and `apps/server/dist/index.js`.

Rebuild the client whenever `NEXT_PUBLIC_*` values change.

## 6. Install systemd services

```bash
sudo cp deploy/systemd/beatsync-plus-server.service /etc/systemd/system/
sudo cp deploy/systemd/beatsync-plus-client.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now beatsync-plus-server beatsync-plus-client
```

Check status and logs:

```bash
systemctl status beatsync-plus-server beatsync-plus-client
journalctl -u beatsync-plus-server -f
journalctl -u beatsync-plus-client -f
```

Local test:

```bash
curl http://127.0.0.1:8080/health
curl -I http://127.0.0.1:3000/
```

### Graceful shutdown

Both services use `KillSignal=SIGTERM`. The backend handles `SIGTERM` by:

1. Sending `ROOM_ENDED` (reason `shutdown`) to all rooms.
2. Closing WebSockets.
3. Clearing all rooms and timers.
4. Stopping the server without saving rooms.

`TimeoutStopSec=20` gives the server time to close connections.

## 7. Reverse proxy and HTTPS

### Option A: Nginx (with Certbot)

```bash
sudo cp deploy/nginx/beatsync-plus.conf /etc/nginx/sites-available/beatsync-plus.conf
sudo nano /etc/nginx/sites-available/beatsync-plus.conf   # set your domain
sudo ln -s /etc/nginx/sites-available/beatsync-plus.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d listen.example.com
```

Certbot edits the config for certificates and HTTP→HTTPS redirect. Check
`sudo nginx -t` after certbot runs.

### Option B: Caddy

```bash
sudo cp deploy/caddy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile   # set your domain
sudo systemctl reload caddy
```

Caddy gets certificates automatically. It sets `X-Forwarded-For` for you.

### Verify HTTPS and WSS

```bash
curl https://listen.example.com/health
curl -I https://listen.example.com/
```

Open the site, create a room, and check the browser Network tab: the `/ws`
connection should show `wss://listen.example.com/ws` with status `101`.

Browser devtools check from another machine (optional):

```bash
# Expect 101 Switching Protocols
curl -i -N \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" \
  -H "Sec-WebSocket-Key: test" \
  "https://listen.example.com/ws?roomId=123456&username=Test&clientId=test-client"
```

## 8. Health checks and monitoring

Use the included script:

```bash
./deploy/healthcheck.sh http://127.0.0.1:8080
./deploy/healthcheck.sh https://listen.example.com
```

It checks `/health` (`status: "ok"`) and the frontend page.

Example cron entry every 2 minutes:

```cron
*/2 * * * * /opt/beatsync-plus/deploy/healthcheck.sh https://listen.example.com >> /var/log/beatsync-health.log 2>&1
```

Resource monitoring:

```bash
systemctl status beatsync-plus-server beatsync-plus-client
systemd-cgtop
free -h
df -h
```

The systemd units set `MemoryMax=768M` per service. Increase it if your rooms
carry large audio uploads or many members.

The `/health` endpoint returns:

```json
{"status":"ok","uptimeMs":12345,"startedAt":"2026-...","rooms":1}
```

Alert when the script fails. Use your normal monitoring tool (Uptime Kuma,
Healthchecks.io, or a simple cron alert).

## 9. Updates and rollback

```bash
cd /opt/beatsync-plus
sudo -u beatsync git fetch origin
sudo -u beatsync git pull --ff-only
sudo -u beatsync /usr/local/bin/bun install --frozen-lockfile --ignore-scripts
sudo -u beatsync NODE_ENV=production /usr/local/bin/bun run build
sudo systemctl restart beatsync-plus-server beatsync-plus-client
./deploy/healthcheck.sh https://listen.example.com
```

An update restarts the backend and clears active rooms. Warn users first.

Rollback:

```bash
cd /opt/beatsync-plus
sudo -u beatsync git checkout <previous-tag-or-commit>
sudo -u beatsync /usr/local/bin/bun install --frozen-lockfile --ignore-scripts
sudo -u beatsync NODE_ENV=production /usr/local/bin/bun run build
sudo systemctl restart beatsync-plus-server beatsync-plus-client
```

## 10. Troubleshooting

| Problem | Check |
| --- | --- |
| WebSocket fails on HTTPS | Proxy must pass `Upgrade` and `Connection` headers. Use the provided Nginx/Caddy config. |
| Everyone shares one rate limit | Set `TRUST_PROXY=1` behind Nginx/Caddy. |
| CORS errors | Set `CORS_ORIGIN=https://your-domain` and rebuild client if URLs changed. |
| Client calls localhost | Rebuild the client after setting `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`. |
| Uploads fail | R2/S3 env vars are empty or wrong. Leave them empty if you do not need uploads. |
| Playlists fail | Set `YOUTUBE_API_KEY` on the server and restart. |
| Rooms disappear | A restart clears memory by design. Check `journalctl` for crashes. |
| 502 from proxy | Check `systemctl status` and that apps listen on `3000` and `8080`. |
| High memory | Lower room idle timeout, check upload size, or raise `MemoryMax`. |

## 11. Optional Docker backend

A `Dockerfile` for the backend exists. It builds the Bun server only. You still
need to host the Next.js frontend and a reverse proxy. Example:

```bash
docker build -t beatsync-plus-server .
docker run -d --name beatsync-server --restart unless-stopped \
  -p 127.0.0.1:8080:8080 --env-file /etc/beatsync-plus/server.env \
  beatsync-plus-server
```

The systemd + reverse proxy setup above covers both frontend and backend and is
recommended for a VPS.
