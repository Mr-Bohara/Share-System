# BeatSync Dependencies

All data below comes from the inspected files: root `package.json`, `apps/client/package.json`, `apps/server/package.json`, `packages/shared/package.json`, `bun.lock`, `README.md`, `CLAUDE.md`.

## 1. Required system tools

| Tool | Version on this PC | Needed for | Status |
| --- | --- | --- | --- |
| Git | 2.55.0.windows.4 | Clone and version control | Installed |
| Bun | 1.5.0 | Package manager, server runtime, test runner | Installed during setup |
| Windows PowerShell | Built in | Running `bun` commands | Installed |

Notes:

- The root `package.json` declares `"packageManager": "bun@1.3.8"`.
  Bun 1.5.0 was installed and worked for install, dev, build tooling and tests. No downgrade was needed.
- Node.js 24.19.0 and npm 11.17.0 exist on this PC, but the project does not need them.
  Bun runs Next.js and the server directly.
- No database is required. The project has no database dependency.
- No Docker, PM2 or Cloudflare account is required for local start.

## 2. Root workspace (`package.json`)

Dev dependencies:

| Package | Version | Role |
| --- | --- | --- |
| `turbo` | 2.9.16 | Runs tasks across workspaces (`bun dev`, `bun build`, `bun test`) |
| `lefthook` | 2.1.9 | Git hooks, installed by `bun install` |
| `prettier` | 3.8.3 | Code formatter |
| `@types/bun` | latest | Bun type definitions |

Peer dependency:

| Package | Version |
| --- | --- |
| `typescript` | ^6.0.0 |

Dependency:

| Package | Version | Role |
| --- | --- | --- |
| `@aws-sdk/s3-request-presigner` | 3.1062.0 | Presigned R2 upload URLs |

## 3. Frontend: `apps/client`

Runtime dependencies (main ones):

| Package | Version | Role |
| --- | --- | --- |
| `next` | 16.2.7 | React framework and dev server |
| `react`, `react-dom` | 19.2.7 | UI runtime |
| `@beatsync/shared` | workspace:* | Shared schemas |
| `tailwindcss` | 4.3.0 (dev) | Styling |
| `@radix-ui/react-*` | 1.x (17 packages) | UI primitives for Shadcn/ui components |
| `lucide-react` | 1.17.0 | Icons |
| `motion` | 12.40.0 | Animations |
| `zustand` | 5.0.14 | Client state stores |
| `zod` | 4.4.3 | Schema validation |
| `@tanstack/react-query` | 5.101.0 | Data fetching state |
| `axios` | 1.17.0 | HTTP client |
| `@dnd-kit/core`, `modifiers`, `sortable`, `utilities` | 6.3.1 / 9.0.0 / 10.0.0 / 3.2.2 | Queue drag and drop |
| `cmdk`, `input-otp`, `react-hook-form`, `sonner`, `next-themes`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tailwindcss-animate` | as in `package.json` | UI helpers |
| `nanoid` | 5.1.11 | ID generation |
| `qrcode` | 1.5.4 | Room QR code |
| `react-icons` | 5.6.0 | Icons |
| `async-mutex` | 0.5.0 | Locking |
| `throttle-debounce` | 5.0.2 | Throttling |
| `posthog-js`, `@vercel/analytics` | 1.380.1 / 1.6.1 | Analytics (optional; PostHog needs a key) |
| `@beatsync/shared` | workspace:* | Shared code |

Dev dependencies:

| Package | Version |
| --- | --- |
| `typescript` | 6 |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.0 |
| `eslint`, `eslint-config-next` | 9.39.4 / 16.2.7 |
| `babel-plugin-react-compiler` | 1.0.0 |
| `@happy-dom/global-registrator` | 20.10.1 |
| `@testing-library/dom`, `@testing-library/react` | 10.4.1 / 16.3.2 |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/qrcode`, `@types/throttle-debounce` | as in `package.json` |

## 4. Backend: `apps/server`

Runtime dependencies:

| Package | Version | Role |
| --- | --- | --- |
| `hono` | 4.12.23 | Listed dependency; the server mostly uses native `Bun.serve` path switching |
| `zod` | 4.4.3 | Message validation |
| `@beatsync/shared` | workspace:* | Shared schemas |
| `@aws-sdk/client-s3` | 3.1062.0 | R2/S3 storage client |
| `dotenv` | 17.4.2 | Loads `apps/server/.env` |
| `nanoid` | 5.1.11 | ID generation |
| `p-limit` | 7.3.0 | Concurrency limit |
| `sanitize-filename` | 1.6.4 | Safe audio file names |

Dev dependencies:

| Package | Version |
| --- | --- |
| `@types/bun` | 1.3.14 |
| `typescript` | 6.0.3 |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-config-prettier` | 9.39.4 / 9.39.4 / 8.60.1 / 10.1.8 |
| `sinon`, `@types/sinon` | 22.0.0 / 21.0.1 |

Runtime itself: Bun (`Bun.serve`), no Node-only server framework.

## 5. Shared package: `packages/shared`

- Runtime dependency: `zod` 4.4.3.
- Dev dependency: `@types/bun` 1.3.14.
- Peer dependency: `typescript` ^6.0.0.
- No build step is needed for development; both apps import its TypeScript files through the workspace link.

## 6. Services and optional config

| Service | Required? | Notes |
| --- | --- | --- |
| Cloudflare R2 or S3-compatible storage | Only for uploads, default tracks, backups, cleanup | Set the five `S3_*` variables in `apps/server/.env`. CORS file: `apps/storage/cors-config.json`. |
| External music provider | No | Set `PROVIDER_URL`; search/stream features stay off without it. |
| PostHog | No | Frontend analytics, off without `NEXT_PUBLIC_POSTHOG_KEY`. |
| Database | No | The project does not use one. |

## 7. Install result

`bun install` in the `beatsync` folder:
- Installed 606 packages.
- Ran `lefthook install` and added the `pre-commit` hook.
- Finished successfully in about 283 seconds.
