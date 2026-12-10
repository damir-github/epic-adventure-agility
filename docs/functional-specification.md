# Epic Adventure Agility — Functional Specification

| | |
|---|---|
| **Document** | Functional specification (mobile app + admin web app) |
| **Version** | 0.11 (draft, for refinement) |
| **Date** | 2026-12-10 |
| **Status** | Draft |
| **Mockups** | [Mobile app](mockups/mobile-app.html) · [Admin web app](mockups/admin-web-app.html) (open in a browser) |
| **Related web school** | https://epic-adventure.thinkific.com/ (separate product, not integrated) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-05 | First draft |
| 0.2 | 2026-12-05 | Exercise-only content managed in a new admin web app; admin enables courses per user after payment; videos on the project's own server with a protection proposal. |
| 0.3 | 2026-12-05 | Scope reduced to a minimum MVP (sections 5–7). All other ideas moved to [section 10, Proposed additional functionality](#10-proposed-additional-functionality), to be decided later. |
| 0.4 | 2026-12-05 | Workouts: dog performance rating and written or audio notes per exercise; exercises are marked done automatically when completed in a workout and can be added again. Exercise rating with comment (former FR-FEED-01) and its flow removed. Moved into the MVP: P-07, P-08, P-09, P-10, P-11, P-13, P-14, P-35, P-38, P-50, P-51. |
| 0.5 | 2026-12-06 | Warm-up and cool-down exercises are generic content, not part of any course: the admin creates them and composes the blocks; every workout includes the blocks automatically and the user can skip them while running the workout. Their videos play for every signed-in user. Level rule defined: beginner dogs → basic exercises; intermediate and advanced dogs → basic and advanced exercises. User data is stored on the server and synced across the user's devices (former P-21 moved into the MVP); a started workout survives loss of signal. Device limit: reinstalling on the same phone keeps its place, unused devices are released after 60 days, and users can sign out their own devices (device list from P-20). Admin statistics are totals only. Screenshot/recording block limited to video screens. Plan repeats get an end; new flow for planning, training and reviewing. |
| 0.6 | 2026-12-06 | Dog profile: name, date of birth and experience level are required. Prerequisites always reference exercises in the same course. Performance ratings apply only to course exercises, not to warm-up and cool-down exercises. Review fixes: corrected FR-EX-04 reference; the whole next exercise and its key are preloaded; unpublished or deleted content is handled in workouts, history and blocks; blocking signs the user out; invitation links expire after 7 days; plans follow the phone's local time; workout requirements listed in order. |
| 0.7 | 2026-12-06 | Deleting a dog or a scheduled workout is defined; replacing a published exercise's video keeps the old one playing until the new one is ready; changing or resetting the password signs out other devices; changed terms must be accepted again; the first exercise is preloaded during the equipment checklist; last saved change wins across devices; backups kept 30 days, deleted data leaves backups within that time. Wording fixes in 7.2 and FR-WORK-09. |
| 0.8 | 2026-12-06 | Course progress defined (X of Y exercises done per dog); countdown timer for exercises measured in time; a plan entry is completed when a session of that workout with that dog is saved that day; device limit fixed at 3 in the MVP; declining changed terms; admin can change a user's email; GDPR access requests by email; admin statistics change when users delete data; password reset by email signs out all devices. |
| 0.9 | 2026-12-06 | Exercises can have optional photos (e.g. setup, handler position) with captions: shown on the exercise screen and in a fullscreen viewer, uploaded, ordered and captioned in the admin exercise editor. |
| 0.10 | 2026-12-10 | Minimum OS versions fixed: iOS 17 and Android 10 (NFR-01), instead of the current and previous major version only. |
| 0.11 | 2026-12-10 | Mobile and admin mockups referenced: new section 1.6 and a mockup line under each requirement group in sections 5 and 6. |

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
| **Exercise** | A single drill with a video, optional photos, short steps and a few attributes. The core content unit. |
| **Access** | Admin decision that a user may use a course. |
| **Workout** | A user's own ordered list of exercises with sets, repetitions and rest, run with one of the user's dogs. |
| **Generic exercise** | An exercise that belongs to no course and applies to any course; used in the warm-up and cool-down blocks. |
| **Warm-up / cool-down block** | An admin-defined, ordered set of generic exercises, included automatically at the start / end of every workout. |
| **Training plan** | Workouts scheduled on days for a dog. |
| **Session** | One run of a workout with a dog: date, duration, exercises done, ratings and notes. |
| **Done** | An exercise completed with a dog in a running workout. |
| **Dog profile** | Data about a user's dog. |

### 1.6 Mockups

Mid-fidelity mockups show the screens and pages that implement this specification:

- [Mobile app mockups](mockups/mobile-app.html): phone screens (390 × 844 pt) for iOS and Android, grouped 1 Account to 10 More and settings.
- [Admin web app mockups](mockups/admin-web-app.html): desktop pages (1280 × 800), grouped 1 Sign in to 6 Feedback and administration.

Each frame lists the requirements it covers, and each requirement group in sections 5 and 6 names its mockups. The mockups are the reference for layout, content and states of the screens; this specification is the reference for behaviour. If the two disagree, this specification wins and the mockup is corrected. Colours, fonts and logo are placeholders until branding is decided (Q5).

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
        ├── Photos (0–6, optional; each with an optional caption, in a set order)
        ├── Steps (3–5 short lines)
        ├── Goal (one sentence)
        ├── Common mistakes (short list, optional)
        ├── Skill category (e.g. collection, extension, turns, grids)
        ├── Equipment
        ├── Level (basic / advanced)
        ├── Suitable for (e.g. young dogs, retraining; optional)
        ├── Minimum dog age in months (optional)
        ├── Contraindications (optional)
        ├── Prerequisites (other exercises of the same course; optional)
        ├── Default sets, repetitions or duration, and rest time
        ├── Safety note (optional)
        └── Status (draft / published)

Generic exercises   (same fields as a course exercise; belong to no course)
├── Warm-up block    (ordered generic exercises, default sets/reps/duration)
└── Cool-down block  (ordered generic exercises, default sets/reps/duration)
```

Content is created in the admin web app and is independent of the web school. Only published content reaches users.

Warm-up and cool-down are **not related to courses**. The admin creates a set of generic exercises that apply to any course and composes the warm-up and cool-down blocks from them. Generic exercises are available to every signed-in user, whatever courses are enabled for them. They appear only inside the blocks, not in course lists or the exercise browser.

---

## 5. Mobile app — MVP requirements

Priority is not repeated per line: everything in sections 5–7 is **must-have for the MVP**.

### 5.1 Account (AUTH)

**Mockups:** [Mobile §1 Account](mockups/mobile-app.html#g-account): sign in, set password, terms and privacy, declined terms, device limit reached; [§10 Settings](mockups/mobile-app.html#g-settings).

| ID | Requirement |
|---|---|
| FR-AUTH-01 | Accounts are created by the admin; the user receives an **invitation email** with a link to set a password. The link is valid for 7 days; after that the admin can resend it (FR-ADM-USER-02). |
| FR-AUTH-02 | User signs in with email and password and can reset a forgotten password by email. |
| FR-AUTH-03 | On first sign-in the user accepts terms and privacy policy. When either changes, the user must accept the new version on the next app start before continuing; a user who declines can only sign out or delete their account. |
| FR-AUTH-04 | The user stays signed in until they sign out. |
| FR-AUTH-05 | User can sign out and delete their account from the app (required by app stores). |
| FR-AUTH-06 | **Device limit:** a user can be signed in on at most 3 devices at a time (fixed in the MVP; making it configurable is proposal P-40). Signing out frees the device. Reinstalling the app on the same phone keeps that phone's place (as far as the operating system allows recognising it). A device not used for 60 days is released automatically. |
| FR-AUTH-07 | When signing in on a further device, the user sees their signed-in devices (model, last use) and can sign one out to continue. The same list is available in Settings. The school can also free a device (FR-ADM-USER-06). |
| FR-AUTH-08 | Changing the password in the app signs the user out on all other devices. Resetting it by email signs the user out on all devices. |

### 5.2 Courses (COURSE)

**Mockups:** [Mobile §3 Courses](mockups/mobile-app.html#g-courses): my courses, no courses (empty state), course.

| ID | Requirement |
|---|---|
| FR-COURSE-01 | **My courses** lists only the courses the admin enabled for the user. |
| FR-COURSE-02 | With no enabled courses, the user sees a short message that courses appear once enabled, and the school's contact email. |
| FR-COURSE-03 | Course screen shows the description and sections with their exercises (thumbnail, title, level, done mark for the selected dog). |
| FR-COURSE-04 | When access is removed, the course disappears from the app the next time it loads data. |
| FR-COURSE-05 | **Course progress:** My courses and the course screen show "X of Y exercises done" for the selected dog, counting the course's published exercises that have a done mark. |

### 5.3 Exercises (EX)

**Mockups:** [Mobile §4 Exercise](mockups/mobile-app.html#g-exercise): exercise, exercise scrolled, photo viewer, fullscreen player, exercise browser.

| ID | Requirement |
|---|---|
| FR-EX-01 | Exercise screen: video, photos, steps, goal, common mistakes, skill category, equipment, level, suitable for, minimum age, contraindications, prerequisites (linked; always in the same course), default sets/repetitions/rest, safety note. Empty optional fields are hidden. |
| FR-EX-02 | Video controls: play/pause, seek, fullscreen (landscape), slow motion (0.5× and 0.25×). |
| FR-EX-03 | "Next / previous exercise" within the section. |
| FR-EX-04 | Exercises done with the selected dog show a **done** mark and the date last done, in the course and in the exercise browser. Done marks are set automatically from workouts (FR-WORK-06); there is no manual marking. |
| FR-EX-05 | **Exercise browser:** all exercises of the user's enabled courses in one list, with search by title and filters by skill category, level and equipment. |
| FR-EX-06 | "Add to workout" from the exercise screen and the browser, also for exercises already done. |
| FR-EX-07 | **Photos:** an exercise's photos are shown as a row of thumbnails under the goal on the exercise screen, in the admin's order. Tapping one opens a fullscreen viewer with the caption, swipe to the next photo and pinch to zoom. Without photos the row is hidden. |

### 5.4 Dog profile (DOG)

**Mockups:** [Mobile §5 Dogs](mockups/mobile-app.html#g-dogs): dogs list, dog form, delete confirmation; [§2 Home](mockups/mobile-app.html#g-home): switch selected dog, home before adding a dog; [§4](mockups/mobile-app.html#g-exercise): exercise with suitability warning.

| ID | Requirement |
|---|---|
| FR-DOG-01 | User can add, edit and delete dogs. **Required:** name, date of birth, experience level (beginner / intermediate / advanced). **Optional:** photo, breed, height, weight, jump height, health notes. |
| FR-DOG-02 | If the user has more than one dog, they pick the **selected dog** on the home screen; done marks, plans and the training history shown belong to that dog. |
| FR-DOG-03 | **Suitability warnings:** if the dog is younger than an exercise's minimum age, or the exercise level does not suit the dog's experience level (table below), a warning is shown on the exercise screen and when the exercise is added to a workout or a workout is started with that dog. Contraindications are shown next to the warning so the handler can check them against the dog's health notes. Warnings inform; they do not block. |
| FR-DOG-04 | Deleting a dog asks for confirmation and says what will be lost: the dog's sessions (including audio notes), plans and done marks are deleted permanently with it. |

Suitable exercise levels per dog experience level (used by FR-DOG-03):

| Dog experience level | Suitable exercise levels |
|---|---|
| Beginner | Basic |
| Intermediate | Basic, advanced |
| Advanced | Basic, advanced |

### 5.5 My workouts (WORK)

**Mockups:** [Mobile §6 Workouts](mockups/mobile-app.html#g-workouts): workouts list, workout editor, add to workout; [§7 Running a workout](mockups/mobile-app.html#g-run): equipment checklist, warm-up exercise, training mode, rest timer, timed exercise, rate and note, workout finished.

| ID | Requirement |
|---|---|
| FR-WORK-01 | User can create a workout: name it, add exercises from any enabled course, reorder them and change sets, repetitions (or duration) and rest time per exercise. |
| FR-WORK-02 | User can edit and delete workouts. Deleting a workout that is scheduled asks for confirmation and removes its future plan entries; past sessions of that workout stay in the history (FR-LOG-05). |
| FR-WORK-03 | **Warm-up / cool-down:** every workout automatically includes the admin's warm-up block at the start and cool-down block at the end. The user does not add or edit them; they are shown as one collapsible item each and always use the admin's current version. |
| FR-WORK-04 | **Run a workout** with a chosen dog (default: the selected dog). Before starting, an **equipment checklist** lists the equipment of all exercises. Exercises are shown one after another (video, steps, sets/repetitions) with Next / Previous; the screen stays awake. |
| FR-WORK-05 | **Training mode:** a set/repetition counter, a countdown timer for exercises measured in time (the set counts as done when it ends), a rest timer that starts after each set, and audio cues (sound / voice) for rest end and next exercise, which can be muted. |
| FR-WORK-06 | When an exercise is completed in a running workout (all sets counted, including timed sets, or "Done" tapped), it is **automatically marked done** for the dog. Skipped exercises are not marked. Done exercises can be added to workouts again; doing them again updates the date last done. |
| FR-WORK-07 | **Rate and note:** after each course exercise the user can rate the dog's performance (1–5 stars) and add a note, **written or audio** (recorded in the app, up to 2 minutes). Rating and notes are optional and are saved in the session. Warm-up and cool-down exercises are not rated. |
| FR-WORK-08 | Finishing or leaving a running workout saves a **session** (FR-LOG-01). |
| FR-WORK-09 | If access to a course is removed, or an exercise is unpublished or deleted by the admin, the affected exercises in workouts are shown as "not available" and skipped. They come back if access returns or the exercise is published again. |
| FR-WORK-10 | While running a workout, the user can **skip** the whole warm-up or cool-down block, or single exercises in it. Skipped and completed block exercises are recorded in the session. |
| FR-WORK-11 | Generic exercises from the blocks do not get done marks and do not count in course progress. |

### 5.6 Training plan (PLAN)

**Mockups:** [Mobile §8 Plan](mockups/mobile-app.html#g-plan): calendar (month, week), schedule sheet; [§2 Home](mockups/mobile-app.html#g-home): home with Today.

| ID | Requirement |
|---|---|
| FR-PLAN-01 | User can schedule a workout for a dog on one or more days (single date, or repeat on chosen weekdays until an end date or for a number of weeks) and remove it again. |
| FR-PLAN-02 | **Today** view on the home screen shows the workouts planned for today for the selected dog, with a start button. |
| FR-PLAN-03 | **Calendar** view (week / month) shows planned and completed workouts per dog. |
| FR-PLAN-04 | Optional **reminder** at a chosen time on planned days (local notification). Reminders fire on each of the user's devices where reminders are switched on in Settings. |
| FR-PLAN-05 | Planned days and reminder times follow the phone's local time zone. |
| FR-PLAN-06 | A planned workout counts as **completed** when a session of that workout with that dog is saved on that day, whether it was started from Today, the calendar or the workouts list. |

### 5.7 Training log (LOG)

**Mockups:** [Mobile §9 History and statistics](mockups/mobile-app.html#g-history): history, session detail, statistics; [§4](mockups/mobile-app.html#g-exercise): exercise scrolled (exercise history).

| ID | Requirement |
|---|---|
| FR-LOG-01 | Each session records: dog, workout, date, start time, duration, exercises done and skipped, sets/repetitions done, ratings and notes (written and audio). |
| FR-LOG-02 | **History** per dog: list of sessions, newest first; a session can be opened to see its details and play audio notes. Written notes can be edited and notes deleted afterwards. |
| FR-LOG-03 | **Exercise history**: on the exercise screen, past ratings and notes for the selected dog. |
| FR-LOG-04 | **Statistics** per dog: sessions and training time per week, most-done exercises, average rating per exercise over time. |
| FR-LOG-05 | Sessions keep the name of every exercise done, ratings and notes, even if the exercise is later unpublished or deleted, or access to its course is removed. |

### 5.8 Feedback (FEED)

**Mockups:** [Mobile §10 More and settings](mockups/mobile-app.html#g-settings): send feedback.

| ID | Requirement |
|---|---|
| FR-FEED-01 | User can send general feedback about the app (text). |

### 5.9 Settings (SET)

**Mockups:** [Mobile §10 More and settings](mockups/mobile-app.html#g-settings): more, settings.

| ID | Requirement |
|---|---|
| FR-SET-01 | Settings: account email, change password, reminders and audio cues on/off (per device), signed-in devices (FR-AUTH-07), sign out, delete account, terms, privacy policy, contact. |

### 5.10 Data and connection (SYNC)

**Mockups:** [Mobile §7](mockups/mobile-app.html#g-run): timed exercise, offline; [§9](mockups/mobile-app.html#g-history): history (not yet uploaded); [§10](mockups/mobile-app.html#g-settings): sign out with pending uploads.

| ID | Requirement |
|---|---|
| FR-SYNC-01 | The user's dogs, workouts, plans, done marks and sessions (including audio notes) are stored on the server, so they are available on all the user's devices and survive reinstalling the app. Changes on one device appear on the others the next time they load data. If the same item is changed on two devices, the last saved change wins. |
| FR-SYNC-02 | **Loss of signal during a workout:** a running workout continues; videos already loaded keep playing, and a video that cannot load shows a short message while steps and counters stay usable. Sessions, ratings and notes (including audio) are saved on the phone first and uploaded automatically when the connection returns, so nothing is lost. |
| FR-SYNC-03 | Data not yet uploaded is marked in the history; the app warns before signing out if there is data not yet uploaded. |

---

## 6. Admin web app — MVP requirements

### 6.1 Admin access (ADM-AUTH)

**Mockups:** [Admin §1 Sign in](mockups/admin-web-app.html#g-auth): sign in and two-factor code, two-factor setup; [§6](mockups/admin-web-app.html#g-other): admins and legal.

| ID | Requirement |
|---|---|
| FR-ADM-AUTH-01 | Admin signs in with email, password and two-factor authentication (authenticator app). |
| FR-ADM-AUTH-02 | One admin role with full rights; more admin accounts can be added. |

### 6.2 Content (ADM-CONT)

**Mockups:** [Admin §3 Courses and exercises](mockups/admin-web-app.html#g-content): courses list, course detail, exercise editor with phone preview, video upload and statuses; [§4 Warm-up and cool-down](mockups/admin-web-app.html#g-generic): generic exercises, blocks.

| ID | Requirement |
|---|---|
| FR-ADM-CONT-01 | Create, edit, reorder and delete courses, sections and exercises (fields of section 4). Prerequisites can be picked only from exercises of the same course. |
| FR-ADM-CONT-02 | Upload a video for an exercise; the admin sees its status (uploading, processing, ready, failed). |
| FR-ADM-CONT-03 | Set a course or exercise to draft or published; only published content is visible in the app. |
| FR-ADM-CONT-04 | **Phone preview:** see a draft or published exercise as it will look on the exercise screen of the app, before publishing. |
| FR-ADM-CONT-05 | Create, edit, publish and delete **generic exercises** (same fields and video upload as course exercises, without a course). |
| FR-ADM-CONT-06 | Compose the **warm-up block** and **cool-down block** from generic exercises: pick, order and set default sets/repetitions/duration. Changes apply to all users' workouts. |
| FR-ADM-CONT-07 | Before unpublishing or deleting a course or exercise, the admin sees how many users' workouts contain it. A generic exercise cannot be unpublished or deleted while a warm-up or cool-down block uses it. |
| FR-ADM-CONT-08 | **Replace the video** of a published exercise: the old video keeps playing for users until the new one is processed and "ready", then the exercise switches to the new video. |
| FR-ADM-CONT-09 | **Photos:** in the exercise editor, add up to 6 photos (JPEG, PNG or HEIC, up to 15 MB each), add or edit a caption (up to 120 characters), reorder them by dragging and delete them. Photos are optional, are resized automatically for phones and appear in the phone preview. The same applies to generic exercises. |

### 6.3 Users and access (ADM-USER)

**Mockups:** [Admin §5 Users and access](mockups/admin-web-app.html#g-users): users list with new user, user detail, change email / block / delete confirmations.

Payment happens **outside** the system (e.g. web school, bank transfer). The admin confirms payment and enables the course.

| ID | Requirement |
|---|---|
| FR-ADM-USER-01 | List and search users by name or email. |
| FR-ADM-USER-02 | Create a user (name, email) and send the invitation email; resend it if needed. |
| FR-ADM-USER-03 | On the user's page, **enable or disable** each course with a checkbox, with an optional note (e.g. payment reference). |
| FR-ADM-USER-04 | The system records who changed a user's access and when. |
| FR-ADM-USER-05 | Block a user and delete a user with their data. Blocking signs the user out on all devices immediately; a blocked user cannot sign in or play videos until unblocked. |
| FR-ADM-USER-06 | On the user's page, see the user's signed-in devices (model, last use) and sign one out to free a place under the device limit. |
| FR-ADM-USER-07 | Change a user's email address (used for sign-in); the user is informed at both the old and the new address. |

### 6.4 Feedback (ADM-FEED)

**Mockups:** [Admin §6 Feedback and administration](mockups/admin-web-app.html#g-other): feedback.

| ID | Requirement |
|---|---|
| FR-ADM-FEED-01 | List of app feedback, newest first, showing the user. |

### 6.5 Statistics (ADM-STAT)

**Mockups:** [Admin §2 Dashboard](mockups/admin-web-app.html#g-dash).

| ID | Requirement |
|---|---|
| FR-ADM-STAT-01 | **Dashboard:** active users (last 7 / 30 days), sessions per week, most-trained exercises, and drop-off (users with access who have not trained for 14 days or more), filterable by course and period. |
| FR-ADM-STAT-02 | Statistics are **totals only**, computed from sessions and done marks. The admin does not see individual users' dogs, sessions, ratings or notes (written or audio). On a user's page the admin sees only the date the user last trained. When users delete a dog or their account, those sessions also leave the statistics, so past totals can change. |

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
4. **Key check.** The player asks the backend for the key. The backend returns it only to a signed-in, non-blocked user with access to a course containing that video, on a registered device. Videos of generic warm-up / cool-down exercises are available to every signed-in, non-blocked user on a registered device. Disabling access stops new keys immediately.
5. **Expiring links.** The app gets a playlist link that is signed for that user and expires after a few minutes.
6. **Cache for speed.** Encrypted segments are safe to cache, so a cache / CDN in front of the server delivers them quickly and keeps the server load low.
7. **Quick start.** The app shows the poster at once, starts at a medium quality and adapts. During a workout it preloads the **whole** next exercise video (clips are 20–90 s) together with its key, so the next exercise plays instantly and also without signal (FR-SYNC-02).
8. **Screen recording.** On video screens (exercise screen, running workout, fullscreen player), Android blocks screenshots and screen recording, and iOS hides the video while the screen is being recorded or mirrored. Other screens, such as the training history, can be captured normally.
9. **Device limit.** Keys and playlists are issued only to devices registered to the user, at most 3 per user.

Stronger measures (offline downloads with stored keys, watermark, DRM) are in section 10.

### 7.3 Requirements (VID)

| ID | Requirement |
|---|---|
| FR-VID-01 | Original video files are stored privately and never served to the app. |
| FR-VID-02 | Uploads are converted automatically to HLS in 3 qualities with 2 s segments and a poster image. |
| FR-VID-03 | All segments are encrypted; keys are issued only to authenticated users with access to the course, on a registered device. Videos of generic (warm-up / cool-down) exercises are issued to every authenticated, non-blocked user on a registered device. |
| FR-VID-04 | Playlist links are signed per user and expire (default 5 minutes). |
| FR-VID-05 | Encrypted segments are delivered through a cache/CDN layer. |
| FR-VID-06 | Poster shown immediately; playback starts within 1.5 s on 4G in 90 % of cases. |
| FR-VID-07 | In a running workout, the whole video of the next exercise and its key are preloaded, so it plays without delay and without signal. The first exercise is preloaded while the equipment checklist is shown. Preloaded data is kept only in the app's private storage and deleted when the workout ends. |
| FR-VID-08 | On video screens only (exercise screen, running workout, fullscreen player): Android blocks screenshots and screen recording; iOS hides and pauses the video while screen recording or mirroring is active, with a short message. |
| FR-VID-09 | At most 3 registered devices per user (FR-AUTH-06); other devices get no keys. |
| FR-VID-10 | Exercise photos are stored privately; the app receives them only through expiring links issued to users who may see the exercise. |

---

## 8. Key flows (MVP)

### 8.1 New customer gets access
1. Customer pays the school outside the app.
2. Admin creates the user and ticks the paid course (with payment note).
3. User receives the invitation email, installs the app, sets a password and sees the course.

### 8.2 Admin adds an exercise
Create/open course and section → new exercise → fill fields → upload video and optional photos → wait for "ready" → preview on phone layout → publish.

### 8.3 User trains
Sign in → add dog → My courses → course → exercise (watch, slow motion) → add to a workout → run the workout at the field. When an exercise is done with the chosen dog in the workout, it is marked as done automatically for that dog. Done exercises can be added to a workout again.

### 8.4 Access removed
Admin unticks the course → the course disappears from the app at next load; videos no longer play.

### 8.5 Plan, train and review
1. User builds a workout (warm-up and cool-down are included automatically) and schedules it for a dog, e.g. Tuesdays and Thursdays for 4 weeks, with a reminder.
2. On the day: reminder → **Today** → start → equipment checklist.
3. Warm-up (or skip) → exercises with counter and rest timer → after each course exercise, optional rating and written or audio note → cool-down (or skip).
4. Session saved; completed course exercises are marked done for the dog. If the signal dropped, the session uploads later.
5. Later: **History** for the dog → open the session, play audio notes; **Statistics** show training per week and ratings over time.

---

## 9. Non-functional requirements (MVP)

| ID | Requirement |
|---|---|
| NFR-01 | Mobile app for **iOS 17 and later** and **Android 10 and later**, phone, portrait (landscape for fullscreen video). |
| NFR-02 | Admin web app works in current desktop Chrome, Edge, Safari and Firefox. |
| NFR-03 | All traffic over HTTPS; passwords stored hashed; tokens in the phone's secure storage. |
| NFR-04 | GDPR: consent to terms/privacy, account deletion (including dogs, sessions and audio notes), data hosted in the EU. Requests for a copy of personal data are made to the school's contact email and handled by the school within the legal deadline (an in-app export is not part of the MVP). |
| NFR-05 | Daily backups of database, original videos and audio notes, kept for 30 days. Deleted accounts and data disappear from backups within those 30 days. |
| NFR-06 | The app needs an internet connection to load content; a running workout survives loss of signal (FR-SYNC-02). Full offline use is a proposal (P-01). |
| NFR-07 | English only; texts kept outside the code so translation is possible later. |
| NFR-08 | Complies with App Store and Google Play rules for apps whose content is bought elsewhere (no purchase buttons or links in the app). |
| NFR-09 | Microphone and notification permissions are asked only when first needed (first audio note, first reminder); the app works without them. |
| NFR-10 | Audio notes are stored privately and played only to their owner. |
| NFR-11 | The privacy policy states that training data is stored on the server and used, as totals only, for the school's statistics; the legal basis is to be confirmed (Q9). |

---

## 10. Proposed additional functionality

Not part of the MVP. To be reviewed and accepted, postponed or rejected. "Value" is a first suggestion.
P-07, P-08, P-09, P-10, P-11, P-13, P-14, P-35, P-38, P-50 and P-51 were moved into the MVP in version 0.4, and P-21 in version 0.5; their numbers are not reused.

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
| P-20 | Settings: units, video quality, dark mode. | Low |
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
| Q9 | Legal basis for using training data in the school's statistics: legitimate interest or consent? (To be checked with a privacy adviser.) |

---

## 12. Assumptions and dependencies

- Users are adult dog handlers with a smartphone.
- The instructor provides exercise videos, texts and attributes, and the warm-up and cool-down blocks.
- Payments are handled outside the system; the admin enables access manually.
- Dependencies: Apple App Store and Google Play publishing; a server in the EU for backend, database, videos and audio notes, plus a CDN/cache; an email delivery service for invitations and password resets.
