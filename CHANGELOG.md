# Changelog

All notable changes to BeatSync Plus are listed here.

## [1.0.0] - 2026-12-25

### Added

- BeatSync Plus brand: ink/violet/aqua palette, equalizer logo, Inter/Geist
  typography, shared brand components, and loading/error/empty states.
- New landing page, Create Room and Join Room pages, branded invalid-room page,
  error page, 404 page, loading page, app icon, and manifest.
- Redesigned responsive listening room:
  - Desktop: members, audio queue, large YouTube player, shared queue, devices,
    chat, spatial studio, settings, and bottom audio player.
  - Mobile/tablet: Listen, Audio, People, and Chat tabs.
- Header with room code, share dialog (code, QR, link, copy, device share), sync
  status, online count, and host badge.
- YouTube watch party: shared video queue, links for watch/youtu.be/Shorts/Music/
  embed/live, playlist import up to 100 items, synchronized play/pause/seek/next/
  previous, and restricted-video handling.
- Temporary session management:
  - Host end session request and broadcast overlay.
  - Empty room grace, member reconnect grace, idle room sweep.
  - Full shutdown cleanup with no persistence.
  - Configurable timeouts and in-memory rate limits.
- Security hardening: WebSocket upgrade validation, schema validation for all
  events, host-only checks, IP/message/sensitive-action rate limits, optional
  trusted proxy handling, configurable CORS origin, minimal logging.
- Tests: session lifecycle unit tests, YouTube parser/manager tests, live
  server/WebSocket integration tests, and versioned headless Chrome QA script.
- Documentation: complete README, brand guidelines, UI components, temporary
  sessions, YouTube integration, security policy, deployment guide, changelog,
  contributing guide, and safe env examples.
- VPS deployment files: systemd services, Nginx and Caddy examples, production
  env examples, and a health check script.

### Changed

- Upgraded Next.js to 16.5.3 for security fixes.
- Updated axios, ws, zod, hono, nanoid, postcss, source-map-js, and other
  dependencies with safe fixes from `bun audit fix`.
- Analytics is opt-in via `NEXT_PUBLIC_ENABLE_ANALYTICS=1` and is off by default.
- Server listens on `HOST` (default `0.0.0.0`) and supports `TRUST_PROXY`.
- Server responds with `204` to CORS preflight requests.
- Root package metadata updated to `beatsync-plus` 1.0.0 (MIT).

### Removed

- Unused duplicate UI components: `Join.tsx`, `dashboard/Main.tsx`,
  `youtube/YouTubePanel.tsx`.
- `vercel.json` serverless config (rooms need persistent WebSockets).

## [Earlier development phases]

- Phase 1: installed BeatSync, configured local environment, documented setup and
  original architecture.
- Phase 2: added YouTube video and playlist support, shared playback, and tests.
- Phase 3: added branding, responsive UI redesign, temporary sessions, cleanup,
  privacy hardening, QA, and documentation.
