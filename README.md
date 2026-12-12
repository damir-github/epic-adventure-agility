# Epic Adventure Agility

Mobile app (iOS and Android) with exercise-based dog-agility courses, plus an admin web app that
manages content, videos and per-user course access.

- Functional specification: [docs/functional-specification.md](docs/functional-specification.md)
- Technical specification: [docs/technical-specification.md](docs/technical-specification.md)
- Implementation plan: [docs/implementation-plan.md](docs/implementation-plan.md)
- Mockups: [mobile app](docs/mockups/mobile-app.html), [admin web app](docs/mockups/admin-web-app.html)

## Getting started

1. Install [Node.js 24 LTS](https://nodejs.org/).
2. Install pnpm 10: `corepack enable` (needs an administrator shell on Windows) or `npm install -g pnpm@10`.
3. From the repository root:

   ```
   pnpm install
   pnpm lint
   pnpm typecheck
   pnpm test
   ```

The repository is a pnpm monorepo: apps live in `apps/`, shared packages in `packages/`, local
infrastructure in `infra/`. See `CLAUDE.md` for the full layout and commands.
