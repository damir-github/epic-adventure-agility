# @eaa/api

NestJS API and BullMQ worker: one codebase, two entry points (`src/main.ts`, `src/worker.ts`).
See `docs/technical-specification.md` §3.1, §5 and §12.

## Run locally

Start the local stack first (`pnpm stack:up`, see `infra/README.md`) and create `.env` from
`.env.example` at the repository root. Then, from the repository root:

```powershell
pnpm --filter @eaa/api db:migrate      # apply migrations
pnpm --filter @eaa/api dev             # API on http://localhost:3000 (watch mode)
pnpm --filter @eaa/api dev:worker      # worker (second terminal)
pnpm --filter @eaa/api build
pnpm --filter @eaa/api queue:ping      # after build: send a test job and wait for the worker
pnpm --filter @eaa/api openapi         # build and write packages/api-contract/openapi.json
```

`GET http://localhost:3000/v1/health` reports database and Redis status.

## Conventions

- ES modules (NestJS 12 is ESM-only): relative imports end in `.js`.
- Injected classes are imported as values, never with `import type` (Nest reads decorator metadata).
- Errors: throw `AppException` with a stable code; every error response is
  `{ "error": { "code", "message", "details" } }` (`src/common/all-exceptions.filter.ts`).
- Configuration is read and validated once in `src/config/config.ts`; inject `AppConfig`.
- Prisma 7 client is generated into `src/generated/prisma` (git-ignored) on `pnpm install`.
- API contract: every endpoint has an `operationId` (`@ApiOperation`) and documented responses;
  request and response bodies are classes with explicit `@ApiProperty` decorators (no Swagger CLI
  plugin). After a change run `pnpm contract:generate` at the root and commit the updated
  `packages/api-contract` (see its README). `src/openapi.ts` builds the document.
- Tests: unit tests next to the code (`*.spec.ts`); integration tests in `test/` need the local stack.
