# Epic Adventure Agility — Functional Specification

| | |
|---|---|
| **Document** | Functional specification (mobile app + admin web app) |
| **Version** | 0.4 (draft, for refinement) |
| **Date** | 2026-12-05 |
| **Status** | Draft |
| **Related web school** | https://epic-adventure.thinkific.com/ (separate product, not integrated) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-05 | First draft |
| 0.2 | 2026-12-05 | Exercise-only content managed in a new admin web app; admin enables courses per user after payment; videos on the project's own server with a protection proposal. |
| 0.3 | 2026-12-05 | Scope reduced to a minimum MVP (sections 5–7). All other ideas moved to [section 10, Proposed additional functionality](#10-proposed-additional-functionality), to be decided later. |
| 0.4 | 2026-12-05 | Workouts: dog performance rating and written or audio notes per exercise; exercises are marked done automatically when completed in a workout and can be added again. Exercise rating with comment (former FR-FEED-01) and its flow removed. Moved into the MVP: P-07, P-08, P-09, P-10, P-11, P-13, P-14, P-35, P-38, P-50, P-51. |

---

## 1. Introduction

### 1.1 Purpose

This document describes **what** the Epic Adventure Agility system does in its first version (MVP): users, content, features, flows and quality requirements. It does not choose a technology stack. Functionality beyond the MVP is listed separately in section 10 as proposals.

### 1.2 Background

Epic Adventure is an online school run by agility trainer and competitor Nina Gregl, selling self-study **dog agility jumping** courses on Thinkific. The mobile app is a **separate, exercise-focused product**: it does not copy the web courses. Its content is prepared for the phone in the admin web app — short, practical exercises a handler can follow at the training field.

### 1.3 MVP goals

1. **Train:** users find, watch and follow exercises from courses enabled for them.
2. **Customize:** users build their own workouts, with warm-up and cool-down, and plan them on days.
3. **Track:** users rate their dog's performance, add written or audio notes and see a training history per dog.
4. **Manage:** the admin creates courses and exercises, uploads videos, invites users, enables courses for them after payment and sees usage statistics.
5. **Protect:** exercise videos play only for users with access, on a limited number of devices, and start quickly.

### 1.4 System overview

```
 ┌──────────────┐        ┌──────────────────────────────┐        ┌───────────────────┐
 │  Mobile app  │◄──────►│          Backend API         │◄──────►│  Admin web app    │
 │ (iOS/Android)│  HTTPS │ users · access · content ·   │  HTTPS │ (browser)         │
 └──────┬───────┘        │ workouts · logs · feedback   │        └───────────────────┘
        │                └──────────────┬───────────────┘
        │  encrypted video segments     │ upload / transcode / keys
        ▼                               ▼
 ┌──────────────┐        ┌──────────────────────────────┐
 │  CDN / cache │◄───────│  Video storage + processing  │
 └──────────────┘        │  (project's own server)      │
                         └──────────────────────────────┘
```

All parts are in scope of this project.

### 1.5 Glossary

| Term | Meaning |
|---|---|
| **Admin** | Person managing content and users in the admin web app. One admin role in the MVP. |
| **User** | Dog handler using the mobile app. |
| **Course** | A set of exercises on one topic, grouped into sections. The unit of access. |
| **Section** | A group of exercises within a course. |
| **Exercise** | A single drill with a video, short steps and a few attributes. The core content unit. |
| **Access** | Admin decision that a user may use a course. |
| **Workout** | A user's own ordered list of exercises with sets, repetitions and rest, run with one of the user's dogs. |
| **Warm-up / cool-down block** | An admin-defined, ordered set of exercises that can be added automatically at the start / end of a workout. |
| **Training plan** | Workouts scheduled on days for a dog. |
| **Session** | One run of a workout with a dog: date, duration, exercises done, ratings and notes. |
| **Done** | An exercise completed with a dog in a running workout. |
| **Dog profile** | Data about a user's dog. |

---

## 2. Principles

| # | Principle | In practice |
|---|---|---|
| P1 | **Exercises only** | No theory lessons or webinars. An exercise explains itself with a video and 3–5 short steps. |
| P2 | **Simple on a phone, outdoors** | One exercise per screen, large tap targets, primary actions at the bottom. |
| P3 | **Fast video** | A still frame appears at once and the video starts in about a second. |
| P4 | **Only what you have** | Users see only the courses enabled for them; the app sells nothing. |
| P5 | **Minimal first** | Build the smallest useful version, then add from section 10 based on feedback. |

---

## 3. Users and roles

| Role | Where | Needs in the MVP |
|---|---|---|
| **User (handler)** | Mobile app | Sign in, see own courses, find and follow exercises, build and plan workouts, run them with a dog, rate and log training, send app feedback. |
| **Admin** | Admin web app | Author and preview content, upload videos, invite users, enable/disable courses, manage user devices, read feedback, view statistics. |

---

## 4. Content model

```
Course   (title, cover image, short description, status)
└── Section   (title, order)
    └── Exercise
        ├── Video (one, required)
        ├── Steps (3–5 short lines)
        ├── Goal (one sentence)
        ├── Common mistakes (short list, optional)
        ├── Skill category (e.g. collection, extension, turns, grids)
        ├── Equipment
        ├── Level (basic / advanced)
        ├── Suitable for (e.g. young dogs, retraining; optional)
        ├── Minimum dog age in months (optional)
        ├── Contraindications (optional)
        ├── Prerequisites (other exercises; optional)
        ├── Default sets, repetitions or duration, and rest time
        ├── Safety note (optional)
        └── Status (draft / published)

Warm-up block / Cool-down block   (ordered exercises, default sets/reps/duration)
```

Content is created in the admin web app and is independent of the web school. Only published content reaches users. Exercises used in the warm-up and cool-down blocks are available to all users, whatever courses are enabled for them.

---

## 5. Mobile app — MVP requirements

Priority is not repeated per line: everything in sections 5–7 is **must-have for the MVP**.

### 5.1 Account (AUTH)

| ID | Requirement |
|---|---|
| FR-AUTH-01 | Accounts are created by the admin; the user receives an **invitation email** with a link to set a password. |
| FR-AUTH-02 | User signs in with email and password and can reset a forgotten password by email. |
| FR-AUTH-03 | On first sign-in the user accepts terms and privacy policy. |
| FR-AUTH-04 | The user stays signed in until they sign out. |
| FR-AUTH-05 | User can sign out and delete their account from the app (required by app stores). |
| FR-AUTH-06 | **Device limit:** a user can be signed in on at most 3 devices at a time (default). Signing in on a further device is refused with a message to sign out on another device or contact the school. Signing out frees the device. |

### 5.2 Courses (COURSE)

| ID | Requirement |
|---|---|
| FR-COURSE-01 | **My courses** lists only the courses the admin enabled for the user. |
| FR-COURSE-02 | With no enabled courses, the user sees a short message that courses appear once enabled, and the school's contact email. |
| FR-COURSE-03 | Course screen shows the description and sections with their exercises (thumbnail, title, level, done mark for the selected dog). |
| FR-COURSE-04 | When access is removed, the course disappears from the app the next time it loads data. |

### 5.3 Exercises (EX)

| ID | Requirement |
|---|---|
| FR-EX-01 | Exercise screen: video, steps, goal, common mistakes, skill category, equipment, level, suitable for, minimum age, contraindications, prerequisites (linked), default sets/repetitions/rest, safety note. Empty optional fields are hidden. |
| FR-EX-02 | Video controls: play/pause, seek, fullscreen (landscape), slow motion (0.5× and 0.25×). |
| FR-EX-03 | "Next / previous exercise" within the section. |
| FR-EX-04 | Exercises done with the selected dog show a **done** mark and the date last done, in the course and in the exercise browser. Done marks are set automatically from workouts (FR-WORK-04); there is no manual marking. |
| FR-EX-05 | **Exercise browser:** all exercises of the user's enabled courses in one list, with search by title and filters by skill category, level and equipment. |
| FR-EX-06 | "Add to workout" from the exercise screen and the browser, also for exercises already done. |

### 5.4 Dog profile (DOG)

| ID | Requirement |
|---|---|
| FR-DOG-01 | User can add, edit and delete dogs: name, photo, date of birth, breed, height, weight, jump height, experience level (beginner / intermediate / advanced), health notes. |
| FR-DOG-02 | If the user has more than one dog, they pick the **selected dog** on the home screen; done marks, plans and the training history shown belong to that dog. |
| FR-DOG-03 | **Suitability warnings:** if the dog is younger than an exercise's minimum age, or its experience level is below the exercise level, a warning is shown on the exercise screen and when the exercise is added to a workout or a workout is started with that dog. Contraindications are shown next to the warning so the handler can check them against the dog's health notes. Warnings inform; they do not block. |

### 5.5 My workouts (WORK)

| ID | Requirement |
|---|---|
| FR-WORK-01 | User can create a workout: name it, add exercises from any enabled course, reorder them and change sets, repetitions (or duration) and rest time per exercise. |
| FR-WORK-02 | User can edit and delete workouts. |
| FR-WORK-03 | **Warm-up / cool-down:** a workout can include the admin's warm-up block at the start and cool-down block at the end (on by default, can be switched off per workout). Blocks are shown as one collapsible item and update when the admin changes them. |
| FR-WORK-04 | **Run a workout** with a chosen dog (default: the selected dog). Before starting, an **equipment checklist** lists the equipment of all exercises. Exercises are shown one after another (video, steps, sets/repetitions) with Next / Previous; the screen stays awake. |
| FR-WORK-05 | **Training mode:** a set/repetition counter, a rest timer that starts after each set, and audio cues (sound / voice) for rest end and next exercise, which can be muted. |
| FR-WORK-06 | When an exercise is completed in a running workout (all sets counted or "Done" tapped), it is **automatically marked done** for the dog. Skipped exercises are not marked. Done exercises can be added to workouts again; doing them again updates the date last done. |
| FR-WORK-07 | **Rate and note:** after each exercise the user can rate the dog's performance (1–5 stars) and add a note, **written or audio** (recorded in the app, up to 2 minutes). Rating and notes are optional and are saved in the session. |
| FR-WORK-08 | Finishing or leaving a running workout saves a **session** (FR-LOG-01). |
| FR-WORK-09 | If access to a course is removed, its exercises in workouts are shown as "not available" and skipped. |

### 5.6 Training plan (PLAN)

| ID | Requirement |
|---|---|
| FR-PLAN-01 | User can schedule a workout for a dog on one or more days (single date or repeat on weekdays) and remove it again. |
| FR-PLAN-02 | **Today** view on the home screen shows the workouts planned for today for the selected dog, with a start button. |
| FR-PLAN-03 | **Calendar** view (week / month) shows planned and completed workouts per dog. |
| FR-PLAN-04 | Optional **reminder** at a chosen time on planned days (local notification on the phone). |

### 5.7 Training log (LOG)

| ID | Requirement |
|---|---|
| FR-LOG-01 | Each session records: dog, workout, date, start time, duration, exercises done and skipped, sets/repetitions done, ratings and notes (written and audio). |
| FR-LOG-02 | **History** per dog: list of sessions, newest first; a session can be opened to see its details and play audio notes. Written notes can be edited and notes deleted afterwards. |
| FR-LOG-03 | **Exercise history**: on the exercise screen, past ratings and notes for the selected dog. |
| FR-LOG-04 | **Statistics** per dog: sessions and training time per week, most-done exercises, average rating per exercise over time. |

### 5.8 Feedback (FEED)

| ID | Requirement |
|---|---|
| FR-FEED-01 | User can send general feedback about the app (text). |

### 5.9 Settings (SET)

| ID | Requirement |
|---|---|
| FR-SET-01 | Settings: account email, change password, reminders and audio cues on/off, sign out, delete account, terms, privacy policy, contact. |

---

## 6. Admin web app — MVP requirements

### 6.1 Admin access (ADM-AUTH)

| ID | Requirement |
|---|---|
| FR-ADM-AUTH-01 | Admin signs in with email, password and two-factor authentication (authenticator app). |
| FR-ADM-AUTH-02 | One admin role with full rights; more admin accounts can be added. |

### 6.2 Content (ADM-CONT)

| ID | Requirement |
|---|---|
| FR-ADM-CONT-01 | Create, edit, reorder and delete courses, sections and exercises (fields of section 4). |
| FR-ADM-CONT-02 | Upload a video for an exercise; the admin sees its status (uploading, processing, ready, failed). |
| FR-ADM-CONT-03 | Set a course or exercise to draft or published; only published content is visible in the app. |
| FR-ADM-CONT-04 | **Phone preview:** see a draft or published exercise as it will look on the exercise screen of the app, before publishing. |
| FR-ADM-CONT-05 | Define the **warm-up block** and **cool-down block**: pick, order and set default sets/repetitions/duration for their exercises. |

### 6.3 Users and access (ADM-USER)

Payment happens **outside** the system (e.g. web school, bank transfer). The admin confirms payment and enables the course.

| ID | Requirement |
|---|---|
| FR-ADM-USER-01 | List and search users by name or email. |
| FR-ADM-USER-02 | Create a user (name, email) and send the invitation email; resend it if needed. |
| FR-ADM-USER-03 | On the user's page, **enable or disable** each course with a checkbox, with an optional note (e.g. payment reference). |
| FR-ADM-USER-04 | The system records who changed a user's access and when. |
| FR-ADM-USER-05 | Block a user (no sign-in, no video playback) and delete a user with their data. |
| FR-ADM-USER-06 | On the user's page, see the user's signed-in devices (model, last use) and sign one out to free a place under the device limit. |

### 6.4 Feedback (ADM-FEED)

| ID | Requirement |
|---|---|
| FR-ADM-FEED-01 | List of app feedback, newest first, showing the user. |

### 6.5 Statistics (ADM-STAT)

| ID | Requirement |
|---|---|
| FR-ADM-STAT-01 | **Dashboard:** active users (last 7 / 30 days), sessions per week, most-trained exercises, and drop-off (users with access who have not trained for 14 days or more), filterable by course and period. |
| FR-ADM-STAT-02 | Statistics use sessions and done marks only; users' written and audio notes are not shown to the admin. |

---

## 7. Video storage and delivery

### 7.1 Goals

1. **Protected:** only signed-in users with access to the course can play its videos; shared links, copied files and screen recordings do not play.
2. **Fast:** a still frame appears immediately; playback starts in about one second on 4G.

No protection can stop someone filming the screen with another camera; the aim is to stop link sharing, file copying, screen recording and account sharing.

### 7.2 Proposed approach (MVP)

1. **Private originals.** Uploaded files are stored on the server in private storage, never reachable from the internet.
2. **Streaming format.** The server converts each upload to adaptive streaming (HLS) in three qualities (360p, 720p, 1080p) with **short 2-second segments**, plus a poster image.
3. **Encryption.** Every segment is encrypted (AES-128) with its own key per video.
4. **Key check.** The player asks the backend for the key. The backend returns it only to a signed-in, non-blocked user with access to a course containing that video, on a registered device. Disabling access stops new keys immediately.
5. **Expiring links.** The app gets a playlist link that is signed for that user and expires after a few minutes.
6. **Cache for speed.** Encrypted segments are safe to cache, so a cache / CDN in front of the server delivers them quickly and keeps the server load low.
7. **Quick start.** The app shows the poster at once, starts at a medium quality and adapts; during a workout it preloads the next exercise's first segments.
8. **Screen recording.** On Android the app blocks screenshots and screen recording; on iOS it hides the video while the screen is being recorded or mirrored.
9. **Device limit.** Keys and playlists are issued only to devices registered to the user, at most 3 per user.

Stronger measures (offline downloads with stored keys, watermark, DRM) are in section 10.

### 7.3 Requirements (VID)

| ID | Requirement |
|---|---|
| FR-VID-01 | Original video files are stored privately and never served to the app. |
| FR-VID-02 | Uploads are converted automatically to HLS in 3 qualities with 2 s segments and a poster image. |
| FR-VID-03 | All segments are encrypted; keys are issued only to authenticated users with access to the course, on a registered device. |
| FR-VID-04 | Playlist links are signed per user and expire (default 5 minutes). |
| FR-VID-05 | Encrypted segments are delivered through a cache/CDN layer. |
| FR-VID-06 | Poster shown immediately; playback starts within 1.5 s on 4G in 90 % of cases. |
| FR-VID-07 | In a running workout, the next exercise's video is preloaded. |
| FR-VID-08 | Android: screenshots and screen recording of the app are blocked. iOS: video is hidden and paused while screen recording or mirroring is active, with a short message. |
| FR-VID-09 | At most 3 registered devices per user (FR-AUTH-06); other devices get no keys. |

---

## 8. Key flows (MVP)

### 8.1 New customer gets access
1. Customer pays the school outside the app.
2. Admin creates the user and ticks the paid course (with payment note).
3. User receives the invitation email, installs the app, sets a password and sees the course.

### 8.2 Admin adds an exercise
Create/open course and section → new exercise → fill fields → upload video → wait for "ready" → preview on phone layout → publish.

### 8.3 User trains
Sign in → add dog → My courses → course → exercise (watch, slow motion) → add to a workout → run the workout at the field. When an exercise is done with the chosen dog in the workout, it is marked as done automatically for that dog. Done exercises can be added to a workout again.

### 8.4 Access removed
Admin unticks the course → the course disappears from the app at next load; videos no longer play.

---

## 9. Non-functional requirements (MVP)

| ID | Requirement |
|---|---|
| NFR-01 | Mobile app for **iOS and Android** (current and previous major OS version), phone, portrait (landscape for fullscreen video). |
| NFR-02 | Admin web app works in current desktop Chrome, Edge, Safari and Firefox. |
| NFR-03 | All traffic over HTTPS; passwords stored hashed; tokens in the phone's secure storage. |
| NFR-04 | GDPR: consent to terms/privacy, account deletion (including dogs, sessions and audio notes), data hosted in the EU. |
| NFR-05 | Daily backups of database, original videos and audio notes. |
| NFR-06 | The app needs an internet connection (offline use is a proposal in section 10). |
| NFR-07 | English only; texts kept outside the code so translation is possible later. |
| NFR-08 | Complies with App Store and Google Play rules for apps whose content is bought elsewhere (no purchase buttons or links in the app). |
| NFR-09 | Microphone and notification permissions are asked only when first needed (first audio note, first reminder); the app works without them. |
| NFR-10 | Audio notes are stored privately and played only to their owner. |

---

## 10. Proposed additional functionality

Not part of the MVP. To be reviewed and accepted, postponed or rejected. "Value" is a first suggestion.
P-07, P-08, P-09, P-10, P-11, P-13, P-14, P-35, P-38, P-50 and P-51 were moved into the MVP in version 0.4; their numbers are not reused.

### 10.1 Mobile app

| ID | Proposal | Value |
|---|---|---|
| P-01 | **Offline downloads** of exercises/courses/workouts, encrypted, with keys in secure storage and an expiry (e.g. 30 days); "prepare for training" button. Training fields often have poor signal. | High |
| P-02 | **Self-registration** in the app; new users wait in an admin "waiting for access" list. | Medium |
| P-03 | Sign in with Apple / Google. | Low |
| P-04 | Short onboarding screens. | Low |
| P-05 | Loop / A–B repeat, frame-by-frame, 5 s back, more speeds. | Medium |
| P-06 | Several videos per exercise (demo, slow-motion, common mistakes). | Medium |
| P-12 | Admin **workout templates** users can copy. | High |
| P-15 | Attach own photos/videos to sessions. | Low |
| P-16 | "Something is unclear" reports with categories; course reviews at milestones. | Medium |
| P-17 | In-app messages: admin replies to feedback. | Medium |
| P-18 | Push notifications: course enabled, new exercises, access ending, announcements. | Medium |
| P-19 | "New" badges on new/updated content. | Low |
| P-20 | Settings: units, video quality, dark mode, devices list. | Low |
| P-21 | Sync across several devices of the user (dogs, workouts, progress). | Medium |
| P-22 | Training-load and age warnings based on instructor rules. | Medium |
| P-23 | Workout sharing between users; community features. | Low |
| P-24 | Personal review of user training videos by the instructor. | Low |
| P-25 | Certificates; more languages (e.g. Croatian); tablet layout; watch app. | Low |
| P-26 | Exercise rating (thumbs up / down) with a comment for the instructor. | Low |

### 10.2 Admin web app

| ID | Proposal | Value |
|---|---|---|
| P-30 | Access **end dates** with automatic expiry and user reminder. | Medium |
| P-31 | Structured payment record (amount, currency, date, method) and CSV export. | Medium |
| P-32 | **Bulk** access changes and course packages (bundles). | Medium |
| P-33 | Import users from CSV (e.g. existing web customers). | Medium |
| P-34 | Admin roles (owner / content editor / support) and full audit log. | Low |
| P-36 | Video library: reuse videos, replace file, trim, captions, custom poster, usage and storage overview. | Medium |
| P-37 | Feedback workflow: status, assignment, replies to users, per-exercise summaries. | Medium |
| P-39 | Editable email templates; push announcements. | Low |
| P-40 | System settings: registration mode, device limit, offline validity, link lifetime. | Low |
| P-41 | Automatic access from an external shop/payment system (webhook). | Low |
| P-42 | Content change history. | Low |

### 10.3 Video protection and delivery

| ID | Proposal | Value |
|---|---|---|
| P-52 | Rate limits and logging of key/playlist requests to detect scraping. | Medium |
| P-53 | Visible user-ID watermark on videos. | Low |
| P-54 | Encrypted on-device cache of recently played videos. | Low |
| P-55 | Multi-DRM (Apple FairPlay + Google Widevine) for hardware-backed protection; paid licence service. | Low |

---

## 11. Open questions

| # | Question |
|---|---|
| Q1 | Hosting: own server, or EU cloud storage plus CDN? |
| Q2 | Which course(s) and how many exercises in the first release? |
| Q3 | Should the empty-state message mention how to get courses? (App-store rules restrict pointing to outside purchases.) |
| Q4 | Is offline use (P-01) needed already in the MVP, given field conditions? |
| Q5 | Branding: app name, logo, colours. |
| Q6 | Skill categories: final list from the instructor. |
| Q7 | One warm-up and one cool-down block for everyone, or one per level? |
| Q8 | Is a 1–5 star rating right for dog performance, or a simpler scale (e.g. good / OK / needs work)? |

---

## 12. Assumptions and dependencies

- Users are adult dog handlers with a smartphone.
- The instructor provides exercise videos, texts and attributes, and the warm-up and cool-down blocks.
- Payments are handled outside the system; the admin enables access manually.
- Dependencies: Apple App Store and Google Play publishing; a server in the EU for backend, database, videos and audio notes, plus a CDN/cache; an email delivery service for invitations and password resets.
