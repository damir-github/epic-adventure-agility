# @eaa/api-contract

The API contract (TD-03) and the typed TypeScript client used by the admin web app.

| File                      | What it is                                                                |
| ------------------------- | ------------------------------------------------------------------------- |
| `openapi.json`            | OpenAPI 3.1 contract, generated from the NestJS controllers in `apps/api` |
| `src/generated/schema.ts` | TypeScript types generated from `openapi.json` by `openapi-typescript`    |
| `src/index.ts`            | `createApiClient()` (an `openapi-fetch` client) and type aliases          |

Both generated files are committed and never edited by hand. After changing an endpoint or DTO in
`apps/api`, run from the repository root:

```powershell
pnpm contract:generate   # rewrite openapi.json and src/generated/schema.ts
pnpm contract:check      # fails if the committed contract is out of date (run in CI)
```

The iOS and Android clients are generated from `openapi.json` (also exported as
`@eaa/api-contract/openapi.json`).

## Usage

```ts
import { createApiClient } from "@eaa/api-contract";

const api = createApiClient({ baseUrl: "http://localhost:3000" });
const { data, error } = await api.GET("/v1/health");
```

`error` is the typed body of a non-2xx response (usually `ErrorBody`).
