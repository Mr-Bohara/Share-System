# BeatSync Setup Errors and Fixes

This file lists problems found during installation and how each was handled.

## 1. `bun: command not found`

**When:** first check of tools in Git Bash.

**Cause:** Bun was not installed on the PC. Git 2.55.0 and Node 24 were already present.

**Fix:** installed Bun 1.5.0 with the official PowerShell installer:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
```

The installer placed `bun.exe` and `bunx.exe` in `C:\Users\dhanu\.bun\bin`.
In a new PowerShell window, `bun --version` now returns `1.5.0`.

If a terminal still cannot find `bun`, close and reopen it, or run:

```powershell
$env:Path = "$env:USERPROFILE\.bun\bin;$env:Path"
```

## 2. `.env` files missing

**When:** checking config files after `bun install`.

**Cause:** the repository has only `apps/.env.demo`. There is no `apps/client/.env` or `apps/server/.env`.

**Fix:** created both files from `README.md` and `CLAUDE.md`.

`apps/client/.env`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080/ws
```

`apps/server/.env`: the five `S3_*` variables, left empty for local start.

Both files are ignored by Git (checked with `git status`). Original files were not changed.

## 3. S3 errors in the server log at startup

**Message:**

```
Failed to list objects with prefix "state-backup/": ... No value provided for input HTTP label: Bucket.
State restore failed: ...
```

**When:** server starts in normal mode with empty `S3_*` values.

**Cause:** `BackupManager.restoreState()` runs on startup and tries to read R2. With empty variables, the AWS S3 client has no bucket name. The same error appears from:

- periodic backup every 60 s,
- room cleanup after the last client leaves,
- `/default` (default tracks),
- upload routes.

**Status:** expected in a local setup without R2. The server still starts and listens on 8080. Rooms, chat, NTP sync and controls work.

**Fix options:**

1. Use local demo mode for playback without R2 (see section 4).
2. Fill `apps/server/.env` with real R2 values:

   ```env
   S3_BUCKET_NAME=your-bucket
   S3_PUBLIC_URL=https://your-public-url
   S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ```

   Then restart the backend. Apply the CORS rules in `apps/storage/cors-config.json` to the bucket.

## 4. Demo mode fails to start: missing `demo-audio` folder

**Message:**

```
DEMO mode: failed to read audio directory: ...\apps\server\demo-audio
Create the directory or set DEMO_AUDIO_DIR to an existing path.
```

**Cause:** demo mode reads files from `apps/server/demo-audio` by default, but the repository has no such folder. The included audio files are in `apps/client/public`.

**Fix:** set `DEMO_AUDIO_DIR` to the existing folder and start the backend from `apps/server`:

```powershell
cd apps\server
$env:DEMO = "1"
$env:DEMO_AUDIO_DIR = "../client/public"
bun run --hot src/index.ts
```

Start the frontend with demo mode on:

```powershell
cd apps\client
$env:NEXT_PUBLIC_DEMO_MODE = "1"
bun run dev
```

No project files were changed or copied for this. The server log showed 9 audio files loaded (35.4 MB).

## 5. `apps/.env.demo` values do not fit local use

**Content:** the example file sets `NETWORK="10.34.4.67"` and builds the URLs from that IP.
That IP belongs to another machine's LAN and does not point to this PC.

**Fix:** for local work, use `localhost` URLs in `apps/client/.env` as shown in section 2. Keep `.env.demo` unchanged.

## 6. `packageManager` version differs from installed Bun

**Detail:** root `package.json` says `bun@1.3.8`; installed Bun is `1.5.0`.

**Result:** no error. `bun install`, `bun dev`, `bun run` and tests of the live server all worked with 1.5.0. No change was made to `package.json`.

## 7. Harmless warnings during `bun dev`

These messages appear but do not break the app:

- `warn: File ...\packages\shared\index.ts is not in the project directory and will not be watched`
  - Cause: the server runs from `apps/server` and imports the shared workspace package outside that folder.
  - Effect: only the hot-reload watcher skips those files. Restart the backend after changing `packages/shared`.
- Next.js telemetry notice.
  - Cause: Next.js prints this once. It does not collect usage if you turn telemetry off with `npx next telemetry disable`.
- `◇ injected env (0) from .env`
  - Cause: `dotenv` prints its version banner when loading `apps/server/.env`. Zero non-empty S3 values were loaded, as expected here.

## 8. Pause command rejected

**Message in log:**

```
Pause command rejected - track not in queue: none
```

**When:** test script sent `PAUSE` for a track that was not in the room queue.

**Cause:** correct server behavior. Tracks can only enter the queue from R2 uploads or default tracks (normal mode), or from `DEMO_AUDIO_DIR` (demo mode). In demo mode, `PAUSE` for a real track in the queue was accepted and broadcast.

## 9. Git status warnings about long paths in `node_modules`

**Message:**

```
warning: could not open directory 'node_modules/eslint-config-next/node_modules/...': Filename too long
```

**Cause:** deep nested `node_modules` folders on Windows. Git could not scan some subfolders.

**Effect:** none on running the app. `node_modules` is ignored by Git. `git status --short` showed no modified tracked files.

## 10. Room cleanup error after the test clients disconnect

**Message:**

```
Room 482913 cleanup failed: ... No value provided for input HTTP label: Bucket.
Room 482913 deleted from GlobalManager
```

**Cause:** after the last client left, the server tried to delete the room's R2 files. With empty `S3_*` values that failed.

**Effect:** the room was still removed from memory. The error disappears when R2 is configured or in demo mode.

## 11. Commands in Git Bash vs PowerShell

- The background runs used Git Bash with `export PATH="$HOME/.bun/bin:$PATH"`.
- In PowerShell, Bun is normally on PATH after a terminal restart.
- Use `$env:NAME = "value"` in PowerShell for variables like `DEMO` and `DEMO_AUDIO_DIR`.
- Do not use `set NAME=value` from cmd style in PowerShell.
