# BeatSync Original Architecture

This document describes the repository as cloned (`94c38ab`). Nothing in the original code was changed.

## 1. Monorepo layout

BeatSync is a Turborepo monorepo managed with Bun workspaces (`apps/*`, `packages/*`).

```
beatsync/
├─ apps/
│  ├─ client/          Next.js 16 frontend (App Router, React 19, Tailwind v4, Shadcn/ui)
│  ├─ server/          Bun HTTP + WebSocket server (native Bun.serve)
│  └─ storage/         Only cors-config.json for R2 bucket CORS (not a package)
├─ packages/
│  └─ shared/          @beatsync/shared: Zod schemas and helpers used by both apps
├─ scripts/            list-ips.ts, test-root-guard.ts
├─ apps/.env.demo      Example LAN demo env file
├─ bun.lock            Lockfile for all workspaces
├─ bunfig.toml         Test preload config for bun test
├─ turbo.json          Task pipeline (dev, build, test, demo tasks)
├─ Dockerfile, pm2.config.js, vercel.json
├─ README.md, LICENSE (MIT), CLAUDE.md, MIGRATION.md
```

## 2. Frontend: `apps/client`

- Next.js 16.2.7 with the App Router, React 19.2.7, TypeScript 6.
- Routes:
  - `/` (`src/app/page.tsx`): landing page with join and create room.
  - `/room/[roomId]` (`src/app/room/[roomId]/page.tsx`): the room dashboard.
- Main UI parts:
  - `WebSocketManager.tsx`: opens the WebSocket, handles events, sends IP location.
  - `Player.tsx`: loads and plays audio buffers with the Web Audio API.
  - `NTP.tsx`: runs the time sync requests.
  - Dashboard components: queue, playback controls, chat, spatial audio, metronome, nudge control, lyrics.
- State: Zustand stores in `src/store/`:
  - `global.tsx`: main store (audio sources, socket, NTP state, volumes, spatial audio, queue).
  - `room.tsx`: room data (roomId, username).
  - `chat.tsx`: chat messages.
- HTTP: Axios + TanStack React Query.
- Server URLs: `src/lib/urls.ts` reads `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`.
  If they are not set, it uses the current page origin (same-origin reverse proxy mode).
- Client WebSocket messages are mapped in `src/websocket/registry.ts`.

## 3. Backend: `apps/server`

- Entry: `src/index.ts`. Uses `Bun.serve` on host `0.0.0.0`, port `8080`.
- No database. All room state is kept in memory.
- Routing: `switch` on URL pathname (Hono is a dependency but not used as the router).
- HTTP routes:

| Path | Purpose |
| --- | --- |
| `/` | Simple response `Hello Hono!` |
| `/health` | Status, uptime, room count |
| `/active-rooms` | Active client count |
| `/discover` | Room discovery data |
| `/default` | List default tracks from R2 (`default/` prefix) |
| `/upload/get-presigned-url` | Presigned R2 PUT URL (403 in demo mode) |
| `/upload/complete` | Finish upload and add the track to the room (403 in demo mode) |
| `/stats` | Server stats |
| `/ws` | WebSocket upgrade |
| `/audio/<file>` | Demo mode only: serve local audio file |

- WebSocket connect: `/ws?roomId=...&username=...&clientId=...[&admin=secret][&creator=secret]`.
  `roomId`, `username` and `clientId` are required. Missing values return an error.
- Managers (`src/managers/`):
  - `GlobalManager` (singleton): map of rooms, active user count, room cleanup timer (60 s after last client leaves).
  - `RoomManager` (one per room): clients, audio sources, playback state, spatial audio, permissions, per-room cleanup.
  - `ChatManager`: chat message history per room.
  - `BackupManager`: saves and restores state to R2 (`state-backup/`) every 60 s and on shutdown.
  - `MusicProviderManager`: external music search/stream provider (uses `PROVIDER_URL`).
- WebSocket handlers (`src/websocket/handlers/`): one file per action (play, pause, NTP request, sync, chat, volume, spatial audio, metronome, etc.).
  - Incoming messages are validated with Zod (`WSRequestSchema` in `packages/shared/types/WSRequest.ts`).
  - Special fast path: `NTP_REQUEST` skips Zod validation to reduce delay.
- Permissions: first client in a room becomes admin. Admin, or everyone if permissions are set to `EVERYONE`, can change playback.

## 4. Shared package: `packages/shared`

- Exports Zod schemas and constants for requests and responses, types for clients, rooms, playback and chat, and time helpers (`epochNow`).
- Used by both client and server through the workspace name `@beatsync/shared`.

## 5. How synchronization works

1. Client sends `NTP_REQUEST` with `t0`. Server stamps `t1` on receive and `t2` before reply. Client records `t3`.
2. Client estimates clock offset and round-trip time. It uses a smoothed average and needs at least 10 samples to show "synced".
3. Play and pause are "scheduled actions": the server sends `serverTimeToExecute` to all clients. The delay grows with the slowest client RTT (minimum 400 ms, capped at 3000 ms).
4. Each client converts the server time to its own clock and starts playback at the same moment.
5. In normal mode, before a play, the server sends `LOAD_AUDIO_SOURCE` to all clients. Clients fetch and decode the audio, then reply `AUDIO_SOURCE_LOADED`. The server waits for all clients or 3 s, then schedules play.
6. In demo mode, audio is preloaded, so the server broadcasts play immediately.

## 6. How audio files are handled

- Normal mode: 3-step upload directly to R2.
  1. Client calls `POST /upload/get-presigned-url`.
  2. Client PUTs the file directly to R2.
  3. Client calls `POST /upload/complete`. Server adds the source and broadcasts `SET_AUDIO_SOURCES`.
- Stored key format: `room-{roomId}/{name}☆{timestamp}.{ext}`.
- Public URLs come from `S3_PUBLIC_URL`.
- Demo mode: server caches local files from `DEMO_AUDIO_DIR` (default `./demo-audio` relative to `apps/server`) and serves them at `/audio/...`.
  All files become the queue of room `000000`.

## 7. Spatial audio

- Clients sit on a grid. A listening source has an x/y position.
- The server computes gain per client from distance and sends updates every 100 ms.
- Client applies: `effectiveGain = globalVolume × spatialGain`.

## 8. Ports and environment variables

| Variable | File | Used for |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `apps/client/.env` | HTTP API base URL (`http://localhost:8080`) |
| `NEXT_PUBLIC_WS_URL` | `apps/client/.env` | WebSocket URL (`ws://localhost:8080/ws`) |
| `NEXT_PUBLIC_DEMO_MODE` | shell env | Set to `1` to turn on frontend demo mode |
| `NEXT_PUBLIC_POSTHOG_KEY` | client env (optional) | Analytics key (unused when unset) |
| `S3_BUCKET_NAME` | `apps/server/.env` | R2 bucket name |
| `S3_PUBLIC_URL` | `apps/server/.env` | Public base URL for audio files |
| `S3_ENDPOINT` | `apps/server/.env` | R2 S3 endpoint |
| `S3_ACCESS_KEY_ID` | `apps/server/.env` | R2 access key |
| `S3_SECRET_ACCESS_KEY` | `apps/server/.env` | R2 secret key |
| `DEMO` | shell env | Set to `1` for backend demo mode |
| `DEMO_AUDIO_DIR` | shell env | Folder with demo audio files |
| `DEMO_ADMIN_SECRET` | shell env | Demo admin secret (default `beatsync`) |
| `CREATOR_SECRET` | shell env (optional) | Gives creator/admin rights |
| `PROVIDER_URL` | shell env (optional) | External music provider base URL |

Ports: frontend `3000`, backend `8080` (HTTP and WebSocket).

## 9. Data persistence

- No database.
- Backups go to R2 under `state-backup/` every 60 s and on graceful shutdown.
- If R2 is not configured, restore and backup fail with a logged error, but the server keeps running with empty state.
