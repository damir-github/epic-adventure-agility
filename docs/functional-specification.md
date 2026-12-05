# Epic Adventure Agility — Mobile App Functional Specification

| | |
|---|---|
| **Document** | Functional specification |
| **Version** | 0.1 (first draft, for refinement) |
| **Date** | 2026-12-05 |
| **Status** | Draft |
| **Web counterpart** | https://epic-adventure.thinkific.com/ |

### Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-05 | First draft |

---

## 1. Introduction

### 1.1 Purpose

This document describes **what** the Epic Adventure Agility mobile app does: its users, content, features, flows and quality requirements. It does not choose a technology stack or describe the implementation. It is a working draft that will be refined in later versions.

### 1.2 Background

Epic Adventure is an online school run by agility trainer and competitor Nina Gregl. It sells self-study **dog agility jumping** courses on Thinkific. Each course is a set of chapters and lessons that combine demonstration videos, written explanations and workout sheets.

Catalogue as observed on 2026-12-05 (prices in EUR; confirm before relying on them):

| Product | Type | Price | Structure |
|---|---|---|---|
| Jump Box Unleashed | Course | €119 | 9 chapters, 49 lessons, 30+ exercises |
| Infamous Slices – Mini Class | Course | €79 | 9 chapters, 35 lessons, 10+ exercises |
| Jump Box Buyer's Guide | Course | Free | 2 chapters, 10 lessons |
| Grids for all your needs | Course (preorder) | €109 | 35+ grid exercises |
| Infamous Slices webinar | Webinar recording | €55 | — |
| Developing Jumping Skills in Young Dogs | Webinar recording | €39 | — |
| Dropping Bars – Identifying the Real Cause | Webinar recording | €39 | — |
| Running Dogwalk mini class | Online class with feedback | — | Enrollment closed |
| Jumping Jack | Bundle (3 products) | €189 | — |
| Infamous Slices – The Complete Experience | Bundle (2 products) | €99 | — |

The web school sells each product separately with lifetime access. It shows no progress tracking, community, quizzes or certificates.

### 1.3 Product vision

A mobile app that turns the web courses into something a handler can **follow at the training field**: phone in one hand, dog and toy in the other. The app:

1. Presents the same course content as the web, restructured for small screens and short attention spans.
2. Lets the handler **customize** training: personal training plans built from course exercises, adapted to each of their **dogs**.
3. Collects **feedback** from handlers so the courses and the app can improve.

### 1.4 Scope of version 1

**In scope:** account and access to owned courses, mobile course player, exercise-centred training mode, offline downloads, dog profiles, personal training plans and scheduling, progress and session logs, feedback, notifications, basic content administration.

**Out of scope for v1:** see [section 10](#10-out-of-scope-and-future-ideas).

### 1.5 Glossary

| Term | Meaning |
|---|---|
| **Course** | A paid or free product made of chapters and lessons (e.g. Jump Box Unleashed). |
| **Webinar** | A recorded live session sold as a product. |
| **Bundle** | Several products sold together at a lower price. |
| **Chapter** | A group of lessons within a course. |
| **Lesson** | One unit of course content: video, text, download, or a mix. |
| **Exercise** | A single trainable drill described in a lesson (e.g. "angled collection take-off"). The app's main unit for training. |
| **Workout** | An ordered set of exercises, with warm-up and cool-down, done in one session. |
| **Training plan** | A user's schedule of workouts over days or weeks. |
| **Session** | One actual training occurrence: a workout done with a specific dog on a specific date. |
| **Dog profile** | Data about one of the user's dogs, used to filter and adapt exercises. |
| **Jump box** | Training equipment (a low platform) used for take-off and landing exercises. |
| **Slice** | A jump taken at an angle to the bar. |
| **Grid** | A sequence of jumps set at fixed distances. |
| **Take-off / landing** | The points where the dog leaves and returns to the ground over a jump. |

---

## 2. Product overview

### 2.1 Relationship to the web school

The mobile app is a companion to the Thinkific school, not a replacement. The web school stays the place for full reading, marketing pages and (depending on the decision in [section 6.2](#62-access-and-purchases-open-decision)) purchases. The app focuses on **learning and training**.

How the app gets course access and content is an **open decision**; options are listed in section 6.2.

### 2.2 Mobile design principles

| # | Principle | What it means in practice |
|---|---|---|
| P1 | **One thing per screen** | During training, one exercise fills the screen: video, 3–5 short steps, reps. |
| P2 | **Usable with one hand, outdoors** | Large tap targets (≥ 48 dp), high contrast, readable in sunlight, primary actions at the bottom. |
| P3 | **Watch, then do** | Video first, text second. Long theory is collapsed and skippable. |
| P4 | **Works without signal** | Training fields often have poor coverage; downloaded content and logging work offline. |
| P5 | **Short and resumable** | Every screen remembers where the user stopped. |
| P6 | **Dog-aware** | Content adapts to the selected dog (age, level, limits). |
| P7 | **Safety visible** | Warm-up, cool-down and safety notes are never hidden behind "skip". |

---

## 3. Users and personas

| Persona | Description | Main needs |
|---|---|---|
| **Beginner handler** | Has a young or new agility dog, bought one course. | Clear order of exercises, "what do I do today?", safety guidance. |
| **Competitive handler** | Trains regularly, owns several courses. | Mix exercises across courses into own workouts, track progress, quick access at the field. |
| **Multi-dog handler** | Trains two or more dogs at different levels. | Separate profiles, plans and progress per dog. |
| **Young-dog owner** | Dog under ~18 months. | Only age-appropriate exercises, low bars, warnings. |
| **Prospective customer** | Has the free Buyer's Guide or no course. | Free previews, see what courses offer. |
| **Instructor / admin (Nina)** | Creates and maintains content. | Publish and tag exercises, read feedback, see usage. |

---

## 4. Content model

### 4.1 Structure

```
Product (course | webinar | bundle)
└── Chapter
    └── Lesson
        ├── Video(s)
        ├── Text (rich text, images)
        ├── Downloads (e.g. workout sheet PDF)
        └── Exercise(s)  ← mobile-specific layer
```

The **exercise** layer is new for mobile. On the web, exercises live inside lesson text and video. In the app, each exercise is a structured item so it can be filtered, added to workouts and logged.

### 4.2 Exercise attributes

| Attribute | Example | Required |
|---|---|---|
| Title | "Angled collection take-off" | Yes |
| Source course / chapter / lesson | Jump Box Unleashed › Collection Take-Off Development | Yes |
| Demo video (+ optional slow-motion clip) | — | Yes |
| Short steps (3–5) | "Place box at 45°…" | Yes |
| Goal / what to look for | "Dog collects before take-off" | Yes |
| Common mistakes | — | No |
| Equipment | Jump box, 1 jump, wings | Yes |
| Skill category | Stabilization, extension take-off, collection take-off, weight transfer, slices, grids… | Yes |
| Level | Basic / Advanced | Yes |
| Suitable for | Young dogs, adult dogs, retraining | Yes |
| Minimum dog age / contraindications | e.g. "not before 12 months", "avoid with shoulder issues" | No |
| Default dosage | Reps, sets, rest, or duration | Yes |
| Prerequisites | Other exercises to master first | No |
| Safety notes | — | No |

### 4.3 Mapping from the web curriculum (examples)

| Web content | App representation |
|---|---|
| Jump Box Unleashed › Introduction (Welcome, Warm-Up and Cool-Down, Timing Is Everything…) | Theory lessons; "Warm-Up and Cool-Down" also becomes reusable warm-up / cool-down blocks. |
| Jump Box Unleashed › chapters 2–7 (Dynamic Stabilization … Landing-to-Take-Off Weight Transfer) | Exercises, tagged by skill category and level. |
| Jump Box Unleashed › Troubleshooting & Common Mistakes | "Common mistakes" attribute on related exercises + theory lesson. |
| Jump Box Unleashed › Example Workouts & Training Plans (basic/advanced workouts, Workout Sheet) | **Workout templates** users can copy into their plans; sheet as download. |
| Infamous Slices › Young dogs: low bars, good habits | Exercises tagged "suitable for young dogs". |
| Infamous Slices › Retraining and long-term progress | Tagged "retraining"; can seed a plan template. |
| Jump Box Buyer's Guide | Reference lessons; equipment info linked from exercises using a jump box. |
| Webinars | Video lessons with chapter markers; no exercise layer required. |

The exercise layer needs editorial work (tagging every exercise). See open question Q3.

---

## 5. Requirement conventions

- IDs: `FR-<AREA>-<NN>` for functional, `NFR-<AREA>-<NN>` for non-functional.
- Priority (MoSCoW): **M** must, **S** should, **C** could, **W** won't in v1.

---

## 6. Functional requirements

### 6.1 Onboarding and account (AUTH)

| ID | Requirement | Pri |
|---|---|---|
| FR-AUTH-01 | User can sign in (method depends on access model, section 6.2). | M |
| FR-AUTH-02 | First launch shows a short onboarding (max 3 screens) explaining courses, training mode and dog profiles; can be skipped. | S |
| FR-AUTH-03 | Onboarding offers to create the first dog profile (skippable). | S |
| FR-AUTH-04 | User sees and accepts privacy policy and terms; consent for optional analytics and marketing is separate and off by default (GDPR). | M |
| FR-AUTH-05 | User can sign out and delete their account and personal data from within the app. | M |
| FR-AUTH-06 | Session persists; user is not asked to sign in at every launch. Offline use works with the last known access. | M |
| FR-AUTH-07 | Interface language is English in v1; texts are prepared for translation. | M |

### 6.2 Access and purchases (ACCESS) — open decision

How the app knows which products a user owns, and whether users can buy inside the app, is **not decided**. Options:

| | **A. Thinkific-linked** | **B. Standalone app with in-app purchase** | **C. Hybrid** |
|---|---|---|---|
| Sign-in | Thinkific account | App's own account | Thinkific account (or app account linked to it) |
| Where users buy | Web (Thinkific) | App Store / Google Play | Both |
| Content source | Thinkific (via its API), plus an app-side exercise layer | App's own content system | Thinkific + app layer |
| Store fees | None on web sales | 15–30% on in-app sales | On in-app sales only |
| Existing customers | Courses appear automatically | Need a migration or code-redeem flow | Automatic |
| Store rules | Apps may not link to external purchase in some regions; app must work as a "reader" app | Fully compliant | Must offer IAP alongside, rules apply |
| Effort / risk | Depends on what Thinkific's API exposes (Q2) | Duplicate content management | Highest |

Requirements common to all options:

| ID | Requirement | Pri |
|---|---|---|
| FR-ACCESS-01 | The app shows only owned content as playable; other products show their free preview lessons and a description. | M |
| FR-ACCESS-02 | Purchases made on the web are reflected in the app (if web sales continue). | M |
| FR-ACCESS-03 | Bundle ownership grants access to each included product. | M |
| FR-ACCESS-04 | Free products (e.g. Buyer's Guide) can be accessed with an account at no cost. | M |
| FR-ACCESS-05 | Preorder products show a release date and become available automatically on release. | S |
| FR-ACCESS-06 | "Restore access" action re-syncs ownership on demand. | M |
| FR-ACCESS-07 | Lifetime access promised on the web is honoured in the app. | M |

### 6.3 Catalogue and library (LIB)

| ID | Requirement | Pri |
|---|---|---|
| FR-LIB-01 | **My library** lists owned courses and webinars with cover, progress and last-opened lesson. | M |
| FR-LIB-02 | **Discover** lists all products, with type, short description, number of lessons/exercises and free previews. | S |
| FR-LIB-03 | Bundles show their included products and which ones the user already owns. | S |
| FR-LIB-04 | A course page shows chapters as collapsible sections with lesson type icons (video, text, download, exercise) and completion marks. | M |
| FR-LIB-05 | "Continue" button opens the next unfinished lesson. | M |
| FR-LIB-06 | Instructor profile (bio, achievements) is available from each course. | C |

### 6.4 Course player (PLAY)

| ID | Requirement | Pri |
|---|---|---|
| FR-PLAY-01 | Lesson screen: video on top, then short summary, then expandable full text, then downloads, then exercises in the lesson. | M |
| FR-PLAY-02 | Video controls: play/pause, seek, 10 s back/forward, speed 0.25×–2×, fullscreen landscape. | M |
| FR-PLAY-03 | **Loop** a video or a marked section (A–B repeat) to study a movement. | S |
| FR-PLAY-04 | Frame-by-frame step for paused video. | C |
| FR-PLAY-05 | Chapter markers for long videos and webinars. | S |
| FR-PLAY-06 | Lesson is marked complete automatically (video watched ≥ 90 % or text scrolled to end) and can be marked manually. | M |
| FR-PLAY-07 | Swipe or "Next" to move to the next lesson. | M |
| FR-PLAY-08 | Downloads (e.g. workout sheet PDF) open in an in-app viewer and can be shared/saved. | S |
| FR-PLAY-09 | Playback position is remembered per lesson. | M |
| FR-PLAY-10 | Subtitles/captions when provided. | S |
| FR-PLAY-11 | Background audio for webinars (screen off). | C |

### 6.5 Exercises and training mode (TRAIN)

| ID | Requirement | Pri |
|---|---|---|
| FR-TRAIN-01 | **Exercise card**: title, demo video, 3–5 steps, goal, equipment, level, dosage, safety notes, link to source lesson. | M |
| FR-TRAIN-02 | **Exercise browser** across all owned courses with filters: skill category, level, equipment, suitable for selected dog, source course. | M |
| FR-TRAIN-03 | **Training mode** runs a workout one exercise at a time: large video, rep/set counter, rest timer, "Next" and "Skip" buttons. | M |
| FR-TRAIN-04 | Screen stays awake during training mode. | M |
| FR-TRAIN-05 | Counter and timer can be operated with large tap areas anywhere on the lower half of the screen. | S |
| FR-TRAIN-06 | Optional audio cues (rest finished, next exercise). | C |
| FR-TRAIN-07 | Training mode always starts with a warm-up block and ends with a cool-down block; user can shorten but the app warns before skipping. | S |
| FR-TRAIN-08 | After each exercise the user can quickly rate it: 🙂 went well / 😐 OK / 🙁 struggled, plus optional note. | S |
| FR-TRAIN-09 | Equipment checklist shown before a workout starts ("You need: jump box, 2 jumps"). | S |
| FR-TRAIN-10 | Training can be paused and resumed; interrupted sessions are saved. | M |

### 6.6 Dog profiles (DOG)

| ID | Requirement | Pri |
|---|---|---|
| FR-DOG-01 | User can create, edit and delete dog profiles. | M |
| FR-DOG-02 | Profile fields: name, photo, breed, date of birth, sex, height at withers, weight, jump height class, agility experience (none / beginner / intermediate / competing), current training focus. | M |
| FR-DOG-03 | Health and limitation notes (e.g. "recovering from shoulder injury"), free text plus optional tags. | S |
| FR-DOG-04 | User can have multiple dogs and switch the **active dog** from any main screen. | M |
| FR-DOG-05 | Exercise browser and plan builder filter or flag exercises using the active dog's age, level and limitation tags. | M |
| FR-DOG-06 | Warnings when an exercise is not recommended for the dog (e.g. below minimum age), with the reason; user may still add it after confirming. | S |
| FR-DOG-07 | Progress, sessions and plans are stored per dog. | M |
| FR-DOG-08 | Suggested starting point based on the dog profile ("Start here" exercises). | C |
| FR-DOG-09 | Units (cm/in, kg/lb) follow the user's setting. | S |

### 6.7 Personal training plans (PLAN)

| ID | Requirement | Pri |
|---|---|---|
| FR-PLAN-01 | User can create a **workout** by picking exercises from owned courses, ordering them (drag and drop) and setting reps/sets/rest per exercise. | M |
| FR-PLAN-02 | Default warm-up and cool-down blocks are added automatically and can be edited. | S |
| FR-PLAN-03 | **Workout templates** from the courses (e.g. Jump Box Unleashed basic/advanced workouts) can be copied and edited. | M |
| FR-PLAN-04 | User can create a **training plan**: assign workouts to days over a number of weeks, for a specific dog. | S |
| FR-PLAN-05 | Calendar / "Today" view shows planned workouts per dog. | S |
| FR-PLAN-06 | Reminders for planned sessions (time chosen by user). | S |
| FR-PLAN-07 | App shows estimated workout duration and number of jumps/repetitions. | C |
| FR-PLAN-08 | Load guidance: warning when a plan exceeds sensible training frequency for jumping (rule values to be provided by the instructor, Q8). | C |
| FR-PLAN-09 | Workouts and plans can be duplicated, renamed and deleted. | M |
| FR-PLAN-10 | Workouts can be shared with another app user (e.g. a training partner) who owns the same courses. | W |

### 6.8 Progress and session log (PROG)

| ID | Requirement | Pri |
|---|---|---|
| FR-PROG-01 | Course progress: % of lessons completed per course. | M |
| FR-PROG-02 | Every completed (or partly completed) workout creates a **session** record: dog, date, exercises done, reps, ratings, notes, duration. | M |
| FR-PROG-03 | Session history per dog, filterable by exercise and date. | S |
| FR-PROG-04 | Per-exercise history: how often trained, latest rating, notes. | S |
| FR-PROG-05 | User can attach a photo or short video of their own dog to a session (stored privately). | C |
| FR-PROG-06 | Simple statistics: sessions per week, streak, skill categories trained. | C |
| FR-PROG-07 | Progress and logs sync across the user's devices. | S |

### 6.9 Feedback (FEED)

| ID | Requirement | Pri |
|---|---|---|
| FR-FEED-01 | Rate a lesson (1–5 stars or thumbs up/down) with optional comment. | M |
| FR-FEED-02 | "Something is unclear" button on lessons and exercises, with category (video, explanation, difficulty, other) and text. | M |
| FR-FEED-03 | Course-level review after reaching a progress milestone (e.g. 50 % and 100 %). | S |
| FR-FEED-04 | General app feedback and bug report from settings, with optional screenshot and device info. | M |
| FR-FEED-05 | Exercise ratings from training mode (FR-TRAIN-08) are available to the instructor in aggregated, anonymous form (with consent). | S |
| FR-FEED-06 | User receives confirmation that feedback was sent; optionally a reply from the instructor appears in an in-app inbox. | C |
| FR-FEED-07 | Feature request / wish for new course topics. | C |
| FR-FEED-08 | Video submission for personal instructor review (similar to the web "class with feedback"). | W |

### 6.10 Offline and downloads (OFF)

| ID | Requirement | Pri |
|---|---|---|
| FR-OFF-01 | User can download a lesson, a chapter, a whole course or a workout (all its exercise videos) for offline use. | M |
| FR-OFF-02 | Download quality choice (standard / high) and "Wi-Fi only" setting. | S |
| FR-OFF-03 | Storage screen shows space used per course and allows removing downloads. | M |
| FR-OFF-04 | Downloaded content is playable only inside the app (protected). | M |
| FR-OFF-05 | Session logs, ratings and feedback created offline are queued and synced when online. | M |
| FR-OFF-06 | "Prepare for training" action downloads everything needed for today's planned workouts. | S |
| FR-OFF-07 | Offline access is re-validated periodically (e.g. every 30 days) when online. | S |

### 6.11 Notifications (NOTIF)

| ID | Requirement | Pri |
|---|---|---|
| FR-NOTIF-01 | Training reminders for planned sessions. | S |
| FR-NOTIF-02 | New course or webinar release, preorder now available. | S |
| FR-NOTIF-03 | Reply to user feedback (if FR-FEED-06 is built). | C |
| FR-NOTIF-04 | Each notification type can be turned on/off; marketing notifications are opt-in. | M |

### 6.12 Search (SRCH)

| ID | Requirement | Pri |
|---|---|---|
| FR-SRCH-01 | Search across owned lessons and exercises by title and tags. | S |
| FR-SRCH-02 | Search results grouped by type (lesson, exercise, workout). | C |

### 6.13 Settings (SET)

| ID | Requirement | Pri |
|---|---|---|
| FR-SET-01 | Units (metric/imperial). | S |
| FR-SET-02 | Video: default playback speed, autoplay next, download quality, Wi-Fi only. | S |
| FR-SET-03 | Notification preferences. | M |
| FR-SET-04 | Privacy: analytics consent, data export, account deletion. | M |
| FR-SET-05 | Appearance: light/dark/system theme, text size follows system. | S |
| FR-SET-06 | About, terms, privacy policy, contact. | M |

### 6.14 Administration and content management (ADMIN)

Scope depends on the access model (section 6.2). At minimum the instructor needs:

| ID | Requirement | Pri |
|---|---|---|
| FR-ADMIN-01 | Create and edit the exercise layer: link exercises to lessons, set attributes (section 4.2), upload demo clips. | M |
| FR-ADMIN-02 | Create workout templates from exercises. | M |
| FR-ADMIN-03 | Publish/unpublish content for the app independently of the web. | S |
| FR-ADMIN-04 | View and answer feedback (lesson ratings, "unclear" reports, bug reports), filter by course/lesson. | M |
| FR-ADMIN-05 | Usage analytics: active users, lesson completion, most trained exercises, drop-off points. | S |
| FR-ADMIN-06 | Send announcements (push notifications) to all users or owners of a product. | C |

---

## 7. Key user flows

### 7.1 First launch

1. Open app → onboarding (3 screens, skippable).
2. Sign in (per access model) → consent screen.
3. "Add your dog" → name, birth date, size, experience (rest optional).
4. Home shows owned courses and a "Start here" suggestion.

### 7.2 Learn a lesson

1. Home → My library → course → "Continue".
2. Watch video (slow-motion / loop as needed), read the summary.
3. Lesson auto-completes → optional quick rating → Next lesson.

### 7.3 Build a workout from course exercises

1. Plans → New workout → choose dog.
2. Exercise browser (filtered for the dog) → add exercises; or start from a course template.
3. Reorder, set reps/rest; warm-up and cool-down are already included.
4. Save → optionally schedule on days → set reminder.

### 7.4 Train at the field

1. Evening before: notification or "Prepare for training" downloads today's workout.
2. At the field (offline): Today → workout → equipment checklist → Start.
3. Warm-up → exercise 1 (video, steps, rep counter, rest timer) → quick rating → next …
4. Cool-down → session summary (duration, exercises, notes) → Save.
5. Session syncs when back online.

### 7.5 Give feedback

1. On a lesson or exercise → "Something is unclear" → choose category → write comment → Send.
2. Confirmation; the instructor sees it in the admin view.

### 7.6 Switch dogs

1. Tap the dog avatar in the header → choose another dog.
2. Today, plans, progress and exercise filters switch to that dog.

---

## 8. Screen inventory

| Screen | Purpose | Main elements |
|---|---|---|
| Onboarding | Introduce the app | 3 slides, Skip, Get started |
| Sign-in | Authenticate | Depends on access model |
| **Home / Today** | Daily start point | Active dog switcher, today's workout, Continue learning, quick actions |
| **Library** | Owned products | Course cards with progress; Discover tab |
| Course | Course structure | Chapters, lessons, progress, Continue, download all |
| Lesson | Learn | Video, summary, full text, downloads, exercises, rating |
| Exercise | Exercise detail | Video, steps, attributes, Add to workout, history |
| Exercise browser | Find exercises | Filters, list/grid |
| **Plans** | Workouts and plans | My workouts, templates, calendar |
| Workout editor | Build a workout | Exercise list, drag to reorder, dosage |
| **Training mode** | Run a workout | Full-screen exercise, counter, timer, next/skip |
| Session summary | Close a session | Stats, notes, ratings, save |
| **Dogs** | Manage dogs | Dog list, add dog |
| Dog profile | One dog | Details, limits, progress, session history |
| Progress | Track progress | Course progress, sessions, statistics |
| Feedback | Send feedback | Category, text, screenshot |
| Settings | Preferences | Sections of FR-SET |
| Downloads | Manage storage | Per-course storage, remove |

Main navigation (bottom bar): **Today · Library · Plans · Dogs · More**.

---

## 9. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-PLAT-01 | Native-feeling apps for **iOS and Android** (supported OS versions: current and two previous major versions). Phone-first; tablet layout acceptable but not optimized in v1. |
| NFR-PLAT-02 | Portrait UI; landscape for fullscreen video. |
| NFR-PERF-01 | App cold start < 3 s on a mid-range device; screen transitions < 300 ms. |
| NFR-PERF-02 | Video starts < 2 s on 4G; adaptive bitrate streaming. |
| NFR-OFF-01 | All training-mode features work offline with downloaded content. |
| NFR-SEC-01 | All network traffic encrypted (TLS); tokens stored in the OS secure storage. |
| NFR-SEC-02 | Video content protected against simple download/sharing (signed URLs, encrypted offline files). |
| NFR-PRIV-01 | GDPR compliant (EU users, Croatian operator): data minimisation, consent, export, deletion, data processing agreements with vendors. |
| NFR-PRIV-02 | Dog health notes and user videos are private to the user unless explicitly shared. |
| NFR-ACC-01 | Accessibility: system text size, screen-reader labels, colour contrast WCAG 2.1 AA, captions where available. |
| NFR-REL-01 | No data loss for session logs: local save first, then sync with conflict handling. |
| NFR-ANALYTICS-01 | Privacy-respecting usage analytics, only with consent. |
| NFR-I18N-01 | All UI texts externalised; dates, numbers and units localised. |
| NFR-BRAND-01 | Visual identity consistent with the Epic Adventure web school. |

---

## 10. Out of scope and future ideas

- Community features (forum, comments, training groups).
- Personal instructor video review / online classes with feedback (like Running Dogwalk).
- Live webinars inside the app.
- Certificates of completion.
- Additional interface and content languages (e.g. Croatian).
- Wearables (watch app for rep counting), voice control.
- Sharing workouts between users; social features.
- Tablet- and TV-optimised layouts.
- AI-generated plan suggestions.

---

## 11. Open questions

| # | Question | Notes |
|---|---|---|
| Q1 | Which **access model** (A / B / C in section 6.2)? | Drives sign-in, purchases, admin and backend. |
| Q2 | What does the Thinkific API (and plan level) expose: user enrollments, course structure, lesson content, video URLs? | Determines feasibility of option A. |
| Q3 | Who creates the **exercise layer** (splitting lessons into exercises and tagging them), and how much content is in scope for v1? | Editorial effort; maybe start with Jump Box Unleashed. |
| Q4 | Where are videos hosted today, and can they be streamed/downloaded by the app under the current licence? | Thinkific-hosted video may not be reachable from an app. |
| Q5 | Is the app free (with owned content) or paid/subscription? | Business model. |
| Q6 | Which languages for v1? English only? | Site is English; operator is Croatian. |
| Q7 | Which courses go first (MVP content)? | Proposal: Jump Box Unleashed + Infamous Slices + free Buyer's Guide. |
| Q8 | Instructor-defined rules for dog age limits and training load (jumps per session/week)? | Needed for FR-DOG-06 and FR-PLAN-08. |
| Q9 | Should feedback be answered by the instructor in the app, or only collected? | Affects FR-FEED-06. |
| Q10 | How are preorders and closed-enrollment classes shown? | — |
| Q11 | Branding: app name, logo, colours. | — |
| Q12 | Is there a need for the web school to show app-created data (progress, plans)? | Two-way sync adds scope. |

---

## 12. Assumptions and dependencies

**Assumptions**

- Users are adult dog handlers with a smartphone; most training happens outdoors with limited connectivity.
- Course content (videos, text) already exists and can be reused in the app with the instructor's permission.
- The instructor will provide exercise metadata and safety rules.
- The app is in English for v1, sold in the EU first, prices in EUR.

**Dependencies**

- Thinkific platform and API (if option A or C).
- Apple App Store and Google Play review and payment rules.
- A video hosting/streaming service supporting protected offline playback.
- A backend for app-specific data (dog profiles, plans, sessions, feedback) regardless of access model.
