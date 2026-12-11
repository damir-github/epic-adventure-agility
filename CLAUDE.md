# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**Epic Adventure Agility** — early implementation (milestone M0). The stack (see `docs/technical-specification.md`):
native iOS (Swift/SwiftUI) and Android (Kotlin/Compose) apps; Node.js/TypeScript API and worker (NestJS, PostgreSQL,
Redis/BullMQ, ffmpeg); React + Vite admin web app; pnpm monorepo (see **Layout** below). Hosting is still open.
Keep the Commands and Layout sections current as workspaces are added.

A mobile app with exercise-based dog-agility courses, plus an admin web app that manages content,
videos and per-user course access. Separate from (not synced with) the Thinkific web school
https://epic-adventure.thinkific.com/.
Product docs live in `docs/`; the functional specification is `docs/functional-specification.md`,
the technical specification is `docs/technical-specification.md`, the build order (milestones and
branches) is `docs/implementation-plan.md`, and the UI reference is the mockups
`docs/mockups/mobile-app.html` and `docs/mockups/admin-web-app.html` (open in a browser). Build screens and
pages as the mockups show; if one must differ, update the mockup in the same PR.

- Remote: https://github.com/damir-github/epic-adventure-agility
- Development branch: `mvp` (feature branches start here)
- Stable branch: `main`

## Commands

Requires Node.js 24 LTS (`.node-version`) and pnpm 10 (pinned in `packageManager`). Run from the repository root:

- Install: `pnpm install`
- Lint: `pnpm lint` (ESLint in every workspace)
- Type-check: `pnpm typecheck`
- Test: `pnpm test` (API integration tests need the local stack running and migrations applied)
- Format: `pnpm format` / `pnpm format:check` (Prettier; `docs/` is excluded)
- API contract: `pnpm contract:generate` (regenerate `packages/api-contract/openapi.json` and the TS client after
  any API change; commit the result) / `pnpm contract:check` (fails if the committed contract is stale)
- Local services (PostgreSQL, Redis, RustFS, Mailpit; needs Docker Desktop): `pnpm stack:up` / `stack:down` / `stack:logs` / `stack:reset` — see `infra/README.md`
- Android (`apps/android`, Gradle wrapper, JDK 21 from Android Studio's `jbr`; see `apps/android/README.md`):
  `.\gradlew lint test assembleDebug` (what CI runs), `.\gradlew installDebug`. The API client is generated from
  `packages/api-contract/openapi.json` on every build.
- CI: `.github/workflows/ci.yml` runs on every PR into `mvp`/`main` — TypeScript (all of the above plus migrations,
  integration tests against service containers, contract check, admin build, Playwright), Android and iOS
  (macOS, only when `apps/ios` changes; M0-06 on). Keep it green; reproduce a failure locally with the same commands.
- One workspace only: `pnpm --filter @eaa/<name> <script>`
- API (`@eaa/api`, see `apps/api/README.md`): `db:migrate`, `dev` (API on :3000), `dev:worker`, `build`,
  `queue:ping` (after build), `openapi` (writes the contract only), `test:unit` (no services needed). Local config comes from the root `.env`
  (copy `.env.example`).
- Admin (`@eaa/admin`, see `apps/admin/README.md`): `dev` (on :5173, proxies `/v1` to the API on :3000), `build`,
  `test` (Vitest unit tests), `test:e2e` (Playwright smoke tests; run `e2e:install` once to get Chromium).

## Layout

| Path                    | Contents                                                                                          | Added in |
| ----------------------- | ------------------------------------------------------------------------------------------------- | -------- |
| `apps/api`              | NestJS API and BullMQ worker                                                                      | M0-03    |
| `apps/admin`            | React + Vite admin web app and `/account/*` pages                                                 | M0-05    |
| `apps/ios`              | SwiftUI app (iOS 17+)                                                                             | M0-06    |
| `apps/android`          | Compose app (minSdk 29)                                                                           | M0-07    |
| `packages/api-contract` | `@eaa/api-contract`: generated OpenAPI contract and TS client                                     | M0-04    |
| `packages/config`       | `@eaa/config`: shared tsconfig, ESLint (flat) and Prettier                                        | M0-01    |
| `infra/`                | Docker compose for local dev (`infra/docker-compose.yml`), later Dockerfiles and deployment notes | M0-02    |
| `spikes/`               | Throw-away spike code, run in Docker, not pnpm workspaces; results in `docs/spikes/`              | M0-10    |

Every TypeScript workspace extends `@eaa/config/tsconfig.base.json` (or `tsconfig.react.json`), has an
`eslint.config.js` that calls `@eaa/config/eslint`, and exposes `lint`, `typecheck` and `test` scripts so the
root commands pick it up. TypeScript is pinned to 6.0.x because typescript-eslint does not support TypeScript 7 yet.

## Git strategy

Two long-lived branches:

- **`mvp`** is the development branch: it holds the latest integrated work and should always build.
- **`main`** is the stable branch: it only receives `mvp` through a pull request when a milestone is ready.

**Every feature gets its own branch**, cut from an up-to-date `mvp`:

```
git switch mvp
git pull
git switch -c feature/<short-name>
```

Branch names: lowercase kebab-case, with a prefix for the kind of work:

| Prefix     | Use for                       | Example                   |
| ---------- | ----------------------------- | ------------------------- |
| `feature/` | new functionality             | `feature/player-movement` |
| `fix/`     | bug fixes                     | `fix/jump-collision`      |
| `chore/`   | tooling, config, dependencies | `chore/setup-ci`          |
| `docs/`    | documentation only            | `docs/readme-setup`       |

Workflow:

1. One branch = one feature. Don't mix unrelated changes; start a new branch instead.
2. Commit small, focused steps with imperative-mood messages ("Add player jump").
3. Keep the branch current: `git pull --rebase origin mvp` before pushing if `mvp` moved.
4. Push the branch and open a pull request into `mvp` (`--base mvp`).
5. Merge with **squash merge** once it builds and is reviewed, then delete the branch.

Rules for Claude:

- Never commit directly to `mvp` or `main`; when starting work, create the right branch from `mvp` first.
- Feature pull requests always target `mvp`, never `main`.
- Never force-push `mvp` or `main`. Force-push (`--force-with-lease`) only on your own feature branch.
- Don't merge pull requests unless explicitly asked.
- Work is tracked as tasks `Mx-yy` in `docs/implementation-plan.md`. A PR for a task starts its title with
  the task ID, and in the same PR fills in the task's **PR** field with a link to the PR and ticks the
  acceptance criteria it meets; a task whose criteria are all ticked gets ✅ on its heading, one with open criteria 🟡 (plan section 3.2). Work without a task gets a task added to the plan first.

## Conventions

- Never commit secrets (`.env`, keys, credentials); `.gitignore` covers the common ones.
- Development happens on Windows: prefer cross-platform scripts and paths.
