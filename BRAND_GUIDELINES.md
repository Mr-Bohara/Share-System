# BeatSync Plus Brand Guidelines

## Direction

Modern, premium, minimal, music-oriented, responsive, and consistent. The
interface uses a dark "listening room at night" look: deep ink surfaces, violet
energy, aqua highlights, soft glass cards, and generous spacing. No visual
identity is copied from another product.

## Brand name

Always written **BeatSync Plus**. The wordmark shows "BeatSync" with a small
"Plus" pill in violet.

## Logo

- File: `apps/client/src/components/brand/Logo.tsx` (`BrandMark`, `BrandWordmark`, `BrandLogo`).
- Asset: `apps/client/src/app/icon.svg` and `apps/client/public/icon.svg` (app icon / manifest).
- Shape: a rounded square tile with a violet gradient and four equalizer bars
  in white-to-aqua. A small aqua dot sits above the last bar (the "plus").
- Clear space: at least the height of one bar around the mark.
- Minimum size: 20 px for the mark, 28 px in headers.
- The mark works on the dark background only. Do not stretch or recolor it.

## Color palette

Defined as CSS variables in `apps/client/src/app/globals.css` and exposed to
Tailwind via `@theme inline`.

| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#07070c` | Page background (ink) |
| `--surface` / `--surface-raised` | `#0d0d16` / `#13131f` | Subtle panels |
| `--card` | `#10101b` | Cards, dialogs |
| `--foreground` | `#f5f4fb` | Primary text |
| `--muted-foreground` | `#9a99b3` | Secondary text |
| `--primary` | `#8b5cf6` | Actions, active states (violet) |
| `--primary-200` / `300` / `400` | `#d6ccff` / `#b8a8ff` / `#9b7fff` | Accent text, icons |
| `--brand-aqua` | `#22d3ee` | Sync/device accents, logo dot |
| `--brand-success` | `#34d399` | Synced / online / playing |
| `--brand-warning` | `#fbbf24` | Buffering / warning / host badge |
| `--destructive` | `#f87171` | Errors, end session |
| `--border` / `--input` | `#232236` / `#2a2942` | Hairlines and fields |
| `--ring` | `#8b5cf6` | Focus ring |

The old green `primary-50…950` scale was replaced with a violet scale
(`#f3f0ff` → `#2e1065`) so existing components match the new brand.

Rules:
- Use violet for one primary action per view.
- Use aqua, success, and warning only for status.
- Text contrast meets WCAG AA on the ink surfaces.
- Never place text on the gradient mark or on the hero glow without a solid surface.

## Typography

Loaded in `apps/client/src/app/layout.tsx` through `next/font/google`.

| Role | Font | Variable | Weight |
| --- | --- | --- | --- |
| Body / UI | Inter | `--font-inter` (`font-sans`) | 400–600 |
| Display / headings | Geist Sans | `--font-geist-sans` (`font-display`) | 600–700 |
| Numbers, codes, device IDs | Geist Mono | `--font-geist-mono` (`font-mono`) | 400–600 |

Scale:
- Hero: 36–60 px, tight line height (`leading-[1.05]`), semibold.
- Section title: 24–30 px semibold.
- Card title: 14–16 px semibold.
- Body: 14 px, secondary copy 12–13 px with `leading-relaxed`.
- Eyebrow labels: 11 px uppercase, tracking 0.18em (`brand-eyebrow`).

## Icon system

- Library: `lucide-react` (already in the project).
- Sizes: 16 px inline, 20 px in cards/buttons, 24 px section marks. Stroke is the library default (1.5–2).
- Icon tiles use a 28 px rounded-lg background with a tinted icon (violet, aqua, amber, red).
- Every icon-only button has an `aria-label` and a `title`.

## Spacing, radius, surfaces

- Base spacing grid: 4 px. Cards use 16–20 px padding (`p-4`, `p-5`), gaps 12–16 px.
- Radius: pills for actions (`rounded-full`), 12–16 px for panels (`rounded-xl` / `rounded-2xl`), 8–10 px for list rows.
- Surface classes:
  - `.brand-card`: main glass panel (border white/7%, `#10101b`/85, soft shadow, blur).
  - `.brand-card-subtle`: inner panels on dark background.
  - `.brand-btn-primary` / `.brand-btn-secondary`: pill buttons (44 px tall).
  - `.brand-input`: 44 px rounded input.
  - `.brand-icon-btn`: 36 px round icon button.
  - `.brand-eyebrow`: small uppercase label.
  - `.brand-gradient-text`: white → violet → aqua headline gradient.

## Component design system

| Group | Components |
| --- | --- |
| Brand | `BrandMark`, `BrandWordmark`, `BrandLogo` |
| States | `LoadingState`, `ErrorState`, `EmptyState`, `StatusDot` |
| Primitives | Existing shadcn/ui `Button`, `Dialog`, `Slider`, `Tabs`, `Tooltip`, `DropdownMenu`, `Badge`, `Input`, `ScrollArea` (now themed by the new tokens) |
| Landing | `LandingHeader`, `LandingFooter`, `AuthPageShell`, `LandingPage`, `ActiveRooms` |
| Room | `TopBar` (branded header), `ShareRoomButton`, `SessionEndedOverlay`, `DevicesPanel`, `SettingsPanel` |
| Player / queue | `PlayerStage`, `YouTubeQueuePanel`, original audio `Queue`, `InlineSearch`, `AudioUploaderMinimal`, `Player` (bottom audio bar) |
| Social / studio | `ConnectedUsersList`, `Chat`, `SpatialAudio`, `PlaybackPermissions`, `GlobalVolumeControl`, `LowPassControl`, `NudgeControl`, `MetronomeButton` |

## States

- **Loading:** `LoadingState` (inline spinner + label) and the existing sync
  calibration modal (`SyncProgress`, rebranded "BeatSync Plus calibrating").
  Buttons show a spinner and a text change ("Creating room...", "Adding...").
- **Error:** `ErrorState` card, inline form errors with `aria-invalid` and
  `role="alert"`, toast for server/rate-limit errors, full error page
  (`app/error.tsx`), 404 page (`app/not-found.tsx`), invalid room page.
- **Empty:** `EmptyState` for queues and lists (for example "No videos in the
  shared queue"), branded empty state for active rooms, no fake controls.

## Motion

Motion is light and short: fade/slide page entry (`animate-fade-up`, 450 ms),
150–250 ms color/transform transitions, slow pulse on live status dots. All
animation is disabled for `prefers-reduced-motion: reduce` in `globals.css`.
No parallax, no long loops, no layout-shifting animations.

## Accessibility

- Semantic landmarks: `header`, `main`, `aside`, `section` with headings, `footer`.
- All icon buttons have labels; sliders have `aria-label`; statuses use `role="status"` / `role="alert"`.
- Visible focus ring via `:focus-visible` (`--ring`).
- Minimum touch target ~36 px (pills 44 px). Contrast meets AA on dark surfaces.
- The mobile tab bar keeps text labels beside icons.
- Dialogs use Radix with title and description; Escape closes them.
