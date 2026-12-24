# BeatSync Installation Guide

This guide records how the original BeatSync project was installed and run on this computer.
No original BeatSync source file was changed.

- Source: https://github.com/freeman-jiang/beatsync
- License: MIT
- Cloned commit: `94c38ab`
- Project folder: `C:\Users\dhanu\OneDrive\Documents\College\Project\New folder\beatsync`

## 1. Tools on this computer

| Tool | Version found | Status |
| --- | --- | --- |
| OS | Windows 11 64-bit | Ready |
| Git | 2.55.0.windows.4 | Already installed |
| Node.js | v24.19.0 | Already installed (not required) |
| npm | 11.17.0 | Already installed (not used) |
| Bun | not installed at start | Installed version 1.5.0 |

Bun was missing. It was installed with the official installer:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
```

Bun is now at `C:\Users\dhanu\.bun\bin\bun.exe`.
Close and reopen PowerShell after the install so `bun` is on the PATH.

Check it:

```powershell
bun --version
```

If `bun` is still not found, run this once in PowerShell:

```powershell
$env:Path = "$env:USERPROFILE\.bun\bin;$env:Path"
```

## 2. Clone the repository

Open PowerShell in the parent folder and run:

```powershell
git clone https://github.com/freeman-jiang/beatsync.git
cd beatsync
```

`git clone` copies the original project from GitHub into a new folder called `beatsync`.

## 3. Environment files

The repository does not include the runtime `.env` files. It has only an example file `apps/.env.demo` (for a LAN demo).
Two files were created from the repository documentation (`README.md` and `CLAUDE.md`). Both are ignored by Git.

### `apps/client/.env`

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080/ws
```

These values tell the Next.js frontend where the Bun API and WebSocket server are.

### `apps/server/.env`

```env
S3_BUCKET_NAME=
S3_PUBLIC_URL=
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
```

These five values are for Cloudflare R2 (or any S3-compatible storage). They are empty by default.
With empty values:

- The server still starts, and rooms, chat, NTP sync and volume control work.
- File upload, default tracks, state backup and room storage cleanup do not work.
  The server logs an S3 error when these features run. This is expected and not fatal.

To enable uploads and default tracks, fill these five values with an R2 bucket and its credentials.
The bucket needs the CORS rules shown in `apps/storage/cors-config.json`.

### Optional BeatSync Plus variables

Add these only when you need them. Missing or invalid values use the defaults in `TEMPORARY_SESSIONS.md`.

```env
PORT=8080
YOUTUBE_API_KEY=your-server-key
ROOM_EMPTY_GRACE_MS=60000
ROOM_IDLE_TIMEOUT_MS=1800000
IDLE_SWEEP_INTERVAL_MS=60000
MEMBER_RECONNECT_GRACE_MS=120000
RATE_LIMIT_WS_PER_MIN=60
RATE_LIMIT_MESSAGES_PER_10S=300
RATE_LIMIT_SENSITIVE_PER_MIN=30
ENABLE_PERSISTENT_BACKUP=0
```

`YOUTUBE_API_KEY` stays on the server. It is never sent to the browser.
`ENABLE_PERSISTENT_BACKUP=0` keeps all rooms in memory only. Set it to `1` only if you
want the original R2 room backup and restore.

## 4. Install dependencies

From the `beatsync` folder:

```powershell
bun install
```

This installs all workspaces (client, server, shared) in one step using the lockfile `bun.lock`.
It installed 606 packages. It also runs `lefthook install` (Git pre-commit hooks).
Do not replace Bun with npm. The project uses `bun.lock` and a Bun-native server and test runner.

## 5. Start the frontend and backend

From the `beatsync` folder:

```powershell
bun dev
```

This uses Turborepo to start both apps at the same time:

| App | Command used | Address |
| --- | --- | --- |
| Frontend (`apps/client`) | `next dev` | http://localhost:3000 |
| Backend (`apps/server`) | `bun run --hot src/index.ts` | http://localhost:8080 |
| WebSocket | same server | ws://localhost:8080/ws |

Useful single-app commands (optional):

```powershell
bun client   # frontend only, port 3000
bun server   # backend only, port 8080 (runs the built server, so run bun build first)
```

Stop the servers with `Ctrl+C` in the terminal.

Check that both are up:

```powershell
curl.exe http://localhost:8080/health
curl.exe -I http://localhost:3000
```

## 6. Local demo mode (playback without R2)

Normal mode needs R2 storage for audio files. For local playback testing, the project has a built-in demo mode.
It serves local audio files from the backend at `/audio/...` and uses fixed room `000000`.
The repository has no `apps/server/demo-audio` folder, so point `DEMO_AUDIO_DIR` at the audio files already in `apps/client/public`.

Open two PowerShell terminals in the `beatsync` folder.

Terminal 1 (backend):

```powershell
cd apps\server
$env:DEMO = "1"
$env:DEMO_AUDIO_DIR = "../client/public"
bun run --hot src/index.ts
```

Terminal 2 (frontend):

```powershell
cd apps\client
$env:NEXT_PUBLIC_DEMO_MODE = "1"
bun run dev
```

Open http://localhost:3000. The demo admin secret is `beatsync` (default, from `apps/server/src/demo.ts`).
The frontend `.env` can stay the same. Changes to `NEXT_PUBLIC_*` variables need a frontend restart.

Demo mode limits:

- Only room `000000` is allowed.
- Uploads are disabled (HTTP 403).
- Chat is disabled.
- Only the `admin=beatsync` secret gives admin rights.

## 7. What was tested

All tests below were run on this computer after the install.

| Test | Result |
| --- | --- |
| `bun install` | Passed, 606 packages |
| `bun dev` starts both apps | Passed; Next.js ready on 3000, Bun server listening on 8080 |
| `GET http://localhost:8080/health` | HTTP 200, `{"status":"ok", ...}` |
| `GET http://localhost:8080/` | HTTP 200, `Hello Hono!` |
| `GET http://localhost:8080/active-rooms` | HTTP 200, `0` at rest, `2` with two connected clients |
| `GET http://localhost:3000/` | HTTP 200, title `Beatsync` |
| `GET http://localhost:3000/room/482913` | HTTP 200 |
| Two WebSocket clients join one room | Passed; both see 2 clients |
| NTP request to server | Passed; `NTP_RESPONSE` has `t0`, `t1`, `t2` |
| Chat message broadcast (normal mode) | Passed; message reached the other client |
| Global volume broadcast | Passed; both clients got `GLOBAL_VOLUME_CONFIG` volume 0.5 |
| Playback permission change broadcast | Passed |
| Pause with a missing track | Rejected by design (no track in queue) |
| Demo mode loads 9 local audio files | Passed; audio file served as `audio/mpeg` |
| Demo PLAY broadcast to two clients | Passed; same `serverTimeToExecute` on both |
| Demo PAUSE broadcast | Passed |
| Non-admin PLAY in demo mode | Rejected as designed |
| Late client join in demo mode | Passed; got 9 tracks and current source |

Test scripts used: `local/ws-test.ts` (normal mode) and `local/demo-ws-test.ts` (demo mode).
The `local/` folder is ignored by Git.

Not tested:

- Clicking through the UI in a browser (HTTP pages loaded, but no visual check was done).
- Real sound output through speakers on two devices.
- File upload, default tracks, backup and cleanup with real R2 storage (no R2 credentials were given).
- Multi-device playback over a LAN.

## 8. Common start commands (quick list)

```powershell
cd "C:\Users\dhanu\OneDrive\Documents\College\Project\New folder\beatsync"
bun install      # only after clone or when dependencies change
bun dev          # start frontend (3000) and backend (8080)
```
