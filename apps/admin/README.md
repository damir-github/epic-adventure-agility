# @eaa/admin

React + Vite admin web app and the public account pages (`/account/*`: set password, reset
password). UI reference: `docs/mockups/admin-web-app.html` (admin pages) and the account screens
of `docs/mockups/mobile-app.html`. See `docs/technical-specification.md` §10.

## Run locally

Start the local stack and the API first (see `apps/api/README.md`). Then, from the repository
root:

```powershell
pnpm --filter @eaa/admin dev          # http://localhost:5173, /v1 is proxied to http://localhost:3000
pnpm --filter @eaa/admin build        # type-check and build into dist/
pnpm --filter @eaa/admin test         # Vitest unit tests
pnpm --filter @eaa/admin e2e:install  # once: download Chromium for Playwright
pnpm --filter @eaa/admin test:e2e     # Playwright smoke tests (builds, serves on :5174, API mocked)
```

| Variable               | Default                 | Meaning                                                          |
| ---------------------- | ----------------------- | ---------------------------------------------------------------- |
| `VITE_API_BASE_URL`    | page origin             | API origin for a build that is not served next to the API        |
| `VITE_APP_STORE_URL`   | App Store home page     | The app's App Store page, linked after setting a password        |
| `VITE_GOOGLE_PLAY_URL` | Google Play home page   | The app's Google Play page, linked after setting a password      |
| `API_PROXY_TARGET`     | `http://localhost:3000` | Where the dev server forwards `/v1` (shell environment variable) |

## Signing in

Admin pages need a signed-in admin: create one with `pnpm --filter @eaa/api admin:create` (see
`apps/api/README.md`), then sign in at http://localhost:5173/sign-in. The first sign-in sets up
two-factor authentication: scan the QR code with an authenticator app.

## Structure

- `src/router.tsx`: routes. Admin pages use `layout/AdminLayout.tsx` (sidebar from
  `layout/nav.ts`) inside `auth/RequireAdmin.tsx`; `/sign-in` and `/setup-2fa` are in `auth/`;
  `/account/*` uses `layout/AccountLayout.tsx` without the admin frame or a session:
  `/account/invite/:token` is the set-password page of the invitation email (`account/`).
- `src/users/`: users list with the new-user dialog, and the user page (resend invitation).
- `src/auth/session.ts`: the admin session (`useAdminSession`); a 401 from any admin endpoint
  signs the app out.
- `src/api.ts`: the typed API client from `@eaa/api-contract` (sends the CSRF header); call it
  from TanStack Query hooks through `call()`, which throws `ApiError` with the error code.
- `src/styles.css`: design tokens and component classes taken from the admin mockup.
- `src/pages/PlaceholderPage.tsx`: pages that later tasks fill in (each names its task).
- `e2e/`: Playwright smoke tests; they mock API responses with `page.route` (`e2e/mocks.ts` mocks
  the admin session).
