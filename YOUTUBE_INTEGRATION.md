# BeatSync Plus: YouTube Integration Module

This document describes the modules added in Phase 2 to turn BeatSync into BeatSync Plus: a synchronized YouTube video and music listening platform.

All original features are kept: rooms, NTP time sync, Web Audio player, spatial audio, chat, queue, volume, permissions, and the original WebSocket protocol. YouTube has its own queue and playback state next to the audio system, so both systems can work in the same room.

No database was added. No YouTube media is downloaded or extracted. Videos play only through the official YouTube IFrame Player API embed.

## 1. Files added and changed

### Shared (`packages/shared`)

| File | Purpose |
| --- | --- |
| `types/youtube.ts` | `YouTubeTrackSchema` and `YouTubePlaybackStateSchema` |
| `youtube.ts` | URL validation and id extraction: `parseYouTubeUrl`, `isValidYouTubeVideoId`, `isValidYouTubePlaylistId`, URL helpers |
| `types/WSRequest.ts` | New client actions: `YT_ADD_VIDEO`, `YT_ADD_PLAYLIST`, `YT_REMOVE_TRACK`, `YT_REORDER_QUEUE`, `YT_PLAY`, `YT_PAUSE`, `YT_SEEK`, `YT_NEXT`, `YT_PREV`, `YT_TRACK_ENDED`, `YT_TRACK_ERROR` |
| `types/WSBroadcast.ts` | New room event `YOUTUBE_STATE`; new scheduled actions `YOUTUBE_PLAY`, `YOUTUBE_PAUSE`, `YOUTUBE_SEEK`; server action `YOUTUBE_ERROR` |
| `types/WSUnicast.ts` | Unicast `YOUTUBE_ERROR` message |
| `index.ts`, `types/index.ts` | Export the new files |

### Server (`apps/server`)

| File | Purpose |
| --- | --- |
| `src/managers/YouTubeManager.ts` | Per-room YouTube queue and server-authoritative playback state (one instance per `RoomManager`) |
| `src/youtube/metadata.ts` | Video details via YouTube oEmbed (no key); playlist expansion via YouTube Data API v3 (`YOUTUBE_API_KEY`) |
| `src/youtube/addPlaylist.ts` | Shared playlist import helper that reports errors as `YOUTUBE_ERROR` |
| `src/websocket/handlers/handleYt*.ts` | One handler file for each new client action (same pattern as the original handlers) |
| `src/websocket/registry.ts` | Register the new handlers |
| `src/managers/RoomManager.ts` | Owns the `YouTubeManager`; exposes it; adds optional `youtube` state to backups |
| `src/managers/BackupManager.ts` | Restores saved YouTube state when present |
| `src/routes/websocketHandlers.ts` | Sends the current `YOUTUBE_STATE` on join and on every reconnect |
| `src/__tests__/youtube.test.ts` | Unit tests for URL parsing and the YouTube manager |

### Client (`apps/client`)

| File | Purpose |
| --- | --- |
| `src/lib/youtube/player.ts` | Loads the IFrame API once and wraps player commands and events (`YouTubePlayerController`, `youtubePlayer`) |
| `src/store/youtube.ts` | Zustand store for the queue, player state, device volume, scheduled sync, and error handling |
| `src/components/youtube/YouTubePanel.tsx` | UI: embedded player, loading/buffering/autoplay/error overlays, transport controls, seek bar, per-device volume, add-link form, shared queue |
| `src/components/dashboard/Main.tsx` | Renders `YouTubePanel` above the original music search and queue |

## 2. URL support and validation

`parseYouTubeUrl` accepts:

- `https://www.youtube.com/watch?v=<id>`
- `https://youtu.be/<id>`
- `https://www.youtube.com/shorts/<id>`
- `https://music.youtube.com/watch?v=<id>`
- `https://www.youtube.com/embed/<id>` and `/live/<id>`
- `https://www.youtube.com/playlist?list=<playlistId>`
- Watch links with `&list=...` (the video is added; its playlist id is also extracted)
- Links without `https://` (for example `youtube.com/watch?v=...`)

Rejected with a clear message:

- Non-YouTube hosts (for example `example.com` or `evil-youtube.com`)
- Non-http(s) schemes such as `javascript:`
- Missing or malformed video ids (video ids must be 11 characters)
- Playlist links without a valid `list` id
- Channel pages

Server checks are authoritative. The client runs the same parser only for quick feedback.

## 3. Metadata and playlists

- Single video: server calls YouTube's public oEmbed endpoint (`https://www.youtube.com/oembed`). This needs no API key. It returns title, author, and thumbnail. A failed lookup (HTTP 400/401/403/404) usually means the video is private, removed, age-restricted, or not embeddable; the server rejects it before it enters the queue.
- Playlist: server calls YouTube Data API v3 (`playlistItems.list`) with `YOUTUBE_API_KEY` from `apps/server/.env`. The key stays on the server and is never sent to clients. The server reads up to 100 items (50 per page), skips private/deleted entries, and removes duplicates.
- Without `YOUTUBE_API_KEY`, playlist requests return a clear `YOUTUBE_ERROR` that tells the user to set the key on the server.
- Duplicate videos (same video id already in the queue) are skipped; adding one video that is already queued returns an error.

Environment variable (server only):

```env
YOUTUBE_API_KEY=
```

Add a key only if you want playlist import. Nothing else needs it.

## 4. Shared playback and synchronization

`YouTubeManager` is the single source of truth for one room. State kept on the server:

- `queue`: list of `YouTubeTrack` (`trackId`, `videoId`, `title`, `author`, `thumbnailUrl`, `sourceUrl`, `addedBy`, `unavailable`)
- `currentTrackId`
- `isPlaying`
- `positionSeconds` at `stateTime` (server clock)

Snapshot broadcast (`YOUTUBE_STATE`): queue, current track, `isPlaying`, position extrapolated to the current server time, and `serverTime`.

Playback commands update server state at once, then send a time-scheduled action using the existing scheduling helper `room.getScheduledExecutionTime()` (the same dynamic delay based on the slowest client RTT that the audio player uses, minimum 400 ms):

| Command | Scheduled action | Position sent to clients |
| --- | --- | --- |
| Play / resume / select track | `YOUTUBE_PLAY` | Position at `serverTimeToExecute` (current position + delay) |
| Pause | `YOUTUBE_PAUSE` | Current position + delay while playing |
| Seek | `YOUTUBE_SEEK` | Requested position (+ delay while playing) |
| Next / Previous | `YOUTUBE_PLAY` | New track from 0 (+ delay) |
| Track ended | `YOUTUBE_PLAY` for the next track, or stop at the end of the queue | New track from 0 (+ delay) |

Client sync behavior (`src/store/youtube.ts`):

1. Uses the existing NTP clock offset (`offsetEstimate`) to convert `serverTimeToExecute` to local wait time.
2. Waits until that time, then cues/loads the video and seeks to the target position before playing.
3. If the browser blocks unmuted autoplay, the panel shows a "Click to start video" overlay. The click resumes playback at the correct expected position. This handles guests who join a room where a video is already playing.
4. Shows a "Buffering..." overlay while the player reports buffering. When playback starts, if the player drifts more than 1.5 s from the expected server position, it seeks back.
5. On join or reconnect, the server sends `YOUTUBE_STATE`; the client loads the current track and joins at the expected position.
6. When a video ends, the client sends `YT_TRACK_ENDED`. The server advances once and ignores duplicate or stale end reports from other members.
7. Player error codes 2, 5, 100, 101 and 150 show a clear message in the player area. Code 100/101/150 marks the track as unavailable in the shared queue so all members see it.

## 5. Permissions (Host and members)

The existing room admin (`isAdmin`) is the room Host. The first client in a room becomes Host; a Host can promote or demote others in the member list. Existing room permission setting (`ADMIN_ONLY` / `EVERYONE`) is reused.

| Action | Host | Ordinary member |
| --- | --- | --- |
| Add YouTube video or playlist | Yes | Yes |
| View shared queue | Yes | Yes |
| Reorder queue | Yes | Yes |
| Remove a track | Yes | Yes |
| Play, pause, seek, next, previous, play a chosen track | Yes | Only when room permissions are set to `EVERYONE` |
| Change own device volume | Yes | Yes |

The panel shows the Host name, the current permission mode ("You are the host..." / "Everyone can control playback"), and disables transport buttons for members without permission. The server enforces the same rules with `requireCanMutate` (playback controls) and `requireRoom` (queue edits).

## 6. Room and device management

- Rooms, 6-digit codes, joining, and creating are unchanged.
- Member list, host badge, host promote/demote, disconnect handling, liveness ping, and room cleanup are unchanged.
- Device identification: existing persistent `clientId` in localStorage (`beatsync-client-id`). The panel shows the short device id.
- Device connection status: existing WebSocket reconnect with exponential backoff and the sync-progress screen.
- Playback sync after reconnecting: on every WebSocket open the server sends `YOUTUBE_STATE`; the client rejoins at the current server position.
- Device-specific volume: the YouTube volume slider is stored per device in localStorage (`beatsync-youtube-device-volume`) and is never broadcast. This is separate from the shared BeatSync global volume.
- When the current YouTube track is removed, playback stops and the next track becomes current. Removing the last track clears the player.

## 7. Existing features kept

- Original audio queue, upload flow (R2/S3), and default tracks are unchanged.
- NTP time sync, scheduled audio play/pause, spatial audio, metronome, low-pass filter, chat, shuffle and original keyboard shortcuts are unchanged.
- Demo mode still works for local audio playback.
- `YOUTUBE_STATE` is also included in room backups (optional field) so R2 backups do not break and save the YouTube queue when R2 is configured.

## 8. Known limits

- YouTube IFrame playback cannot be as exact as Web Audio buffers. Sync uses the same server scheduled time and seeks on drift; expect small differences (tens to a few hundred milliseconds) caused by YouTube buffering.
- Some videos cannot be embedded. The owner can block embedding (player error 101/150); those tracks are marked unavailable and can be skipped.
- Playlist import needs `YOUTUBE_API_KEY` with YouTube Data API v3 enabled.
- YouTube player requires internet access on each device.
- The embedded player hides YouTube's own controls; all control is through the room UI.

## 9. Test scripts (local, git-ignored)

- `local/youtube-ws-test.ts`: live server WebSocket test with two clients (27 checks)
- `local/chrome-youtube-flow.ts`: real headless Chrome UI flow (add link, play, pause)
- `apps/server/src/__tests__/youtube.test.ts`: unit tests (10 tests)
