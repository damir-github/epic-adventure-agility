# Epic Adventure Agility — Implementation Plan

| | |
|---|---|
| **Document** | Implementation plan (MVP) |
| **Version** | 0.1 (draft, for refinement) |
| **Date** | 2026-12-10 |
| **Status** | Draft |
| **Based on** | [Functional specification](functional-specification.md) v0.9 (FS), [Technical specification](technical-specification.md) v0.2 (TS) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-10 | First draft: build principles, decisions needed, milestones M0–M10 with branches and exit criteria, parallel tracks, definition of done, traceability to the FS, risks. |

---

## 1. Introduction

### 1.1 Purpose

This document describes **in what order** the MVP is built. The FS says *what*, the TS says *how*; this plan splits the work into milestones and feature branches so that every step leaves `mvp` building and testable. If this plan and the specifications disagree, the specifications win and this plan is corrected.

### 1.2 Build principles

| # | Principle | In practice |
|---|---|---|
| B1 | **API first** | Each feature starts with the API and its OpenAPI contract (TD-03). Clients use only endpoints that are merged into `mvp` and present in the committed contract. |
| B2 | **Backend one milestone ahead** | The backend and admin web app work on milestone *n+1* while the mobile apps build milestone *n*, so the apps never wait for an endpoint. |
| B3 | **Two apps, one checklist** | iOS and Android implement the same milestone in parallel against the same contract and screen list (TS §9.2); a shared feature checklist per milestone keeps them in step (TD-01, R-07). |
| B4 | **Risky things first** | Unknowns that could change the design (offline HLS on iOS, HEIC processing) are proven in spikes in M0, before features depend on them. |
| B5 | **Admin before app** | Content can only be shown in the app once it can be created in the admin web app; content milestones (M2–M4) come before the app browse milestone (M5). |
| B6 | **MVP only** | FS §10 proposals stay out. New ideas go into the FS as proposals, not into branches. |

### 1.3 Milestones at a glance

| # | Milestone | Main parts |
|---|---|---|
| M0 | Foundations and spikes | Monorepo, local stack, CI, skeletons, iOS HLS and HEIC spikes |
| M1 | Accounts and authentication | Admin sign-in + TOTP, users, invitations, app tokens, devices, terms |
| M2 | Content authoring | Courses, sections, exercises, generic exercises, blocks, photos |
| M3 | Video pipeline and protected playback | Upload, transcoding, encryption, playlists, keys, admin preview; first staging deploy |
| M4 | Access and content delivery | Course access + audit, `GET /content`, photo delivery, admin user pages |
| M5 | Apps: sign-in and browse | Auth screens, courses, exercise screen, player, photos, browser, capture protection |
| M6 | User data and sync | Dogs, workouts, plans, sync, local database and outbox |
| M7 | Running a workout | Runner, preloading, training mode, ratings and notes, session upload |
| M8 | Plan, history, statistics, settings | Calendar, reminders, history, per-dog stats, settings, feedback |
| M9 | Admin completion | Feedback, dashboard, admins, terms, remaining user actions |
| M10 | Hardening and release | Security, backups, production hosting, field tests, store release |

---

## 2. Decisions needed

Open questions from FS §11 and TS §18.1 that block a milestone. Each must be decided before the milestone that needs it starts; until then the default in the last column is used.

| Decision | Source | Needed by | Default if not decided |
|---|---|---|---|
| Minimum OS versions (NFR-01 literally means iOS 26 / Android 16) | TS R-06 | M0 | iOS 17+, Android 10+ (minSdk 29) as TS R-06 recommends |
| Warm-up / cool-down: one block each, or one per level | FS Q7, TS T3 | M2 | One block per kind (TS §4.2) |
| Skill categories list | FS Q6 | M2 | Admin-maintained list, seeded with placeholders |
| Hosting option A, B or C (staging) | FS Q1, TS T1 | M3 | Option B for staging |
| App telemetry for video start time and crashes | FS Q9, TS T5 | M5 | No third-party telemetry; start-time metric logged only in internal builds |
| Branding: app name, logo, colours | FS Q5 | M5 | Neutral design tokens, replaced later |
| Rating scale: 1–5 stars or three values | FS Q8, TS T4 | M6 | 1–5 stars (FR-WORK-07) |
| Empty-state wording | FS Q3 | M5 | Message + contact email only (NFR-08) |
| Offline downloads in the MVP | FS Q4, TS T2 | M7 | No (P-01 stays a proposal) |
| Legal basis for statistics (privacy policy text) | FS Q9, NFR-11 | M10 | Must be decided; release is blocked without it |
| Hosting option for production | FS Q1, TS T1 | M10 | Same as staging |
| First course(s) and exercises | FS Q2 | M10 | Must be decided; content is loaded before release |

---

## 3. Milestones

Every milestone lists its branches (each one a pull request into `mvp`, per CLAUDE.md), its scope with TS sections and FS requirement IDs, and exit criteria. Branch lists are a guide; a large branch may be split further.

### M0 — Foundations and spikes

**Goal:** an empty but complete repository where API, worker and admin run locally on Windows, CI checks every PR, and the two biggest technical unknowns are resolved.

| Branch | Scope |
|---|---|
| `chore/monorepo-setup` | pnpm workspace with the layout of TS §3.3 (`apps/api`, `apps/admin`, `apps/ios`, `apps/android`, `packages/api-contract`, `packages/config`, `infra/`); shared tsconfig, ESLint, Prettier; `.editorconfig`; cross-platform scripts (NFR-07: texts outside code from the start). |
| `chore/local-stack` | `infra/docker-compose.yml` with PostgreSQL 17, Redis 7, MinIO (buckets `private` and `media`), Mailpit; `.env.example`; setup notes in `infra/README.md`. |
| `chore/api-skeleton` | NestJS app with config validation, pino logging with request IDs, health endpoint, error format and codes (TS §5.1), `X-App-Version` / `426 UPGRADE_REQUIRED` handling, Prisma with a baseline migration, BullMQ wiring and a separate worker entry point, Jest + Supertest setup. |
| `chore/api-contract` | OpenAPI 3.1 generation from `@nestjs/swagger` into `packages/api-contract/openapi.json`, generated TypeScript client, CI check that the committed contract is unchanged. |
| `chore/admin-skeleton` | React 19 + Vite + React Router + TanStack Query shell using the generated client; layout from `docs/mockups/admin-web-app.html`; separate route group for public account pages; Playwright setup. |
| `chore/ios-skeleton` | Xcode project (SwiftUI, Swift 6), `swift-openapi-generator`, GRDB, String Catalog, module folders of TS §9.1, design tokens from `docs/mockups/mobile-app.html`. |
| `chore/android-skeleton` | Gradle project (Compose, Material 3, Hilt, Room), OpenAPI Generator client, `strings.xml`, same modules and tokens. |
| `chore/setup-ci` | GitHub Actions per TS §16.1: TypeScript (lint, type-check, tests with service containers, admin build, contract check), Android (lint, unit tests, debug build), iOS (build + tests on macOS, only when `apps/ios` changes). |
| `docs/spike-ios-offline-hls` | **Spike R-04:** download an AES-128 HLS asset with `AVAssetDownloadURLSession`, serve the key through `AVAssetResourceLoaderDelegate` (`eaakey://`), play offline. Result and chosen approach (or the localhost-proxy fallback) written to `docs/spikes/`. |
| `docs/spike-heic-processing` | **Spike R-09:** worker image with libvips + libheif decoding HEIC in `sharp`; otherwise decide on browser-side HEIC→JPEG. Result in `docs/spikes/`. |

**Exit criteria:** `docker compose up` plus `pnpm dev` runs API, worker and admin on a Windows machine; both mobile skeletons build in CI and call the health endpoint; CI is green and required on PRs into `mvp`; both spikes have a written result; CLAUDE.md lists the build commands.

### M1 — Accounts and authentication

**Goal:** admins can sign in with TOTP and create users; users can set a password on the web page and sign in through the API with device registration, token rotation and terms acceptance.

**TS:** §4.1, §5.2 (Auth, Me, Devices), §5.3 (Auth, Users partly), §6.1–6.4, §12 (`email.send`, `devices.release`, `tokens.cleanup`), §13, §14 (passwords).

| Branch | Scope |
|---|---|
| `feature/admin-auth` | `admins`, `admin_sessions`; email + password (argon2id) + TOTP with forced enrolment; session cookie + CSRF; first admin created by a seed/CLI command; admin sign-in pages. |
| `feature/email-service` | `Mailer` interface (SMTP to Mailpit locally), `email.send` job with retries, templates of TS §13 (texts outside code). |
| `feature/user-invitations` | `users`, `invitations`; admin create user + resend invitation (API and a minimal users page); public set-password page with password rules. |
| `feature/app-auth-tokens` | `devices`, `refresh_tokens`; `POST /auth/login|refresh|logout`; EdDSA access JWT; refresh rotation with reuse detection; install-ID reuse; device limit 3 with `409 DEVICE_LIMIT_REACHED` and login ticket; `GET/DELETE /devices`. |
| `feature/revocation-cache` | Redis `user:{id}` / `device:{id}` cache with invalidation on change; auth guard used by all app endpoints; block/unblock endpoints (sign-out everywhere). |
| `feature/password-reset` | `password_resets`; forgot (always 202), public reset page (revokes all devices), in-app change password (revokes other devices); admin change of a user's email with emails to both addresses. |
| `feature/terms` | `terms_versions`, `terms_acceptances`; `GET /me`, `POST /me/terms/accept`; `403 TERMS_NOT_ACCEPTED` gate; admin endpoint to publish a version. |
| `feature/auth-jobs` | `devices.release` (60 days) and `tokens.cleanup` scheduled jobs. |

**FS:** backend for FR-AUTH-01..08; FR-ADM-AUTH-01; FR-ADM-USER-02; blocking part of FR-ADM-USER-05; device backend for FR-ADM-USER-06; FR-ADM-USER-07 backend; NFR-03.

**Exit criteria:** integration tests cover invitation → set password → login on 3 devices → 4th refused → device signed out → login succeeds; refresh-token reuse revokes the device; blocking a user makes the next request fail; password reset revokes all devices; emails arrive in Mailpit.

### M2 — Content authoring

**Goal:** the admin can create the complete course structure, generic exercises, warm-up/cool-down blocks and exercise photos.

**TS:** §4.2 (without videos), §5.3 (Courses, Generic, Blocks, Photos), §7 (Usage count), §8.7 steps 1–2, §10 (content pages), §12 (`photo.process`, `storage.delete`).

| Branch | Scope |
|---|---|
| `feature/content-model` | Prisma models and migrations for `courses`, `sections`, `exercises`, `exercise_prerequisites` (same-course check), `skill_categories`, `equipment`, `blocks`, `block_items`; soft delete. |
| `feature/admin-courses` | Course and section CRUD, reorder, publish/unpublish, delete; admin courses list and course detail pages with drag reorder. |
| `feature/admin-exercise-editor` | Exercise CRUD with all FS §4 fields, prerequisites picker limited to the course, publish/unpublish; skill category and equipment lists. |
| `feature/generic-exercises-blocks` | Generic exercises (no course); `PUT /blocks/{kind}`; warm-up/cool-down editor; `409 IN_USE_BY_BLOCK`. |
| `feature/content-usage` | `GET …/usage` and the confirmation dialogs before unpublish/delete. |
| `feature/exercise-photos` | `exercise_photos`; upload with pre-signed PUT, browser checks, `photo.process` (rotation, metadata strip, `large` and `thumb` WebP, HEIC per spike), caption, drag order, delete with `storage.delete`; photo panel in the editor. |

**FS:** FR-ADM-CONT-01, 03, 05, 06, 07, 09.

**Exit criteria:** a course with sections, exercises, prerequisites and photos and both blocks can be created, reordered, published and deleted in the admin; Playwright test for the content flow up to (not including) video upload.

### M3 — Video pipeline and protected playback

**Goal:** an uploaded video becomes encrypted HLS that plays only through signed playlists and checked keys; the admin can preview the exercise as on a phone. Staging runs.

**TS:** §4.2 (`videos`), §5.2 (Playback), §5.3 (Videos), §8.1–8.4, §10 (phone preview), §12 (`video.transcode`, `video.cleanup`), §15.3.

| Branch | Scope |
|---|---|
| `feature/video-upload` | `videos` table; S3 multipart upload with pre-signed parts via Uppy; complete endpoint; status polling in the editor. |
| `feature/video-transcode` | `video.transcode`: ffmpeg in the worker image, 360p/720p/1080p, 2 s segments, AES-128 per video with envelope-encrypted key, poster and thumbnail, outputs to `media` (segments) and `private` (playlists); `ready`/`failed`; switch of `current_video_id` (replace video); `video.cleanup` after 24 h. |
| `feature/video-playback` | Signed playlist tokens (5 min), master/media playlist endpoints (720p first, segments to the media origin, key URI to the API), `GET /keys/{videoId}` with `no-store`; local media origin (nginx in front of MinIO) standing in for the CDN. |
| `feature/admin-phone-preview` | Admin playback endpoint, `hls.js` player, phone-sized exercise preview (390 × 844) with photo row. |
| `chore/staging-deploy` | Container images for API, worker, admin; staging on the chosen hosting option (decision T1); deploy on merge to `mvp`. |

**FS:** FR-ADM-CONT-02, 04, 08; FR-VID-01..05.

**Exit criteria:** a 60 s sample video uploads, transcodes and plays in the admin preview; integration test checks that segments are encrypted, an expired playlist token is refused and the original is not reachable; replacing a video keeps the old one playing until the new one is ready; staging is reachable.

### M4 — Access and content delivery

**Goal:** the admin enables courses per user, and the app API delivers exactly the visible content.

**TS:** §4.3, §5.2 (Content, Photos), §5.3 (Users), §6.5, §7, §8.7 step 3, §10 (user pages).

| Branch | Scope |
|---|---|
| `feature/course-access` | `course_access`, `course_access_audit`; `PUT /admin/users/{id}/access/{courseId}` with note; access history. |
| `feature/access-service` | `AccessService` (TS §6.5) used by content, playback, key and photo endpoints; key and playlist checks switched to it. |
| `feature/admin-users` | Users list with search, user detail page: course checkboxes with note, access history, devices with sign-out, block/unblock, last trained date. |
| `feature/app-content` | `GET /content` with ETag/`If-None-Match` (courses, sections, published exercises with photo and poster data, blocks with generic exercises, skill categories, equipment). |
| `feature/app-photos` | `GET /photos/{id}/{size}` → 302 to a 5-minute signed URL after the access check. |

**FS:** FR-ADM-USER-01, 03, 04, 06; FR-VID-10; API side of FR-COURSE-01, 04 and FR-VID-03, 09.

**Exit criteria:** integration tests: content only for enabled, published courses; disabling access removes the course from `/content` and makes the next key request fail; generic block exercises visible to every active user; photos of a hidden exercise are refused.

### M5 — Apps: sign-in and browse (iOS + Android)

**Goal:** a user can sign in on both platforms and watch every exercise of their courses, protected against capture.

**TS:** §8.3, §8.4, §8.6, §9.1, §9.2 (sign-in, home shell, courses, exercise, photo viewer, browser), §9.6.

| Branch (per platform: `feature/ios-…`, `feature/android-…`) | Scope |
|---|---|
| `…-app-foundation` | Navigation, design tokens and branding, API client with token refresh, secure token storage, install ID, `426` handling, error-code texts. |
| `…-sign-in` | Sign in, forgot password, device-limit screen with device list, terms gate (accept / sign out / delete account). |
| `…-courses` | Content load with ETag and local cache, My courses, empty state, course screen with sections; course removed on next load. |
| `…-exercise-screen` | All fields with empty ones hidden, prerequisites as links, previous/next in section, photo row and fullscreen photo viewer. |
| `…-player` | Protected HLS playback (key via resource loader / `DataSource`), poster first, play/pause, seek, fullscreen landscape, 0.5× and 0.25×, start-time metric. |
| `…-capture-protection` | `FLAG_SECURE` on Android, capture-state pause and hide on iOS, on video screens only. |
| `…-exercise-browser` | Search by title, filters by skill category, level, equipment. |

**FS:** FR-AUTH-02, 03, 04, 06, 07; FR-COURSE-01..04; FR-EX-01, 02, 03, 05, 07; FR-VID-06, 08, 09; NFR-01, 07.

**Exit criteria:** on both platforms, against staging: invited user signs in, sees only enabled courses, plays videos at all speeds, views photos; 4th device sees the device list; screen recording does not show the video; video start is measured on a real phone over 4G.

### M6 — User data and sync

**Goal:** dogs, workouts and plans are created on one phone and appear on another; done marks and course progress work.

**TS:** §4.4, §5.2 (Sync, Dogs, Workouts, Plans), §7 (Course progress, Suitability, Not available), §9.1 (local database, outbox), §9.2 (Dogs, Workouts), §9.4.

| Branch | Scope |
|---|---|
| `feature/user-data-api` | Prisma models for dogs, workouts, workout items, plans, plan entries, sessions, session items, notes, done marks, tombstones; global version sequence; idempotent `PUT`/`DELETE` by client UUID; last write wins; plan entry expansion; deletion rules of TS §4.4 (dog, workout). |
| `feature/sync-api` | `GET /sync?cursor=` with all changed rows and tombstones; dog photo upload URL. |
| `feature/{ios,android}-local-store-sync` | GRDB/Room schema, outbox in the same transaction, background uploader (URLSession / WorkManager) with backoff, pull on start, foreground and refresh. |
| `feature/{ios,android}-dogs` | Dog list and form (required/optional fields), selected-dog picker on home, delete with confirmation text, suitability warnings on the exercise screen. |
| `feature/{ios,android}-workouts` | Workout list and editor (add from exercise screen and browser, reorder, sets/reps or duration, rest), collapsible warm-up/cool-down items, "not available" items, delete with plan warning. |
| `feature/{ios,android}-done-marks` | Done marks and last-done date in course and browser, "X of Y" course progress. |

**FS:** FR-DOG-01..04; FR-WORK-01, 02, 03, 09, 11; FR-EX-04, 06; FR-COURSE-05; FR-SYNC-01.

**Exit criteria:** unit tests for plan expansion and last-write-wins; a dog and a workout created offline on phone A appear on phone B after connection; deleting a dog removes its data on both; unpublishing an exercise shows it as "not available" in workouts.

### M7 — Running a workout

**Goal:** a user runs a workout at the field, with or without signal, and the session reaches the server.

**TS:** §5.2 (Sessions, Notes), §8.5, §9.3, §9.4 (session upload).

| Branch | Scope |
|---|---|
| `feature/sessions-api` | `PUT /sessions/{id}` with items and text notes, audio upload URLs, `complete` (done marks from completed course items, `last_trained_at`), `GET /notes/{id}/audio` for the owner only. |
| `feature/{ios,android}-runner` | Runner built from items + current blocks, equipment checklist, one exercise per screen, keep screen awake, run state saved after every change. |
| `feature/{ios,android}-training-mode` | Set/rep counter, countdown for timed exercises, rest timer, sound and voice cues (mutable per device), monotonic timers. |
| `feature/{ios,android}-preload` | Preload of the first exercise during the checklist and the next one while running, with key in memory (approach from the M0 spike); deletion at workout end; message when a video cannot load. |
| `feature/{ios,android}-rating-notes` | Skip item/block, 1–5 rating and text or audio note (2 minutes, microphone permission on first use) after course exercises. |
| `feature/{ios,android}-session-upload` | Session saved locally on finish/leave, outbox upload incl. audio, "not yet uploaded" mark, sign-out warning. |

**FS:** FR-WORK-04..08, 10; FR-LOG-01; FR-SYNC-02, 03; FR-VID-07; NFR-06, 09, 10.

**Exit criteria:** field test in airplane mode after the checklist: the whole workout runs, preloaded videos play, the session with audio notes uploads when the connection returns and done marks appear on a second device; killing the app mid-workout loses no progress.

### M8 — Plan, history, statistics, settings

**Goal:** the user plans training on days, gets reminders, reviews history and statistics, and manages settings.

**TS:** §5.2 (Statistics, Feedback, Me), §9.2 (Plan, History, Settings), §9.5, §11 (user statistics).

| Branch | Scope |
|---|---|
| `feature/dog-stats-api` | `GET /dogs/{id}/stats` (sessions and minutes per week, most-done exercises, average rating per exercise per week); `POST /feedback`; `DELETE /me` with full cascade and `storage.delete`. |
| `feature/{ios,android}-plans` | Schedule sheet (once / weekly until date or for N weeks, reminder time), Today on home, week/month calendar with planned and completed entries. |
| `feature/{ios,android}-reminders` | Local notifications for the next 14 days, rescheduled after sync and time-zone change, permission on first reminder, per-device switch. |
| `feature/{ios,android}-history` | History per dog, session detail with audio playback, edit/delete notes, exercise history on the exercise screen, statistics charts. |
| `feature/{ios,android}-settings` | Account email, change password, reminders and audio cues, devices, sign out, delete account, terms, privacy, contact, feedback form. |

**FS:** FR-PLAN-01..06; FR-LOG-02..05; FR-FEED-01; FR-SET-01; FR-AUTH-05, 08.

**Exit criteria:** a weekly plan for 4 weeks shows in the calendar on both phones; a reminder fires at local time; a session saved on a planned day completes the entry; deleting the account removes all data (checked in the database and storage).

### M9 — Admin completion

**Goal:** all remaining admin functions.

**TS:** §5.3 (Admins, Feedback, Statistics, Terms, Users), §10, §11.

| Branch | Scope |
|---|---|
| `feature/admin-feedback` | Feedback list, newest first, with user. |
| `feature/admin-dashboard` | Statistics queries of TS §11 (totals only) with course and period filters; dashboard page with charts. |
| `feature/admin-admins-terms` | Admins list and add admin; publish terms/privacy versions. |
| `feature/admin-user-actions` | Delete user with full cascade, change email page, remaining user-detail actions. |

**FS:** FR-ADM-AUTH-02; FR-ADM-USER-05, 07; FR-ADM-FEED-01; FR-ADM-STAT-01, 02.

**Exit criteria:** test that no admin endpoint returns a user's dogs, sessions, ratings or notes; dashboard totals change when a user deletes a dog; Playwright covers create user → enable course → block → delete.

### M10 — Hardening and release

**Goal:** the system is secure, backed up, hosted in production and in both stores.

| Branch | Scope |
|---|---|
| `feature/rate-limits` | Redis rate limits on login, password, invitation, TOTP, key and playlist endpoints (TS §14). |
| `chore/security-review` | Review against TS §14: headers, HSTS, log masking, secrets, bucket policies, dependency audit; fixes on `fix/…` branches. |
| `chore/production-infra` | Production on the chosen option (T1): domains `api.`, `media.`, `admin.`, `account.`, CDN, TLS, secret store, monitoring, log retention 30 days. |
| `chore/backups` | Daily encrypted database and private-bucket backups in a second EU location, 30-day retention, restore test (NFR-05). |
| `chore/e2e-tests` | Playwright admin flows; XCUITest and Compose UI tests for sign-in, running a workout and offline session upload (TS §16.3). |
| `chore/mobile-release` | fastlane lanes, TestFlight and Play internal testing, store listings, review notes and test account (NFR-08), privacy policy text (NFR-11). |

Also in M10: field test list of TS §16.3 on real devices; browser check of the admin in Chrome, Edge, Safari and Firefox (NFR-02); loading the first course (Q2); release pull request `mvp` → `main`.

**FS:** NFR-02, 04, 05, 08, 11; end-to-end confirmation of all others.

**Exit criteria:** all FS requirements checked on staging with both apps; restore from backup works; apps approved in both stores; `main` tagged and deployed to production.

---

## 4. Parallel tracks

```
             M0    M1    M2    M3    M4    M5    M6    M7    M8    M9    M10
Backend      ███   ███   ███   ███   ███   ░M6   ░M7   ░M8   ███   ...   ███
Admin web    ███   ███   ███   ███   ███                     ███         ███
iOS          ███   (spike)                 ███   ███   ███   ███         ███
Android      ███                           ███   ███   ███   ███         ███
                                     ░ = backend building the next milestone's API
```

- M0 is shared. M1–M4 are backend + admin; mobile developers use this time for the app foundation, design tokens and the player against the M3 endpoints.
- From M5 on, the backend delivers each milestone's API one step ahead (B2), then moves to M9.
- iOS and Android start each milestone together and finish it with the same checklist; a milestone is done when both platforms meet its exit criteria.
- Developers with fewer people than tracks follow the same order sequentially; the order of milestones does not change.

---

## 5. Definition of done (per branch)

1. Branch cut from current `mvp`, one feature per branch, PR into `mvp` (CLAUDE.md).
2. Lint, type-check and build pass in CI; for API changes the regenerated `openapi.json` is committed.
3. Tests per TS §16.3: unit tests for rules, integration tests for every new endpoint, UI tests where the milestone names them.
4. Texts outside code (NFR-07); no secrets in the repository; no personal data in logs.
5. The PR description lists the FS requirement IDs it implements (fully or partly).
6. Reviewed, squash-merged, branch deleted; staging deploy succeeds.

---

## 6. Traceability

Milestone where each FS requirement is **complete end to end**. Earlier milestones may build parts of it (for example the API in M1 for app sign-in in M5).

| Milestone | FS requirements |
|---|---|
| M1 | FR-AUTH-01, FR-ADM-AUTH-01, FR-ADM-USER-02, NFR-03 |
| M2 | FR-ADM-CONT-01, FR-ADM-CONT-03, FR-ADM-CONT-05, FR-ADM-CONT-06, FR-ADM-CONT-07, FR-ADM-CONT-09 |
| M3 | FR-ADM-CONT-02, FR-ADM-CONT-04, FR-ADM-CONT-08, FR-VID-01, FR-VID-02, FR-VID-03, FR-VID-04, FR-VID-05 |
| M4 | FR-ADM-USER-01, FR-ADM-USER-03, FR-ADM-USER-04, FR-ADM-USER-06, FR-VID-10 |
| M5 | FR-AUTH-02, FR-AUTH-03, FR-AUTH-04, FR-AUTH-06, FR-AUTH-07, FR-COURSE-01, FR-COURSE-02, FR-COURSE-03, FR-COURSE-04, FR-EX-01, FR-EX-02, FR-EX-03, FR-EX-05, FR-EX-07, FR-VID-06, FR-VID-08, FR-VID-09, NFR-01, NFR-07 |
| M6 | FR-DOG-01, FR-DOG-02, FR-DOG-03, FR-DOG-04, FR-WORK-01, FR-WORK-02, FR-WORK-03, FR-WORK-09, FR-WORK-11, FR-EX-04, FR-EX-06, FR-COURSE-05, FR-SYNC-01 |
| M7 | FR-WORK-04, FR-WORK-05, FR-WORK-06, FR-WORK-07, FR-WORK-08, FR-WORK-10, FR-LOG-01, FR-SYNC-02, FR-SYNC-03, FR-VID-07, NFR-06, NFR-09, NFR-10 |
| M8 | FR-PLAN-01, FR-PLAN-02, FR-PLAN-03, FR-PLAN-04, FR-PLAN-05, FR-PLAN-06, FR-LOG-02, FR-LOG-03, FR-LOG-04, FR-LOG-05, FR-FEED-01, FR-SET-01, FR-AUTH-05, FR-AUTH-08 |
| M9 | FR-ADM-AUTH-02, FR-ADM-USER-05, FR-ADM-USER-07, FR-ADM-FEED-01, FR-ADM-STAT-01, FR-ADM-STAT-02 |
| M10 | NFR-02, NFR-04, NFR-05, NFR-08, NFR-11 |

All 82 FR and 11 NFR identifiers of FS sections 5–9 appear exactly once in this table.

---

## 7. Risks to the plan

| # | Risk | Mitigation in this plan |
|---|---|---|
| IP-01 | Offline AES-128 HLS on iOS (TS R-04) does not work as designed. | Spike in M0, before M7 depends on it; fallback (localhost proxy) decided then. |
| IP-02 | HEIC cannot be processed on the server (TS R-09). | Spike in M0; fallback is browser-side conversion in M2. |
| IP-03 | No Mac available for iOS work and signing (TS R-05). | Mac access and macOS CI runner arranged in M0; iOS skeleton built in CI from the first week. |
| IP-04 | iOS and Android drift apart (TS R-07). | Shared checklist per milestone; milestone done only when both platforms pass. |
| IP-05 | Open decisions (section 2) arrive late and block a milestone. | Defaults listed per decision; decisions reviewed at the start of every milestone. |
| IP-06 | Video start time misses FR-VID-06 on real networks. | Measured on a real phone over 4G from M5, not first in M10. |
| IP-07 | Scope creep from FS §10 proposals. | B6: proposals are added to the FS first and scheduled after the MVP. |
| IP-08 | App store review rejects the app for content bought elsewhere (NFR-08). | No purchase wording from M5 on; review notes prepared in M10; first TestFlight / internal build submitted early in M8 to surface issues. |

Effort and dates are not estimated yet because the team size is not known; they will be added in a later version of this plan.
