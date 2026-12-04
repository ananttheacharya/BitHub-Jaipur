# Page-by-Page Mockup Specification (`PAGES.md`)

Every screen represented in [`index.html`](./index.html), aligned with `docs/prospero/PLAN.md`, `docs/prospero/MODULES.md`, and the Home page reference sketch (`home-reference-sketch.jpg`).

---

## Shared App Shell (Header & Global Chrome)

- **Left:** BitHub book mark (`logo-icon-wrapper` in `--accent`) + `BitHub` wordmark (`Advercase` Bold). Clicking returns to `/#/`.
- **Center Nav (exact match to sketch):**
  1. `Home` (`/#/`) — active underline indicator
  2. `Classroom` (`/#/rooms`, with inner switch to `/#/faculty`)
  3. `Labs` (`/#/labs`)
  4. `Clubs` (`/#/clubs`)
  5. `L&F` (`/#/lost-found`)
  6. `CGPA` (`/#/gpa`)
- **Right Controls:**
  - Sliding Sun/Moon theme toggle (`data-theme="light" | "dark"`)
  - `LOGIN` outline pill button (signed-out) → switches to `@bitmesra.ac.in` account pill with role indicator & verification entry (signed-in)
  - Mobile (`≤ 768px`): collapses center links into a clean horizontally scrollable pill strip or bottom/drawer nav with 44px touch targets.

---

## 1. Home Page (`/#/`) — Modules M6, M7, M1

**Reference:** `home-reference-sketch.jpg`

- **System 1 Glance:** Course Material notebook ready on Sem 1 + Labs journal right beside it, plus one quiet `"Next up"` club event chip above the fold.
- **Clutter Budget:** 1 primary visual focus (Course Material notebook), 2 semester folder tabs (`Sem 1` / `Sem 2`), 1 `"Next up"` chip, 1 `"More courses..."` tucked tag.
- **Layout (Desktop 1280px → 2-Column Asymmetric Grid `~1.55fr : 1fr`; Mobile 360px → Single Column Stack):**
  - **Title block (left-aligned):** `Course Material` (`Advercase` display) + `Pick a subject. Notes, PYQs, etc.`
  - **Left Column — Ring-Bound Ruled Notebook Card:**
    - Protruding top-left folder tabs: `Sem 1` (active, seamlessly fused into the sheet) and `Sem 2` (recessed behind, clickable to swap).
    - Left vertical margin column with 6 subtle punched binder holes (`O`) and vertical margin rule.
    - Ruled horizontal paper lines framing the heading (`Sem 1 Subjects` / `Sem 2 Subjects`) and 5 numbered rows (`01`–`05`):
      - **Sem 1:** `01 Mathematics 1 (MA24101)`, `02 Basics of Electronic Engineering (EC24101)`, `03 Chemistry (CH24101)`, `04 Environmental Sciences (CE24101)`, `05 Basics of Mechanical Engineering (ME24101)`.
      - **Sem 2:** `01 Programming for Problem Solving (CS24101)`, `02 Mathematics 2 (MA24103)`, `03 Physics (PH24101)`, `04 Basics of Electrical Engineering (EE24101)`, `05 Biological Science for Engineers (BE24101)`.
    - Bottom-right slightly tilted tucked sticky-tab **`More courses...`** paired with subtle annotation `"More courses coming soon"`.
  - **Right Column — Elastic-Banded Hardcover Lab Journal Card (`LABS`):**
    - Signature vertical elastic strap along the right cover edge (`--accent` / maroon tint).
    - Header: `LABS` (`Advercase` Bold) + subline `Simulators, practical guides & practice`.
    - 3 numbered ruled entries:
      - `01` **Practical Guides & Viva** — `Practical guides & viva for Sem 1 & 2` → `/#/labs?tab=lab-files`
      - `02` **DSD Lab** — `Trainer-kit simulator · 22 experiments` → `/bit-jaipur/dsd/?from=bithub&theme=...`
      - `03` **DSA** — `Slides, visualizers, past papers, practice mode` → `/bit-jaipur/dsa/?from=bithub&theme=...`
  - **Footer strip:** Campus team credits (with **Meghana Garg** replacing Minisha per M9) + offline fallback note.
- **Endpoints Used:** `GET /v2/subjects?semester=1|2`, `GET /v2/events?from=&to=` (nearest 1 for `"Next up"` chip), `GET /v2/me` (if signed in).

---

## 2. Subject Page (`/#/s/:code`) — Module M7

- **System 1 Glance:** Subject code + name + 5 prominent **Module Cards** leading immediately below the header (each showing module number, title, summary, and counts like `3 notes · 6 videos · 14 PYQs`).
- **Clutter Budget:** 1 primary action (open Module 1 / selected module), ≤3 secondary triggers (`Syllabus` pill, `Past Papers` sheet row, `Reference Books` sheet row) + 1 single-line lab/practice shortcut (`Lab & Practice: Practice MA24101 →`).
- **States Covered:** Live API data, Offline bundled snapshot banner, Past Papers sheet, Reference Books sheet.
- **Endpoints Used:** `GET /v2/subjects/:code`, `GET /v2/subjects/:code/pyqs`.

---

## 3. Module Page + Video Playback (`/#/s/:code/m/:n`) — Modules M7 & M8

Answers every question in Garima's Module Page & Video Playback Brief (`docs/prospero/MODULES.md` → D):

- **Video Playback Decisions:**
  1. **Placement:** Expands cleanly **inline directly below its topic row** on both mobile (360px) and desktop so reading order stays predictable and notes remain immediately accessible above/below without covering content.
  2. **Two Options Switcher:** Each expanded topic shows compact `Option 1` / `Option 2` pills displaying channel name, duration (`21:00`), and language badge (`EN` / `HI` / `MIX`).
  3. **Single Active Video:** Opening a video in Topic B automatically collapses/unmounts the iframe in Topic A (zero competing audio).
  4. **Thumbnail First (Zero YouTube Load Until Tap):** Before click, only a lightweight poster card with play button and privacy badge (`youtube-nocookie.com`) renders — zero `<iframe>` in the DOM.
  5. **Fullscreen & Mobile Landscape:** Standard responsive `16:9` container with native fullscreen support and clean padding at 360px.
  6. **Unavailable Video State:** Displays a calm muted card (`"Video temporarily unavailable — flagged for review"`) and automatically offers Option 2 if present.
  7. **End-of-Video Overlay:** Clean custom `"Finished? Mark topic done · Switch to Option 2 · Replay"` card prevents visual distraction from YouTube's end-screen clutter.
  8. **Topic Completion:** Quiet circular checkbox tick per topic (`PUT/DELETE /v2/me/progress/topics/:topicId` when signed in, local fallback otherwise) — **no XP, stars, or streaks**.
- **Module Page Structure Decisions:**
  1. **Section Order:** Header & Module Switcher (`1–5`) → Primary Action (`Practice this module`) → Notes Tabs (`Handwritten | Quick | Full | Slides`, empty tabs omitted, showing `"Notes by Meghana Garg"`) → Curated Topics & Videos → Module PYQs → Books for this Module → Lab Shortcut → Prev/Next Module footer.
  2. **Single Primary Action:** **`Practice this module →`** (opens `/#/practice/:code?module=n` in Labs & Practice).
  3. **Empty States:** Missing note tab kinds are automatically omitted; empty video/PYQ/book sections show concise `EmptyState` copy rather than blank gaps.
- **Endpoints Used:** `GET /v2/subjects/:code/modules/:n`, `GET /v2/me/progress?subject=`, `PUT /v2/me/progress/topics/:topicId`, `DELETE /v2/me/progress/topics/:topicId`, `/study-material/<CODE>/...`.

---

## 4. Labs & Practice Hub (`/#/labs`) — Modules M6, M10, M11

- **System 1 Glance:** Semester segmented filter (`All` | `Sem 1` | `Sem 2` | `Sem 3`) + grouped cards for every simulator, practice mode, judge, and lab manual.
- **Groups:**
  - **Simulators:** DSD Lab (`EC24203`, `live`), DSA A2Z Path (`CS24201`, `live` — Exam Mode + A2Z Steps 1–8), Electrical Lab (`EE24102`, `beta`), Electronics (`EC24102`, `soon`), Physics (`PH24102`, `soon`), Chemistry (`CH24102`, `soon`).
  - **Subject Practice Modes:** Direct entries to `/#/practice/:code?module=n` for every theory subject.
  - **Online Judge:** PPS Lab (`CS24102`, C compiler & test cases).
  - **Lab Files & Viva Guides:** Sem 1 (`ME24102`, `EC24102`, `CH24102`, `PE24102`) & Sem 2 (`PH24102`, `EE24102`, `CS24102`).
- **Endpoints Used:** Static registry `src/features/labs/registry.js`, static sub-apps `/bit-jaipur/dsd/` & `/bit-jaipur/dsa/`, hardened legacy `/api/practice/meta`, `/api/practice/questions`, `/api/practice/check`, `/api/practice/compile`, `/api/cs-problems`.

---

## 5. Classroom Finder (`/#/rooms`) & Faculty Finder (`/#/faculty`) — Modules M3 & M4

Accessed from `Classroom` in the top navbar with a clean segmented switch (`Classroom Finder` | `Faculty Finder`).

### Classroom Finder (`/#/rooms`)
- **System 1 Glance:** One bold headline: **`5 classrooms with no scheduled class now`** (never `"empty"` or `"vacant"`), followed immediately by tappable room chips (`CR-03 · till 11:00`, `CR-06 · till 12:00`, etc.).
- **Secondary Pills (≤3):** `Pick a time`, `Room Grid`, `My Timetable` (cohort picker covering Harsh's 36 cohorts).
- **States Covered:** Normal teaching day, Room Day detail drawer (`GET /v2/rooms/:id/day`), Holiday state (`calendar_days.kind = holiday`), Calendar Unknown warning, and Honest Data Footer (`Odd semester 2026 · last updated · 318 inferred AM/PM · N unvalidated slots excluded`).
- **Endpoints Used:** `GET /v2/rooms`, `GET /v2/rooms/free`, `GET /v2/rooms/:classroomId/day`, `GET /v2/rooms/grid`, `GET /v2/timetable`, `GET /v2/timetable/cohorts`, `GET /v2/calendar`.

### Faculty Finder (`/#/faculty`)
- **Privacy Rule:** Signed-in users (`👤`) only. Opt-in only — faculty who have not verified and consented **never appear** in any API response.
- **States Covered:** Live search, all 3 visibility levels (`status_only`, `status_and_room`, `full_timetable`), honest labels (`In class · CR-03 · till 09:50`, `Away · until 3 pm`, `No class scheduled`, `Outside college hours`), and Faculty Self-Service Consent & Away Sheet (`/#/faculty/me`).
- **Endpoints Used:** `GET /v2/faculty`, `GET /v2/faculty/:facultyCode/status`, `GET /v2/faculty/me`, `PUT /v2/faculty/me/consent`, `POST /v2/faculty/me/away`, `DELETE /v2/faculty/me/away/:id`.

---

## 6. Clubs & Events (`/#/clubs`) — Module M1

- **System 1 Glance:** `"This week"` horizontal strip showing at most 3 upcoming events, followed by the Campus Clubs directory grid.
- **Clutter Budget:** 1 primary action per club (`Follow` / `Following` or `New Event` for verified coordinators), ≤3 category filter pills (`All`, `Technical`, `Cultural`, `Sports`).
- **States Covered:** Event feed, Club detail view, Event detail with client-side `.ics` download, Follow/unfollow + email digest preference (`off` / `digest_daily` / `digest_weekly` / `instant`), `"I coordinate this club"` M0 role-request flow, Coordinator `"New Event"` sheet (with CR room picker), and Empty Club state.
- **Endpoints Used:** `GET /v2/clubs`, `GET /v2/clubs/:slug`, `GET /v2/events`, `GET /v2/events/:publicId`, `POST/DELETE /v2/clubs/:slug/follow`, `POST /v2/clubs/:slug/events`, `PATCH /v2/events/:publicId`, `PATCH /v2/clubs/:slug`, `PUT /v2/me/notification-prefs`, `POST /v2/me/role-requests`, `POST /v2/media`.

---

## 7. Lost & Found (`/#/lost-found`) — Module M2

- **System 1 Glance:** Two big toggles (**Lost** | **Found**) + newest-first list of items with photo preview, title, campus location, and relative time (`"2 h ago"`).
- **Clutter Budget:** 1 primary action (**`Post item`**), 1 **`Filter`** pill (category + campus location), 1 status filter (`Open` / `Resolved` / `Expired`).
- **States Covered:** Lost/Found list, Filters sheet, Item Detail (Signed-out: contact hidden; Signed-in: poster name & `@bitmesra.ac.in` email revealed), 3-Step Post Sheet (`1. What` → `2. Where & When` → `3. Photo` with EXIF/GPS-strip & no-phone/ID-number warning), Resolved, Expired (+30d renew), and Flag/Report action.
- **Endpoints Used:** `GET /v2/lf/items`, `GET /v2/lf/items/:publicId`, `POST /v2/lf/items`, `PATCH /v2/lf/items/:publicId`, `DELETE /v2/lf/items/:publicId`, `POST /v2/lf/items/:publicId/report`, `GET /v2/lf/locations`, `POST /v2/media`.

---

## 8. SGPA / CGPA Calculator (`/#/gpa`) — Module M5

- **System 1 Glance:** Live large **`SGPA`** display (`8.84` tabular numerals) computed instantaneously as marks are entered — 100% client-side, works offline with `localStorage` (`gpa.v1.*`).
- **Clutter Budget:** 1 mode switch (`Forward SGPA` | `CGPA` | `Reverse Target`), compact stepper (`Programme` → `Specialisation` → `Semester`), 1 `"Show breakdown"` System 2 toggle, 1 `"Reset"` pill.
- **States Covered:** Stepper across BIT Jaipur UG programmes (`B.Tech` Common/AI/CSE/ECE/EEE, `BCA`, `BBA`, `B.Sc` AI&DS/Visual Comm/Animation), Live mark entry (`Mid-sem /25`, `End-sem /50`, `TA /25`), Invalid mark guard (`> max` or `< 0`), Grade breakdown table, Multi-semester CGPA tab, Reverse mode (`Target SGPA → required End-sem marks`), and `"Data pending"` state for programmes awaiting official BIT regulation citations.
- **Endpoints Used:** Frontend-only (`engine.js` + `data/*.json`), optional future account sync `GET/PUT /v2/me/gpa`.

---

## 9. Sign-in & Verification (`/#/auth` / Login Modal) — Module M0

- **Auth Architecture:** One interface (`requireUser()`), supporting both **Path A (Clerk email-code OTP)** and **Path B (Self-hosted Better Auth OTP)** with Bearer JWTs and strict `@bitmesra.ac.in` domain enforcement.
- **States Covered (All Round 1 Required States):**
  1. Email entry (`@bitmesra.ac.in`)
  2. Wrong domain error (`403 EMAIL_DOMAIN` — `"Use your @bitmesra.ac.in email"`)
  3. 6-digit OTP code entry
  4. Wrong or expired code error
  5. Signed-in account profile (`GET /v2/me`, roles list, notification digest toggle)
  6. `"Request Coordinator / Faculty Verification"` form (`POST /v2/me/role-requests`)
  7. Request status badges: `pending` (with Withdraw button), `approved`, `rejected` (with organizer review note).
- **Endpoints Used:** `POST /v2/auth/otp/send`, `POST /v2/auth/otp/verify`, `POST /v2/auth/sign-out`, `GET /v2/me`, `PATCH /v2/me`, `POST /v2/me/role-requests`, `GET /v2/me/role-requests`, `DELETE /v2/me/role-requests/:id`.

---

## Note on Admin Gateway (`admin.bithub.co.in` — Module M12)

Per `PLAN.md` §4.7, the Admin Gateway is **never bundled into or linked from the public student app**. It runs on a separate Caddy host with mandatory TOTP MFA, 15-min idle timeout, four-eyes `pending_actions`, dry-run CSV/XLSX imports, and insert-only `audit_log`. Its endpoints are documented in [`ENDPOINTS.md`](./ENDPOINTS.md) for completeness.
