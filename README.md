# BeatSync Plus

BeatSync Plus is a self-hosted web app for synchronized music and video listening
with friends. Every phone, tablet, and computer in a room plays the same queue at
the same time. Rooms are temporary and live in server memory only.

BeatSync Plus is built on the open-source [BeatSync](https://github.com/freeman-jiang/beatsync)
project (MIT License, Copyright (c) 2025 freeman-jiang). It adds YouTube video and
playlist support, shared YouTube playback, temporary session cleanup, a custom
brand and responsive UI, and security hardening.

![Landing page](assets/screenshots/landing-desktop.png)

## Features

- **Beat-matched playback**: NTP-style clock sync keeps audio and YouTube video
  aligned across all devices in a room.
- **YouTube watch party**: Add YouTube videos, Shorts, YouTube Music links, and
  playlists (up to 100 items per import) to one shared queue. The host controls
  play, pause, seek, next, and previous for everyone.
- **Audio queue**: Upload audio (when R2/S3 storage is configured), search for
  music, reorder tracks, and use the shared bottom player.
- **Shared controls**: Room volume, low-pass filter, metronome, timing nudge,
  spatial audio studio, playback permissions, and chat.
- **Device and sync status**: See round-trip time, clock offset, per-device video
  volume, and the connected device list.
- **Temporary sessions**: Room codes, queues, chat, and playback state stay in
  memory. Host end, empty room grace, idle timeout, and server shutdown clean up
  rooms automatically. No database is used.
- **Private by default**: No accounts, no permanent media storage, analytics off
  by default, rate-limited WebSocket actions, and validated inputs.
- **Responsive UI**: Desktop three-column layout and mobile/tablet tabs for
  Listen, Audio, People, and Chat. Dark ink surfaces with gold accents for
  primary actions.
- **Share room**: Room code, link, QR code, and native device share.

| Listening room (desktop) | Share dialog |
| --- | --- |
| ![Room desktop](assets/screenshots/room-desktop-playing.png) | ![Share dialog](assets/screenshots/share-dialog-desktop.png) |

| Mobile | Tablet |
| --- | --- |
| ![Room mobile](assets/screenshots/room-mobile.png) | ![Room tablet](assets/screenshots/room-tablet.png) |

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16.5 (App Router, React 19, Tailwind CSS 4, shadcn/ui, Radix UI, Zustand, TanStack Query, Framer Motion) |
| Backend | Bun HTTP + native WebSocket server, Hono-based routes, Zod validation |
| Shared | TypeScript schemas and YouTube URL tools in `packages/shared` |
| Tests | `bun test`, Testing Library + Happy DOM for the client, live server/WebSocket integration tests, headless Chrome QA script |
| Storage (optional) | Cloudflare R2 or any S3-compatible bucket for audio uploads |
| Tooling | Turborepo, TypeScript 6, ESLint 9, Prettier, Lefthook |

## Architecture

```
Browser (Next.js client)
  |  HTTPS (HTML, JS, CSS)          reverse proxy (Nginx or Caddy)
  |  WSS  /ws                       + TLS
  v
Bun server (apps/server)
  - HTTP: /health, /active-rooms, /discover, /stats, /upload/*, /default, /audio/*
  - WebSocket rooms: /ws?roomId=123456&username=Me&clientId=...
  - GlobalManager -> RoomManager (memory only)
      - members, devices, chat, audio queue, playback state
      - YouTubeManager: shared video queue + synchronized play/pause/seek
      - cleanup timers: empty grace, member reconnect grace, idle sweep
  - Optional R2 uploads and temporary room file cleanup
```

- The server never stores rooms in a database. A restart clears all rooms.
- `packages/shared` holds the Zod schemas for every HTTP and WebSocket message,
  plus the YouTube URL parser used by both apps.
- Clearing a room stops timers, closes sockets, removes the room from memory, and
  deletes temporary room files when R2/S3 is configured.

More details:
- [TEMPORARY_SESSIONS.md](TEMPORARY_SESSIONS.md) — session model, cleanup, env vars, security.
- [UI_COMPONENTS.md](UI_COMPONENTS.md) — routes, components, responsive layout.
- [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) — colors, type, components, states.
- [YOUTUBE_INTEGRATION.md](YOUTUBE_INTEGRATION.md) — YouTube feature details.
- [ORIGINAL_ARCHITECTURE.md](ORIGINAL_ARCHITECTURE.md) — architecture inherited from BeatSync.

## Folder structure

```
beatsync-plus/
├─ apps/
│  ├─ client/                 Next.js frontend
│  │  ├─ src/app/             routes: /, /create, /join, /room/[roomId], error/404/loading
│  │  ├─ src/components/      brand, landing, room, dashboard, youtube, ui
│  │  ├─ src/store/           Zustand stores (global, chat, youtube)
│  │  ├─ src/websocket/       message registry and dispatch
│  │  └─ public/              icons and static files
│  └─ server/                 Bun HTTP + WebSocket server
│     ├─ src/routes/          HTTP routes and WebSocket handlers
│     ├─ src/managers/        GlobalManager, RoomManager, YouTubeManager, BackupManager
│     ├─ src/websocket/       handlers, registry, permissions
│     ├─ src/youtube/         metadata and playlist import
│     ├─ src/utils/           rate limiter, responses, helpers
│     ├─ src/__tests__/       unit and live integration tests
│     └─ dist/                production server bundle (generated)
├─ packages/shared/           shared Zod schemas and YouTube parser
├─ scripts/qa/                headless Chrome QA flow
├─ deploy/                    systemd units, Nginx/Caddy configs, env examples, health check
├─ assets/screenshots/        README screenshots
├─ local/                     ignored local test logs and profiles
├─ .env.example               safe root environment example
├─ README.md                  this file
├─ CONTRIBUTING.md            contribution guide
├─ SECURITY.md                security policy and model
├─ DEPLOYMENT.md              VPS production deployment guide
├─ CHANGELOG.md               release history
└─ LICENSE                    MIT License
```

## Prerequisites

- [Bun](https://bun.sh) 1.3 or newer (tested with 1.5.0). Bun runs both apps,
  tests, and builds.
- Git.
- Optional: Google Chrome or Chromium for the browser QA script.
- Optional: a YouTube Data API v3 key for playlist import.
- Optional: Cloudflare R2 (or S3-compatible) bucket for audio uploads.
- For production: a Linux VPS with a domain and a reverse proxy (Nginx or Caddy).

## Installation

```bash
git clone <your-repository-url> beatsync-plus
cd beatsync-plus
bun install
```

Create local environment files from the examples:

```bash
cp apps/client/.env.example apps/client/.env
cp apps/server/.env.example apps/server/.env
```

Edit the files as needed (see [Environment variables](#environment-variables)).
Never commit real `.env` files.

## Local development

```bash
bun dev
```

This starts both apps with Turborepo:

| Service | URL |
| --- | --- |
| Frontend | http://localhost:3000 |
| API / WebSocket | http://localhost:8080 (`/health`, `/ws`) |

Useful commands:

```bash
bun run dev            # frontend + backend
bun run build          # production build for both apps
bun run start          # start both production apps
bun run test           # run tests through Turborepo
```

Demo mode (original BeatSync demo, room `000000` with local audio files):

```bash
cp apps/.env.demo apps/.env   # optional LAN demo settings
bun run demo:dev
```

## Environment variables

Copy `.env.example` to the app folders or set these in the process environment.
Full details and defaults are in [TEMPORARY_SESSIONS.md](TEMPORARY_SESSIONS.md).

### Client (`apps/client/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` | Public API origin (baked at build time) |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8080/ws` | Public WebSocket URL (baked at build time) |
| `NEXT_PUBLIC_ENABLE_ANALYTICS` | `0` | Set `1` to enable PostHog/Vercel Analytics (off by default) |
| `NEXT_PUBLIC_POSTHOG_KEY` | empty | Optional PostHog key; only used when analytics is enabled |

### Server (`apps/server/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP and WebSocket port |
| `HOST` | `0.0.0.0` | Bind address (use `127.0.0.1` behind a reverse proxy) |
| `TRUST_PROXY` | `0` | Set `1` behind Nginx/Caddy so rate limits see real client IPs |
| `CORS_ORIGIN` | `*` | Allowed origin; set your HTTPS origin in production |
| `YOUTUBE_API_KEY` | empty | YouTube Data API v3 key for playlist import (server only) |
| `ENABLE_PERSISTENT_BACKUP` | `0` | `1` re-enables original R2 state backup (not recommended) |
| `ROOM_EMPTY_GRACE_MS` | `60000` | Keep empty rooms for reconnects |
| `ROOM_IDLE_TIMEOUT_MS` | `1800000` | Remove inactive rooms after 30 minutes |
| `IDLE_SWEEP_INTERVAL_MS` | `60000` | Maintenance sweep interval |
| `MEMBER_RECONNECT_GRACE_MS` | `120000` | Keep disconnected member data |
| `RATE_LIMIT_WS_PER_MIN` | `60` | New WebSocket connections per IP per minute |
| `RATE_LIMIT_MESSAGES_PER_10S` | `300` | Messages per device per 10 seconds |
| `RATE_LIMIT_SENSITIVE_PER_MIN` | `30` | Sensitive actions per device per minute |
| `S3_BUCKET_NAME`, `S3_PUBLIC_URL`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | empty | Optional R2/S3 storage for uploads |
| `DEMO` | `0` | Demo mode flag (`1` enables demo room `000000`) |

## YouTube API configuration

Single videos work without a key: the server reads public oEmbed metadata and
rejects videos that are unavailable or do not allow embedding.

Playlist import needs a YouTube Data API v3 key:

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create
   or select a project.
2. Enable **YouTube Data API v3**.
3. Go to **Credentials → Create credentials → API key**.
4. Restrict the key to the YouTube Data API v3 (and server IP if you have one).
5. Add it to `apps/server/.env`:

```env
YOUTUBE_API_KEY=your-server-side-key
```

6. Restart the backend.

The key stays on the server and is never sent to the browser. Do not put it in
`NEXT_PUBLIC_*` variables. See [YOUTUBE_INTEGRATION.md](YOUTUBE_INTEGRATION.md).

## Room functionality

- **Create a room**: Open `/create`, check your display name, and press
  **Create room**. The app picks a random 6-digit room code and opens the room.
- **Join a room**: Open `/join`, enter the 6-digit code, and press **Join room**.
  You can also open `/room/<code>` or scan the QR code from the share dialog.
- **Host**: The first member is the host (admin). The host controls YouTube
  playback by default, can promote members, change playback permissions, change
  room volume/low-pass/metronome, and end the session for everyone. If the host
  leaves while others remain, the most recently active member is promoted.
- **Shared queue**: Any member can add YouTube links, reorder the queue, or
  remove tracks. Play, pause, seek, next, and previous follow the playback
  permission setting.
- **Share**: The Share button shows the room code, QR code, and room link.
- **Leave**: Privacy note and leave button are in Settings.
- **Host ends session**: Settings → **End session for everyone**. All members are
  notified and disconnected. Room data is removed from memory at once.

## Temporary session explanation

Rooms exist only in server RAM:

- No database and no persistent room history.
- No permanent storage of music files, uploaded audio, YouTube links, playlists,
  or playback history.
- Host end, empty room grace timeout, idle timeout, and server shutdown remove
  room data.
- A server restart clears all rooms. Old room codes stop working.
- Optional R2 uploads are deleted by room cleanup when storage is configured.

Because memory is per process, run one server instance. Do not use serverless
platforms (for example Vercel Functions) for the WebSocket backend.

## Testing instructions

Run the automated tests:

```bash
# All unit tests (server + client)
cd apps/server && bun test
cd ../client && bun test
```

The server suite includes unit tests for rooms, cleanup, liveness, YouTube URL
parsing, and YouTube sync logic, plus `src/__tests__/integration.test.ts`, which
starts a real server on a random port and tests HTTP API, WebSocket validation,
two-member rooms, clock sync, chat, permissions, YouTube validation, session end,
cleanup, and restart behavior.

Type checks:

```bash
cd apps/server && bun run typecheck
cd ../client && bun run typecheck
```

Optional browser QA (needs Chrome, and the app running on ports 3000 and 8080):

```bash
bun scripts/qa/browser-flow.ts
```

It checks desktop 1440px, tablet 768px, and mobile 390px layouts, create/join,
room sync gate, share dialog, queue add, play/pause, settings, host end session,
and error pages. Screenshots go to `local/screens/` by default
(`QA_OUTPUT_DIR` changes it; `CHROME_PATH` and `QA_BASE_URL` are also supported).

Live YouTube checks require internet access and a configured `YOUTUBE_API_KEY`
for playlist import. They are optional local scripts and are not part of the
required test suite.

## Production build

```bash
bun run build
```

This creates:

- `apps/client/.next/` — Next.js production build
- `apps/server/dist/index.js` — bundled Bun server

Start locally:

```bash
bun run start
```

Or start each app separately:

```bash
cd apps/server && bun run start      # :8080
cd apps/client && bun run start      # :3000
```

Build the client again whenever `NEXT_PUBLIC_*` values change.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for a complete VPS guide with:

- Nginx or Caddy reverse proxy with HTTPS and WSS
- systemd services for the backend and frontend
- environment files and secrets permissions
- health checks, logging, resource limits, and graceful shutdown
- update and rollback steps

Deployment files are in `deploy/`.

## Known limitations

- Rooms are stored in one server process memory. Horizontal scaling needs a
  shared session layer, which this project does not include.
- A server restart ends all active rooms by design.
- Audio uploads, default tracks, and R2 cleanup need configured S3/R2
  credentials. Without them those features log an expected storage error.
- Audible multi-device synchronization was tested with one machine and headless
  Chrome (muted audio). Real phone/tablet and audible multi-device checks were
  not done in this environment.
- Chrome is recommended. Other browsers work but were not part of this QA pass.
- Playlist import needs `YOUTUBE_API_KEY`.
- Some dependency advisories remain in development-only or optional packages
  (`bun audit`). See [SECURITY.md](SECURITY.md).
- No public deployment is included in this repository.

## License and attribution

This project is licensed under the [MIT License](LICENSE).

Original BeatSync copyright notice:

> Copyright (c) 2025 freeman-jiang

BeatSync Plus keeps the original MIT license and copyright notice. Third-party
libraries keep their own licenses (React, Next.js, Bun, Radix UI, Tailwind CSS,
Zod, and others). YouTube content is accessed through the YouTube embedded
player and YouTube Data API; you must follow the
[YouTube API Services Terms](https://developers.google.com/youtube/terms/api-services-terms-of-service)
and [YouTube Terms of Service](https://www.youtube.com/t/terms). BeatSync Plus is
not affiliated with YouTube or Google.
