# Epic Adventure Agility — Technical Specification

| | |
|---|---|
| **Document** | Technical specification (mobile apps, backend, admin web app, video delivery) |
| **Version** | 0.12 (draft, for refinement) |
| **Date** | 2026-12-12 |
| **Status** | Draft |
| **Based on** | [Functional specification](functional-specification.md) v0.11 |
| **Mockups** | [Mobile app](mockups/mobile-app.html) · [Admin web app](mockups/admin-web-app.html) |
| **Related** | [Implementation plan](implementation-plan.md) (build order) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-06 | First draft: stack (native iOS/Android, Node.js/TypeScript + PostgreSQL, React admin), architecture, data model, API, auth and devices, video pipeline and protection, sync, jobs, security, hosting options (left open), CI/CD and traceability to the functional specification. |
| 0.2 | 2026-12-06 | Exercise photos (FS v0.9): `exercise_photos` table, admin upload and app photo endpoints, image processing job, exercise screen photo row and viewer, photos in the exercise editor and phone preview. |
| 0.3 | 2026-12-10 | Minimum OS versions per FS v0.10: iOS 17 (deployment target 17.0) and Android 10 (minSdk 29); risk R-06 closed. |
| 0.4 | 2026-12-10 | Mockup column added to the screen list (section 9.2) and admin page list (section 10); design tokens taken from the mockups. |
| 0.5 | 2026-12-10 | Local S3-compatible store is RustFS instead of MinIO, which no longer publishes container images (sections 3.3, 15.3, 16). |
| 0.6 | 2026-12-11 | Admin authentication as built in M1-01 (sections 4.1, 6.4): TOTP replay protection (`totp_last_used_step`), pending sessions between the password and TOTP steps (`verified_at`, 10 minutes, at most 5 wrong codes), session token renewed after the TOTP step, CSRF token derived from the session token. |
| 0.7 | 2026-12-12 | Invitations as built in M1-03 (sections 5.3, 6.1, 14): `GET /users/{id}`; only the newest invitation of a user works (older links answer `INVITATION_REPLACED`); link problems answer 404 `INVITATION_INVALID` or 410 `INVITATION_EXPIRED` / `INVITATION_USED` / `INVITATION_REPLACED`; tokens are redacted from request logs. |
| 0.8 | 2026-12-12 | App tokens and devices as built in M1-04 (sections 6.2, 6.3): refresh tokens expire 60 days after issue (each rotation issues a new one); the install-ID hash is salted with the user ID; a signed-out install that signs in again gets a new device row; the login ticket is an EdDSA JWT valid 10 minutes, also accepted by `GET /devices`; a blocked user's correct sign-in answers `403 ACCOUNT_BLOCKED`. |
| 0.9 | 2026-12-12 | Immediate revocation as built in M1-05 (sections 6.2, 5.3): the status cache is written through after every change and filled with `SET NX`, so a request that read the old status cannot restore it; app requests of a blocked user answer `401 ACCOUNT_BLOCKED`, of a signed-out device or after a password change `401 DEVICE_SIGNED_OUT`; blocking signs out every device, unblocking returns the user to `active` (or `invited` without a password) and devices stay signed out. |
| 0.10 | 2026-12-12 | Passwords and email change as built in M1-06 (sections 5.2, 6.1): `GET /auth/password/reset/{token}` lets the page show the email; reset links answer 404 `RESET_LINK_INVALID` or 410 `RESET_LINK_EXPIRED` / `RESET_LINK_USED`, and completing one also ends the user's other open links; only active users get a link; a wrong current password answers 400 `CURRENT_PASSWORD_INCORRECT`; a new `password_changed_at` is at least one second after the previous one, so older access tokens never match the `pwd` claim. |
| 0.11 | 2026-12-12 | Content data model as built in M2-01 (section 4.2): sections are soft-deleted like courses; exercise equipment is the join table `exercise_equipment`; the section foreign key includes the course, an exercise's course never changes, and blocks take generic exercises only (triggers); exactly one of reps or duration also in `block_items`; `current_video_id` is added with `videos` in M3-01. |
| 0.12 | 2026-12-12 | Courses and sections as built in M2-02 (sections 4.2, 5.3): `PUT/DELETE /courses/{id}/cover` (JPEG, PNG or WebP up to 5 MB, sent through the API into the private bucket; the admin gets a pre-signed URL); reorder requests list the moved items, which take the places they hold now (`409 ORDER_OUTDATED` if one was deleted); deleting a section soft-deletes it with its exercises. |

---

## 1. Introduction

### 1.1 Purpose

This document describes **how** the MVP defined in the functional specification (FS) is built: components, technologies, data model, interfaces, security and operations. Where the FS says *what*, this document says *how*; if the two disagree, the FS wins and this document is corrected.

### 1.2 Scope

The MVP only: FS sections 4–9. Proposals from FS section 10 are not designed here, but the design leaves room for the ones marked *High* (offline downloads P-01, workout templates P-12); see section 18.

### 1.3 Conventions

- FS requirement IDs (e.g. `FR-AUTH-06`, `NFR-05`) are referenced where a design decision implements them. Section 17 maps every FS requirement to this document.
- Technical decisions are numbered **TD-xx** (section 3.2).
- "API" means the backend HTTP API; "app" means both mobile apps; "admin" means the admin web app.
- Times are stored in UTC unless stated; *local date* means the phone's calendar date in its own time zone (FR-PLAN-05).

---

## 2. Architecture overview

### 2.1 Components

```
 ┌──────────────┐ ┌──────────────┐                         ┌──────────────────┐
 │   iOS app    │ │ Android app  │                         │ Admin web app    │
 │ Swift/SwiftUI│ │Kotlin/Compose│                         │ React SPA        │
 └──────┬───────┘ └──────┬───────┘                         └────────┬─────────┘
        │ HTTPS (JSON, Bearer JWT)                                   │ HTTPS (cookie + CSRF)
        ▼                                                            ▼
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │  API  (Node.js, NestJS)   /v1/...  app endpoints  ·  /v1/admin/... admin    │
 │  auth · devices · content · access · playback/keys · user data · sync · stats│
 └───────┬─────────────────┬──────────────────────┬──────────────────┬──────────┘
         │                 │                      │                  │
         ▼                 ▼                      ▼                  ▼
 ┌──────────────┐  ┌──────────────┐   ┌──────────────────────┐  ┌──────────────┐
 │ PostgreSQL   │  │ Redis        │   │ Object storage (S3)  │  │ Email service│
 │ (all data)   │  │ queues, cache│   │ private: originals,  │  │ (EU)         │
 └──────────────┘  └──────┬───────┘   │ audio · media: HLS   │  └──────────────┘
                          │           └──────────┬───────────┘
                          ▼                      │ origin
                  ┌──────────────┐               ▼
                  │ Worker       │       ┌──────────────┐   encrypted segments,
                  │ ffmpeg, jobs │       │ CDN / cache  │──► posters → apps, admin
                  └──────────────┘       └──────────────┘
```

| Component | Responsibility |
|---|---|
| **iOS app** | Native app for users (FS §5); plays protected HLS, runs workouts offline-tolerant, local store + upload queue. |
| **Android app** | Same features as iOS, native Android implementation. |
| **Admin web app** | Single-page app for admins (FS §6); also hosts the public *set password / reset password* pages. |
| **API** | Stateless NestJS service; all business rules, access checks, playlist signing and key issuing. Horizontally scalable. |
| **Worker** | Same codebase as the API, separate process: video transcoding (ffmpeg), emails, scheduled cleanup, statistics refresh. |
| **PostgreSQL** | Single source of truth for content, users, access and user training data. |
| **Redis** | BullMQ job queues; short-lived cache of user/device status for immediate revocation; rate-limit counters. |
| **Object storage** | S3-compatible, EU region. Bucket `private` (original videos, exercise photos, audio notes; never public) and bucket `media` (encrypted HLS segments, posters; read only through the CDN). |
| **CDN** | Caches encrypted segments and posters close to users (FR-VID-05). |
| **Email service** | Transactional emails: invitation, password reset, email change (EU provider). |

### 2.2 Main request flows

**Content load (app start / pull to refresh):** app → `GET /v1/me` (status, terms, devices) → `GET /v1/content` (enabled courses, sections, published exercises, warm-up/cool-down blocks; ETag) → `GET /v1/sync?cursor=…` (user data changes) → poster images from CDN.

**Video playback:** app → `POST /v1/videos/{id}/playback` → API checks user, device, access → returns signed master-playlist URL (expires in 5 min) → player loads playlists from API, segments from CDN, key from `GET /v1/keys/{videoVersionId}` (checked again) → plays.

**Session upload:** workout finishes → session stored in the local DB and outbox → `PUT /v1/sessions/{id}` (idempotent) → audio notes uploaded with pre-signed URLs → `POST /v1/sessions/{id}/complete` → server updates done marks and plan completion → other devices get it at next sync.

---

## 3. Technology stack

### 3.1 Stack per component

| Component | Technology |
|---|---|
| **iOS app** | Swift 6, SwiftUI, Observation framework; AVFoundation (`AVPlayer`, `AVAssetResourceLoaderDelegate`, `AVAssetDownloadURLSession`); GRDB (SQLite) as local store; `URLSession` (background configuration for uploads); Keychain for tokens and device ID; `AVAudioRecorder` / `AVAudioPlayer`; `UNUserNotificationCenter` for reminders; `swift-openapi-generator` for the API client; String Catalogs for texts. |
| **Android app** | Kotlin, Jetpack Compose, Material 3; Media3 ExoPlayer (HLS) with custom `DataSource` and `DownloadManager`/`SimpleCache` for preloading; Room (SQLite) as local store; WorkManager for uploads and sync; Hilt for DI; OkHttp + kotlinx.serialization client generated by OpenAPI Generator; EncryptedSharedPreferences / Android Keystore for tokens; `MediaRecorder` (AAC); `AlarmManager` + notifications for reminders; `strings.xml` resources. |
| **API + worker** | Node.js 24 LTS, TypeScript (strict), NestJS; Prisma ORM + migrations; PostgreSQL 17+; BullMQ on Redis 7; `@nestjs/swagger` for the OpenAPI 3.1 contract; argon2id (`argon2`) for password hashing; JWT (`jose`); AWS SDK v3 S3 client (any S3-compatible store); ffmpeg 7 in the worker image; pino logging; Jest + Supertest. |
| **Admin web app** | React 19 + TypeScript + Vite; React Router; TanStack Query; generated TypeScript client from the OpenAPI contract; `hls.js` for video preview; Uppy (S3 multipart) for uploads; a chart library for the dashboard; Playwright for E2E tests. |
| **Infrastructure** | Docker images for API, worker and admin (static files behind a web server); provider chosen later (section 15); GitHub Actions for CI. |

### 3.2 Technical decisions

| ID | Decision | Reason |
|---|---|---|
| TD-01 | **Native apps** (Swift/SwiftUI and Kotlin/Compose), no shared mobile code. | Full control of video playback, key handling, screen-capture protection and background work (FR-VID-07, FR-VID-08, FR-SYNC-02). Cost: two codebases; feature parity is kept with one shared screen and API spec. |
| TD-02 | **TypeScript** for API, worker and admin in one pnpm monorepo. | One language for server and web; shared types; the API contract (OpenAPI) is generated from code and drives all three clients. |
| TD-03 | **REST + JSON, OpenAPI-first clients.** | Simple to debug; generated Swift, Kotlin and TS clients keep the three clients in step. |
| TD-04 | **PostgreSQL** as the only database. | Relational data with constraints (access, prerequisites in the same course); aggregates for statistics. |
| TD-05 | **HLS with AES-128** segment encryption, keys from the API (FS §7.2). | Works natively on iOS (AVPlayer) and Android (ExoPlayer) without paid DRM; DRM stays a proposal (P-55). |
| TD-06 | **Client-generated UUIDs** (v7) for user data; server keeps a monotonic change version for sync. | Offline creation of sessions and notes; idempotent upload; simple incremental sync (FR-SYNC-01). |
| TD-07 | **Last write to reach the server wins** for conflicting edits. | Matches FR-SYNC-01 ("last saved change wins") without vector clocks; independent of device clocks. |
| TD-08 | **Provider-neutral infrastructure** (containers, S3 API, standard CDN). | Hosting (FS Q1) is still open; the code does not depend on one cloud. |
| TD-09 | **Set-password and reset-password pages are web pages**, not in the app. | Works before the app is installed (flow 8.1) and on any device; no deep-link dependency. |

### 3.3 Repository layout

```
/
├── apps/
│   ├── api/            NestJS API (also builds the worker entry point)
│   ├── admin/          React admin SPA + public account pages
│   ├── ios/            Xcode project (SwiftUI app)
│   └── android/        Gradle project (Compose app)
├── packages/
│   ├── api-contract/   generated openapi.json + generated TS client
│   └── config/         shared TS lint/tsconfig settings
├── infra/              Dockerfiles, docker-compose for local dev, deployment notes
└── docs/               functional and technical specifications
```

Local development runs PostgreSQL, Redis, an S3-compatible store (RustFS) and a mail catcher (Mailpit) in `docker compose`, so the whole backend runs on a Windows development machine.

---

## 4. Data model

PostgreSQL schema, managed by Prisma migrations. All primary keys are UUIDs. All tables have `created_at`; mutable tables have `updated_at`. User-data tables additionally have `version BIGINT` (set from a global sequence on every write) and support tombstones for sync (section 9.4).

### 4.1 Accounts and devices

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, email (unique, case-insensitive `citext`), name, password_hash (nullable until set), status (`invited`/`active`/`blocked`), password_changed_at, last_trained_at | `last_trained_at` is the only training fact shown to admins (FR-ADM-STAT-02). |
| `invitations` | id, user_id, token_hash, expires_at (+7 days), used_at | Single use; resending creates a new row and invalidates older ones (FR-AUTH-01, FR-ADM-USER-02). |
| `password_resets` | id, user_id, token_hash, expires_at (+1 h), used_at | FR-AUTH-02. |
| `devices` | id, user_id, install_id_hash, platform, model, os_version, app_version, last_seen_at, revoked_at | At most 3 rows with `revoked_at IS NULL` per user, enforced in a transaction with a row lock on the user (FR-AUTH-06). Unique (user_id, install_id_hash). |
| `refresh_tokens` | id, device_id, token_hash, family_id, expires_at, used_at, revoked_at | Rotation with reuse detection (section 6.2). |
| `terms_versions` | id, kind (`terms`/`privacy`), version, url, published_at | Newest published per kind is current. |
| `terms_acceptances` | user_id, terms_version_id, accepted_at | FR-AUTH-03. |
| `admins` | id, email (`citext`), name, password_hash, totp_secret_enc, totp_enabled_at, totp_last_used_step, status (`active`/`disabled`) | Separate from `users` (FR-ADM-AUTH-01/02). `totp_last_used_step` makes every code single-use. |
| `admin_sessions` | id, admin_id, token_hash, verified_at, totp_failures, expires_at, last_seen_at | Cookie sessions; `verified_at` is null until the TOTP step is done. |

### 4.2 Content

| Table | Key columns | Notes |
|---|---|---|
| `courses` | id, title, description, cover_image_key, status (`draft`/`published`), sort_order, deleted_at | The cover is an object in the private bucket (`courses/{id}/cover-…`); the admin reads it through a pre-signed URL. |
| `sections` | id, course_id, title, sort_order, deleted_at | Soft-deleted like courses, because soft-deleted exercises keep pointing to them. Unique (id, course_id): target of the exercises' section foreign key. |
| `exercises` | id, course_id (**NULL = generic exercise**), section_id (NULL for generic), title, steps (text[] 3–5), goal, common_mistakes (text[]), skill_category_id, level (`basic`/`advanced`), suitable_for, min_age_months, contraindications, default_sets, default_reps, default_duration_s, default_rest_s, safety_note, status, current_video_id, sort_order, deleted_at | Check: `(course_id IS NULL) = (section_id IS NULL)`; foreign key (section_id, course_id) → sections, so the section is in the same course. Exactly one of reps and duration is set. `course_id` never changes (trigger). `current_video_id` is added with `videos` (M3-01). Steps (3–5) are checked by the API so drafts can be saved incomplete. |
| `exercise_prerequisites` | exercise_id, prerequisite_id | Trigger: both exercises have the same non-null `course_id`; check: never the exercise itself (FR-ADM-CONT-01). |
| `skill_categories`, `equipment` | id, name (unique, `citext`), sort_order | Admin-maintained lists (FS Q6). An item in use cannot be deleted. |
| `exercise_equipment` | exercise_id, equipment_id | The equipment an exercise needs. |
| `videos` | id, exercise_id, status (`uploading`/`processing`/`ready`/`failed`), original_key, hls_prefix, poster_key, duration_s, key_enc (AES key, encrypted at rest), error, created_at, ready_at | One row per uploaded version; `exercises.current_video_id` switches only when a new row becomes `ready` (FR-ADM-CONT-08). |
| `exercise_photos` | id, exercise_id, status (`uploading`/`processing`/`ready`/`failed`), original_key, large_key, thumb_key, width, height, caption (≤ 120 chars), sort_order, created_at | 0–6 rows per exercise, enforced by the API (FR-ADM-CONT-09). Only `ready` photos reach the app. Deleted rows are hard-deleted and their objects removed by `storage.delete`. |
| `blocks` | id, kind (`warmup`/`cooldown`, unique), updated_at | Exactly one row per kind in the MVP, created by the migration and never deleted (trigger; FS Q7 may add one per level). |
| `block_items` | id, block_id, exercise_id (generic only, trigger), sort_order, sets, reps, duration_s, rest_s | FR-ADM-CONT-06. Exactly one of reps and duration is set. |

Courses and exercises are **soft-deleted** (`deleted_at`) because sessions and workouts reference them; they are treated like unpublished content in the app (FR-WORK-09) and their videos are removed by a cleanup job.

### 4.3 Access

| Table | Key columns | Notes |
|---|---|---|
| `course_access` | user_id, course_id, enabled, note, updated_by, updated_at | PK (user_id, course_id). FR-ADM-USER-03. |
| `course_access_audit` | id, user_id, course_id, enabled, note, admin_id, changed_at | Append-only (FR-ADM-USER-04). |

### 4.4 User training data (synced)

| Table | Key columns | Notes |
|---|---|---|
| `dogs` | id, user_id, name, birth_date, experience_level, photo_key, breed, height_cm, weight_kg, jump_height_cm, health_notes, version, deleted_at | Required fields per FR-DOG-01. |
| `workouts` | id, user_id, name, version, deleted_at | |
| `workout_items` | id, workout_id, exercise_id, sort_order, sets, reps, duration_s, rest_s | Warm-up/cool-down are **not** stored here; they are added at run time from `blocks` (FR-WORK-03). |
| `plans` | id, user_id, dog_id, workout_id, start_date, rule (`once`/`weekly`), weekdays (int[]), end_date, weeks, reminder_time (local time, nullable), version, deleted_at | FR-PLAN-01. Dates are local dates (`DATE`, no time zone; FR-PLAN-05). |
| `plan_entries` | id, plan_id, local_date | Expanded from the rule by the API when a plan is saved; removing a plan or a workout deletes future entries (FR-WORK-02). |
| `sessions` | id, user_id, dog_id, workout_id (nullable after delete), workout_name, local_date, started_at, duration_s, status (`uploading`/`complete`), version | FR-LOG-01. `workout_name` snapshot keeps history readable. |
| `session_items` | id, session_id, exercise_id (nullable), exercise_title (snapshot), kind (`warmup`/`course`/`cooldown`), result (`done`/`skipped`/`not_available`), sets_done, reps_done, duration_done_s, rating (1–5, course items only), sort_order | FR-LOG-05, FR-WORK-07, FR-WORK-10. Check: `rating IS NULL OR kind = 'course'`. |
| `notes` | id, session_item_id, kind (`text`/`audio`), text, audio_key, audio_duration_s, version, deleted_at | Editable/deletable later (FR-LOG-02). |
| `done_marks` | dog_id, exercise_id, last_done_at, version | PK (dog_id, exercise_id). Updated by the server from completed course items only (FR-WORK-06, FR-WORK-11). |
| `feedback` | id, user_id, text, app_version, platform, created_at | FR-FEED-01. |
| `tombstones` | entity, entity_id, user_id, version | Deletions for incremental sync. |

**Deletion rules**

- Deleting a dog (FR-DOG-04) hard-deletes its sessions, items, notes, plans, plan entries and done marks in one transaction and queues deletion of its audio objects and photo.
- Deleting a workout hard-deletes the workout, its items, plans and future plan entries; past sessions stay with `workout_id = NULL` and the name snapshot.
- Deleting an account (FR-AUTH-05, FR-ADM-USER-05) hard-deletes the user and all rows above, and queues deletion of all their storage objects. Statistics change accordingly (FR-ADM-STAT-02).
- Backups expire after 30 days, so deleted data leaves backups within that time (NFR-05).

---

## 5. API design

### 5.1 General

- Base path `/v1`; JSON; UTF-8; HTTPS only.
- App endpoints use `Authorization: Bearer <access JWT>`; admin endpoints use an HttpOnly session cookie plus a CSRF header.
- Errors: `{ "error": { "code": "COURSE_ACCESS_DENIED", "message": "…", "details": {…} } }` with stable codes the apps map to localized texts (NFR-07).
- Lists use cursor pagination (`?cursor=&limit=`).
- Writes of user data are idempotent by client UUID (`PUT /…/{id}`).
- Content responses carry an `ETag`; apps send `If-None-Match`.
- Every app request sends `X-App-Version` and `X-Platform`; the API can answer `426 UPGRADE_REQUIRED` for unsupported versions.
- Until the current terms are accepted, all app endpoints except `me`, terms, sign-out, devices and account deletion return `403 TERMS_NOT_ACCEPTED` (FR-AUTH-03).

### 5.2 App endpoints

| Group | Endpoints | FS |
|---|---|---|
| Auth | `POST /auth/login` (email, password, device info) · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/password/forgot` · `POST /auth/password/change` | FR-AUTH-02, 04, 05, 08 |
| Public account pages (web) | `GET /auth/invitations/{token}` · `POST /auth/invitations/{token}/accept` (set password) · `GET /auth/password/reset/{token}` (email to show) · `POST /auth/password/reset` (token + new password) | FR-AUTH-01, 02 |
| Me | `GET /me` (profile, status, pending terms, devices) · `POST /me/terms/accept` · `DELETE /me` | FR-AUTH-03, 05, FR-SET-01 |
| Devices | `GET /devices` · `DELETE /devices/{id}` (sign out a device) | FR-AUTH-06, 07 |
| Content | `GET /content` (enabled published courses with sections and exercises incl. photo IDs, sizes and captions, generic exercises of the blocks, blocks, skill categories, equipment) | FR-COURSE-01..04, FR-EX-01, 05, 07, FR-WORK-03 |
| Photos | `GET /photos/{id}/{size}` (`thumb` or `large`) → `302` to a signed GET URL (5 min) after the access check | FR-EX-07, FR-VID-10 |
| Playback | `POST /videos/{exerciseId}/playback` → `{ masterUrl, posterUrl, expiresAt }` · `GET /hls/{token}/master.m3u8` · `GET /hls/{token}/{rendition}.m3u8` · `GET /keys/{videoId}` | FR-VID-03, 04, 09 |
| Sync | `GET /sync?cursor=` → changed dogs, workouts, workout items, plans, plan entries, sessions, items, notes, done marks, tombstones, next cursor | FR-SYNC-01 |
| Dogs | `PUT /dogs/{id}` · `DELETE /dogs/{id}` · `POST /dogs/{id}/photo-upload` (pre-signed URL) | FR-DOG-01, 04 | [§5 Dogs](mockups/mobile-app.html#g-dogs) |
| Workouts | `PUT /workouts/{id}` (with items) · `DELETE /workouts/{id}` | FR-WORK-01, 02 | [§6 Workouts](mockups/mobile-app.html#g-workouts) |
| Plans | `PUT /plans/{id}` · `DELETE /plans/{id}` | FR-PLAN-01 |
| Sessions | `PUT /sessions/{id}` (with items and text notes) · `POST /sessions/{id}/audio-uploads` (pre-signed PUT URLs) · `POST /sessions/{id}/complete` | FR-WORK-08, FR-LOG-01, FR-SYNC-02 |
| Notes | `PUT /notes/{id}` · `DELETE /notes/{id}` · `GET /notes/{id}/audio` (signed GET URL, 5 min, owner only) | FR-LOG-02, NFR-10 |
| Statistics | `GET /dogs/{id}/stats?from=&to=` (sessions and minutes per week, most-done exercises, average rating per exercise per week) | FR-LOG-04 |
| Feedback | `POST /feedback` | FR-FEED-01 | [§6](mockups/admin-web-app.html#g-other) feedback |

Exercise history (FR-LOG-03) is computed in the app from synced sessions; no extra endpoint.

### 5.3 Admin endpoints (`/v1/admin`)

| Group | Endpoints | FS |
|---|---|---|
| Auth | `POST /auth/login` → TOTP step `POST /auth/totp` · `POST /auth/logout` · TOTP enrolment | FR-ADM-AUTH-01 |
| Admins | `GET/POST /admins` · `PATCH /admins/{id}` | FR-ADM-AUTH-02 |
| Courses, sections, exercises | CRUD, `POST …/reorder`, `POST …/publish`, `POST …/unpublish`, `GET …/usage` (number of users whose workouts contain it). As built (M2-02): `GET/POST /courses` · `POST /courses/reorder` · `GET/PATCH/DELETE /courses/{id}` · `POST /courses/{id}/publish` / `unpublish` · `PUT/DELETE /courses/{id}/cover` (multipart, ≤ 5 MB) · `POST /courses/{id}/sections` · `POST /courses/{id}/sections/reorder` · `PATCH/DELETE /sections/{id}` · `POST /sections/{id}/exercises/reorder`. A reorder lists the moved items; they take the places they hold now, others keep theirs (`409 ORDER_OUTDATED` if one is gone). | FR-ADM-CONT-01, 03, 07 |
| Generic exercises, blocks | CRUD for exercises with `course_id = null`; `PUT /blocks/{kind}` (items) | FR-ADM-CONT-05, 06, 07 |
| Videos | `POST /exercises/{id}/videos` (create upload, S3 multipart pre-signed parts) · `POST /videos/{id}/complete` · `GET /videos/{id}` (status) · `POST /videos/{id}/playback` (admin preview) | FR-ADM-CONT-02, 04, 08 |
| Exercise photos | `POST /exercises/{id}/photos` (create row + pre-signed PUT URL; `409 PHOTO_LIMIT` at 6) · `POST /photos/{id}/complete` · `PATCH /photos/{id}` (caption) · `PUT /exercises/{id}/photos/order` · `DELETE /photos/{id}` | FR-ADM-CONT-09 |
| Users | `GET /users?q=&status=` · `GET /users/{id}` · `POST /users` (+ invitation) · `POST /users/{id}/invitation` (resend) · `PATCH /users/{id}` (name, email) · `POST /users/{id}/block` / `unblock` · `DELETE /users/{id}` · `PUT /users/{id}/access/{courseId}` · `GET /users/{id}/access-audit` · `GET/DELETE /users/{id}/devices/{deviceId}` | FR-ADM-USER-01..07 | [§5](mockups/admin-web-app.html#g-users) users list |
| Feedback | `GET /feedback` | FR-ADM-FEED-01 |
| Statistics | `GET /stats/dashboard?courseId=&from=&to=` | FR-ADM-STAT-01, 02 |
| Terms | `GET/POST /terms-versions` | FR-AUTH-03 |

There are deliberately **no admin endpoints** returning a user's dogs, sessions, ratings or notes (FR-ADM-STAT-02).

---

## 6. Authentication, devices and access

### 6.1 Invitation and passwords

1. Admin creates a user → `users.status = invited`, an invitation with a random 32-byte token (only its SHA-256 hash stored), valid 7 days; email with link `https://account.<domain>/invite/<token>` (FR-AUTH-01).
2. The public page validates the token, asks for a password (min. 10 characters, checked against a common-password list), stores an argon2id hash, marks the invitation used, sets `status = active` and shows App Store / Google Play links. Only the newest invitation of a user works: a resent invitation makes older links answer `410 INVITATION_REPLACED`; an expired or used link answers `410 INVITATION_EXPIRED` / `INVITATION_USED`, an unknown one `404 INVITATION_INVALID`, and the page explains each.
3. Forgot password: `POST /auth/password/forgot` always answers 202 (no account enumeration); only active users get an email, linking to `https://account.<domain>/reset/<token>` (valid 1 hour, single use; only the token's SHA-256 hash is stored in `password_resets`). Completing a reset **revokes all devices** of the user (FR-AUTH-08) and ends the user's other open reset links. Link problems answer 404 `RESET_LINK_INVALID` or 410 `RESET_LINK_EXPIRED` / `RESET_LINK_USED`, and the page explains each. A password-changed notice is sent after every reset or change.
4. Changing the password in the app (current + new password; a wrong one answers 400 `CURRENT_PASSWORD_INCORRECT`) revokes all other devices of the user; the current device gets new tokens of a new family, and its earlier tokens stop working (FR-AUTH-08). A new `password_changed_at` is at least one second after the previous one, so the `pwd` claim of older access tokens never matches.
5. Admin email change (FR-ADM-USER-07): new email must be unique; emails go to both addresses; sign-ins continue on existing devices.

### 6.2 Tokens

- **Access token:** JWT (EdDSA), 15 minutes, claims `sub` (user), `did` (device), `pwd` (password_changed_at epoch).
- **Refresh token:** opaque 32 bytes, stored hashed, bound to one device, rotated on every use, family-based reuse detection (reuse of an old token revokes the device). No absolute expiry while used: each token expires 60 days after issue, and every refresh issues a new one; a device unused for 60 days is released (FR-AUTH-04, FR-AUTH-06). Signing in again on the same install starts a new token family and ends the old one.
- Tokens are stored in the iOS Keychain (`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`) and Android Keystore-backed encrypted storage (NFR-03).
- **Immediate revocation:** each authenticated request checks a Redis cache `user:{id}` (status, password_changed_at) and `device:{id}` (revoked) with a 60-second TTL that is **updated on every change**: after the commit the new value is written, while a request that misses the cache fills it only if it is still empty (`SET NX`), so a request that read the old status cannot put it back. Without Redis every check reads the database. A blocked user's requests answer `401 ACCOUNT_BLOCKED`; a signed-out device, or an access token whose `pwd` no longer matches, answers `401 DEVICE_SIGNED_OUT`. Blocking signs out every device of the user; after unblocking the user signs in again. Blocking a user, signing out a device or changing the password therefore takes effect on the next request, including key and playlist requests (FR-ADM-USER-05, FR-VID-03).

### 6.3 Device registration and limit

- The app creates an **install ID** on first launch and keeps it where it survives reinstalling:
  - iOS: a random UUID stored in the Keychain (Keychain items survive app deletion on current iOS versions; if it is lost, `identifierForVendor` is used as a fallback).
  - Android: `Settings.Secure.ANDROID_ID` (stable per app signing key and device user, survives reinstall since Android 8).
- The API stores only a hash of the install ID (`install_id_hash`, SHA-256 of user ID and install ID, so hashes cannot be linked across users). Signing in with an install ID that already has a non-revoked device row for the user reuses that row, so reinstalling keeps the phone's place (FR-AUTH-06). A signed-out install that signs in again gets a new row (and device ID), so access tokens of the old one stay invalid.
- Login on a 4th device returns `409 DEVICE_LIMIT_REACHED` with the list of active devices (model, last use). The app shows the list and calls `DELETE /devices/{id}` (authenticated with a short-lived *login ticket* from the 409 response: an EdDSA JWT of its own type, valid 10 minutes, also accepted by `GET /devices`), then retries the login (FR-AUTH-07).
- A blocked user who enters the right password gets `403 ACCOUNT_BLOCKED`; wrong credentials and invited users get the generic `401 INVALID_CREDENTIALS`.
- `last_seen_at` is updated at most every 10 minutes per device. A daily job revokes devices with `last_seen_at` older than 60 days.
- Admins see and revoke devices on the user page (FR-ADM-USER-06).

### 6.4 Admin authentication

- Email + password (argon2id) followed by a TOTP code (RFC 6238, 30 s, ±1 step, each code accepted once); TOTP secret encrypted at rest (AES-256-GCM, `ADMIN_TOTP_ENC_KEY`). First sign-in forces TOTP enrolment (QR code) (FR-ADM-AUTH-01). Wrong email or password gives one generic error.
- The password step creates a *pending* session (10 minutes) that can only reach the TOTP and enrolment endpoints; 5 wrong codes end it. A valid code marks the session verified and renews its token.
- Session cookie: `HttpOnly; Secure; SameSite=Strict`, 12-hour idle timeout; CSRF double-submit token (an HMAC of the session token, in a readable cookie and the `X-CSRF-Token` header); admin is served from its own subdomain, with `/v1` on the same origin as the admin app.
- One role with full rights; any admin can add admins (FR-ADM-AUTH-02).

### 6.5 Access rules

A user **can see** an exercise when all hold: user `active`; exercise published and not deleted; and either (a) its course is published, not deleted, and `course_access.enabled` for the user, or (b) it is a generic exercise used in a block. The same rule, plus a non-revoked device, decides key issuing (FR-VID-03, FR-VID-09). It is implemented once in an `AccessService` used by content, playback and key endpoints.

---

## 7. Content rules

| Topic | Implementation | FS |
|---|---|---|
| Content payload | `GET /content` returns only visible content (section 6.5), already ordered; generic exercises appear only inside blocks. | FR-COURSE-01, FS §4 |
| Removed access | Course missing from the next `/content` response → app removes it from lists; key requests fail with `403`. | FR-COURSE-04, flow 8.4 |
| Empty state | Empty course list → app shows message and the school contact email from the app config (no purchase link; NFR-08, FS Q3). | FR-COURSE-02 |
| Course progress | Computed in the app: published exercises of the course with a done mark for the selected dog / published exercises of the course. | FR-COURSE-05, FR-WORK-11 |
| Suitability | Computed in the app from dog birth date and level: age in months < `min_age_months`, or exercise `advanced` and dog `beginner` → warning with contraindications. Not blocking. | FR-DOG-03 |
| Not available | Workout items whose exercise is not in `/content` are shown as "not available" and skipped at run time; they reappear when visible again. | FR-WORK-09 |
| Usage count | `GET …/usage` counts distinct users with a workout item (or block, for generic exercises) referencing the exercise or course. Unpublishing/deleting a generic exercise used in a block returns `409 IN_USE_BY_BLOCK`. | FR-ADM-CONT-07 |
| Blocks | Always served in their current version; the app takes them from `/content` when a workout starts. | FR-WORK-03, FR-ADM-CONT-06 |

---

## 8. Video pipeline and protection

### 8.1 Upload

1. Admin picks a file in the exercise form → `POST /admin/exercises/{id}/videos` creates a `videos` row (`uploading`) and an S3 multipart upload in the **private** bucket; Uppy uploads parts directly with pre-signed URLs (resumable, large files).
2. `POST /admin/videos/{id}/complete` finalises the upload → status `processing` → job queued.
3. The admin UI polls status (uploading, processing, ready, failed with message) (FR-ADM-CONT-02).

### 8.2 Transcoding (worker)

| Setting | Value |
|---|---|
| Codec | H.264 (High profile) + AAC 128 kbps, MPEG-TS segments |
| Renditions | 360p (~0.8 Mbps), 720p (~2.5 Mbps), 1080p (~5 Mbps) (FR-VID-02) |
| Segments | 2 s (`-hls_time 2`, keyframe every 2 s, `-hls_playlist_type vod`) |
| Encryption | AES-128 (`-hls_key_info_file`), one random 16-byte key per video version, IV per segment; key stored encrypted (envelope with a master key from the secret store) in `videos.key_enc` (FR-VID-03) |
| Poster | JPEG/WebP frame at ~1 s, 1280 px and 480 px thumbnail |
| Output | `media/videos/{videoId}/{rendition}/seg_00001.ts` + poster; playlists are kept in the private bucket and served only through the API |
| Original | Stays in the private bucket; never served (FR-VID-01) |

On success the row becomes `ready`; if it is the exercise's newest upload, `exercises.current_video_id` switches to it (FR-ADM-CONT-08). The previous version is deleted by a cleanup job 24 hours later, when no running playback can still need it.

### 8.3 Playback and keys

1. `POST /v1/videos/{exerciseId}/playback` checks access (section 6.5) and returns a master playlist URL `https://api.<domain>/v1/hls/{token}/master.m3u8`, where `token` = signed (HMAC-SHA256) `{userId, deviceId, videoId, exp = now + 5 min}` (FR-VID-04).
2. The API serves master and media playlists after verifying the token. The master lists **720p first** so players start at medium quality (FS §7.2 step 7). Media playlists point segments to the CDN (`https://media.<domain>/videos/{videoId}/…`) and the key to `…/v1/keys/{videoId}`.
3. Key request: authenticated with the access token (iOS via the resource loader, Android via the custom `DataSource` adding the `Authorization` header), checks user status, device and access again, and returns the 16-byte key with `Cache-Control: no-store`.
4. Segments are encrypted, so they are cached publicly on the CDN with long TTLs (FR-VID-05). Segment URLs contain the random video version ID and are not listed anywhere public.
5. Disabling access, blocking or signing out a device stops new keys immediately (section 6.2); already loaded content may finish playing.

### 8.4 Quick start (FR-VID-06)

- Poster URLs come with the content payload; apps prefetch posters of visible exercises, so the still frame appears at once.
- Playback request and key are fetched in parallel with the master playlist where possible; 2 s segments let the first segment arrive quickly.
- iOS: `AVPlayerItem.preferredForwardBufferDuration` small at start; Android: initial bandwidth estimate set to the 720p bitrate.
- Target: first frame ≤ 1.5 s on 4G for 90 % of starts; measured with a client metric (time from tap to first frame) sent with anonymous app telemetry.

### 8.5 Preloading in a running workout (FR-VID-07, FR-SYNC-02)

- While the equipment checklist is shown, the app preloads the **first** exercise; while an exercise is running, it preloads the **next** one.
- One rendition (720p) is preloaded completely, together with its key:
  - **iOS:** `AVAssetDownloadURLSession` downloads the HLS asset to the app container; the key URI uses a custom scheme (`eaakey://`) handled by an `AVAssetResourceLoaderDelegate`, which fetches the key from the API and keeps it **in memory only** for the duration of the workout.
  - **Android:** Media3 `DownloadManager` with an `HlsDownloader` into a `SimpleCache` in the app's private `noBackupFilesDir`; the key is fetched through the authenticated `DataSource` and held in memory.
- All preloaded data and keys are deleted when the workout ends or the app process ends (FR-VID-07). If a video cannot be loaded, the exercise shows a short message while steps and counters stay usable (FR-SYNC-02).

### 8.6 Screen capture (FR-VID-08)

| Platform | Implementation |
|---|---|
| Android | `WindowManager.LayoutParams.FLAG_SECURE` set when a video screen (exercise screen, running workout, fullscreen player) is shown and cleared when leaving it. |
| iOS | Observe the scene capture state (`UITraitCollection.sceneCaptureState`, fallback `UIScreen.capturedDidChangeNotification`); while captured or mirrored, pause the player, hide the video layer and show a short message. Screenshots cannot be blocked on iOS; the video layer is excluded by placing it in a secure container where the OS allows it. |

Other screens stay capturable.

### 8.7 Exercise photos (FR-EX-07, FR-ADM-CONT-09, FR-VID-10)

1. **Upload:** the editor checks type (JPEG, PNG, HEIC) and size (≤ 15 MB) in the browser, then `POST /admin/exercises/{id}/photos` creates an `exercise_photos` row (`uploading`) and returns a pre-signed PUT URL to the **private** bucket; `POST /admin/photos/{id}/complete` queues `photo.process`.
2. **Processing (worker, `sharp`/libvips with libheif):** applies EXIF rotation, strips metadata (including location), and writes WebP versions: `large` (longest side 1600 px) and `thumb` (480 px). Status becomes `ready`, or `failed` with a message.
3. **Delivery:** the app gets photo IDs from `/content` and loads `GET /v1/photos/{id}/{size}`. The API checks that the user can see the exercise (section 6.5) and redirects to a 5-minute signed URL; photos are not on the public CDN. The apps cache downloaded photos on disk (cleared on sign-out) and prefetch thumbnails of the visible exercise.
4. Changes to photos (add, caption, order, delete) apply at the next content load, like other content edits. Photos of a deleted exercise are removed with it.

---

## 9. Mobile apps

Both apps implement the same screens and rules; the shared reference is FS §5 plus this section, and the [mobile mockups](mockups/mobile-app.html) for layout, content and states. The apps' design tokens (colours, type scale, spacing, radii) are taken from the CSS variables at the top of the mockup file, so both apps and the admin phone preview look the same.

### 9.1 Architecture

- Unidirectional data flow: UI (SwiftUI / Compose) → view models → repositories → API client and local database.
- **Local database** (GRDB / Room) mirrors the user's data (dogs, workouts, plans, sessions, notes, done marks) and caches the last content payload; screens read from it so they open instantly.
- **Outbox:** every local change to user data writes the entity and an outbox entry in one transaction. A background uploader (URLSession background tasks / WorkManager with network constraint) sends outbox entries in order and retries with backoff.
- Modules: `Auth`, `Content` (courses, exercise, browser), `Player`, `Dogs`, `Workouts`, `Runner` (running workout), `Plan`, `History`, `Stats`, `Settings`, `Sync`.

### 9.2 Main screens

| Screen | Notes | FS | Mockup |
|---|---|---|---|
| Sign in, device limit, terms | Device list on `DEVICE_LIMIT_REACHED`; terms gate on start. Declining allows only sign-out or account deletion. | FR-AUTH-02..07 | [§1 Account](mockups/mobile-app.html#g-account) |
| Home | Selected-dog picker, **Today** (plan entries for the local date), shortcuts. | FR-DOG-02, FR-PLAN-02 | [§2 Home](mockups/mobile-app.html#g-home) |
| My courses, course | Progress "X of Y", sections, done marks and last-done date. | FR-COURSE-01..05, FR-EX-04 | [§3 Courses](mockups/mobile-app.html#g-courses) |
| Exercise | Player (poster, play/pause, seek, fullscreen landscape, 0.5× and 0.25×), fields with empty optional ones hidden, **photo row** (thumbnails under the goal, hidden without photos), prerequisites as links, previous/next in section, suitability warning, exercise history for the selected dog, "Add to workout". | FR-EX-01..04, 06, 07, FR-DOG-03, FR-LOG-03 | [§4 Exercise](mockups/mobile-app.html#g-exercise) (exercise, scrolled, suitability warning, fullscreen) |
| Photo viewer | Fullscreen, opened from a thumbnail: swipe between photos, pinch to zoom, caption and "n of N"; closes back to the exercise. | FR-EX-07 | [§4 Exercise](mockups/mobile-app.html#g-exercise) (photo viewer) |
| Exercise browser | Search by title, filters by skill category, level, equipment; computed locally from the content payload. | FR-EX-05 | [§4 Exercise](mockups/mobile-app.html#g-exercise) (browser) |
| Dogs | List and form with required/optional fields; delete with confirmation text. | FR-DOG-01, 04 |
| Workouts | List, editor (add, reorder by drag, sets/reps or duration, rest), warm-up/cool-down shown as collapsible items. | FR-WORK-01..03 |
| Runner | See 9.3. | FR-WORK-04..10 | [§7 Running a workout](mockups/mobile-app.html#g-run) |
| Plan / calendar | Schedule sheet (once / weekly on weekdays until date or for N weeks, reminder time), week and month calendar with planned and completed entries. | FR-PLAN-01..06 | [§8 Plan](mockups/mobile-app.html#g-plan) |
| History, session detail, statistics | Sessions newest first, "not yet uploaded" mark, audio playback, edit/delete notes; charts per dog. | FR-LOG-02, 04, FR-SYNC-03 | [§9 History and statistics](mockups/mobile-app.html#g-history) |
| Settings | Email, change password, reminders and audio cues (stored per device locally), devices, sign out (warns about pending uploads), delete account, terms, privacy, contact, feedback. | FR-SET-01, FR-FEED-01 | [§10 More and settings](mockups/mobile-app.html#g-settings) |

### 9.3 Running a workout

- Built from the workout items plus the current warm-up and cool-down blocks; items not available are marked and skipped (FR-WORK-03, FR-WORK-09).
- Equipment checklist = union of the equipment of all available exercises; first video preloads meanwhile (FR-WORK-04, FR-VID-07).
- The run state (current item, sets done, timers, ratings, notes) is written to the local database after every change, so a crash or loss of signal never loses progress (FR-SYNC-02).
- Screen kept awake (`isIdleTimerDisabled` / `FLAG_KEEP_SCREEN_ON`) (FR-WORK-04).
- **Training mode:** set/rep counter; countdown for timed exercises (a set counts when it ends); rest timer after each set; audio cues via a short sound and text-to-speech (`AVSpeechSynthesizer` / `TextToSpeech`), mutable per device; timers based on monotonic clock timestamps so they stay right when the app is backgrounded (FR-WORK-05).
- Completing all sets or tapping "Done" marks a course exercise done; skip on single items or whole blocks (FR-WORK-06, FR-WORK-10).
- After each course exercise: optional 1–5 star rating, written note, or audio note (AAC, 64 kbps mono, max 2 minutes; microphone permission asked on first use) (FR-WORK-07, NFR-09).
- Finishing or leaving saves the session locally with `local_date`, then the outbox uploads it (FR-WORK-08, FR-LOG-01). Done marks are updated locally at once and confirmed by the server.

### 9.4 Sync (FR-SYNC-01..03)

- **Push:** outbox entries are sent with `PUT`/`DELETE` by client UUID. The server applies them in arrival order and assigns a new `version`; the last write to reach the server wins (TD-07). A session is uploaded as: session + items + text notes (`PUT`), then audio files (pre-signed PUT to the private bucket), then `complete`. The server sets done marks and `users.last_trained_at` on `complete`.
- **Pull:** on app start, on return to foreground, after pushes and on pull-to-refresh, the app calls `GET /sync?cursor=<last version>`; the server returns all of the user's rows (and tombstones) with a higher version. First sync on a new device uses cursor 0.
- **Pending data:** sessions with outbox entries show a "not yet uploaded" mark; sign-out with pending entries shows a warning (FR-SYNC-03).
- Plans: entries are expanded by the server and synced; the app computes "completed" from sessions with the same workout, dog and `local_date` (FR-PLAN-06).

### 9.5 Reminders (FR-PLAN-04, FR-PLAN-05)

- Local notifications scheduled from synced plan entries for the next 14 days at `reminder_time` in the device's current time zone; rescheduled after each sync and on time-zone change.
- iOS: `UNCalendarNotificationTrigger` (limit of 64 pending is respected by the 14-day window). Android: exact alarms where permitted, else inexact `AlarmManager` alarms; boot receiver reschedules.
- Notification permission is asked when the first reminder is set (NFR-09); the reminder switch is per device.

### 9.6 Platform requirements

- Minimum OS versions (NFR-01): **iOS 17** (Xcode deployment target 17.0) and **Android 10** (`minSdk 29`; `targetSdk` follows the current Google Play requirement). APIs newer than these are used only behind availability checks.
- Phone, portrait; landscape only for the fullscreen player.
- All texts in String Catalogs / `strings.xml` (NFR-07); English only.
- No purchase buttons or links to outside purchases anywhere in the app (NFR-08).

---

## 10. Admin web app

| Page | Notes | FS | Mockup |
|---|---|---|---|
| Sign in + TOTP | Enrolment on first sign-in. | FR-ADM-AUTH-01 | [§1 Sign in](mockups/admin-web-app.html#g-auth) |
| Courses | List, create/edit, status, reorder (drag), delete with usage count. | FR-ADM-CONT-01, 03, 07 | [§3](mockups/admin-web-app.html#g-content) courses list |
| Course detail | Sections and exercises with drag reorder. | FR-ADM-CONT-01 | [§3](mockups/admin-web-app.html#g-content) course detail |
| Exercise editor | All fields of FS §4; prerequisites picker limited to the same course; video upload with status; replace video; **photos** (up to 6: drop or browse, caption, drag to reorder, delete, processing status); **phone preview** panel. | FR-ADM-CONT-01..04, 08, 09 | [§3](mockups/admin-web-app.html#g-content) exercise editor, video upload |
| Generic exercises | Same editor without course; delete/unpublish blocked while used in a block. | FR-ADM-CONT-05, 07 | [§4](mockups/admin-web-app.html#g-generic) generic exercises |
| Warm-up / cool-down | Pick, order and set defaults for each block. | FR-ADM-CONT-06 | [§4](mockups/admin-web-app.html#g-generic) blocks |
| Users | Search by name or email, create + invite, resend invitation. | FR-ADM-USER-01, 02 |
| User detail | Course checkboxes with note; access history; devices with sign-out; block/unblock; delete; change email; last trained date. | FR-ADM-USER-03..07, FR-ADM-STAT-02 | [§5](mockups/admin-web-app.html#g-users) user detail, dialogs |
| Feedback | Newest first with user name/email. | FR-ADM-FEED-01 |
| Dashboard | Statistics with course and period filters. | FR-ADM-STAT-01 | [§2 Dashboard](mockups/admin-web-app.html#g-dash) |
| Admins, terms | Add admins; publish new terms/privacy versions. | FR-ADM-AUTH-02, FR-AUTH-03 | [§6](mockups/admin-web-app.html#g-other) admins and legal |

**Phone preview (FR-ADM-CONT-04):** a React component that renders the exercise screen at phone size (390 × 844 pt) following the app design tokens, with the video played via `hls.js` and the admin key endpoint, and the exercise's photo row. It is an approximation of the native screens; the design system keeps spacing, fonts and colours the same on all three.

Public account pages (`account.<domain>`: set password, reset password) are part of the same build but use no admin session; their content follows the *Set password* screen of the [mobile mockups](mockups/mobile-app.html#g-account), laid out for a phone browser.

Pages follow the [admin mockups](mockups/admin-web-app.html) for layout, content and states.

---

## 11. Statistics

| Metric | Definition | FS |
|---|---|---|
| Active users (7 / 30 days) | Distinct users with a device `last_seen_at` in the period. | FR-ADM-STAT-01 |
| Sessions per week | Count of complete sessions per ISO week (by `local_date`). | FR-ADM-STAT-01 |
| Most-trained exercises | Count of `session_items` with result `done` and kind `course`, per exercise. | FR-ADM-STAT-01 |
| Drop-off | Users with at least one enabled course and no session for ≥ 14 days (or never). | FR-ADM-STAT-01 |
| Course filter | Restricts sessions/items to exercises of the course and users with access to it. | FR-ADM-STAT-01 |

- Implemented as SQL aggregates (materialized views refreshed hourly by the worker if queries become slow). The API returns **totals only**; no endpoint exposes per-user training data (FR-ADM-STAT-02).
- Data of deleted dogs and accounts is hard-deleted, so it leaves the totals automatically.
- User statistics (FR-LOG-04) are computed per dog by `GET /dogs/{id}/stats`, or locally from synced sessions.

---

## 12. Background jobs (worker)

| Job | Trigger | Purpose |
|---|---|---|
| `video.transcode` | Upload complete | ffmpeg pipeline, poster, status, video switch (section 8.2). |
| `photo.process` | Photo upload complete | Rotate, strip metadata, write `large` and `thumb` WebP, status (section 8.7). |
| `video.cleanup` | 24 h after replacement; exercise delete | Delete old HLS output, original and key. |
| `email.send` | Invitation, reset, email change | Render template and send via provider; retries. |
| `devices.release` | Daily | Revoke devices unused for 60 days (FR-AUTH-06). |
| `tokens.cleanup` | Daily | Delete expired invitations, reset tokens and refresh tokens. |
| `storage.delete` | Dog / account / note / exercise photo deletion | Delete audio notes, dog photos and exercise photos from storage. |
| `stats.refresh` | Hourly | Refresh statistics views (if used). |

Jobs are idempotent and retried with exponential backoff; failures are logged and visible in the admin video status where relevant.

---

## 13. Email

- Transactional email provider with EU data processing, behind a small `Mailer` interface (SMTP or HTTP API), with SPF, DKIM and DMARC on the sending domain.
- Templates (plain text + HTML, English, texts outside code): invitation (7-day link), invitation resent, password reset (1-hour link), password changed notice, email changed (sent to old and new address).

---

## 14. Security and privacy

| Area | Measures | FS |
|---|---|---|
| Transport | HTTPS only, TLS 1.2+, HSTS; apps use App Transport Security / network security config without exceptions. | NFR-03 |
| Passwords | argon2id (memory-hard parameters), min. length 10, common-password check. | NFR-03 |
| Secrets | JWT signing keys, HLS master key, DB and storage credentials in the host's secret store / environment, never in the repository. | |
| Rate limits | Login, password forgot/reset, invitation pages, TOTP, key and playlist endpoints (per IP and per user, Redis counters). | |
| Storage | Private bucket never publicly readable; access only via short-lived pre-signed URLs; media bucket readable only by the CDN. | FR-VID-01, NFR-10 |
| Audio notes | Pre-signed GET URL (5 min) issued only to the owner; not available to admins. | NFR-10, FR-ADM-STAT-02 |
| Input | DTO validation on every endpoint; Prisma parameterised queries; output encoding in the admin (React). | |
| Logging | Structured logs with request IDs; no passwords, tokens, keys or note contents (tokens in email-link URLs, route params and the `Referer` header are redacted); emails masked. Log retention 30 days. | |
| GDPR | EU hosting; account deletion cascades (section 4.4); access requests handled by the school by email (no export endpoint); privacy policy text per NFR-11. | NFR-04, NFR-11 |
| Backups | Daily PostgreSQL dumps (plus point-in-time recovery if the provider offers it) and daily copies of the private bucket (originals, audio), encrypted, kept 30 days, stored in a second EU location. HLS output can be regenerated and is not backed up. | NFR-05 |

---

## 15. Infrastructure and hosting (open — FS Q1)

### 15.1 Required capabilities

| Capability | Requirement |
|---|---|
| Compute | Run Docker containers: API (≥ 2 instances for availability), worker (CPU for ffmpeg), admin static site. |
| Database | PostgreSQL 17+, daily backups, ideally point-in-time recovery. |
| Cache/queue | Redis 7 (persistent enough for queues). |
| Object storage | S3-compatible API, EU region, private buckets, pre-signed URLs, lifecycle rules. |
| CDN | EU/global edge caching from an origin bucket, HTTPS on own domain, long TTLs. |
| Email | Transactional provider with EU data processing. |
| Domains | `api.`, `media.`, `admin.`, `account.` subdomains with TLS certificates. |

### 15.2 Options

| Option | Description | Pros | Cons |
|---|---|---|---|
| A. Own single server | All components on one EU server with Docker Compose; a CDN in front of the media path. | Cheapest, matches FS §1.4 literally. | Single point of failure; manual backups, upgrades and scaling; transcoding competes with the API for CPU. |
| B. EU VPS + managed storage + CDN | VPS (e.g. Hetzner, Scaleway, OVH) for API/worker, managed or self-run PostgreSQL, EU S3-compatible object storage, CDN (e.g. Bunny.net). | Low cost, EU providers, scalable storage and delivery; little lock-in. | Some operations work (OS, Postgres if self-run). |
| C. Managed cloud (AWS / Azure, EU region) | Managed containers, managed PostgreSQL, S3/Blob, CloudFront/Front Door, optional managed transcoding. | Least operations work, high availability. | Highest cost, more lock-in, US-owned provider (GDPR transfer assessment). |

The code is the same for all options (TD-08); the choice changes only deployment files in `infra/`.

### 15.3 Environments

| Environment | Purpose |
|---|---|
| Local | Docker Compose: PostgreSQL, Redis, RustFS (S3-compatible), Mailpit; API/worker/admin run locally. |
| Staging | Same setup as production, test data; apps' internal builds point here. |
| Production | Live system. |

---

## 16. Development workflow, CI/CD and testing

### 16.1 Git and CI

- Branching per CLAUDE.md (`feature/*` → PR into `mvp` → milestone PR into `main`).
- GitHub Actions on every PR:
  - **TypeScript:** install (pnpm), lint, type-check, unit tests, API integration tests against PostgreSQL/Redis service containers, admin build, OpenAPI contract check (generated contract must be committed and unchanged).
  - **Android:** Gradle lint, unit tests, debug build (Linux runner).
  - **iOS:** build and unit tests on a macOS runner (only when `apps/ios` changes, to save minutes).
- Merges to `mvp` deploy API, worker and admin to staging; tags on `main` deploy to production.

### 16.2 Mobile releases

- iOS: Xcode Cloud or GitHub macOS runners + fastlane → TestFlight → App Store. iOS builds need macOS; development happens on Windows (risk R-05).
- Android: Gradle + fastlane → Play Console internal testing → production.
- App review notes explain that content is bought outside the app (reader-app style) and give a test account (NFR-08).

### 16.3 Testing

| Level | Scope |
|---|---|
| Unit | Access rules, suitability, plan expansion, sync/LWW, token rotation, statistics queries (API); view models and runner logic (apps). |
| Integration | API endpoints with a real PostgreSQL and RustFS; transcoding job with a short sample video. |
| E2E | Admin flows with Playwright (create exercise, upload, publish, enable course). App UI tests (XCUITest, Compose UI tests) for sign-in, running a workout, offline session upload. |
| Manual / field | Playback start time on 4G, loss of signal during a workout, screen-capture protection, device limit and reinstall on real devices. |

---

## 17. Requirements traceability

| FS requirement | Section(s) |
|---|---|
| FR-AUTH-01 | 6.1, 13 |
| FR-AUTH-02 | 5.2, 6.1 |
| FR-AUTH-03 | 4.1, 5.1, 9.2 |
| FR-AUTH-04 | 6.2 |
| FR-AUTH-05 | 4.4, 5.2 |
| FR-AUTH-06 | 4.1, 6.3, 12 |
| FR-AUTH-07 | 6.3, 9.2 |
| FR-AUTH-08 | 6.1, 6.2 |
| FR-COURSE-01 | 6.5, 7 |
| FR-COURSE-02 | 7 |
| FR-COURSE-03 | 9.2 |
| FR-COURSE-04 | 7 |
| FR-COURSE-05 | 7, 9.2 |
| FR-EX-01 | 4.2, 9.2 |
| FR-EX-02 | 9.2 |
| FR-EX-03 | 9.2 |
| FR-EX-04 | 4.4, 9.2 |
| FR-EX-05 | 9.2 |
| FR-EX-06 | 9.2 |
| FR-EX-07 | 5.2, 8.7, 9.2 |
| FR-DOG-01 | 4.4, 9.2 |
| FR-DOG-02 | 9.2 |
| FR-DOG-03 | 7 |
| FR-DOG-04 | 4.4 |
| FR-WORK-01 | 4.4, 9.2 |
| FR-WORK-02 | 4.4 |
| FR-WORK-03 | 4.4, 7, 9.3 |
| FR-WORK-04 | 9.3 |
| FR-WORK-05 | 9.3 |
| FR-WORK-06 | 4.4, 9.3 |
| FR-WORK-07 | 4.4, 9.3 |
| FR-WORK-08 | 9.3, 9.4 |
| FR-WORK-09 | 7, 9.3 |
| FR-WORK-10 | 4.4, 9.3 |
| FR-WORK-11 | 4.4, 7 |
| FR-PLAN-01 | 4.4, 9.2 |
| FR-PLAN-02 | 9.2 |
| FR-PLAN-03 | 9.2 |
| FR-PLAN-04 | 9.5 |
| FR-PLAN-05 | 4.4, 9.5 |
| FR-PLAN-06 | 9.4 |
| FR-LOG-01 | 4.4, 9.3 |
| FR-LOG-02 | 4.4, 9.2 |
| FR-LOG-03 | 5.2, 9.2 |
| FR-LOG-04 | 5.2, 11 |
| FR-LOG-05 | 4.4 |
| FR-FEED-01 | 4.4, 5.2 |
| FR-SET-01 | 9.2 |
| FR-SYNC-01 | 9.4, TD-06, TD-07 |
| FR-SYNC-02 | 8.5, 9.3 |
| FR-SYNC-03 | 9.4 |
| FR-ADM-AUTH-01 | 6.4 |
| FR-ADM-AUTH-02 | 6.4 |
| FR-ADM-CONT-01 | 4.2, 10 |
| FR-ADM-CONT-02 | 8.1 |
| FR-ADM-CONT-03 | 5.3, 10 |
| FR-ADM-CONT-04 | 10 |
| FR-ADM-CONT-05 | 4.2, 10 |
| FR-ADM-CONT-06 | 4.2, 10 |
| FR-ADM-CONT-07 | 7 |
| FR-ADM-CONT-08 | 4.2, 8.2 |
| FR-ADM-CONT-09 | 4.2, 5.3, 8.7, 10 |
| FR-ADM-USER-01 | 5.3, 10 |
| FR-ADM-USER-02 | 6.1, 10 |
| FR-ADM-USER-03 | 4.3, 10 |
| FR-ADM-USER-04 | 4.3 |
| FR-ADM-USER-05 | 4.4, 6.2 |
| FR-ADM-USER-06 | 6.3 |
| FR-ADM-USER-07 | 6.1 |
| FR-ADM-FEED-01 | 5.3, 10 |
| FR-ADM-STAT-01 | 11 |
| FR-ADM-STAT-02 | 5.3, 11, 14 |
| FR-VID-01 | 8.2, 14 |
| FR-VID-02 | 8.2 |
| FR-VID-03 | 6.5, 8.2, 8.3 |
| FR-VID-04 | 8.3 |
| FR-VID-05 | 8.3 |
| FR-VID-06 | 8.4 |
| FR-VID-07 | 8.5 |
| FR-VID-08 | 8.6 |
| FR-VID-09 | 6.3, 6.5 |
| FR-VID-10 | 5.2, 8.7 |
| NFR-01 | 9.6 |
| NFR-02 | 3.1, 10 |
| NFR-03 | 6.2, 14 |
| NFR-04 | 14, 15 |
| NFR-05 | 4.4, 14 |
| NFR-06 | 8.5, 9.1 |
| NFR-07 | 5.1, 9.6 |
| NFR-08 | 7, 9.6, 16.2 |
| NFR-09 | 9.3, 9.5 |
| NFR-10 | 5.2, 14 |
| NFR-11 | 14 |

---

## 18. Open technical questions and risks

### 18.1 Open questions

| # | Question | Link |
|---|---|---|
| T1 | Hosting option A, B or C (section 15.2)? Decides deployment, backups and CDN setup. | FS Q1 |
| T2 | Offline downloads in the MVP? The preload design (section 8.5) can be extended to keep keys in secure storage with an expiry. | FS Q4, P-01 |
| T3 | One warm-up/cool-down block for all, or per level? `blocks` would get a `level` column. | FS Q7 |
| T4 | Rating scale: 1–5 stars or three values? `session_items.rating` type depends on it. | FS Q8 |
| T5 | App telemetry for video start time and crashes (e.g. Sentry, self-hosted or EU) — allowed by the privacy policy? | FS Q9, FR-VID-06 |

### 18.2 Risks

| # | Risk | Mitigation |
|---|---|---|
| R-01 | AES-128 HLS keys can be captured by a determined attacker on a rooted/jailbroken device. | Accepted for the MVP (FS §7.1); rate limits on keys; DRM proposal P-55. |
| R-02 | iOS cannot block screenshots; recording detection relies on OS signals. | Pause and hide on capture (section 8.6); accepted limitation. |
| R-03 | Install ID may be lost (Keychain reset, Android factory reset), taking a device place. | User or admin can sign out old devices; 60-day release. |
| R-04 | Offline HLS download with AES-128 and a resource loader on iOS needs validation. | Technical spike at the start of the iOS player work; fallback: local cache served through a localhost proxy. |
| R-05 | Development happens on Windows; iOS needs macOS for builds and signing. | macOS CI runner / Xcode Cloud plus access to a Mac for debugging. |
| R-06 | ~~NFR-01 (current + previous OS major) excludes many Android phones (Android 16+).~~ | Closed in v0.3: NFR-01 now sets iOS 17+ and Android 10+ (minSdk 29). |
| R-07 | Two native apps double the client work and can drift apart. | One screen spec (FS + designs), shared API contract, parallel feature checklist per release. |
| R-08 | Transcoding is CPU-heavy on a small server. | Separate worker container with concurrency 1; uploads are rare (admin only). |
| R-09 | The prebuilt `sharp` package cannot decode HEIC. | Build the worker image with libvips + libheif; if that is not practical, convert HEIC to JPEG in the browser before upload. |
