# BeatSync Plus UI Architecture & Components

All original audio functionality is preserved: the audio queue, search, upload,
WebAudio synchronized playback, nudge/metronome, low-pass filter, spatial
audio studio, playback permissions, chat, geolocation flags, QR share, and the
bottom audio player remain wired to the same stores and WebSocket handlers.

## Pages and routes

| Route | Page | Component | Notes |
| --- | --- | --- | --- |
| `/` | Home / Landing | `components/landing/LandingPage.tsx` | Hero, feature grid, steps, live rooms, privacy note, CTA to `/create` and `/join`. Demo mode still opens the room directly. |
| `/create` | Create Room | `app/create/page.tsx` | Display name with regenerate, validation, "Create room" generates a 6-digit code and opens `/room/<code>`. |
| `/join` | Join Room | `app/join/page.tsx` | Display name + numeric 6-digit room code. Auto-joins at 6 digits or with the button. Inline validation. |
| `/room/[roomId]` | Listening Room | `app/room/[roomId]/page.tsx` + `NewSyncer` + `Dashboard` | Invalid codes show a branded "invalid room" page instead of a bare message. |
| `/anything-else` | Not Found | `app/not-found.tsx` | Branded 404 with Home and Join actions. |
| Runtime error | Error boundary | `app/error.tsx` | Branded error with "Try again" and "Go home". |
| Loading | Route loading | `app/loading.tsx` | Branded full-page loader. |

Room creation is implicit: the room lives in server memory from the first
WebSocket connection. Creating a room only picks the code and navigates.

## Listening Room layout

`Dashboard.tsx` is the shell. The original sync gate still runs first
(`SyncProgress`), then the room appears.

### Header (`components/room/TopBar.tsx`)

- Brand logo link to home.
- Room code chip with monospace digits.
- `ShareRoomButton` (`components/room/TopBar.tsx`): dialog with large code,
  copy-code button, QR code, copy-link button, and native device share when
  `navigator.share` exists.
- Sync status pill: "In sync" / "Syncing" / "Ended" with a status dot and RTT in ms.
- Online member count.
- Host badge when the current user is host.

### Desktop (≥ 1024 px)

Three-column grid in a fixed-height app shell with the audio player bar at the bottom:

1. **Left sidebar** (`dashboard/Left.tsx`)
   - `ConnectedUsersList`: "Members" list, avatar/flag, You/Host labels, admin
     promote/remove menu for the host.
   - Audio queue: original `InlineSearch` (music search), `Queue` (drag to
     reorder), `AudioUploaderMinimal` (upload control). When R2/S3 is not
     configured these original features show their normal existing behavior.
2. **Center**
   - `PlayerStage` (`components/youtube/PlayerStage.tsx`): large embedded
     YouTube player, overlays for empty/loading/error/autoplay/buffering/unavailable,
     now-playing title/author, sync status text, previous/play-pause/next,
     seek slider, time labels, and per-device video volume.
   - `YouTubeQueuePanel` (`components/youtube/QueuePanel.tsx`): add form
     (videos, Shorts, Music links, playlists), notice/error line, shared queue
     list with thumbnail, index, title, author, "added by", play/move/remove.
3. **Right sidebar**
   - `DevicesPanel` (`components/room/DevicesPanel.tsx`): this-device card
     (device ID, host/member, round trip, clock offset, probe count, video
     volume), connected devices list with RTT and host badges, sync pill.
   - `Right` (`dashboard/Right.tsx`): tabs for **Chat**, **Studio** (spatial
     audio controls and listening grid), and **Settings** (`SettingsPanel`:
     playback permissions, room global volume, low-pass filter, timing
     nudge/metronome, host end-session with confirm dialog, temporary-session
     note, leave room).
4. **Bottom** (`dashboard/Bottom.tsx` + `room/Player.tsx`): original audio
   player bar with nudge and global volume controls.

### Mobile / tablet (< 1024 px)

The header stays compact (logo mark, room code, Share icon, sync pill, online
count). Content switches to four tabs:

| Tab | Content |
| --- | --- |
| Listen | Large `PlayerStage` + `YouTubeQueuePanel` |
| Audio | Original audio queue (search, queue, upload) + `DevicesPanel` |
| People | Room members, devices, host settings and end-session control |
| Chat | Chat + Studio (spatial audio) |

The bottom audio player bar stays available. Tabs keep labels and icons.

## Session states in the UI

- **Host ends session:** `SettingsPanel` → confirm dialog → sends `END_SESSION`
  → all clients receive `ROOM_ENDED` and show `SessionEndedOverlay` ("The host
  ended this session"). WebSocket reconnection stops.
- **Server restart:** `ROOM_ENDED` with `reason: "shutdown"` shows "The server
  is restarting" and explains that room data was in memory.
- **Empty/idle cleanup:** `ROOM_ENDED` with `reason: "empty" | "idle"` shows
  "This room was closed".
- **Reconnect:** existing reconnection + NTP sync flow remains in
  `WebSocketManager`; sessions stay alive for the configured grace period.

## Brand and reused components

New shared pieces: `components/brand/Logo.tsx` (`BrandMark`, `BrandWordmark`,
`BrandLogo`) and `components/brand/States.tsx` (`LoadingState`, `ErrorState`,
`EmptyState`, `StatusDot`).

Updated views:
- `app/layout.tsx` (metadata, viewport, title template), `app/manifest.ts`,
  `app/icon.svg`, `app/globals.css` (brand tokens and utilities),
  `app/room/[roomId]/page.tsx`, `components/NewSyncer.tsx`,
  `components/dashboard/Dashboard.tsx`, `Left.tsx`, `Right.tsx`, `Bottom.tsx`,
  `ConnectedUsersList.tsx`, `components/ui/SyncProgress.tsx` (text and card
  styling), `components/ActiveRooms.tsx` (empty state, card rows).
- New files: `components/landing/LandingChrome.tsx`,
  `components/landing/LandingPage.tsx`, `components/room/TopBar.tsx` (rewritten),
  `components/room/DevicesPanel.tsx`, `components/room/SettingsPanel.tsx`,
  `components/room/SessionEndedOverlay.tsx`, `components/youtube/PlayerStage.tsx`,
  `components/youtube/QueuePanel.tsx`.

Reused without logic changes: `Player.tsx`, `Queue.tsx`, `InlineSearch.tsx`,
`AudioUploaderMinimal.tsx`, `Chat.tsx`, `SpatialAudio.tsx`,
`PlaybackPermissions.tsx`, `GlobalVolumeControl.tsx`, `LowPassControl.tsx`,
`NudgeControl.tsx`, `Metronome.tsx`, `ConnectedUserItem.tsx`, shadcn/ui
primitives. The old `Join.tsx` and `youtube/YouTubePanel.tsx` files are kept
for reference but no longer rendered; `Landing` and `PlayerStage` +
`YouTubeQueuePanel` replace them.

Client protocol wiring:
- `websocket/registry.ts`: added `ROOM_ENDED` (sets session-ended state) and
  `ERROR` (toast) handlers.
- `store/global.tsx`: added `sessionEnded`, `sessionEndedReason`,
  `sessionEndedMessage`, and `setSessionEnded`.
- `room/WebSocketManager.tsx`: skips automatic reconnect after a session end.
- `websocket/types.ts` + `websocket/dispatch.ts`: support the `ERROR` message
  and ignore unknown response types safely.

## Interaction rules

- No decorative buttons: every button either sends a real WebSocket request,
  opens a working dialog, navigates, or changes a real local setting.
- Host-only controls are hidden or disabled with clear text ("Only the host
  controls playback", "Only the host can end the session..."). Non-host
  actions are rejected again on the server.
- Queue editing (add, reorder, remove) is open to all members, as in Phase 2.
- Feedback: spinners for pending actions, inline form errors, toasts for
  server/rate-limit errors, empty states for empty queues, and error overlays
  for unavailable videos or blocked autoplay.

## Responsive and accessibility notes

- Breakpoint `lg` (1024 px) switches desktop columns ↔ mobile tabs.
- Inputs are 44 px tall on mobile, code field uses monospace 24 px digits.
- No horizontal overflow at 390 px, 768 px, and 1440 px (tested).
- Safe-area padding is kept on the bottom bar for iOS.
- Headings are ordered per page; sections use `aria-labelledby`; dialogs set
  titles/descriptions; status regions use `role="status"` / `role="alert"`.
- Motion respects `prefers-reduced-motion`.

## Browser QA script

`local/chrome-phase3-flow.ts` drives real headless Chrome through the landing,
create, join, room, queue, playback, share, host end, error pages, and all three
viewports. Screenshots are written to `local/screens/`.
