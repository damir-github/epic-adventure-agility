# Epic Adventure Agility — Functional Specification

| | |
|---|---|
| **Document** | Functional specification (mobile app + admin web app) |
| **Version** | 0.3 (draft, for refinement) |
| **Date** | 2026-12-05 |
| **Status** | Draft |
| **Related web school** | https://epic-adventure.thinkific.com/ (separate product, not integrated) |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-05 | First draft |
| 0.2 | 2026-12-05 | Exercise-only content managed in a new admin web app; admin enables courses per user after payment; videos on the project's own server with a protection proposal. |
| 0.3 | 2026-12-05 | Scope reduced to a minimum MVP (sections 5–7). All other ideas moved to [section 10, Proposed additional functionality](#10-proposed-additional-functionality), to be decided later. |

---

## 1. Introduction

### 1.1 Purpose

This document describes **what** the Epic Adventure Agility system does in its first version (MVP): users, content, features, flows and quality requirements. It does not choose a technology stack. Functionality beyond the MVP is listed separately in section 10 as proposals.

### 1.2 Background

Epic Adventure is an online school run by agility trainer and competitor Nina Gregl, selling self-study **dog agility jumping** courses on Thinkific. The mobile app is a **separate, exercise-focused product**: it does not copy the web courses. Its content is prepared for the phone in the admin web app — short, practical exercises a handler can follow at the training field.

### 1.3 MVP goals

1. **Train:** users watch and follow exercises from courses enabled for them.
2. **Customize:** users build their own workouts from those exercises for their dog.
3. **Give feedback:** users rate exercises and send comments.
4. **Manage:** the admin creates courses and exercises, uploads videos, invites users and enables courses for them after payment.
5. **Protect:** exercise videos play only for users with access, and start quickly.

### 1.4 System overview

```
 ┌──────────────┐        ┌──────────────────────────────┐        ┌───────────────────┐
 │  Mobile app  │◄──────►│          Backend API         │◄──────►│  Admin web app    │
 │ (iOS/Android)│  HTTPS │ users · access · content ·   │  HTTPS │ (browser)         │
 └──────┬───────┘        │ workouts · feedback          │        └───────────────────┘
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
| **Workout** | A user's own ordered list of exercises with repetitions, for one dog. |
| **Dog profile** | Basic data about a user's dog. |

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
| **User (handler)** | Mobile app | Sign in, see own courses, follow exercises, build workouts for the dog, give feedback. |
| **Admin** | Admin web app | Author content, upload videos, invite users, enable/disable courses, read feedback. |

---

## 4. Content model

```
Course   (title, cover image, short description, status)
└── Section   (title, order)
    └── Exercise
        ├── Video (one, required)
        ├── Steps (3–5 short lines)
        ├── Equipment
        ├── Level (basic / advanced)
        ├── Default repetitions or duration
        ├── Safety note (optional)
        └── Status (draft / published)
```

Content is created in the admin web app and is independent of the web school. Only published content reaches users.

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

### 5.2 Courses (COURSE)

| ID | Requirement |
|---|---|
| FR-COURSE-01 | **My courses** lists only the courses the admin enabled for the user. |
| FR-COURSE-02 | With no enabled courses, the user sees a short message that courses appear once enabled, and the school's contact email. |
| FR-COURSE-03 | Course screen shows the description and sections with their exercises (thumbnail, title, level). |
| FR-COURSE-04 | When access is removed, the course disappears from the app the next time it loads data. |

### 5.3 Exercises (EX)

| ID | Requirement |
|---|---|
| FR-EX-01 | Exercise screen: video, steps, equipment, level, default repetitions, safety note. |
| FR-EX-02 | Video controls: play/pause, seek, fullscreen (landscape), slow motion (0.5× and 0.25×). |
| FR-EX-03 | "Next / previous exercise" within the section. |
| FR-EX-04 | User can mark an exercise as **done** for the selected dog; done exercises are marked in the course. |

### 5.4 Dog profile (DOG)

| ID | Requirement |
|---|---|
| FR-DOG-01 | User can add, edit and delete dogs: name, date of birth, experience level (beginner / intermediate / advanced). |
| FR-DOG-02 | If the user has more than one dog, they pick the **selected dog** on the home screen; done marks and workouts belong to that dog. |

### 5.5 My workouts (WORK)

| ID | Requirement |
|---|---|
| FR-WORK-01 | User can create a workout for the selected dog: name it, add exercises from any enabled course, reorder them and change repetitions. |
| FR-WORK-02 | User can edit and delete workouts. |
| FR-WORK-03 | **Run a workout**: exercises shown one after another (video, steps, repetitions) with Next / Previous; the screen stays awake. |
| FR-WORK-04 | Finishing a workout marks its exercises as done for the dog. |
| FR-WORK-05 | If access to a course is removed, its exercises in workouts are shown as "not available" and skipped. |

### 5.6 Feedback (FEED)

| ID | Requirement |
|---|---|
| FR-FEED-01 | User can rate an exercise (thumbs up / down) and add an optional comment. |
| FR-FEED-02 | User can send general feedback about the app (text). |

### 5.7 Settings (SET)

| ID | Requirement |
|---|---|
| FR-SET-01 | Settings: account email, change password, sign out, delete account, terms, privacy policy, contact. |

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

### 6.3 Users and access (ADM-USER)

Payment happens **outside** the system (e.g. web school, bank transfer). The admin confirms payment and enables the course.

| ID | Requirement |
|---|---|
| FR-ADM-USER-01 | List and search users by name or email. |
| FR-ADM-USER-02 | Create a user (name, email) and send the invitation email; resend it if needed. |
| FR-ADM-USER-03 | On the user's page, **enable or disable** each course with a checkbox, with an optional note (e.g. payment reference). |
| FR-ADM-USER-04 | The system records who changed a user's access and when. |
| FR-ADM-USER-05 | Block a user (no sign-in, no video playback) and delete a user with their data. |

### 6.4 Feedback (ADM-FEED)

| ID | Requirement |
|---|---|
| FR-ADM-FEED-01 | List of all feedback (exercise ratings with comments, app feedback), newest first, filterable by course and exercise, showing the user. |

---

## 7. Video storage and delivery

### 7.1 Goals

1. **Protected:** only signed-in users with access to the course can play its videos; shared links and copied files do not play.
2. **Fast:** a still frame appears immediately; playback starts in about one second on 4G.

No protection can stop someone filming the screen with another camera; the aim is to stop link sharing and file copying.

### 7.2 Proposed approach (MVP)

1. **Private originals.** Uploaded files are stored on the server in private storage, never reachable from the internet.
2. **Streaming format.** The server converts each upload to adaptive streaming (HLS) in three qualities (360p, 720p, 1080p) with **short 2-second segments**, plus a poster image.
3. **Encryption.** Every segment is encrypted (AES-128) with its own key per video.
4. **Key check.** The player asks the backend for the key. The backend returns it only to a signed-in, non-blocked user with access to a course containing that video. Disabling access stops new keys immediately.
5. **Expiring links.** The app gets a playlist link that is signed for that user and expires after a few minutes.
6. **Cache for speed.** Encrypted segments are safe to cache, so a cache / CDN in front of the server delivers them quickly and keeps the server load low.
7. **Quick start.** The app shows the poster at once, starts at a medium quality and adapts; during a workout it preloads the next exercise's first segments.

Stronger measures (offline downloads with stored keys, screen-recording block, watermark, DRM) are in section 10.

### 7.3 Requirements (VID)

| ID | Requirement |
|---|---|
| FR-VID-01 | Original video files are stored privately and never served to the app. |
| FR-VID-02 | Uploads are converted automatically to HLS in 3 qualities with 2 s segments and a poster image. |
| FR-VID-03 | All segments are encrypted; keys are issued only to authenticated users with access to the course. |
| FR-VID-04 | Playlist links are signed per user and expire (default 5 minutes). |
| FR-VID-05 | Encrypted segments are delivered through a cache/CDN layer. |
| FR-VID-06 | Poster shown immediately; playback starts within 1.5 s on 4G in 90 % of cases. |
| FR-VID-07 | In a running workout, the next exercise's video is preloaded. |

---

## 8. Key flows (MVP)

### 8.1 New customer gets access
1. Customer pays the school outside the app.
2. Admin creates the user and ticks the paid course (with payment note).
3. User receives the invitation email, installs the app, sets a password and sees the course.

### 8.2 Admin adds an exercise
Create/open course and section → new exercise → fill fields → upload video → wait for "ready" → publish.

### 8.3 User trains
Sign in → add dog → My courses → course → exercise (watch, slow motion) → mark done, or add to a workout → run the workout at the field.

### 8.4 Feedback
User rates an exercise with a comment → admin reads it in the feedback list.

### 8.5 Access removed
Admin unticks the course → the course disappears from the app at next load; videos no longer play.

---

## 9. Non-functional requirements (MVP)

| ID | Requirement |
|---|---|
| NFR-01 | Mobile app for **iOS and Android** (current and previous major OS version), phone, portrait (landscape for fullscreen video). |
| NFR-02 | Admin web app works in current desktop Chrome, Edge, Safari and Firefox. |
| NFR-03 | All traffic over HTTPS; passwords stored hashed; tokens in the phone's secure storage. |
| NFR-04 | GDPR: consent to terms/privacy, account deletion, data hosted in the EU. |
| NFR-05 | Daily backups of database and original videos. |
| NFR-06 | The app needs an internet connection (offline use is a proposal in section 10). |
| NFR-07 | English only; texts kept outside the code so translation is possible later. |
| NFR-08 | Complies with App Store and Google Play rules for apps whose content is bought elsewhere (no purchase buttons or links in the app). |

---

## 10. Proposed additional functionality

Not part of the MVP. To be reviewed and accepted, postponed or rejected. "Value" is a first suggestion.

### 10.1 Mobile app

| ID | Proposal | Value |
|---|---|---|
| P-01 | **Offline downloads** of exercises/courses/workouts, encrypted, with keys in secure storage and an expiry (e.g. 30 days); "prepare for training" button. Training fields often have poor signal. | High |
| P-02 | **Self-registration** in the app; new users wait in an admin "waiting for access" list. | Medium |
| P-03 | Sign in with Apple / Google. | Low |
| P-04 | Short onboarding screens. | Low |
| P-05 | Loop / A–B repeat, frame-by-frame, 5 s back, more speeds. | Medium |
| P-06 | Several videos per exercise (demo, slow-motion, common mistakes). | Medium |
| P-07 | Richer exercise data: goal, common mistakes, skill category, suitable for (young dogs, retraining), minimum age, contraindications, prerequisites. | Medium |
| P-08 | Exercise browser across courses with filters (skill, level, equipment) and search. | Medium |
| P-09 | Richer dog profile: photo, breed, height, weight, jump height, health notes; warnings for unsuitable exercises. | Medium |
| P-10 | **Training mode** extras: rep/set counter, rest timer, equipment checklist, audio cues, quick rating per exercise. | High |
| P-11 | Automatic warm-up / cool-down blocks in workouts. | Medium |
| P-12 | Admin **workout templates** users can copy. | High |
| P-13 | **Training plans**: schedule workouts on days, Today/calendar view, reminders. | Medium |
| P-14 | **Session log**: date, exercises, notes, ratings, duration; history and statistics per dog. | Medium |
| P-15 | Attach own photos/videos to sessions. | Low |
| P-16 | "Something is unclear" reports with categories; course reviews at milestones. | Medium |
| P-17 | In-app messages: admin replies to feedback. | Medium |
| P-18 | Push notifications: course enabled, new exercises, reminders, access ending, announcements. | Medium |
| P-19 | "New" badges on new/updated content. | Low |
| P-20 | Settings: units, video quality, dark mode, devices list. | Low |
| P-21 | Sync across several devices of the user (dogs, workouts, progress). | Medium |
| P-22 | Training-load and age warnings based on instructor rules. | Medium |
| P-23 | Workout sharing between users; community features. | Low |
| P-24 | Personal review of user training videos by the instructor. | Low |
| P-25 | Certificates; more languages (e.g. Croatian); tablet layout; watch app. | Low |

### 10.2 Admin web app

| ID | Proposal | Value |
|---|---|---|
| P-30 | Access **end dates** with automatic expiry and user reminder. | Medium |
| P-31 | Structured payment record (amount, currency, date, method) and CSV export. | Medium |
| P-32 | **Bulk** access changes and course packages (bundles). | Medium |
| P-33 | Import users from CSV (e.g. existing web customers). | Medium |
| P-34 | Admin roles (owner / content editor / support) and full audit log. | Low |
| P-35 | Phone preview of exercises before publishing. | Medium |
| P-36 | Video library: reuse videos, replace file, trim, captions, custom poster, usage and storage overview. | Medium |
| P-37 | Feedback workflow: status, assignment, replies to users, per-exercise summaries. | Medium |
| P-38 | Analytics dashboard (active users, most trained exercises, drop-off). | Medium |
| P-39 | Editable email templates; push announcements. | Low |
| P-40 | System settings: registration mode, device limit, offline validity, link lifetime. | Low |
| P-41 | Automatic access from an external shop/payment system (webhook). | Low |
| P-42 | Content change history. | Low |

### 10.3 Video protection and delivery

| ID | Proposal | Value |
|---|---|---|
| P-50 | Block screen recording on Android; hide video during screen recording on iOS. | Medium |
| P-51 | Device limit per user (e.g. 3) to limit account sharing. | Medium |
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

---

## 12. Assumptions and dependencies

- Users are adult dog handlers with a smartphone.
- The instructor provides exercise videos, texts and attributes.
- Payments are handled outside the system; the admin enables access manually.
- Dependencies: Apple App Store and Google Play publishing; a server in the EU for backend, database and videos, plus a CDN/cache; an email delivery service for invitations and password resets.
