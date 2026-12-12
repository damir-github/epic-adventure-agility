# Epic Adventure Agility — Implementation Plan

| | |
|---|---|
| **Document** | Implementation plan (MVP) |
| **Version** | 0.6 (draft, for refinement) |
| **Date** | 2026-12-10 |
| **Status** | Draft |
| **Based on** | [Functional specification](functional-specification.md) v0.11 (FS), [Technical specification](technical-specification.md) v0.5 (TS) |
| **Mockups** | [Mobile app](mockups/mobile-app.html) · [Admin web app](mockups/admin-web-app.html) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-10 | First draft: build principles, decisions needed, milestones M0–M10 with branches and exit criteria, parallel tracks, definition of done, traceability to the FS, risks. |
| 0.2 | 2026-12-10 | Milestones split into numbered tasks (`Mx-yy`), each with branch, PR number field and acceptance criteria; PR tracking rules (section 3); admin usage counts moved to M6 because they need workouts. |
| 0.3 | 2026-12-10 | Mockups as UI reference: principle B7, a **Mockups** line and a matching acceptance criterion in every task that builds screens or pages, rule 3.2.6. |
| 0.4 | 2026-12-10 | M0-02 and M3-03 use RustFS instead of MinIO (TS v0.5). |
| 0.5 | 2026-12-10 | Task status marks on headings (✅ done, 🟡 merged with open criteria) and PR fields as links (rule 3.2.2, 3.2.3). |
| 0.6 | 2026-12-12 | Parts of the Admin §3 screens that need later data moved out of M2-02 into the tasks that build it: editor links (M2-03), cover image processing (M2-05), video status on the course page (M3-01), users with access (M4-03), workouts containing a course (M6-07). |

---

## 1. Introduction

### 1.1 Purpose

This document describes **in what order** the MVP is built. The FS says *what*, the TS says *how*; this plan splits the work into milestones and tasks, each task delivered by one pull request into `mvp` and checked against its acceptance criteria, so that every step leaves `mvp` building and testable. If this plan and the specifications disagree, the specifications win and this plan is corrected.

### 1.2 Build principles

| # | Principle | In practice |
|---|---|---|
| B1 | **API first** | Each feature starts with the API and its OpenAPI contract (TD-03). Clients use only endpoints that are merged into `mvp` and present in the committed contract. |
| B2 | **Backend one milestone ahead** | The backend and admin web app work on milestone *n+1* while the mobile apps build milestone *n*, so the apps never wait for an endpoint. |
| B3 | **Two apps, one checklist** | iOS and Android implement the same tasks in parallel against the same contract and screen list (TS §9.2); an app task is done only when both platforms meet its acceptance criteria (TD-01, R-07). |
| B4 | **Risky things first** | Unknowns that could change the design (offline HLS on iOS, HEIC processing) are proven in spikes in M0, before features depend on them. |
| B5 | **Admin before app** | Content can only be shown in the app once it can be created in the admin web app; content milestones (M2–M4) come before the app browse milestone (M5). |
| B6 | **MVP only** | FS §10 proposals stay out. New ideas go into the FS as proposals, not into tasks. |
| B7 | **Mockups are the UI reference** | Screens and pages are built as shown in the [mobile](mockups/mobile-app.html) and [admin](mockups/admin-web-app.html) mockups (layout, content, states); behaviour follows the FS. A task that builds UI names its mockups. |

### 1.3 Milestones at a glance

| # | Milestone | Tasks | Main parts |
|---|---|---|---|
| M0 | Foundations and spikes | 10 | Monorepo, local stack, CI, skeletons, iOS HLS and HEIC spikes |
| M1 | Accounts and authentication | 8 | Admin sign-in + TOTP, users, invitations, app tokens, devices, terms |
| M2 | Content authoring | 5 | Courses, sections, exercises, generic exercises, blocks, photos |
| M3 | Video pipeline and protected playback | 5 | Upload, transcoding, encryption, playlists, keys, admin preview; first staging deploy |
| M4 | Access and content delivery | 5 | Course access + audit, `GET /content`, photo delivery, admin user pages |
| M5 | Apps: sign-in and browse | 7 | Auth screens, courses, exercise screen, player, photos, browser, capture protection |
| M6 | User data and sync | 7 | Dogs, workouts, plans, sync, local database and outbox, usage counts |
| M7 | Running a workout | 6 | Runner, preloading, training mode, ratings and notes, session upload |
| M8 | Plan, history, statistics, settings | 5 | Calendar, reminders, history, per-dog stats, settings, feedback |
| M9 | Admin completion | 4 | Feedback, dashboard, admins, terms, remaining user actions |
| M10 | Hardening and release | 8 | Security, backups, production hosting, tests, store release |

---

## 2. Decisions needed

Open questions from FS §11 and TS §18.1 that block a milestone. Each must be decided before the milestone that needs it starts; until then the default in the last column is used.

| Decision | Source | Needed by | Default if not decided |
|---|---|---|---|
| Minimum OS versions | TS R-06 | M0 | **Decided (FS v0.10):** iOS 17+, Android 10+ (minSdk 29) |
| Warm-up / cool-down: one block each, or one per level | FS Q7, TS T3 | M2 | One block per kind (TS §4.2) |
| Skill categories list | FS Q6 | M2 | Admin-maintained list, seeded with placeholders |
| Hosting option A, B or C (staging) | FS Q1, TS T1 | M3 | Option B for staging |
| App telemetry for video start time and crashes | FS Q9, TS T5 | M5 | No third-party telemetry; start-time metric logged only in internal builds |
| Branding: app name, logo, colours | FS Q5 | M5 | Neutral design tokens, replaced later |
| Empty-state wording | FS Q3 | M5 | Message + contact email only (NFR-08) |
| Rating scale: 1–5 stars or three values | FS Q8, TS T4 | M6 | 1–5 stars (FR-WORK-07) |
| Offline downloads in the MVP | FS Q4, TS T2 | M7 | No (P-01 stays a proposal) |
| Legal basis for statistics (privacy policy text) | FS Q9, NFR-11 | M10 | Must be decided; release is blocked without it |
| Hosting option for production | FS Q1, TS T1 | M10 | Same as staging |
| First course(s) and exercises | FS Q2 | M10 | Must be decided; content is loaded before release |

---

## 3. Tasks and PR tracking

### 3.1 Task format

Every task has an ID `Mx-yy` (milestone, task number), a branch, a **PR** field, the FS requirements it implements, the **mockups** it builds (UI tasks only), and acceptance criteria as a checklist.

- **Backend, admin and infrastructure tasks** have one branch and one PR.
- **App tasks** are built on both platforms and have one branch and one PR per platform (`feature/ios-…`, `feature/android-…`). The acceptance criteria apply to each platform.
- A task that needs more than one PR lists all of them in its PR field.

### 3.2 Rules

1. The PR title starts with the task ID, e.g. `M1-04: Add app tokens and device limit` (for app tasks, `M5-02 iOS: …` / `M5-02 Android: …`).
2. The same PR replaces `—` in the task's PR field with a link to the PR (e.g. `[#23](https://github.com/damir-github/epic-adventure-agility/pull/23)`, or `iOS [#31](…) · Android [#32](…)`) and ticks the acceptance criteria it meets.
3. A task is **done** when all its criteria are ticked on `mvp`; its heading then ends with ✅. A task with merged work but open criteria ends with 🟡. A milestone is done when all its tasks are done and its exit check passes.
4. If a criterion turns out wrong or impossible, the PR changes the criterion in this document and says why; it is never ticked without being met.
5. Work that does not belong to any task gets a new task in this document first (next free number in the milestone).
6. A UI task builds its screens as in the mockups it lists. If a screen has to differ (for example a platform convention or a spec change), the same PR updates the mockup and says why.

---

## 4. Milestones and tasks

### M0 — Foundations and spikes

**Goal:** an empty but complete repository where API, worker and admin run locally on Windows, CI checks every PR, and the two biggest technical unknowns are resolved.

#### M0-01 Monorepo setup ✅
**Branch:** `chore/monorepo-setup` · **PR:** [#16](https://github.com/damir-github/epic-adventure-agility/pull/16) · **TS:** §3.3

- [x] `pnpm install` at the root succeeds on Windows and on the Linux CI runner. *(Linux runner verified in M0-08, [#22](https://github.com/damir-github/epic-adventure-agility/pull/22).)*
- [x] Folders match TS §3.3: `apps/api`, `apps/admin`, `apps/ios`, `apps/android`, `packages/api-contract`, `packages/config`, `infra/`.
- [x] Shared tsconfig, ESLint and Prettier settings live in `packages/config` and are used by all TypeScript workspaces.
- [x] `pnpm lint`, `pnpm typecheck` and `pnpm test` run across all workspaces from the root.
- [x] `.editorconfig` and `.gitattributes` (LF line endings) are present; scripts do not depend on a Unix shell.
- [x] The Commands section of `CLAUDE.md` lists the root commands.

#### M0-02 Local stack ✅
**Branch:** `chore/local-stack` · **PR:** [#17](https://github.com/damir-github/epic-adventure-agility/pull/17) · **TS:** §3.3, §15.3

- [x] `docker compose -f infra/docker-compose.yml up` starts PostgreSQL 17, Redis 7, RustFS (S3-compatible; replaces MinIO, which no longer publishes images) and Mailpit.
- [x] Buckets `private` and `media` are created automatically; `private` has no public read policy.
- [x] Mailpit web UI is reachable on localhost.
- [x] `.env.example` documents every environment variable with a safe local default.
- [x] `infra/README.md` describes setup on Windows, and the steps were followed on a clean Windows machine. *(Followed on a clean Windows machine by the repository owner on 2026-12-11.)*

#### M0-03 API and worker skeleton ✅
**Branch:** `chore/api-skeleton` · **PR:** [#18](https://github.com/damir-github/epic-adventure-agility/pull/18) · **TS:** §3.1, §5.1

- [x] `GET /v1/health` returns 200 with database and Redis status.
- [x] Errors use the format `{ "error": { "code", "message", "details" } }`; an unknown route returns it with a stable code.
- [x] Startup fails with a clear message when a required environment variable is missing.
- [x] Logs are JSON (pino) and carry a request ID; the request ID is returned in a response header.
- [x] A request with an `X-App-Version` below the configured minimum gets `426 UPGRADE_REQUIRED`.
- [x] The worker starts as a separate process from the same codebase and processes a test BullMQ job.
- [x] The Prisma baseline migration applies to an empty database.
- [x] One unit test and one Supertest integration test run in `pnpm test`.

#### M0-04 API contract ✅
**Branch:** `chore/api-contract` · **PR:** [#20](https://github.com/damir-github/epic-adventure-agility/pull/20) · **TS:** TD-03, §16.1

- [x] One command generates `packages/api-contract/openapi.json` (OpenAPI 3.1) and the TypeScript client.
- [x] CI fails when the generated contract differs from the committed one. *(`pnpm contract:check` in the CI TypeScript job since M0-08, [#22](https://github.com/damir-github/epic-adventure-agility/pull/22).)*
- [x] The admin app imports the generated client from the workspace package. *(Since M0-05, [#21](https://github.com/damir-github/epic-adventure-agility/pull/21).)*

#### M0-05 Admin skeleton ✅
**Branch:** `chore/admin-skeleton` · **PR:** [#21](https://github.com/damir-github/epic-adventure-agility/pull/21) · **TS:** §3.1, §10

**Mockups:** [Admin mockups](mockups/admin-web-app.html): page frame and navigation (all pages).

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] `pnpm dev` serves the admin app; layout (navigation, header) follows `docs/mockups/admin-web-app.html`.
- [x] The app calls the health endpoint through the generated client and shows the result.
- [x] Routes under `/account/*` render without the admin layout (for set-password and reset pages).
- [x] A Playwright smoke test runs in CI. *(In the CI TypeScript job since M0-08, [#22](https://github.com/damir-github/epic-adventure-agility/pull/22).)*

#### M0-06 iOS skeleton ✅
**Branch:** `chore/ios-skeleton` · **PR:** [#25](https://github.com/damir-github/epic-adventure-agility/pull/25) · **TS:** §3.1, §9.1, §9.6

**Mockups:** [Mobile mockups](mockups/mobile-app.html): design tokens (CSS variables) and tab bar.

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] Xcode project (SwiftUI, Swift 6) with deployment target iOS 17.0 builds and runs its unit tests in CI on macOS. *(The project is generated from `apps/ios/project.yml` by XcodeGen; CI also launches the app and keeps a screenshot.)*
- [x] The API client is generated from `openapi.json` by `swift-openapi-generator`.
- [x] The app shows the health status of a configurable API base URL (local or staging).
- [x] GRDB and a String Catalog are set up; module folders follow TS §9.1.
- [x] Design tokens (colours, type scale, spacing) from `docs/mockups/mobile-app.html` are defined in one place.

#### M0-07 Android skeleton ✅
**Branch:** `chore/android-skeleton` · **PR:** [#24](https://github.com/damir-github/epic-adventure-agility/pull/24) · **TS:** §3.1, §9.1, §9.6

**Mockups:** [Mobile mockups](mockups/mobile-app.html): design tokens (CSS variables) and tab bar.

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] Gradle project (Kotlin, Compose, Material 3) with `minSdk 29` builds a debug APK and runs lint and unit tests in CI.
- [x] The API client is generated from `openapi.json` by OpenAPI Generator.
- [x] The app shows the health status of a configurable API base URL.
- [x] Hilt and Room are set up; texts are in `strings.xml`; modules follow TS §9.1.
- [x] Design tokens from `docs/mockups/mobile-app.html` are defined in one place.

#### M0-08 Continuous integration ✅
**Branch:** `chore/setup-ci` · **PR:** [#22](https://github.com/damir-github/epic-adventure-agility/pull/22) · **TS:** §16.1

- [x] GitHub Actions run on every PR into `mvp`: TypeScript (lint, type-check, unit and integration tests with PostgreSQL/Redis service containers, admin build, contract check) and Android (lint, unit tests, debug build). *(The Android job builds once M0-07 adds the Gradle project; until then it passes with a notice.)*
- [x] The iOS job runs on a macOS runner only when `apps/ios` changes. *(Builds and tests since M0-06, [#25](https://github.com/damir-github/epic-adventure-agility/pull/25).)*
- [x] Dependency caches keep a typical TypeScript run under 10 minutes. *(About 1.5 minutes on the first, uncached run.)*
- [x] The repository owner has marked the TypeScript and Android jobs as required checks for `mvp`. *(Ruleset "mvp required checks", Settings → Rules, since 2026-12-11.)*

#### M0-09 Spike: offline AES-128 HLS on iOS 🟡
**Branch:** `docs/spike-ios-offline-hls` · **PR:** [#26](https://github.com/damir-github/epic-adventure-agility/pull/26) · **TS:** §8.5, R-04

- [ ] A sample AES-128 HLS asset is downloaded with `AVAssetDownloadURLSession` and plays in airplane mode.
- [ ] The key is served through `AVAssetResourceLoaderDelegate` with a custom scheme and is never written to disk.
- [ ] The downloaded asset can be deleted on demand.
- [ ] `docs/spikes/ios-offline-hls.md` records the result and the approach to use in M7 (or the localhost-proxy fallback, demonstrated).

*(Spike prepared in [#26](https://github.com/damir-github/epic-adventure-agility/pull/26); all criteria wait for the run on an iPhone, `docs/spikes/ios-offline-hls.md` §3.)*

#### M0-10 Spike: HEIC processing 🟡
**Branch:** `docs/spike-heic-processing` · **PR:** [#23](https://github.com/damir-github/epic-adventure-agility/pull/23) · **TS:** §8.7, R-09

- [ ] A worker Docker image converts an iPhone HEIC photo to WebP `large` (1600 px) and `thumb` (480 px) with `sharp`. *(Works for an iPhone-like HEIC: HEVC, `irot`, EXIF orientation 6, GPS, Display P3. A photo taken on an iPhone is still to be run: `node spikes/heic-processing/run.mjs <photo>`.)*
- [x] EXIF rotation is applied and all metadata (including GPS) is removed.
- [x] `docs/spikes/heic-processing.md` records the result, image size impact and, if it fails, the browser-side conversion fallback for M2-05. *(Server-side works; the fallback is not needed.)*

**Exit check:** a new developer can follow `infra/README.md` on Windows and run API, worker and admin; CI is green on `mvp`.

### M1 — Accounts and authentication

**Goal:** admins sign in with TOTP and create users; users set a password on the web page and sign in through the API with device registration, token rotation and terms acceptance.

#### M1-01 Admin authentication ✅
**Branch:** `feature/admin-auth` · **PR:** [#28](https://github.com/damir-github/epic-adventure-agility/pull/28) · **FS:** FR-ADM-AUTH-01 · **TS:** §4.1, §6.4

**Mockups:** [Admin §1 Sign in](mockups/admin-web-app.html#g-auth): sign in and two-factor code, two-factor setup.

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] A CLI/seed command creates the first admin. *(`pnpm --filter @eaa/api admin:create`.)*
- [x] Sign-in with wrong email or password shows one generic error.
- [x] The first sign-in forces TOTP enrolment with a QR code; later sign-ins require a valid code (±1 step); wrong codes are refused.
- [x] The TOTP secret is stored encrypted. *(AES-256-GCM with `ADMIN_TOTP_ENC_KEY`; each code is accepted once.)*
- [x] The session cookie is `HttpOnly; Secure; SameSite=Strict` and expires after 12 hours idle.
- [x] Admin requests without a valid CSRF header are refused with 403.
- [x] Sign-out invalidates the session on the server.

#### M1-02 Email service ✅
**Branch:** `feature/email-service` · **PR:** [#29](https://github.com/damir-github/epic-adventure-agility/pull/29) · **TS:** §12, §13

- [x] A `Mailer` interface with an SMTP implementation sends via Mailpit locally.
- [x] The `email.send` job retries with exponential backoff on failure.
- [x] Templates of TS §13 (invitation, invitation resent, password reset, password changed, email changed) exist as text and HTML, with texts outside code.
- [x] Email addresses are masked in logs.

#### M1-03 User invitations and set-password page ✅
**Branch:** `feature/user-invitations` · **PR:** [#30](https://github.com/damir-github/epic-adventure-agility/pull/30) · **FS:** FR-AUTH-01, FR-ADM-USER-02 · **TS:** §6.1

**Mockups:** [Admin §5](mockups/admin-web-app.html#g-users): users list with new user; [Mobile §1](mockups/mobile-app.html#g-account): set password (content of the public web page).

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] `POST /admin/users` creates a user with status `invited` and sends the invitation email.
- [x] Creating a user with an existing email (case-insensitive) returns 409.
- [x] Resending creates a new invitation; the previous link stops working.
- [x] The set-password page explains an expired (older than 7 days), used or invalid link.
- [x] Passwords shorter than 10 characters or on the common-password list are refused.
- [x] Setting a password stores an argon2id hash, sets the user `active`, marks the invitation used and shows App Store / Google Play links.
- [x] Only the SHA-256 hash of the token is stored.
- [x] A minimal admin page lets the admin create a user and resend the invitation.

#### M1-04 App tokens and device limit ✅
**Branch:** `feature/app-auth-tokens` · **PR:** [#31](https://github.com/damir-github/epic-adventure-agility/pull/31) · **FS:** FR-AUTH-02, FR-AUTH-04, FR-AUTH-06, FR-AUTH-07 · **TS:** §6.2, §6.3

- [x] `POST /auth/login` returns an EdDSA access JWT (15 minutes, claims `sub`, `did`, `pwd`) and a refresh token.
- [x] `POST /auth/refresh` rotates the refresh token; reusing an old one revokes the device.
- [x] `POST /auth/logout` revokes the device and frees its place.
- [x] Signing in again with the same install ID reuses the device row; only the install-ID hash is stored.
- [x] A 4th device gets `409 DEVICE_LIMIT_REACHED` with the active devices (model, last use) and a short-lived login ticket. *(EdDSA JWT, 10 minutes.)*
- [x] `DELETE /devices/{id}` with the login ticket frees a place; the retried login succeeds.
- [x] Parallel logins from 4 new devices never leave more than 3 active devices (test).
- [x] `last_seen_at` is written at most every 10 minutes per device.
- [x] Invited and blocked users cannot sign in.

#### M1-05 Immediate revocation and blocking ✅
**Branch:** `feature/revocation-cache` · **PR:** [#32](https://github.com/damir-github/epic-adventure-agility/pull/32) · **FS:** FR-ADM-USER-05 (blocking) · **TS:** §6.2

- [x] Every app request checks the Redis user and device status cache.
- [x] Blocking a user makes the next request from each of their devices fail with 401, with no waiting for the cache TTL.
- [x] A revoked device fails on its next request.
- [x] A blocked user cannot sign in; after unblocking they can sign in again (old devices stay signed out).
- [x] Block and unblock are available as admin endpoints.

#### M1-06 Password reset, password change, email change ✅
**Branch:** `feature/password-reset` · **PR:** [#33](https://github.com/damir-github/epic-adventure-agility/pull/33) · **FS:** FR-AUTH-02, FR-AUTH-08, FR-ADM-USER-07 · **TS:** §6.1

**Mockups:** [Mobile §1](mockups/mobile-app.html#g-account): set password (same page used for reset).

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] `POST /auth/password/forgot` always answers 202, also for unknown emails.
- [x] The reset link is valid for 1 hour and can be used once; completing it revokes all devices of the user.
- [x] `POST /auth/password/change` requires the current password, revokes all other devices and returns new tokens for the current one.
- [x] A password-changed notice email is sent after a reset or change.
- [x] Admin email change rejects an email that is already used, sends notices to the old and the new address and keeps existing devices signed in. *(`PATCH /admin/users/{id}`; the change-email dialog comes with the user page actions in M9.)*

#### M1-07 Terms and privacy acceptance ✅
**Branch:** `feature/terms` · **PR:** [#34](https://github.com/damir-github/epic-adventure-agility/pull/34) · **FS:** FR-AUTH-03 · **TS:** §4.1, §5.1

- [x] An admin endpoint publishes a new terms or privacy version (version, URL).
- [x] `GET /me` returns profile, status, devices and the versions the user still has to accept.
- [x] While a version is pending, all app endpoints except `me`, terms, logout, devices and `DELETE /me` return `403 TERMS_NOT_ACCEPTED`.
- [x] `POST /me/terms/accept` records the acceptance; publishing a newer version makes it pending again.

#### M1-08 Account maintenance jobs ✅
**Branch:** `feature/auth-jobs` · **PR:** [#35](https://github.com/damir-github/epic-adventure-agility/pull/35) · **FS:** FR-AUTH-06 · **TS:** §12

- [x] `devices.release` runs daily and revokes devices with `last_seen_at` older than 60 days.
- [x] `tokens.cleanup` runs daily and deletes expired invitations, reset tokens and refresh tokens.
- [x] Both jobs are idempotent and tested with a controlled clock.

#### M1-09 Exit check: full account path ✅
**Branch:** `chore/m1-exit-check` · **PR:** [#36](https://github.com/damir-github/epic-adventure-agility/pull/36) · **FS:** FR-AUTH-01, 02, 06, 07, FR-ADM-USER-02, 05

- [x] One integration test runs the exit check below through the HTTP API only (admin and app routes, invitation link from the email).
- [x] It runs in CI with the other integration tests.

**Exit check:** integration test of the full path: create user → invitation → set password → sign in on 3 devices → 4th refused → sign one out → 4th signs in → block → all requests fail.

### M2 — Content authoring

**Goal:** the admin creates the complete course structure, generic exercises, warm-up/cool-down blocks and exercise photos.

#### M2-01 Content data model ✅
**Branch:** `feature/content-model` · **PR:** [#40](https://github.com/damir-github/epic-adventure-agility/pull/40) · **TS:** §4.2

- [x] Migrations create `courses`, `sections`, `exercises`, `exercise_prerequisites`, `skill_categories`, `equipment`, `blocks`, `block_items`.
- [x] The database enforces `(course_id IS NULL) = (section_id IS NULL)`, reps-or-duration, and prerequisites within the same course.
- [x] Courses and exercises are soft-deleted (`deleted_at`).
- [x] Exactly one warm-up and one cool-down block exist after migration.
- [x] A seed script creates a sample course for local development.

#### M2-02 Courses and sections in the admin ✅
**Branch:** `feature/admin-courses` · **PR:** [#41](https://github.com/damir-github/epic-adventure-agility/pull/41) · **FS:** FR-ADM-CONT-01, FR-ADM-CONT-03 · **TS:** §5.3, §10

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): courses list, course detail.

- [x] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [x] The admin creates and edits courses (title, description, cover image) and sections.
- [x] Courses, sections and exercises can be reordered by dragging; the order is saved.
- [x] Courses switch between draft and published.
- [x] Deleting a course or section asks for confirmation; deleted courses disappear from admin lists.
- [x] Pages follow the admin mockups.

#### M2-03 Exercise editor
**Branch:** `feature/admin-exercise-editor` · **PR:** — · **FS:** FR-ADM-CONT-01, FR-ADM-CONT-03 · **TS:** §4.2, §10

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): exercise editor (Content, Attributes, Defaults and safety tabs).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] All exercise fields of FS §4 can be entered and edited.
- [ ] Validation: 3–5 steps, required fields present, either repetitions or duration.
- [ ] The prerequisite picker offers only exercises of the same course and never the exercise itself.
- [ ] The admin maintains the skill category and equipment lists.
- [ ] Exercises switch between draft and published and can be deleted (soft delete) after confirmation.
- [ ] The course page opens the editor from an exercise row and from "+ Exercise" on a section (left out of M2-02).

#### M2-04 Generic exercises and warm-up / cool-down blocks
**Branch:** `feature/generic-exercises-blocks` · **PR:** — · **FS:** FR-ADM-CONT-05, FR-ADM-CONT-06 · **TS:** §4.2, §5.3, §7

**Mockups:** [Admin §4](mockups/admin-web-app.html#g-generic): generic exercises, warm-up and cool-down blocks.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Generic exercises are listed, created, edited, published and deleted in their own admin section, with the same fields as course exercises except course, section and prerequisites.
- [ ] The warm-up and cool-down editors pick published generic exercises, order them and set sets, reps or duration, and rest.
- [ ] Unpublishing or deleting a generic exercise used in a block returns `409 IN_USE_BY_BLOCK`, and the admin sees which block uses it.

#### M2-05 Exercise photos
**Branch:** `feature/exercise-photos` · **PR:** — · **FS:** FR-ADM-CONT-09 · **TS:** §4.2, §8.7, §12

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): exercise editor (photos).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The editor accepts JPEG, PNG and HEIC up to 15 MB and refuses other files with a message, before upload.
- [ ] Photos upload with a pre-signed URL into the private bucket.
- [ ] `photo.process` writes `large` (1600 px) and `thumb` (480 px) WebP, applies EXIF rotation and removes all metadata (test with a photo containing GPS data).
- [ ] The editor shows processing, ready and failed states.
- [ ] A 7th photo is refused (`409 PHOTO_LIMIT`) and the upload control is disabled at 6.
- [ ] Captions up to 120 characters can be added and edited; drag reorder is saved; delete removes the row and its stored objects.
- [ ] Everything above also works for generic exercises.
- [ ] Course cover images (stored as uploaded since M2-02) get the same processing: EXIF rotation, metadata removed, WebP versions.

**Exit check:** Playwright test creates a course with a section, two exercises with a prerequisite and photos, both blocks, and publishes them.

### M3 — Video pipeline and protected playback

**Goal:** an uploaded video becomes encrypted HLS that plays only through signed playlists and checked keys; the admin previews the exercise as on a phone; staging runs.

#### M3-01 Video upload
**Branch:** `feature/video-upload` · **PR:** — · **FS:** FR-ADM-CONT-02, FR-VID-01 · **TS:** §8.1

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): new exercise: video upload and statuses.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The editor uploads a video (tested with 500 MB) by S3 multipart upload with pre-signed parts; the upload resumes after a network interruption.
- [ ] Completing the upload sets the status to `processing` and queues `video.transcode`.
- [ ] The editor shows uploading, processing, ready and failed (with message), updated by polling.
- [ ] An anonymous request for an original file is refused.
- [ ] The course page shows each exercise's video status and poster thumbnail, as in the course detail mockup (left out of M2-02).

#### M3-02 Transcoding and encryption
**Branch:** `feature/video-transcode` · **PR:** — · **FS:** FR-VID-02, FR-VID-03, FR-ADM-CONT-08 · **TS:** §8.2, §12

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): course detail (video status, “Replacing”).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The worker produces 360p, 720p and 1080p renditions with 2-second segments and a keyframe every 2 seconds.
- [ ] Every segment is AES-128 encrypted with a per-video key; the key is stored envelope-encrypted; a segment cannot be decoded without the key (test).
- [ ] A poster (1280 px) and thumbnail (480 px) are produced.
- [ ] Segments and posters go to the `media` bucket, playlists to the `private` bucket.
- [ ] A failed transcode sets `failed` with an error message.
- [ ] The first ready video becomes current; replacing a video keeps the old one current until the new one is ready.
- [ ] `video.cleanup` removes the old version's output, original and key 24 hours after replacement or after exercise deletion.
- [ ] Worker transcoding concurrency is 1; integration test with a short sample video.

#### M3-03 Signed playlists and keys
**Branch:** `feature/video-playback` · **PR:** — · **FS:** FR-VID-03, FR-VID-04, FR-VID-05 · **TS:** §8.3

- [ ] `POST /videos/{exerciseId}/playback` returns `masterUrl`, `posterUrl` and `expiresAt` (5 minutes).
- [ ] The master playlist lists 720p first; media playlists point segments to the media origin and the key to the API.
- [ ] Expired or altered playlist tokens are refused with 403.
- [ ] `GET /keys/{videoId}` requires a valid access token on an active device and returns 16 bytes with `Cache-Control: no-store`.
- [ ] A local nginx media origin in front of RustFS serves segments with long cache headers.
- [ ] Until M4-02, access is checked as: active user, published exercise.

#### M3-04 Admin video preview and phone preview
**Branch:** `feature/admin-phone-preview` · **PR:** — · **FS:** FR-ADM-CONT-04 · **TS:** §10

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): exercise editor with phone preview; [Mobile §4](mockups/mobile-app.html#g-exercise): exercise.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The admin plays draft and published exercise videos with `hls.js` through the admin playback endpoint.
- [ ] The phone preview (390 × 844) shows the exercise as on the exercise screen: video, photo row, all fields, empty optional fields hidden.
- [ ] Preview works in current Chrome, Edge, Safari and Firefox.

#### M3-05 Staging environment
**Branch:** `chore/staging-deploy` · **PR:** — · **TS:** §15, §16.1

- [ ] Docker images for API, worker and admin build in CI.
- [ ] Every merge into `mvp` deploys to staging and runs database migrations.
- [ ] Staging serves HTTPS on its own `api.`, `media.`, `admin.` and `account.` hostnames.
- [ ] Secrets come from the host's secret store, not the repository.
- [ ] A smoke test runs after each deploy and reports failure.

**Exit check:** on staging, a 60-second sample video uploads, transcodes and plays in the phone preview.

### M4 — Access and content delivery

**Goal:** the admin enables courses per user, and the app API delivers exactly the content each user may see.

#### M4-01 Course access and audit
**Branch:** `feature/course-access` · **PR:** — · **FS:** FR-ADM-USER-03, FR-ADM-USER-04 · **TS:** §4.3

- [ ] `PUT /admin/users/{id}/access/{courseId}` enables or disables a course with an optional note.
- [ ] Every change adds an audit row with admin, time, state and note.
- [ ] `GET /admin/users/{id}/access-audit` lists changes newest first.

#### M4-02 Access service
**Branch:** `feature/access-service` · **PR:** — · **FS:** FR-VID-03, FR-VID-09 · **TS:** §6.5

- [ ] One `AccessService` implements TS §6.5 and is used by content, playback, playlist, key and photo endpoints.
- [ ] Unit tests deny access for: non-active user, unpublished or deleted exercise, unpublished or deleted course, disabled access, generic exercise not in a block, revoked device.
- [ ] Unit tests allow: enabled published course exercise; generic exercise in a block for any active user.
- [ ] After access is disabled, the next key request for that course's videos fails with 403.

#### M4-03 Admin user pages
**Branch:** `feature/admin-users` · **PR:** — · **FS:** FR-ADM-USER-01, FR-ADM-USER-06 · **TS:** §10

**Mockups:** [Admin §5](mockups/admin-web-app.html#g-users): users list, user detail.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The users list searches by name or email (partial, case-insensitive) and is paginated.
- [ ] The user page shows status, course checkboxes with note, access history, devices (model, last use) with sign-out, block/unblock, resend invitation and last trained date.
- [ ] The user page shows no dogs, sessions, ratings or notes.
- [ ] The courses list and the course page show the number of users with access to each course (Admin §3 mockups; left out of M2-02).

#### M4-04 Content endpoint
**Branch:** `feature/app-content` · **PR:** — · **FS:** FR-COURSE-01, FR-COURSE-04 · **TS:** §5.2, §7

- [ ] `GET /content` returns enabled, published courses with sections and published exercises, ordered, with poster URLs and ready photos (ID, size, caption, order).
- [ ] It returns both blocks with their generic exercises, the skill categories and the equipment list; generic exercises appear only inside blocks.
- [ ] Responses carry an ETag; `If-None-Match` with the current ETag returns 304.
- [ ] Any content, block or access change for the user changes the ETag.
- [ ] Integration tests: a disabled course disappears from the next response; a draft exercise never appears.

#### M4-05 Photo delivery
**Branch:** `feature/app-photos` · **PR:** — · **FS:** FR-VID-10 · **TS:** §8.7

- [ ] `GET /photos/{id}/thumb` and `/large` redirect (302) to a signed URL valid for 5 minutes when the user may see the exercise.
- [ ] Photos of exercises the user may not see, and photos not `ready`, are refused.

**Exit check:** integration test: enable course → content and key available → disable → course gone and key refused.

### M5 — Apps: sign-in and browse (iOS + Android)

**Goal:** a user signs in on both platforms and watches every exercise of their courses, protected against capture. Each task below has an iOS and an Android PR.

#### M5-01 App foundation
**Branches:** `feature/ios-app-foundation`, `feature/android-app-foundation` · **PR:** iOS — · Android — · **FS:** NFR-03, NFR-07 · **TS:** §9.1, §6.3

**Mockups:** [Mobile mockups](mockups/mobile-app.html): navigation, tab bar, design tokens.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Navigation shell and design tokens follow `docs/mockups/mobile-app.html`.
- [ ] The API client adds the access token, refreshes once on 401 and returns to sign-in when refresh fails.
- [ ] Tokens are stored in the Keychain / Keystore-backed storage.
- [ ] The install ID survives reinstalling the app (Keychain / `ANDROID_ID`).
- [ ] Every request sends `X-App-Version` and `X-Platform`; `426` shows an "update the app" screen.
- [ ] API error codes map to texts from the String Catalog / `strings.xml`.

#### M5-02 Sign-in, device limit and terms
**Branches:** `feature/ios-sign-in`, `feature/android-sign-in` · **PR:** iOS — · Android — · **FS:** FR-AUTH-02, FR-AUTH-03, FR-AUTH-04, FR-AUTH-06, FR-AUTH-07

**Mockups:** [Mobile §1](mockups/mobile-app.html#g-account): sign in, terms and privacy, declined terms, device limit reached.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The user signs in with email and password; wrong credentials show a message.
- [ ] "Forgot password" sends the request and shows a confirmation.
- [ ] On `DEVICE_LIMIT_REACHED` the user sees their devices (model, last use), signs one out and continues signing in.
- [ ] Terms and privacy are shown on first sign-in and when a new version is pending; declining leaves only sign-out or account deletion.
- [ ] The user stays signed in after closing and reopening the app.

#### M5-03 My courses and course screen
**Branches:** `feature/ios-courses`, `feature/android-courses` · **PR:** iOS — · Android — · **FS:** FR-COURSE-01, FR-COURSE-02, FR-COURSE-03, FR-COURSE-04

**Mockups:** [Mobile §3](mockups/mobile-app.html#g-courses): my courses, no courses, course; [§2](mockups/mobile-app.html#g-home): home (shell).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Content is loaded with ETag and cached locally; the app opens with cached content without a connection.
- [ ] My courses lists enabled courses with cover and title.
- [ ] With no courses, the empty-state message and the school's contact email are shown, with no purchase link.
- [ ] The course screen shows the description and sections with exercises (thumbnail, title, level).
- [ ] After access is disabled, the course disappears on the next load (including pull-to-refresh).

#### M5-04 Exercise screen and photo viewer
**Branches:** `feature/ios-exercise-screen`, `feature/android-exercise-screen` · **PR:** iOS — · Android — · **FS:** FR-EX-01, FR-EX-03, FR-EX-07

**Mockups:** [Mobile §4](mockups/mobile-app.html#g-exercise): exercise, exercise scrolled, photo viewer.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] All exercise fields are shown; empty optional fields are hidden.
- [ ] Prerequisites are links to the prerequisite exercises.
- [ ] Previous / next move within the section and are disabled at its ends.
- [ ] Photo thumbnails appear under the goal in the admin's order; the row is hidden without photos.
- [ ] Tapping a thumbnail opens a fullscreen viewer with caption and "n of N", swipe between photos and pinch to zoom.
- [ ] Downloaded photos are cached on disk and deleted on sign-out.

#### M5-05 Video player
**Branches:** `feature/ios-player`, `feature/android-player` · **PR:** iOS — · Android — · **FS:** FR-EX-02, FR-VID-06, FR-VID-09 · **TS:** §8.3, §8.4

**Mockups:** [Mobile §4](mockups/mobile-app.html#g-exercise): exercise (player), fullscreen player.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The poster appears immediately when the exercise screen opens.
- [ ] Play/pause, seek, fullscreen in landscape, and 1×, 0.5× and 0.25× speed work.
- [ ] The key is fetched with the user's access token (resource loader / custom `DataSource`); playback fails on a signed-out device.
- [ ] An expired playlist link is renewed by requesting playback again.
- [ ] Tap-to-first-frame is recorded; on a real phone over 4G it is ≤ 1.5 s in at least 9 of 10 starts.

#### M5-06 Screen capture protection
**Branches:** `feature/ios-capture-protection`, `feature/android-capture-protection` · **PR:** iOS — · Android — · **FS:** FR-VID-08 · **TS:** §8.6

**Mockups:** [Mobile mockups](mockups/mobile-app.html): every frame marked “Capture protected”.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Android: screenshots and recordings of the exercise screen and fullscreen player are blocked (`FLAG_SECURE`); other screens can be captured.
- [ ] iOS: when screen recording or mirroring starts, the video pauses, is hidden and a short message appears; it can play again when capture stops.
- [ ] The protection is a reusable component, so the M7 runner screens use the same one.

#### M5-07 Exercise browser
**Branches:** `feature/ios-exercise-browser`, `feature/android-exercise-browser` · **PR:** iOS — · Android — · **FS:** FR-EX-05

**Mockups:** [Mobile §4](mockups/mobile-app.html#g-exercise): exercise browser.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The browser lists all exercises of the enabled courses and no generic exercises.
- [ ] Search by title is case-insensitive; filters by skill category, level and equipment can be combined.
- [ ] Search and filters are kept when returning from an exercise.

**Exit check:** on both platforms against staging: an invited user signs in, sees only enabled courses, plays videos at all speeds and views photos; a 4th device sees the device list; screen recording does not show video.

### M6 — User data and sync

**Goal:** dogs, workouts and plans created on one phone appear on another; done marks and course progress work; the admin sees usage counts.

#### M6-01 User data API
**Branch:** `feature/user-data-api` · **PR:** — · **FS:** FR-DOG-01, FR-DOG-04, FR-WORK-01, FR-WORK-02, FR-PLAN-01 · **TS:** §4.4, §5.2

- [ ] Migrations create the user-data tables of TS §4.4 with a global version sequence and tombstones.
- [ ] `PUT`/`DELETE` for dogs, workouts (with items) and plans are idempotent by client UUID (the same `PUT` twice gives one row).
- [ ] Dogs require name, date of birth and experience level.
- [ ] The later-arriving write wins, regardless of device clocks (test).
- [ ] A user can never read or change another user's rows (test).
- [ ] Plans expand into entries: once, or weekly on chosen weekdays until an end date or for N weeks (unit tests); changing a plan re-expands its future entries.
- [ ] Deleting a dog removes its sessions, items, notes, plans, entries and done marks and queues deletion of its audio and photo.
- [ ] Deleting a workout removes its plans and future entries; past sessions keep the workout name with `workout_id = NULL`.

#### M6-02 Sync endpoint
**Branch:** `feature/sync-api` · **PR:** — · **FS:** FR-SYNC-01 · **TS:** §9.4

- [ ] `GET /sync?cursor=0` returns all of the user's rows; a later cursor returns only changed rows and tombstones.
- [ ] Large results are paged with a next cursor.
- [ ] `POST /dogs/{id}/photo-upload` returns a pre-signed upload URL.

#### M6-03 Local store, outbox and sync in the apps
**Branches:** `feature/ios-local-store-sync`, `feature/android-local-store-sync` · **PR:** iOS — · Android — · **FS:** FR-SYNC-01 · **TS:** §9.1, §9.4

- [ ] Every local change writes the entity and an outbox entry in one transaction.
- [ ] The uploader sends outbox entries in order with backoff, only with network, and continues after an app restart.
- [ ] The app pulls on start, on return to foreground, after pushing and on pull-to-refresh.
- [ ] A change made offline on phone A appears on phone B after A is online and B refreshes.
- [ ] After conflicting edits on two phones, both show the last change that reached the server.

#### M6-04 Dogs and suitability warnings
**Branches:** `feature/ios-dogs`, `feature/android-dogs` · **PR:** iOS — · Android — · **FS:** FR-DOG-01, FR-DOG-02, FR-DOG-03, FR-DOG-04

**Mockups:** [Mobile §5](mockups/mobile-app.html#g-dogs): dogs list, dog form, delete confirmation; [§2](mockups/mobile-app.html#g-home): switch selected dog, home before adding a dog; [§4](mockups/mobile-app.html#g-exercise): exercise with suitability warning.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The user adds and edits dogs with required and optional fields, including a photo.
- [ ] With more than one dog, the selected dog is picked on the home screen and remembered.
- [ ] Deleting a dog asks for confirmation that says what will be lost.
- [ ] The exercise screen shows a warning with contraindications when the dog is younger than the minimum age or the level does not suit the dog (FS table); it does not block anything.

#### M6-05 Workout editor
**Branches:** `feature/ios-workouts`, `feature/android-workouts` · **PR:** iOS — · Android — · **FS:** FR-WORK-01, FR-WORK-02, FR-WORK-03, FR-WORK-09, FR-EX-06

**Mockups:** [Mobile §6](mockups/mobile-app.html#g-workouts): workouts list, workout editor, add to workout.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The user creates, renames and deletes workouts.
- [ ] "Add to workout" works from the exercise screen and the browser, also for done exercises, and shows the suitability warning.
- [ ] Items are reordered by dragging; sets, reps or duration and rest are edited per item, starting from the exercise defaults.
- [ ] Warm-up and cool-down appear as one collapsible item each, showing the current blocks, and cannot be edited.
- [ ] Exercises no longer visible are shown as "not available" and return when visible again.
- [ ] Deleting a scheduled workout warns and removes its future plan entries.

#### M6-06 Done marks and course progress
**Branches:** `feature/ios-done-marks`, `feature/android-done-marks` · **PR:** iOS — · Android — · **FS:** FR-EX-04, FR-COURSE-05, FR-WORK-11

**Mockups:** [Mobile §3](mockups/mobile-app.html#g-courses): my courses, course (progress, done marks); [§4](mockups/mobile-app.html#g-exercise): exercise browser.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The course screen and the browser show a done mark and the last-done date for the selected dog.
- [ ] Switching the selected dog updates marks and progress.
- [ ] My courses and the course screen show "X of Y exercises done", counting only published course exercises.
- [ ] Generic exercises never get done marks or count in progress.
- [ ] Verified with done marks from a test fixture; end-to-end with real sessions in M7.

#### M6-07 Admin usage counts
**Branch:** `feature/content-usage` · **PR:** — · **FS:** FR-ADM-CONT-07 · **TS:** §7

**Mockups:** [Admin §3](mockups/admin-web-app.html#g-content): courses list with unpublish confirmation.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] `GET …/usage` returns the number of distinct users whose workouts contain the course or exercise.
- [ ] Before unpublishing or deleting a course or exercise, the admin sees this number in the confirmation dialog.
- [ ] The count is correct for a fixture with several users and duplicate items.
- [ ] The course page shows how many workouts contain the course's exercises ("In users' workouts", Admin §3 course detail).

**Exit check:** a dog and a workout created offline on phone A (iOS) appear on phone B (Android) after both are online.

### M7 — Running a workout

**Goal:** a user runs a workout at the field, with or without signal, and the session reaches the server.

#### M7-01 Sessions API
**Branch:** `feature/sessions-api` · **PR:** — · **FS:** FR-LOG-01, FR-LOG-05, NFR-10 · **TS:** §4.4, §5.2, §9.4

- [ ] `PUT /sessions/{id}` with items and text notes is idempotent.
- [ ] A rating on a warm-up or cool-down item is refused with 400.
- [ ] `POST /sessions/{id}/audio-uploads` returns pre-signed PUT URLs into the private bucket.
- [ ] `POST /sessions/{id}/complete` sets the session complete, updates done marks from completed course items and sets `last_trained_at`; calling it twice changes nothing.
- [ ] `PUT`/`DELETE /notes/{id}` edit and delete notes; `GET /notes/{id}/audio` returns a 5-minute signed URL only to the owner.
- [ ] Sessions keep exercise and workout names after the exercise or workout is deleted.

#### M7-02 Workout runner
**Branches:** `feature/ios-runner`, `feature/android-runner` · **PR:** iOS — · Android — · **FS:** FR-WORK-04, FR-WORK-09

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): equipment checklist, warm-up exercise, exercise in training mode.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] A workout is started with a chosen dog (default: selected dog), showing suitability warnings.
- [ ] The run is built from the current warm-up block, the workout items and the current cool-down block; unavailable items are marked and skipped.
- [ ] The equipment checklist lists the equipment of all available exercises.
- [ ] Each exercise shows video, steps and sets/reps with Next / Previous; the screen stays awake.
- [ ] Run state is saved after every change; after force-closing the app, the run resumes at the same exercise and set.
- [ ] Runner screens use the capture protection from M5-06.

#### M7-03 Training mode
**Branches:** `feature/ios-training-mode`, `feature/android-training-mode` · **PR:** iOS — · Android — · **FS:** FR-WORK-05, FR-WORK-06

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): exercise in training mode, rest timer, timed exercise.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] A set/repetition counter is shown; timed exercises have a countdown and the set counts when it ends.
- [ ] A rest timer with the item's rest time starts after each set.
- [ ] A sound and a voice cue play at rest end and at the next exercise; cues can be muted per device.
- [ ] Timers stay correct after 5 minutes in the background.
- [ ] Completing all sets, or tapping "Done", marks a course exercise done for the dog; skipped exercises are not marked.

#### M7-04 Video preloading
**Branches:** `feature/ios-preload`, `feature/android-preload` · **PR:** iOS — · Android — · **FS:** FR-VID-07, FR-SYNC-02 · **TS:** §8.5

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): timed exercise, offline.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] While the equipment checklist is shown, the whole first video (720p) and its key are preloaded; while an exercise runs, the next one is.
- [ ] In airplane mode, a preloaded video plays.
- [ ] A video that cannot load shows a short message; steps and counters stay usable.
- [ ] Preloaded files are in private app storage and are deleted when the workout ends and on the next app start; keys are never written to disk.

#### M7-05 Skip, rating and notes
**Branches:** `feature/ios-rating-notes`, `feature/android-rating-notes` · **PR:** iOS — · Android — · **FS:** FR-WORK-07, FR-WORK-10, NFR-09

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): warm-up exercise (skip), rate and note.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The user skips a single exercise or a whole warm-up or cool-down block.
- [ ] After each course exercise the user can give 1–5 stars, write a note or record an audio note (stops automatically at 2 minutes, can be played back before saving).
- [ ] Warm-up and cool-down exercises offer no rating.
- [ ] Microphone permission is asked only when the first audio note is recorded; if denied, text notes still work.

#### M7-06 Session save and upload
**Branches:** `feature/ios-session-upload`, `feature/android-session-upload` · **PR:** iOS — · Android — · **FS:** FR-WORK-08, FR-SYNC-02, FR-SYNC-03, NFR-06

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): workout finished; [§9](mockups/mobile-app.html#g-history): history (not yet uploaded).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Finishing or leaving a workout saves the session locally with local date, start time, duration, item results, sets/reps done, ratings and notes.
- [ ] The outbox uploads session, audio files and `complete`, also after an app restart.
- [ ] A session recorded offline uploads automatically when the connection returns.
- [ ] Sessions not yet uploaded are marked in the history; signing out with pending data shows a warning.
- [ ] Done marks update on the phone at once and appear on a second device after sync.

**Exit check:** field test: start a workout, switch to airplane mode after the checklist, finish with ratings and audio notes, go online — the session uploads and done marks appear on a second phone.

### M8 — Plan, history, statistics, settings

**Goal:** the user plans training, gets reminders, reviews history and statistics, and manages settings.

#### M8-01 Statistics, feedback and account deletion API
**Branch:** `feature/dog-stats-api` · **PR:** — · **FS:** FR-LOG-04, FR-FEED-01, FR-AUTH-05 · **TS:** §4.4, §5.2, §11

- [ ] `GET /dogs/{id}/stats?from=&to=` returns sessions and minutes per ISO week, most-done exercises and average rating per exercise per week, for the owner only.
- [ ] `POST /feedback` stores text, app version and platform.
- [ ] `DELETE /me` deletes the user and all their data and queues deletion of all their stored files (checked in the database and the bucket).

#### M8-02 Plans, Today and calendar
**Branches:** `feature/ios-plans`, `feature/android-plans` · **PR:** iOS — · Android — · **FS:** FR-PLAN-01, FR-PLAN-02, FR-PLAN-03, FR-PLAN-05, FR-PLAN-06

**Mockups:** [Mobile §8](mockups/mobile-app.html#g-plan): calendar (month, week), schedule sheet; [§2](mockups/mobile-app.html#g-home): home with Today.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The schedule sheet plans a workout for a dog once, or weekly on chosen weekdays until a date or for N weeks, with an optional reminder time; plans can be removed.
- [ ] Today on the home screen shows today's entries for the selected dog with a start button.
- [ ] The calendar shows planned and completed workouts per dog in week and month views.
- [ ] An entry counts as completed when a session of that workout with that dog is saved on that local date, however it was started.
- [ ] Dates follow the phone's time zone.

#### M8-03 Reminders
**Branches:** `feature/ios-reminders`, `feature/android-reminders` · **PR:** iOS — · Android — · **FS:** FR-PLAN-04, NFR-09 · **TS:** §9.5

**Mockups:** [Mobile §8](mockups/mobile-app.html#g-plan): schedule sheet (reminder); [§10](mockups/mobile-app.html#g-settings): settings (reminders switch).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Local notifications are scheduled for the next 14 days at the reminder time in local time.
- [ ] They are rescheduled after each sync and after a time-zone change; on Android also after a reboot.
- [ ] Reminders are switched on or off per device in Settings.
- [ ] Notification permission is asked when the first reminder is set; if denied, the app works and Settings explains why reminders are off.

#### M8-04 History, exercise history and statistics
**Branches:** `feature/ios-history`, `feature/android-history` · **PR:** iOS — · Android — · **FS:** FR-LOG-02, FR-LOG-03, FR-LOG-04, FR-LOG-05

**Mockups:** [Mobile §9](mockups/mobile-app.html#g-history): history, session detail, statistics; [§4](mockups/mobile-app.html#g-exercise): exercise scrolled (exercise history).

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] History lists the selected dog's sessions, newest first.
- [ ] Session detail shows exercises with results, sets, ratings and notes, and plays audio notes.
- [ ] Written notes can be edited and notes deleted afterwards.
- [ ] The exercise screen shows past ratings and notes for the selected dog.
- [ ] Statistics show sessions and training time per week, most-done exercises and average rating over time.
- [ ] Sessions of deleted exercises still show their names.

#### M8-05 Settings and feedback
**Branches:** `feature/ios-settings`, `feature/android-settings` · **PR:** iOS — · Android — · **FS:** FR-SET-01, FR-FEED-01, FR-AUTH-05, FR-AUTH-08

**Mockups:** [Mobile §10](mockups/mobile-app.html#g-settings): more, settings, sign out with pending uploads, send feedback.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Settings show the account email, change password (other devices are signed out), reminder and audio-cue switches (per device), and signed-in devices with sign-out.
- [ ] Sign-out warns if data is not yet uploaded.
- [ ] Delete account asks for confirmation, deletes the account and returns to sign-in.
- [ ] Terms, privacy policy and contact are reachable; the feedback form sends text.

**Exit check:** a weekly plan for 4 weeks shows on both phones, a reminder fires at local time, and a session saved that day completes the entry.

### M9 — Admin completion

**Goal:** all remaining admin functions.

#### M9-01 Feedback list
**Branch:** `feature/admin-feedback` · **PR:** — · **FS:** FR-ADM-FEED-01

**Mockups:** [Admin §6](mockups/admin-web-app.html#g-other): feedback.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Feedback is listed newest first with the user's name and email, paginated.

#### M9-02 Statistics dashboard
**Branch:** `feature/admin-dashboard` · **PR:** — · **FS:** FR-ADM-STAT-01, FR-ADM-STAT-02 · **TS:** §11

**Mockups:** [Admin §2](mockups/admin-web-app.html#g-dash): dashboard.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] The dashboard shows active users (7 / 30 days), sessions per week, most-trained exercises and drop-off (users with access and no session for 14 days or more, or never).
- [ ] Filters by course and period work.
- [ ] Values match hand-computed totals for a test fixture.
- [ ] A test asserts that no admin endpoint returns a user's dogs, sessions, ratings or notes.
- [ ] Deleting a dog or an account changes the totals.

#### M9-03 Admins and terms
**Branch:** `feature/admin-admins-terms` · **PR:** — · **FS:** FR-ADM-AUTH-02, FR-AUTH-03

**Mockups:** [Admin §6](mockups/admin-web-app.html#g-other): admins and legal; [§1](mockups/admin-web-app.html#g-auth): two-factor setup.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Admins are listed; a new admin is invited by email, sets a password and enrols TOTP on first sign-in.
- [ ] An admin can be disabled; the last active admin cannot be disabled.
- [ ] The terms page publishes new terms and privacy versions; app users must accept them on next start.

#### M9-04 Remaining user actions
**Branch:** `feature/admin-user-actions` · **PR:** — · **FS:** FR-ADM-USER-05, FR-ADM-USER-07

**Mockups:** [Admin §5](mockups/admin-web-app.html#g-users): user detail, change email / block / delete confirmations.

- [ ] Screens match the listed mockups in layout, content and states (rule 3.2.6).
- [ ] Deleting a user asks for confirmation and deletes the user and all their data like `DELETE /me`.
- [ ] The admin changes a user's email from the user page.
- [ ] Block and unblock are shown with clear status on the user page.
- [ ] Playwright test: create user → enable course → block → unblock → delete.

**Exit check:** all admin pages of TS §10 exist and pass their Playwright tests.

### M10 — Hardening and release

**Goal:** the system is secure, backed up, in production and in both stores.

#### M10-01 Rate limits
**Branch:** `feature/rate-limits` · **PR:** — · **TS:** §14

- [ ] Login, password forgot/reset, invitation pages, TOTP, key and playlist endpoints are limited per IP and per user.
- [ ] Exceeding a limit returns 429 with `Retry-After`; limits are configurable.

#### M10-02 Security review
**Branch:** `chore/security-review` · **PR:** — · **FS:** NFR-03, NFR-10 · **TS:** §14

- [ ] The TS §14 checklist is completed and stored in `docs/`; findings are fixed on `fix/…` branches.
- [ ] HSTS and security headers are set on all hosts.
- [ ] Sample logs contain no passwords, tokens, keys, note contents or unmasked emails.
- [ ] Bucket policies verified: private bucket not readable without a signed URL; media bucket readable only through the CDN.
- [ ] The dependency scan shows no open high or critical issues.

#### M10-03 Production infrastructure
**Branch:** `chore/production-infra` · **PR:** — · **FS:** NFR-04 · **TS:** §15

- [ ] Production runs in the EU on the chosen hosting option.
- [ ] `api.`, `media.`, `admin.` and `account.` domains have TLS; a CDN with long TTLs serves media.
- [ ] Secrets are in the host's secret store.
- [ ] Alerts exist for API health, failed jobs and storage capacity; logs are kept 30 days.
- [ ] A tag on `main` deploys to production.

#### M10-04 Backups
**Branch:** `chore/backups` · **PR:** — · **FS:** NFR-05 · **TS:** §14

- [ ] Daily encrypted database dumps and private-bucket copies go to a second EU location and expire after 30 days.
- [ ] A restore into a scratch environment was done and documented.

#### M10-05 End-to-end tests
**Branch:** `chore/e2e-tests` · **PR:** — · **TS:** §16.3

- [ ] Playwright covers: create exercise, upload video, publish, enable course for a user; it runs in CI against the compose stack.
- [ ] XCUITest and Compose UI tests cover sign-in, running a workout and offline session upload.

#### M10-06 Field and browser tests
**Branch:** `docs/field-test-report` · **PR:** — · **FS:** NFR-01, NFR-02 · **TS:** §16.3

- [ ] The manual tests of TS §16.3 (4G start time, loss of signal, capture protection, device limit and reinstall) pass on an iOS 17 and a current iOS phone and on an Android 10 and a current Android phone.
- [ ] The admin works in current Chrome, Edge, Safari and Firefox.
- [ ] Results are recorded in `docs/test-reports/`.

#### M10-07 Store release
**Branch:** `chore/mobile-release` · **PR:** — · **FS:** NFR-08, NFR-11

- [ ] fastlane lanes build and upload to TestFlight and the Play internal track.
- [ ] Store listings, privacy labels and the Play data-safety form are filled in.
- [ ] Review notes explain that content is bought outside the app and include a test account; the apps contain no purchase buttons or links.
- [ ] The privacy policy states the legal basis for statistics (decision FS Q9).
- [ ] Both apps are approved in their stores.

#### M10-08 Launch
**Branch:** `chore/launch` · **PR:** — · **FS:** NFR-04

- [ ] The first course(s) are loaded and published in production (decision FS Q2).
- [ ] All tasks M0-01 to M10-07 are done.
- [ ] The repository owner merges the release PR `mvp` → `main`; `main` is tagged and deployed.

---

## 5. Parallel tracks

```
             M0    M1    M2    M3    M4    M5    M6    M7    M8    M9    M10
Backend      ███   ███   ███   ███   ███   ░M6   ░M7   ░M8   ███   ...   ███
Admin web    ███   ███   ███   ███   ███         ███         ███         ███
iOS          ███   (spike)                 ███   ███   ███   ███         ███
Android      ███                           ███   ███   ███   ███         ███
                                     ░ = backend building the next milestone's API
```

- M0 is shared. M1–M4 are backend and admin; mobile developers use this time for M5-01 and the player against the M3 endpoints.
- From M5 on, the backend delivers each milestone's API tasks one step ahead (B2), then moves to M9.
- iOS and Android start each app task together; the task is done when both PRs are merged.
- With fewer people than tracks, the same order is followed sequentially; the order of milestones does not change.

---

## 6. Definition of done (per PR)

1. Branch cut from current `mvp`, one task (or one platform of an app task) per branch, PR into `mvp` (CLAUDE.md).
2. PR title starts with the task ID; the PR fills in the task's PR field and ticks the acceptance criteria it meets (section 3.2).
3. Lint, type-check and build pass in CI; for API changes the regenerated `openapi.json` is committed.
4. Tests per TS §16.3 cover the acceptance criteria that can be automated; manual checks are described in the PR. UI PRs include screenshots next to the mockup screens they implement.
5. Texts outside code (NFR-07); no secrets in the repository; no personal data in logs.
6. Reviewed, squash-merged, branch deleted; staging deploy succeeds.

---

## 7. Traceability

Milestone where each FS requirement is **complete end to end**. Earlier milestones may build parts of it (for example the API in M1 for app sign-in in M5); the tasks name every requirement they touch.

| Milestone | FS requirements |
|---|---|
| M1 | FR-AUTH-01, FR-ADM-AUTH-01, FR-ADM-USER-02, NFR-03 |
| M2 | FR-ADM-CONT-01, FR-ADM-CONT-03, FR-ADM-CONT-05, FR-ADM-CONT-06, FR-ADM-CONT-09 |
| M3 | FR-ADM-CONT-02, FR-ADM-CONT-04, FR-ADM-CONT-08, FR-VID-01, FR-VID-02, FR-VID-03, FR-VID-04, FR-VID-05 |
| M4 | FR-ADM-USER-01, FR-ADM-USER-03, FR-ADM-USER-04, FR-ADM-USER-06, FR-VID-10 |
| M5 | FR-AUTH-02, FR-AUTH-03, FR-AUTH-04, FR-AUTH-06, FR-AUTH-07, FR-COURSE-01, FR-COURSE-02, FR-COURSE-03, FR-COURSE-04, FR-EX-01, FR-EX-02, FR-EX-03, FR-EX-05, FR-EX-07, FR-VID-06, FR-VID-08, FR-VID-09, NFR-07 |
| M6 | FR-DOG-01, FR-DOG-02, FR-DOG-03, FR-DOG-04, FR-WORK-01, FR-WORK-02, FR-WORK-03, FR-WORK-09, FR-WORK-11, FR-EX-04, FR-EX-06, FR-COURSE-05, FR-SYNC-01, FR-ADM-CONT-07 |
| M7 | FR-WORK-04, FR-WORK-05, FR-WORK-06, FR-WORK-07, FR-WORK-08, FR-WORK-10, FR-LOG-01, FR-SYNC-02, FR-SYNC-03, FR-VID-07, NFR-06, NFR-09, NFR-10 |
| M8 | FR-PLAN-01, FR-PLAN-02, FR-PLAN-03, FR-PLAN-04, FR-PLAN-05, FR-PLAN-06, FR-LOG-02, FR-LOG-03, FR-LOG-04, FR-LOG-05, FR-FEED-01, FR-SET-01, FR-AUTH-05, FR-AUTH-08 |
| M9 | FR-ADM-AUTH-02, FR-ADM-USER-05, FR-ADM-USER-07, FR-ADM-FEED-01, FR-ADM-STAT-01, FR-ADM-STAT-02 |
| M10 | NFR-01, NFR-02, NFR-04, NFR-05, NFR-08, NFR-11 |

All 82 FR and 11 NFR identifiers of FS sections 5–9 appear exactly once in this table.

---

## 8. Risks to the plan

| # | Risk | Mitigation in this plan |
|---|---|---|
| IP-01 | Offline AES-128 HLS on iOS (TS R-04) does not work as designed. | Spike M0-09, before M7-04 depends on it; fallback decided then. |
| IP-02 | HEIC cannot be processed on the server (TS R-09). | Spike M0-10; fallback is browser-side conversion in M2-05. |
| IP-03 | No Mac available for iOS work and signing (TS R-05). | Mac access and macOS CI runner arranged in M0 (M0-06, M0-08). |
| IP-04 | iOS and Android drift apart (TS R-07). | App tasks share one set of acceptance criteria and are done only when both PRs are merged. |
| IP-05 | Open decisions (section 2) arrive late and block a milestone. | Defaults listed per decision; decisions reviewed at the start of every milestone. |
| IP-06 | Video start time misses FR-VID-06 on real networks. | Measured on a real phone over 4G in M5-05, not first in M10. |
| IP-07 | Scope creep from FS §10 proposals. | B6 and rule 3.2.5: new work needs a task in this plan first. |
| IP-08 | App store review rejects the app for content bought elsewhere (NFR-08). | No purchase wording from M5 on; first TestFlight / internal build submitted for review during M8; review notes in M10-07. |

Effort and dates are not estimated yet because the team size is not known; they will be added in a later version of this plan.
