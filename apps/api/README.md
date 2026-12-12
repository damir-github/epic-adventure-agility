# @eaa/api

NestJS API and BullMQ worker: one codebase, two entry points (`src/main.ts`, `src/worker.ts`).
See `docs/technical-specification.md` §3.1, §5 and §12.

## Run locally

Start the local stack first (`pnpm stack:up`, see `infra/README.md`) and create `.env` from
`.env.example` at the repository root. Then, from the repository root:

```powershell
pnpm --filter @eaa/api db:migrate      # apply migrations
pnpm --filter @eaa/api db:seed         # builds, then adds sample content (course, blocks); safe to repeat
pnpm --filter @eaa/api dev             # API on http://localhost:3000 (watch mode)
pnpm --filter @eaa/api dev:worker      # worker (second terminal)
pnpm --filter @eaa/api build
pnpm --filter @eaa/api queue:ping      # after build: send a test job and wait for the worker
pnpm --filter @eaa/api admin:create --email nina@example.com --name "Nina Admin"  # builds, then asks for the password
pnpm --filter @eaa/api openapi         # build and write packages/api-contract/openapi.json
```

`GET http://localhost:3000/v1/health` reports database and Redis status.

## Admin sign-in (M1-01)

`admin:create` creates an admin account (the first one, and more until the admins page of M9-03
exists). The admin then signs in to the admin web app and sets up two-factor authentication on
the first sign-in. `ADMIN_TOTP_ENC_KEY` (32 random bytes, base64) encrypts the TOTP secrets; an
`.env` copied before M1-01 needs it added from `.env.example`. A new key makes stored secrets
unreadable: clear `totp_secret_enc` and `totp_enabled_at` of the admins so they enrol again.

- `src/admin-auth/`: password step (`POST /v1/admin/auth/login`), TOTP step and enrolment, sign-out.
- Admin controllers use `@AdminController(path, tag)`: every route then needs a verified admin
  session (cookie) and the `X-CSRF-Token` header; `@AdminAccess("pending")` also admits a session
  that has passed only the password step. Inject the session with `@CurrentAdminSession()`.
- Cookies are `Secure`; browsers accept them on `http://localhost`. The admin app must reach
  `/v1` on its own origin (the Vite proxy locally, a reverse proxy when deployed).

## Email (M1-02)

Inject `EmailService` (import `EmailModule`) and call `send(template, to, variables)`: it queues an
`email.send` job; the worker renders the template and sends it over SMTP (`SMTP_*`, `MAIL_FROM`),
retrying 8 times with exponential backoff from 30 s. Locally every email lands in Mailpit
(http://localhost:8025).

- Templates: `src/email/templates/<name>/` with `subject.txt`, `body.txt` and `body.html`, inside
  `templates/layout.html`; `{{variable}}` placeholders, HTML-escaped in the HTML part. Their names
  and variables are typed in `src/email/templates.ts`. A new template needs both.
- Logs never contain full addresses: use `maskEmail()` (`n***@example.com`).
- `Mailer` is the sending interface; `SmtpMailer` implements it (replace for another provider).

## Users and invitations (M1-03)

`POST /v1/admin/users` creates an invited user and emails a link to `<ACCOUNT_URL>/invite/<token>`
(valid 7 days, single use; only the token's SHA-256 hash is stored). The page calls
`GET /v1/auth/invitations/{token}` and `POST /v1/auth/invitations/{token}/accept` to set the
password. Resending (`POST /v1/admin/users/{id}/invitation`) makes older links stop working.
With the API, worker and admin dev server running, the link in Mailpit opens the page.

- `src/users/`: admin endpoints (`UsersService`) and the public invitation endpoints
  (`InvitationsService`).
- `src/common/passwords.ts`: argon2id and `passwordProblem()` (min. 10 characters, not on the
  common-password list of `@zxcvbn-ts/language-common`); use it for every new password.
- Request logs redact tokens in email-link URLs, route params and the `Referer` header
  (`src/logging/logging.module.ts`); add new token routes to `TOKEN_IN_PATH`.

## App sign-in and devices (M1-04)

`POST /v1/auth/login` (email, password and device info with the install ID) returns an access
token (EdDSA JWT, 15 minutes; claims `sub`, `did`, `pwd`) and an opaque refresh token.
`POST /v1/auth/refresh` rotates the refresh token; using a used one again signs the device out.
`POST /v1/auth/logout` signs out the calling device. A user has at most 3 signed-in devices: a 4th
sign-in gets `409 DEVICE_LIMIT_REACHED` with the devices and a login ticket (10 minutes) that
`GET /v1/devices` and `DELETE /v1/devices/{id}` accept, so the app can free a place and retry.

- `JWT_PRIVATE_KEY` (Ed25519, PKCS#8 DER, base64; the public key is derived from it) signs the
  tokens; an `.env` copied before M1-04 needs it added from `.env.example`.
- `src/app-auth/`: `AppAuthService` (sign-in with the device limit, rotation), `DevicesService`
  (list, sign out, `last_seen_at` at most every 10 minutes), `AppTokens` (JWTs).
- App routes use `@AppAuth()`: they need `Authorization: Bearer <access token>`;
  `@AppAuth({ loginTicket: true })` also admits the login ticket. Inject the caller with
  `@CurrentApp()` (`userId`, `deviceId`).
- The device limit holds under parallel sign-ins because each sign-in locks the user row
  (`SELECT … FOR UPDATE`) while it counts and registers devices.

## Revocation and blocking (M1-05)

Every `@AppAuth` request checks the Redis cache `user:{id}` (status, `pwd`) and `device:{id}`
(owner, revoked), 60 s TTL, in `AuthStatusCache`. A blocked user answers `401 ACCOUNT_BLOCKED`; a
signed-out device or an access token from before a password change answers
`401 DEVICE_SIGNED_OUT`. `POST /v1/admin/users/{id}/block` signs out every device of the user;
`…/unblock` lets them sign in again (old devices stay signed out).

- After changing a user's status or password, call `AuthStatusCache.userChanged(id)`; to sign
  out devices use `DevicesService.revoke` / `revokeAll`, which update the cache themselves. The
  cache is written after the commit and filled only with `SET NX`, so a request that read the old
  value cannot put it back.

## Passwords and email change (M1-06)

`POST /v1/auth/password/forgot` always answers 202 and emails active users a link to
`<ACCOUNT_URL>/reset/<token>` (valid 1 hour, single use). The page calls
`GET /v1/auth/password/reset/{token}` and `POST /v1/auth/password/reset`; a reset signs the user out
on all devices. `POST /v1/auth/password/change` (app, current + new password) signs out the other
devices and returns new tokens for the calling one. `PATCH /v1/admin/users/{id}` changes the name
or email; an email change notifies both addresses and keeps devices signed in.

- `src/app-auth/password.service.ts`; new passwords go through `assertPasswordAllowed()` and get
  `nextPasswordChangedAt()` (`src/common/passwords.ts`), which keeps the `pwd` claim of older
  access tokens from matching.

## Terms and privacy (M1-07)

`POST /v1/admin/terms-versions` (kind `terms` or `privacy`, version, HTTPS URL) publishes a version;
the newest per kind is current, and `GET /v1/admin/terms-versions` lists all with how many active
users accepted each. `GET /v1/me` returns the profile, devices, the current versions and
`pendingTerms`; `POST /v1/me/terms/accept` records the accepted version IDs (only current ones:
`409 TERMS_VERSION_NOT_CURRENT` otherwise).

- Every `@AppAuth` route answers `403 TERMS_NOT_ACCEPTED` while a current version is not accepted.
  Only me, terms, sign-out, devices and account deletion opt out with
  `@AppAuth({ termsGate: false })`.
- The gate reads Redis only (`TermsService.hasAcceptedCurrent`): `terms:current` (current version
  IDs, rewritten on publish) and `terms-accepted:{userId}` (the current IDs the user was last found
  to have accepted). Publishing changes `terms:current`, so every user is gated on their next request.
- Tests: a published version gates every user in the database, so `test/serial/terms.spec.ts` runs
  on its own after the parallel suites (`pnpm test` = `test:parallel`, then `test:serial`). Other
  suites that call gated routes accept the current terms with `acceptCurrentTerms()` (`test/terms.ts`).

## Account maintenance jobs (M1-08)

The worker registers two daily BullMQ job schedulers on the `maintenance` queue (UTC;
`upsertJobScheduler`, so every worker start keeps one schedule per job):

- `devices.release` (03:15): signs out devices whose `last_seen_at` is older than 60 days, with
  their refresh tokens, and updates the status cache.
- `tokens.cleanup` (03:30): deletes refresh tokens past expiry, and invitation and reset links
  expired for more than 7 days (so a recently expired link still answers 410, not 404). Each user's
  newest invitation is kept: the admin shows it and its link keeps answering accordingly.

Both live in `src/maintenance/`, take `now` (tests control the clock) and are idempotent.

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
- Tests: unit tests next to the code (`*.spec.ts`); integration tests in `test/` need the local
  stack; suites that change state all others see go in `test/serial/` (run alone, after the rest).

## Courses and storage (M2-02)

`src/content/`: admin endpoints for courses and sections (`/v1/admin/courses`, `/v1/admin/sections`).
Courses, sections and exercises are soft-deleted. A reorder request lists the moved items in their
new order; they take the places they hold now, so items added meanwhile are not disturbed.

`src/storage/StorageService` (global) writes and deletes objects in the private bucket and signs
read URLs. It needs the `S3_*` settings from `.env.example`; integration tests need RustFS
(`pnpm stack:up`), and CI starts it as a service container and creates the buckets with
`infra/storage/init-buckets.sh`.
