# BeatSync Plus: Phase 2 Test Report

Date of test run: 2026-12-24
Environment: Windows 11, Bun 1.5.0, Node not used, live dev server (`bun dev`, frontend :3000, backend :8080)

## 1. Automated checks

| Check | Command / script | Result |
| --- | --- | --- |
| Server typecheck | `bun run typecheck` in `apps/server` | Passed |
| Client typecheck | `bun run typecheck` in `apps/client` | Passed |
| Client lint (changed files) | `eslint` on YouTube panel, store, player, registry, Main | Passed, 0 errors |
| YouTube unit tests | `bun test src/__tests__/youtube.test.ts` in `apps/server` | 10 passed, 0 failed |
| Existing focused server tests | `BackupManager.test.ts`, `websocketHandlers.test.ts` | 7 passed, 0 failed |
| Existing client WS dispatch test | `bun test src/websocket/__tests__/dispatch.test.ts` | 2 passed, 0 failed |

## 2. Live two-client WebSocket test

Script: `local/youtube-ws-test.ts` (host + member in a fresh room, real server, real YouTube oEmbed calls).
Result: **27 / 27 checks passed**.

| Feature | Check | Result |
| --- | --- | --- |
| Join | Initial `YOUTUBE_STATE` sent to both clients | Passed |
| Invalid URL | `example.com` link rejected with `YOUTUBE_ERROR`; error sent only to requester | Passed |
| Invalid video id | `watch?v=short` rejected | Passed |
| Single video | Add `watch?v=dQw4w9WgXcQ`; oEmbed title/author added; state broadcast to both | Passed |
| Duplicate | Adding same video via `youtu.be` rejected | Passed |
| URL forms | `youtu.be`, Shorts, YouTube Music links accepted | Passed |
| Unavailable video | 11-character invalid id rejected by oEmbed check before queueing | Passed |
| Playlist (no key) | Playlist URL parsed; clear error asking for server `YOUTUBE_API_KEY` (no key set) | Passed |
| Playlist (real key) | Real public playlist imported through YouTube Data API v3: 100 videos, titles, authors, thumbnails, watch URLs; state broadcast to both clients | Passed (5/5 in `local/youtube-playlist-test.ts`) |
| Playlist edge cases | Size capped at 100; duplicate playlist adds nothing; missing playlist returns a clear error | Passed |
| Host play | Both clients get `YOUTUBE_PLAY` with the same `serverTimeToExecute`; state is playing | Passed |
| Non-host play | Member play is rejected; no broadcast | Passed |
| Host pause | Both clients get `YOUTUBE_PAUSE` with the same execute time and target position | Passed |
| Host seek (paused) | Both clients get `YOUTUBE_SEEK` with target 42.00 s; state position is 42 s | Passed |
| Resume | `YOUTUBE_PLAY` resumes at 42 s + delay | Passed |
| Seek while playing | Target adds the schedule delay (10 s + delay) | Passed |
| Next / Previous | `YOUTUBE_PLAY` scheduled for the correct videos | Passed |
| Member queue edit | Member can reorder the queue and remove a track; state broadcast to both | Passed |
| Player error report | `YT_TRACK_ERROR` marks the current track `unavailable` for the room | Passed |
| Track ended | Advances to the next track and starts playing; stale duplicate end is ignored | Passed |
| End of queue | Ending the last track stops playback (no wrap) | Passed |
| Device reconnect | Closing and reconnecting the member WebSocket with the same device id returns the full queue, current track, playing state, and extrapolated position | Passed |

## 3. Browser UI test (headless Chrome, real time)

Script: `local/chrome-youtube-flow.ts` with a test WebSocket observer.

| Step | Result |
| --- | --- |
| Open room URL; click original "Start System" | Dashboard rendered |
| YouTube panel rendered | Passed; shows panel, Host label, device id, device volume, Add form |
| YouTube IFrame API script loads | Passed; iframe `#yt-player-container` from `youtube.com/embed/` present |
| Submit a YouTube URL in the UI | Passed; loading clears; queue shows "Rick Astley - Never Gonna Give You Up" with author and "added by" |
| Click Play in the UI (browser is Host) | Passed; UI shows "Playing in sync"; server state `isPlaying=true`; `YOUTUBE_PLAY` broadcast with videoId `dQw4w9WgXcQ` |
| Click Pause in the UI | Passed; server state `isPlaying=false` at position 4.42 s |
| Player error overlay after play | Not shown (no error) |
| Browser console errors | None |

Note on the test: the first headless run showed a blank screen because the original "Start System" step waits for an AudioContext resume, which headless Chrome blocks without a real user gesture. Running headless Chrome with `--autoplay-policy=no-user-gesture-required` fixed the test setup. This is a test-environment issue, not an app change.

## 4. Original BeatSync regression checks

- Re-ran `local/ws-test.ts` against the new server: join, two clients, `/active-rooms`, NTP, chat, global volume, permission change all passed.
- Pause without a track in the audio queue is still rejected by design (no S3/R2 configured).
- Original `/health`, `/`, `/active-rooms`, frontend `/` and `/room/<id>` respond HTTP 200.
- Existing client WebSocket dispatch test: `dispatch.test.ts` passes.
- Existing server tests for backup/restore and WebSocket handlers pass.

## 5. Not tested

- Real audible playback from speakers on two physical devices; only one headless browser was used and audio was muted.
- Sync accuracy in milliseconds between two real speakers; the scheduling logic is shared with the original NTP design, but YouTube buffering cannot be measured without real devices.
- Playlist import with real videos and a live `YOUTUBE_API_KEY`: tested on 2026-12-24 with `local/youtube-playlist-test.ts` (5/5 passed). The key was placed in `apps/server/.env` and the backend was restarted. The test used a large public playlist and a missing playlist id.
- A truly embedding-disabled or region-restricted video in the browser player. The client error path was tested by sending `YT_TRACK_ERROR` from a second client, and the server marked the track unavailable.
- Saving and restoring the YouTube queue to R2 (no R2 credentials). The backup schema includes YouTube state and unit test covers backup/restore in memory.
- Mobile viewport visual check.

## 6. How to try it

1. Make sure `bun dev` runs in `beatsync`.
2. Open http://localhost:3000, create a room, click "Start System".
3. In "YouTube Watch Party", paste a YouTube video URL and click Add.
4. Click Play. The first device in the room is the Host.
5. Open the same room on a second device/browser tab. It joins at the current video position.
6. Playlist import works if `YOUTUBE_API_KEY` is set in `apps/server/.env` and the backend is restarted. YouTube Data API v3 must be enabled for that key's project.

## 7. Next development phase

Phase 2 core is complete and tested at the protocol, unit, and single-browser UI level. The next phase can cover:

- Cross-device verification on real hardware (two browsers/devices) and sync measurements.
- Playlist improvements: custom playlist browsing, search, and reordering from YouTube Data API.
- Unified audio + video "now playing" layout and combined transport controls.
- Optional R2 configuration and production deployment steps.
