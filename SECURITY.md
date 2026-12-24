# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x | Yes |

## Reporting a vulnerability

Please report security issues privately. Use GitHub private vulnerability
reporting on the published repository when it is available, or contact the
repository owner directly. Do not open a public issue with exploit details.

Include steps to reproduce, the affected endpoint or feature, and the impact.

## Security model

### Secrets and configuration

- Never commit `.env` files. `.gitignore` ignores `.env` and `.env.*` except
  `.env.example` files.
- `YOUTUBE_API_KEY`, R2/S3 keys, and optional demo secrets stay in server
  environment variables. No server secret uses a `NEXT_PUBLIC_*` name.
- `NEXT_PUBLIC_ENABLE_ANALYTICS` defaults to `0`. PostHog and Vercel Analytics
  are not loaded unless explicitly enabled at build time.
- Use `CORS_ORIGIN` to restrict browser access in production.
- Set `TRUST_PROXY=1` only behind a trusted reverse proxy. When it is not set,
  the server ignores `X-Forwarded-For` headers.

### Authentication and authorization

- There are no user accounts. A display name and a random device ID identify a
  participant in a room.
- The first member of a room is the host (admin). Host-only actions are checked
  on the server: ending a session, changing admins or permissions, and mutating
  playback while permissions are set to admins.
- Room codes are random 6-digit numbers. A room is created on first WebSocket
  connection and lasts only while it is active.
- Anyone with a room code can join while the room is open. Do not treat room
  codes as passwords for sensitive content.

### Input validation

- WebSocket upgrade parameters are checked before upgrade: 6-digit room code,
  display name (1–24 letters/numbers/space/`._-`), device ID (1–64 safe chars).
- Every WebSocket message is validated by a Zod schema. The NTP fast path has
  its own schema.
- YouTube URLs are parsed with `parseYouTubeUrl` in `packages/shared` before any
  network call. Only valid YouTube video and playlist IDs are used.
- Request bodies for upload endpoints are validated by shared Zod schemas.
- React escapes rendered text by default; the client contains no
  `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.

### Rate limiting

All rate limit data is in memory and resets on restart:

- New WebSocket connections per IP: `RATE_LIMIT_WS_PER_MIN` (default 60/min).
- Messages per device: `RATE_LIMIT_MESSAGES_PER_10S` (default 300/10s).
- Sensitive actions (`END_SESSION`, `SET_ADMIN`, `SET_PLAYBACK_CONTROLS`,
  `YT_ADD_VIDEO`, `YT_ADD_PLAYLIST`): `RATE_LIMIT_SENSITIVE_PER_MIN` (default 30/min).

### Data handling

- Rooms live only in server memory. There is no database and no room/playback
  history.
- Chat messages, YouTube links, and queue content are not written to logs. Logs
  record the event type only.
- If R2/S3 storage is enabled, room uploads are temporary and deleted by room
  cleanup. `ENABLE_PERSISTENT_BACKUP` is off by default.
- Server shutdown notifies clients, closes sockets, and clears rooms without
  saving them.

### Transport and deployment

- Run the app behind an HTTPS reverse proxy (Nginx or Caddy) so WebSocket traffic
  uses WSS. See `DEPLOYMENT.md`.
- Bind the backend and frontend to loopback behind the proxy (`HOST=127.0.0.1`).
- Keep `/etc/beatsync-plus/*.env` readable only by the service user (`chmod 600`).
- Restrict firewall ports to 22, 80, and 443.
- Serverless platforms do not support the persistent WebSocket rooms used here.

### Upload endpoint note

The upload endpoints require an active room code and configured R2/S3 storage.
They do not have a separate user login. If you enable uploads on a public
instance, use a private room code and monitor your storage usage.

## Dependency audit

`bun audit` was run during release preparation. Critical Next.js advisories
present in 16.2.7 were fixed by upgrading to 16.5.3, and safe in-range fixes were
applied for axios, ws, zod, hono, sharp metadata deps, postcss, and others. A
`cross-spawn` override fixes the remaining critical advisory in a development
dependency.

Remaining advisories are tracked with `bun audit`. Most are in development or
optional packages (for example image optimization `sharp`, TypeScript tooling,
and AWS SDK transitive packages) and are not reachable from the public server
runtime. Re-run `bun audit` after dependency updates. See
`BEATSYNC_PLUS_PHASE4_REPORT.md` for the audit summary.
