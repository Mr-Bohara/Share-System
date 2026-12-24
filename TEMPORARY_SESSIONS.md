# Temporary Session Architecture

BeatSync Plus keeps every room in server memory. It uses no database and does not
store music files, uploaded audio, YouTube links, playlists, room history, or
playback history after a session ends.

## What exists while a room is active

A room lives in `apps/server/src/managers/RoomManager.ts` and is held by the
singleton `GlobalManager` (`apps/server/src/managers/GlobalManager.ts`).

| Data | Where it lives | Removed when |
| --- | --- | --- |
| Room ID / room code (6 digits) | `GlobalManager.rooms` map key | Host ends, empty grace, idle sweep, shutdown |
| Connected members and device IDs | `RoomManager.clientData` + `wsConnections` | On disconnect after `MEMBER_RECONNECT_GRACE_MS`; whole room on cleanup |
| Device info (RTT, nudge, compensation, location if sent) | `ClientDataType` in memory | Same as above |
| YouTube video IDs, temporary queue, current track, playback state, position | `YouTubeManager` inside `RoomManager` | Room removal |
| Playback permissions, global volume, low-pass, metronome | `RoomManager` fields | Room removal |
| Chat messages for the session | `ChatManager` inside `RoomManager` | Room removal |
| Audio sources in the queue | `RoomManager.audioSources` | Room removal |
| Rate limit counters | `apps/server/src/utils/rateLimit.ts` map | Window expiry or client disconnect |

Reloading the page does not erase the room. The room stays in memory while at
least one member is connected, or during the empty grace period so a dropped
member can reconnect.

## Session lifecycle

### 1. Create and join

Creating a room only navigates to `/room/<6-digit code>`. The room is created
in memory when the first WebSocket connects (`handleOpen` → `globalManager.getOrCreateRoom`).
The first member becomes the host (admin). Other members connect with the same
room code and a stable device ID stored in the browser.

### 2. Host ends the session

- Request: `{ "type": "END_SESSION" }` (host only, checked by `requireRoomAdmin`).
- Server: `GlobalManager.endRoom(roomId, "host", server, message)`:
  1. Broadcasts `ROOM_ENDED` with `reason: "host"` to all room members.
  2. Deletes the room from the in-memory map.
  3. Closes every WebSocket in the room.
  4. Stops timers (heartbeat, spatial audio, cleanup timer, pending play timeout).
  5. Runs `room.cleanup()` (deletes `room-<roomId>` objects from R2/S3 if storage is configured).
- Client: shows the session-ended overlay and stops WebSocket reconnection.

### 3. Member disconnect and reconnect grace

- A closed WebSocket removes only that member's live connection. The room stays
  active for other members.
- Member data stays in memory for `MEMBER_RECONNECT_GRACE_MS` so the same device
  (same `clientId`) can reconnect. After the grace period, maintenance removes
  stale member data.
- If the last member disconnects, the room is kept for `ROOM_EMPTY_GRACE_MS`.
  Reconnecting with the same device ID cancels the cleanup. Otherwise the room
  is removed and cleaned up.
- Host status: if the host leaves while others remain, the most recently active
  member is promoted, so the room always has a host.

### 4. Empty room cleanup

`GlobalManager.scheduleRoomCleanup(roomId)` starts a timer using the configured
`ROOM_EMPTY_GRACE_MS`. When it fires, the room is deleted only if it still has
no active connections.

### 5. Idle room cleanup

`GlobalManager.startIdleSweep()` runs every `IDLE_SWEEP_INTERVAL_MS`. Each run:

- prunes disconnected member data past the reconnect grace;
- removes rooms with no active connections whose last activity is older than
  `ROOM_IDLE_TIMEOUT_MS`.

Active rooms (at least one open socket) are never deleted by the idle sweep.
`RoomManager.touch()` updates the last activity time on joins, messages, queue
changes, and chat.

### 6. Server shutdown

On `SIGINT` or `SIGTERM`:

1. `globalManager.shutdown(server)` broadcasts `ROOM_ENDED` with
   `reason: "shutdown"` to every room.
2. All room WebSockets close with code `1001` ("Server shutting down").
3. Every room timer is cleared and the in-memory map is emptied.
4. `server.stop(true)` stops the HTTP server and closes open connections.
5. Nothing is written to disk or R2 on shutdown.

The client shows "The server is restarting" and stops reconnecting. After the
server starts again, all previous rooms are gone.

### Why sessions disappear on restart

Rooms exist only in the Node/Bun process memory (RAM). A restart, crash, or
redeploy clears RAM, so all room codes, queues, and playback state are lost.
This is intended: it guarantees no room history is kept. There is no database
and no persistent backup by default.

## Configuration

All values are optional. Put them in `apps/server/.env` and restart the backend.
Invalid or too-small values fall back to the defaults.

| Variable | Default | Minimum | Meaning |
| --- | --- | --- | --- |
| `ROOM_EMPTY_GRACE_MS` | `60000` | `1000` | Keep an empty room this long for reconnects |
| `ROOM_IDLE_TIMEOUT_MS` | `1800000` (30 min) | `5000` | Remove an inactive room after this time |
| `IDLE_SWEEP_INTERVAL_MS` | `60000` | `1000` | How often maintenance runs |
| `MEMBER_RECONNECT_GRACE_MS` | `120000` | `1000` | Keep disconnected member data this long |
| `RATE_LIMIT_WS_PER_MIN` | `60` | `1` | New WebSocket connections (and room joins) per IP per minute |
| `RATE_LIMIT_MESSAGES_PER_10S` | `300` | `1` | Non-NTP messages per device per 10 seconds |
| `RATE_LIMIT_SENSITIVE_PER_MIN` | `30` | `1` | Sensitive actions per device per minute |
| `ENABLE_PERSISTENT_BACKUP` | off | – | Set to `1` only to re-enable the original R2 state backup/restore |
| `PORT` | `8080` | – | HTTP/WebSocket server port |

Sensitive actions are: `END_SESSION`, `SET_ADMIN`, `SET_PLAYBACK_CONTROLS`,
`YT_ADD_VIDEO`, `YT_ADD_PLAYLIST`.

Example for a short-lived room setup:

```env
ROOM_EMPTY_GRACE_MS=30000
ROOM_IDLE_TIMEOUT_MS=900000
MEMBER_RECONNECT_GRACE_MS=60000
RATE_LIMIT_WS_PER_MIN=40
```

## Privacy and security

- **No permanent storage.** Periodic R2 backup/restore is off unless
  `ENABLE_PERSISTENT_BACKUP=1`. When R2/S3 is configured, room uploads are
  deleted by `room.cleanup()` on host end, cleanup, or deletion. Existing
  upload stamps are also deleted by room cleanup.
- **No accounts, no personal profile.** A display name and a random device ID
  are the only identity data. Location is optional and comes from the client's
  existing geolocation feature.
- **Room code validation.** The WebSocket upgrade accepts only a 6-digit room
  code, a 1–24 character display name, and a 64-character safe device ID.
  Invalid values are rejected before the upgrade. Room codes are random
  6-digit numbers and new connections are rate-limited per IP.
- **Validated WebSocket events.** Every event passes a Zod schema
  (`WSRequestSchema`). This includes the NTP fast path, which uses
  `NTPRequestPacketSchema`. Invalid events return a unicast `ERROR` and are
  ignored.
- **Host-only operations.** Playback control, admin changes, permission
  changes, and ending the session require the host (or `EVERYONE` permission
  where designed). Unauthorized requests throw before any state change.
- **Rate limits.** Room joins/creation are limited by IP; messages and
  sensitive actions are limited per device. All counters are in memory.
- **YouTube URL validation.** Every YouTube link is parsed by
  `parseYouTubeUrl` from `@beatsync/shared` before any network call. Only
  valid video IDs or playlist IDs are accepted.
- **Secrets stay on the server.** `YOUTUBE_API_KEY`, S3 keys, and admin
  secrets are read from `apps/server/.env` and never sent to clients.
- **Minimal logging.** WebSocket message logs now record only the room, user,
  and event type. Chat text, YouTube URLs, and queue contents are not logged.

## Protocol additions (BeatSync Plus)

| Direction | Message | Notes |
| --- | --- | --- |
| Client → Server | `END_SESSION` | Host ends the room |
| Server → Client | `ROOM_ENDED` `{ reason: "host" \| "empty" \| "idle" \| "shutdown", message? }` | Broadcast before sockets close |
| Server → Client (unicast) | `ERROR` `{ message }` | Invalid message, rate limit, permission errors |

These are defined in `packages/shared/types/WSRequest.ts`,
`packages/shared/types/WSBroadcast.ts`, and `packages/shared/types/WSUnicast.ts`.

## Tests

- `apps/server/src/__tests__/sessionLifecycle.test.ts` (7 tests): host end,
  host-only check, empty grace + reconnect cancel, idle sweep keeps active
  rooms, reconnect grace prune, shutdown cleanup, rate limiter window.
- `local/session-ws-test.ts` (11 live checks against a server started with
  short timers): upgrade validation, non-host rejected, host `ROOM_ENDED` to
  all members, sockets closed, room removed, grace survival, reconnect, empty
  cleanup, rate limit, invalid event rejection.
