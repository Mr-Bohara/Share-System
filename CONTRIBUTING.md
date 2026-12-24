# Contributing to BeatSync Plus

Thanks for helping improve BeatSync Plus.

## Development setup

1. Install [Bun](https://bun.sh) 1.3 or newer.
2. Clone the repository and run `bun install`.
3. Copy `apps/client/.env.example` to `apps/client/.env` and
   `apps/server/.env.example` to `apps/server/.env`.
4. Start both apps with `bun dev`.

Never commit real `.env` files, API keys, tokens, or private configuration.

## Code style

- TypeScript strict mode. Keep types explicit at module boundaries.
- Follow existing Prettier and ESLint settings (`bun run format`, `bun run lint`
  inside an app).
- Keep components small and placed near related files.
- Use Zod schemas in `packages/shared` for new WebSocket or HTTP messages.
- Do not add a database or persistent storage for room data. Temporary in-memory
  sessions are a core design rule.

## Tests

Before a pull request:

```bash
cd apps/server && bun run typecheck && bun test
cd ../client && bun run typecheck && bun test
```

Add tests for new server handlers, validation rules, cleanup logic, or YouTube
parsing. For live server behavior, add cases to
`apps/server/src/__tests__/integration.test.ts`.

Browser QA (optional, needs Chrome and running servers):

```bash
bun scripts/qa/browser-flow.ts
```

## Pull request process

1. Keep one change per pull request when possible.
2. Write a clear commit message that says why the change is needed.
3. Update documentation when you add or change a feature or environment variable.
4. Confirm the production build passes (`bun run build`).
5. Do not force-push shared branches. Do not include secrets or generated files.

## Security issues

Do not open a public issue for a security problem. Follow [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the MIT
License in [LICENSE](LICENSE).
