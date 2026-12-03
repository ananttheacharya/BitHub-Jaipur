# BitHub – Prospero · Master Plan

> *"We are such stuff as dreams are made on."* (The Tempest, IV.i)

**Status:** approved plan, v2 · **Date:** 2026-12-04 · **Scope:** BIT Jaipur app only · **Lead:** Anant Acharya
**Target:** everything done by the end of December 2026. Individual deadlines are set by Anant, not by this document.
**Companion docs:** [`MODULES.md`](MODULES.md) (per-module tech specs) · [`BitHub-Prospero-Dossier.pdf`](BitHub-Prospero-Dossier.pdf) (people-first version) · [`README.md`](README.md) (how to read these)

Prospero is the codename for BitHub's next major update. Prospero runs his island through a crew, each with one job, and that is how this update is organised. Every module has an owner, every owner has a clear handoff, and an orchestrator (Claude, working with Anant) keeps the map current.

---

## 1. What ships

| Wave | Feature | One-line promise |
|---|---|---|
| 1 | **Club postings** | Verified club coordinators post events. Students who follow a club get an email. |
| 1 | **Lost & Found** | Post a lost or found item with where and when. Signed-in students only. |
| 1 | **Classroom finder** | "Which classroom has no scheduled class at 2:10 pm Thursday?", answered from the real timetable (Harsh's 36 cohort timetables) and the academic and holiday calendars. Also "my timetable" per cohort. |
| 1 | **SGPA / CGPA calculator** | Pick degree, then specialisation, then semester, enter expected marks, and see SGPA and CGPA. Also has a reverse mode: what do I need? |
| 2 | **Labs & Practice hub** | One home-page entry for every lab, simulator and practice mode, filtered by Sem 1 / Sem 2. |
| 2 | **Subject page makeover** | Modules first. Each module has notes (handwritten, quick, full, slides) and hand-picked videos per topic, without clutter. |
| 2 | **Faculty finder** | For faculty who opt in: "in class at CR-4 till 11:50" or "no class scheduled". |
| 3 | **DSA makeover** | A guided path shaped like Striver's A2Z, with LeetCode links and proper animations. |
| 3 | **Lab simulators** | Electrical, Electronics, PPS and other labs, simulated from their lab manuals as DSD is today. |
| all | **Admin gateway** | A separate, strict console for verification, moderation, data import and audit. |

---

## 2. Ground truth: what exists today

### 2.1 Frontend: `Suraj766325/BitHuB`, folder `bit-jaipur-src/`
- React 19.2 and Vite 8. Styling is plain global CSS (`src/index.css`, about 4.9k lines, `--dash-*` tokens). Fonts are Advercase for display and Inter for body. The light theme is beige and rose; the dark theme is wine and pink.
- **No router.** `App.jsx` switches on a `view` state. The only URL parameter read is `?theme=`.
- **Subjects are hardcoded.** The semester lists are in `SubjectSelector.jsx`. Modules and books are in `SUBJECTS_REGISTRY` and `REFERENCE_BOOKS_REGISTRY` inside `JaipurDashboard.jsx` (1903 lines).
- The static sub-apps `public/dsd/` and `public/dsa/` are vanilla JS. They load their files only after restoring the trailing slash.
- **Deployment is Cloudflare Pages.** `build-pages.js` copies the **prebuilt, committed** `bit-jaipur/` into `dist/`; Cloudflare does not run Vite. Each file has a hard 25 MiB cap.
  - The root `_redirects` has the `/bit-jaipur/*` SPA fallback **commented out**, so any path-based client route would 404. **We use hash routes.**
- All changes reach production through PRs to Suraj, following `CONTRIBUTING.md`: fork branch `bit_jaipur`, `feat(jaipur):` commit prefixes, build and commit both folders, and test under cleanUrls first.
- `.env.production` holds `VITE_API_BASE_URL`, read through `src/config.js` (`API_BASE`). The DSA sub-app gets the same value through the `dsaApiConfig` Vite plugin.

### 2.2 Backend: `ananttheacharya/BitHub-Jaipur`, folder `Backend/`
- Express 5, mysql2 with two pools (primary and an Aiven fallback), `cors()` open to every origin, and no auth of any kind.
- **Known holes:**
  - SQL injection through string interpolation in `/api/practice/meta`, `/api/practice/questions` and `/api/practice/check`.
  - `..` path traversal in `/api/subjects/:code/materials`.
  - `/api/practice/compile` logs the full Wandbox response to the console.
- Database: Aiven MySQL, with tables `questions` (about 700 rows) and `cs_problems`. There are no migrations; `dump.sql` is the only schema.
- Hosting: EC2 (currently a **temporary Sydney host**) with systemd `bithub-backend` on port 3001, behind Caddy at `<ip>.nip.io`.
  - Caddy serves `/study-material/*` straight from disk and blocks `/dev-root` and `/api/admin`.
  - `setup-ec2.sh` redeploys `main`. It installs Node from Ubuntu apt, which is too old for Express 5 on 22.04.
- `Study Material/` is 1.5 GB in 17 course-code folders (`MOD1..5`, `QPA`, syllabus, reference books). Semesters are not encoded in the folders.

### 2.3 Video service: `krishna-2506/bithub-lectures` ("StudyGrid")
- Express 4, MySQL, and a React/TypeScript client.
- **Reusable:**
  - The schema `semesters → subjects → modules → topics → lectures(option 1|2, youtube_id, channel, duration)`.
  - The forgiving `.xlsx` importer (`excelParser.js`, `importService.js`), which parses watch, youtu.be, embed, shorts and live URLs.
  - The embed player with a curriculum sidebar.
- **Not reusable as is:**
  - It seeds an `admin`/`admin` account and falls back to a hardcoded JWT secret.
  - `is_completed` is global, so progress is shared by every user.
  - `PATCH /topics/:id/progress` needs no login.
  - `cors()` is open.
  - It only has Sem 2 data.

### 2.4 Timetable data: `harshp07/BitHubv2`, branch `harsh` (Harsh Patidar)
- 36 raw timetable CSVs for every cohort this odd semester: B.Tech 1st year A–D, B.Tech AI/CSE/ECE/EEE sems 3–7, BBA, BCA, BSc AI&DS, BSc Visual Communications, BSc Animation & Multimedia, MCA, MSc AI&DS, Master of Animation Design.
- `merge_timetables.py` produces `master_timetable.csv` (711 rows, one validation warning).
- `docs/database-schema.md` describes the classroom finder schema and its open-world rules. `import_to_sqlite.py` is an atomic SQLite import.
- Four decisions are waiting on Anant: the AM/PM rule for 318 rows, `CR-NN` naming (the timetable shows CR-01 to CR-14), hiding non-classroom venues, and the source of faculty names.
- This becomes the base of M3 and M4. It moves into `api/` as MySQL tables; the code lives on a fork of the frontend repo today.

### 2.5 Content
- Meghana Garg replaces Minisha Singhal and has supplied fresh notes. Meghana has **no active tasks right now**. Anant and Claude organise the notes into the §6.3 layout once they are on disk; they had not arrived on this machine as of 2026-12-04.
- `CreatorsSection.jsx` still lists Minisha. It changes in the first frontend PR.

---

## 3. Hard constraints

1. **We cannot reshape the domain's deployment.** bithub.co.in is served by Cloudflare Pages from Suraj's repo. We ship a frontend only as a prebuilt `bit-jaipur/` through an upstream PR.
2. **Every frontend change waits for a merge by Suraj or Anurag.** Batch frontend PRs and keep each one reviewable.
3. **DNS access to bithub.co.in is uncertain.** Every decision below has a **Path A** (a handful of DNS records allowed) and a **Path B** (no DNS changes at all). §4.3 explains the switch.
4. **25 MiB per static asset.** PDFs over the cap are compressed or served from the backend, never from Pages.
5. **The client is static.** Secrets never go in the frontend. Anything privileged runs on our EC2.
6. **Use institute email (`@bitmesra.ac.in`) responsibly.** Bulk mail to students follows the institute's email policy. Mass sending stays switched off until that policy is confirmed in writing.

---

## 4. Architecture

```
                       ┌──────────────────────────── Cloudflare Pages ────────────────────────────┐
  student browser ───▶ │ bithub.co.in/bit-jaipur  (React 19 + Vite, hash routes)                  │
                       │   ├─ /#/clubs  /#/lost-found  /#/rooms  /#/faculty  /#/gpa  /#/labs …     │
                       │   └─ /bit-jaipur/dsd/  /dsa/  /<lab>/   (static simulators, no backend)   │
                       └───────────────┬───────────────────────────────────┬───────────────────────┘
                     Bearer session JWT│                                   │ OTP sign-in widget
                                       ▼                                   ▼
             ┌──────────── EC2 ap-south-1 (Mumbai, Elastic IP) ─────┐   ┌──── Clerk (Path A) ────┐
             │ Caddy (auto-HTTPS, api host)                          │   │ email OTP, sessions,   │
             │  ├─ /api/*, /study-material/*  → legacy Backend :3001 │◀──│ webhooks (svix)        │
             │  ├─ /v2/*                      → api (new)     :3002 │   └────────────────────────┘
             │  └─ admin host                 → admin SPA + /v2/admin│   (Path B: Better Auth inside api)
             │ worker: email-outbox, expiry jobs, link checker       │
             └───────┬───────────────────────────────┬───────────────┘
                     ▼                               ▼
           Aiven MySQL (Bangalore)            S3 ap-south-1  ──▶ images (posters, items), nightly DB dumps
                                              SES ap-south-1 ──▶ OTP (Path B) + club digests
```

### 4.1 Frontend decisions
- **Keep** React 19 + Vite in `bit-jaipur-src`. Do not migrate to Next.js or any SSR framework, because Pages serves static files and we cannot change that.
- **Routing:** add `react-router` 7 with `createHashRouter`.
  - This is the only kind of deep link that survives the disabled SPA fallback.
  - Existing views move into routes: home becomes `/#/`, a subject becomes `/#/s/:code`, a module `/#/s/:code/m/:n`, and labs `/#/labs`.
  - `?theme=` keeps working.
- **Design system:**
  - Pull the `--dash-*` variables out into `src/styles/tokens.css`.
  - Build a small kit in `src/ui/`: `Card`, `Pill`, `Button`, `Sheet` (mobile drawer), `Tabs`, `EmptyState`, `Skeleton`, `Field`.
  - New screens use only the kit. Old screens migrate when they are touched.
- **Performance:** every feature route is `React.lazy`. The Clerk SDK loads only when a route needs sign-in. Images are webp with set width and height.
- **Data:** module and subject metadata moves out of the hardcoded JSX into the API's content tables (M7 and M8), with a bundled JSON snapshot as an offline fallback.
- **Accessibility:** WCAG 2.1 AA. Every pill and drawer works with the keyboard, focus is visible, and `prefers-reduced-motion` turns off the animations (DSA and simulators included).

### 4.2 API decisions (`BitHub-Jaipur/api/`, new)

| Concern | Choice | Why |
|---|---|---|
| Runtime | Node 22 LTS (NodeSource, pinned) | Matches Express 5. Fixes the apt-Node problem |
| Framework | Express 5 + TypeScript (strict) | The team already knows Express. Types catch API drift |
| Validation | zod schemas, shared with the frontend through `api/src/contracts/` | One source of truth for request and response shapes |
| DB | Existing Aiven MySQL, new tables only | No second database to run. MySQL fits the timetable queries |
| ORM / migrations | Drizzle ORM + drizzle-kit | Typed SQL, readable migration files, **no string-built SQL** |
| Logging | pino (JSON) to journald, plus the `audit_log` table for business events | Debuggable without a log SaaS |
| Security middleware | helmet, CORS allowlist (`https://bithub.co.in`, `http://localhost:3000`), express-rate-limit, 100 kB JSON body cap | The legacy backend has none of these |
| Jobs | Worker process polling MySQL tables (`email_outbox`, expiries) | No Redis to operate |
| Tests | vitest + supertest against a disposable MySQL (docker in CI) | Every endpoint has a test |
| CI | GitHub Actions: typecheck, lint, test, `drizzle-kit check` | Nothing merges red |

The legacy `Backend/` is **frozen**. It gets one hardening PR before any new feature ships: parameterised queries, a path-traversal guard, no response logging, and a CORS allowlist. Endpoints move to `/v2` only when a feature needs them.

### 4.3 Identity and auth: one interface, two providers

All routes call `requireUser({ role?, clubId? })`, which returns `{ userId, email, roles[] }`. Only `api/src/auth/provider.ts` knows which provider is behind it.

| | **Path A: Clerk** (preferred) | **Path B: self-hosted** (fallback) |
|---|---|---|
| Needs | CNAMEs `clerk.` and `accounts.` on bithub.co.in, plus Clerk's email DKIM records | No DNS on bithub.co.in. A small sending domain we buy and own (about ₹800 a year) |
| Sign-in | Clerk email-code OTP (6 digits, 10 minutes) | Better Auth `emailOTP` plugin; codes sent through SES or Brevo |
| Domain rule | Clerk allowlist `bitmesra.ac.in` **and** a server-side check of the verified primary email | Server-side check before any OTP is sent |
| Sessions | Short-lived Clerk session JWT as an `Authorization: Bearer` header, verified with `@clerk/express` against Clerk's public signing keys | Better Auth bearer plugin, sessions stored in MySQL |
| MFA (admins) | Clerk TOTP (authenticator app) | Better Auth `twoFactor` plugin (TOTP) |
| User sync | Clerk webhooks (`user.created`, `user.updated`, `user.deleted`) checked with svix, written to `users` | Native: users live in our DB |

- **Roles always live in our DB** (`user_roles`), never in the auth provider. Granting or revoking a role is an audited admin action.
- **Bearer tokens, not cookies.** The API host differs from the page host, so cross-site cookies would break on Safari and Firefox.
- **Development starts on a Clerk dev instance right away.** It needs no DNS. We switch to production once Suraj answers the DNS request. If the answer is no, we build Path B straight away; only `provider.ts` and the sign-in screen change.

**Roles**

| Role | Granted by | Can |
|---|---|---|
| `student` | automatic, for a verified `@bitmesra.ac.in` email | follow clubs, post lost & found items, save GPA plans |
| `coordinator` (per club) | an organizer, by approving a verification request (`role_requests`) once | post, edit and cancel that club's events without per-event approval |
| `faculty` | an admin, by approving a verification request that links the faculty member to their timetable initials | consent to the faculty finder, set away status |
| `organizer` | an admin | verify coordinators, moderate clubs and lost & found |
| `admin` | another admin (four-eyes) | everything, including roles, imports and data exports |

### 4.4 Email
- **Provider:**
  - Path A: Amazon SES in ap-south-1, with a verified domain, DKIM and a custom MAIL FROM, moved out of the sandbox.
  - Path B: SES or Brevo on our own domain.
  - Clerk sends its own OTP mail in Path A.
- **Pipeline:** each app event inserts rows into `email_outbox`. The worker sends 10 at a time with exponential backoff, recording bounces and complaints from SES through SNS into `email_suppressions`.
- **Club mail rules:**
  - Opt-in per club.
  - Digest by default (daily or weekly); instant mail is opt-in.
  - Every mail carries a `List-Unsubscribe` header and a one-click link.
  - At most 1 instant mail per club per user per day.
- **Gate:** `FEATURE_CLUB_EMAIL=off` until Anant confirms the institute's email policy in writing. The in-app event feed works regardless.

### 4.5 Files and images
- Uploads go through the API with `multer` (in memory, 5 MB cap). The type is checked by sniffing bytes (`file-type`), not by the extension.
- `sharp` resizes the image (1600 px maximum), re-encodes it to webp and **strips EXIF and GPS data**, so lost & found photos don't reveal where someone lives.
- Images are stored in the `bithub-media` S3 bucket (ap-south-1) under `media/` with a random UUID key, publicly readable and cached for a year. They can be fronted by CloudFront later without code changes.

### 4.6 Infrastructure and data redundancy
1. **Mumbai move** (already overdue): a t3.small or t4g.small in ap-south-1, an **Elastic IP**, and `setup-ec2.sh` updated to install Node 22 from NodeSource and add the `api` and `worker` systemd units plus the new Caddy blocks.
2. **API hostname:**
   - Path A: `api.bithub.co.in` (one CNAME). The nip.io name stays as a fallback.
   - Path B: `<eip>.nip.io` permanently. An Elastic IP means the frontend never has to change again.
3. **Backups and redundancy:**
   - Aiven daily backups.
   - A **nightly `mysqldump`** of our tables, compressed and encrypted (age), written to S3 with a 30-day lifecycle.
   - **A monthly restore drill** into a scratch database, logged in `ops/restore-log.md`.
   - Soft deletes (`deleted_at`) on all user content.
   - `audit_log` is insert-only: the application database user has no UPDATE or DELETE permission on it.
4. **Monitoring:**
   - `/v2/health` (checks the DB and the outbox lag), watched by an external uptime pinger.
   - pino error-rate alerts e-mailed to Anant.
   - Caddy access logs rotated.
5. **Secrets:** stored in `/srv/bithub/api.env` with mode 600, owned by the service user, never committed. They are listed in `api/.env.example` with placeholders.

### 4.7 Admin gateway (`BitHub-Jaipur/admin/`, new)

This console must not be sloppy. The rules:
- **Separate app and host.** It is a React + Vite SPA served by Caddy at `admin.bithub.co.in` (Path A) or `admin.<eip>.nip.io` (Path B). It is **never** in the public bundle and has no link from the public site.
- **Access** needs the `admin` or `organizer` role, **TOTP MFA**, a 15-minute idle timeout and an 8-hour absolute timeout. A fresh MFA check is required before destructive actions.
- Every write produces an `audit_log` row (actor, action, entity, before and after JSON, IP, user agent, request id). The audit view is searchable and exportable.
- **Four-eyes rule:** granting `admin`, bulk deletes and data exports create a `pending_actions` entry that a second admin must approve.
- **Queues:**
  - Coordinator verification (with an identity checklist)
  - Faculty consent
  - Flagged events and items
  - Email bounces
- **Data tools:**
  - CSV import for rooms, timetable, calendar, faculty, programmes and clubs. Every import is **dry-run first**, shows a diff and is versioned in `import_batches`, so it can be rolled back.
  - A read-only data explorer.
  - Exports.
- Every list is paginated and filterable, with an empty state and a confirm dialog that names the exact object.
- The old `Admin-Dashboard/` (client-side password `admin`) is **retired**.

---

## 5. Design principles: the rules of the island

1. **System 1 first, System 2 on request.** Every screen opens with the glance answer: "3 rooms free now", "Next: Robotics Club, Fri 5 pm", module cards with a single progress hint. Depth (filters, full notes, the grade breakdown, history) sits one tap away behind a pill or drawer.
2. **Clutter budget:** each screen gets **one** primary action, **at most three** secondary pills, and nothing else above the fold.
3. **Modules lead.** On subject pages, the modules are the largest elements. Practice moves to the Labs & Practice hub.
4. **Videos are curated, not scraped.** Each topic shows **at most two** options (Krishna's model), collapsed behind "Watch · 2" until opened. No autoplay, and no recommendation shelves.
5. **No gamification.** No XP, streaks, stars or confetti; this is a standing preference. A plain "done" tick is fine.
6. **Honest data.** The faculty finder says "no class scheduled", never "free". The classroom finder shows the calendar source ("per academic calendar v3, updated 2 Jan").
7. **Mobile is the default device.** Design at 360 px first, with 44 px touch targets.
8. **Same look everywhere.** Advercase and Inter, the beige and rose palette, the wine and pink dark theme, shared tokens, and the same header in every sub-app.

---

## 6. Feature summaries

Full specs (tables, endpoints, screens, tests, definition of done) are in [`MODULES.md`](MODULES.md).

### 6.1 Wave 1
- **M1 Club postings:**
  - A student signs in with OTP and requests coordinator verification for club X (M0's shared `role_requests`; the same mechanism verifies faculty).
  - An **organizer verifies their identity once** (checking the club roster and student ID). After that, the coordinator posts events freely, with **no per-event approval**.
  - Followers see the events in-app and, once the email gate is open, by digest or instant mail.
  - Admins can take down any event, with a logged reason.
- **M2 Lost & Found:**
  - Signed-in students post `lost` or `found` items with a category, a campus location (a preset list plus free text), a time, an optional photo and a contact preference.
  - Items expire after 30 days unless renewed. Others can flag an item. "Claimed" closes it.
  - Email addresses are visible only to signed-in users.
- **M3 Classroom finder:**
  - "No scheduled class now", "at <time>", a room-by-hour grid, a room's day, and a cohort's weekly timetable, for the schedulable classrooms (CR-01 onwards).
  - Harsh has already collected and merged the timetables of all 36 cohorts (711 rows) and designed the schema (`classrooms`, `venue_aliases`, `faculty`, `timetable_entries`, `timetable_entry_faculty`). It gains `terms`, `calendar_days` and `room_overrides`, and is ported to MySQL in `api/`.
  - Only timetable rows with confirmed or inferred times count, and the UI says "no scheduled class", never "empty".
  - Data is loaded by CSV through the admin gateway. No login needed to look.
- **M5 SGPA/CGPA calculator:**
  - Runs **entirely in the frontend**, with versioned JSON data: programme, specialisation, semester, subjects (credits, mark components) and the grade-point table.
  - Has a forward mode (marks to SGPA) and a reverse mode (target SGPA to required marks).
  - Saved in localStorage; synced to the account if signed in (optional, later).
  - **Can ship before any backend work.**

### 6.2 Wave 2
- **M6 Labs & Practice hub:** a new home-page entry with a Sem 1 / Sem 2 switch, containing cards for DSD, DSA, PPS/CS24102 judge, the existing LabDashboard labs, the subject practice modes, and new simulators as they land. Subject pages keep a one-line shortcut such as "Lab: DSD simulator →".
  - Working name **"Labs & Practice"**. Alternatives for the team to vote on: *"The Workbench"*, *"Practice Floor"*, *"Lab Bench"*.
- **M7 Subject page makeover:**
  - The subject page leads with module cards, then a module page with an overview, syllabus topics and notes tabs (Handwritten / Quick / Full / Slides, a tab appearing only if it has content).
  - Each topic row has a collapsed "Watch · 2" video drawer. How playback works is decided in Garima's module page mockup.
  - **Per module:** its PYQs (question count, years, papers), a **"Practice this module"** button that opens M6 practice with that module selected, the books (and chapters) that cover it, the lab shortcut, and previous/next module.
  - The page keeps no practice UI of its own; it links to M6.
- **M8 Lectures service:** Krishna's schema and importer move into `api/`.
  - The subject → module → topic tree becomes the shared curriculum tables `cur_subjects`, `cur_modules` and `cur_topics`, keyed by course code. M7 and M9 use the same tables.
  - Videos go in `lec_videos`, and progress is per user in `lec_progress`.
  - The hardcoded secrets and global progress are removed.
- **M4 Faculty finder:** opt-in only. A faculty member signs in, verifies their timetable initials through M0's `role_requests`, consents, and chooses what to show. Status is computed from the timetable plus a manual "away until" setting. Faculty who haven't consented never appear.

### 6.3 Content intake (M9: Anant + Claude, organising the notes Meghana supplied)
```
Study Material/<CODE>/MOD<n>/<kind>/<CODE>_M<n>_<kind>_<short-slug>.pdf
   kind ∈ handwritten | quick | full | slides
Study Material/<CODE>/manifest.json   ← title, author/credit, source, pages, kind, topics[]
```
- `tools/content-check.js` validates the naming, the manifest, the 25 MiB cap (compressing with `compress-pdfs.py` when needed) and finds orphan files.
- Credits go into the manifest, so the UI can say "Notes by …".

### 6.4 Wave 3
- **M10 DSA makeover:**
  - Reorganise the existing `public/dsa` around the **A2Z step structure** (basics through advanced graphs and DP).
  - Each step has our own explanation, a visualizer with step, play and scrub controls, and **links out** to takeuforward and LeetCode for problems.
  - We do not copy their text, because it is copyrighted.
- **M11 Lab simulators:** one static sub-app per lab, following its lab manual experiment by experiment, the way DSD does. Order:
  1. EE24102 (Electrical: DC/AC circuits, Thevenin, RLC)
  2. EC24102 (Electronics: diodes, rectifiers, transistors, op-amps)
  3. PH24102 (Physics)
  4. CH24102 (Chemistry: titration models)

  PPS (CS24102) already has the judge; it gets guided exercises.

---

## 7. The crew

| Person | Role in Prospero | Owns | Pairs with |
|---|---|---|---|
| **Anant Acharya** | Lead and integrator. The only person who opens upstream PRs | **Now:** M0 accounts, auth and verification endpoints (with Krishna). Then M12 admin gateway, M7 subject pages, M9 notes intake; co-owns M6, M10, M11. Answers Harsh's four data decisions | Krishna (pair programming), Mohnish (M1/M2 review), Claude (everything); reviews Harshita's M5 |
| **Krishna Maheshwari** | Backend engineer. Video curation is already done | **Now:** M0 with Anant. Then M12, M8 lectures integration, M6 Labs & Practice hub, M10 DSA makeover, M11 lab simulators (all with Anant) | Anant |
| **Mohnish Agarwal** | Backend and full-stack | M1 Clubs, M2 Lost & Found: backend and screens. **Starts once the clubs and Lost & Found mockups are approved and M0's endpoints are live**, building only on M0's platform kit | Anant |
| **Harsh Patidar** | Data and backend | M3 Classroom finder and M4 Faculty finder backends. Data, schema and import already done (`harshp07/BitHubv2`, branch `harsh`); remaining: port to `api/`, calendars, endpoints that match the contracts | Anant (decisions, review), Harshita (builds his screens) |
| **Harshita** | Frontend | In order: (1) round 1 mockups with Garima, (2) M5 SGPA/CGPA calculator end to end, including accurate data for every degree and semester, (3) M3 and M4 screens against Harsh's endpoints | Garima (mockups), Harsh (contracts), Anant (review) |
| **Garima Sharma** | Design lead | D: the brand kit and mockups for every UI part with Harshita (hand-drawn + Figma or Claude Artifact), reviewed with Anant. Owns the module page and video playback brief | Harshita, Anant |
| **Meghana Garg** | Notes contributor (replaces Minisha) | **No active tasks right now.** Supplied the fresh notes, which Anant and Claude organise (M9) | n/a |
| **Suraj / Anurag** | Upstream maintainers | Merging frontend PRs, the DNS decision | Anant |
| **Claude** | Orchestrator | Keeping PLAN and MODULES current, scaffolding, test harnesses, reviews, consistency checks | Everyone, through Anant |

### 7.1 How work flows
- **Backend and admin:** branches `feat/<module>-<thing>` on `ananttheacharya/BitHub-Jaipur`, with PRs into `prospero`. Anant (or Claude on Anant's instruction) reviews. CI must be green. `prospero` merges to `main` per wave, and `setup-ec2.sh` deploys it.
- **Frontend:** developed on the fork `ananttheacharya/BitHubv2`, branch `bit_jaipur`, following `CONTRIBUTING.md` word for word:
  - Sync with upstream master.
  - Edit only `bit-jaipur-src/`.
  - Run `npm run build`.
  - Commit both `bit-jaipur/` and `bit-jaipur-src/`.
  - Restore CRLF in `bit-jaipur/index.html`.
  - Test under a cleanUrls emulator.
  - Then open the PR to `Suraj766325/BitHuB` master.
- **One feature flag per module** in `src/config.js` (`FEATURES.clubs`, …), so half-finished work can merge without showing.
- **Contracts first:** every endpoint's request and response shapes are zod schemas in `api/src/contracts/`, with example responses committed as fixtures. Frontend work (Harshita on rooms and faculty, Mohnish on clubs) builds against the fixtures, and the backend's tests check real responses against the same contracts. Neither side changes a contract alone.
- **Mockups:** for each UI part, Garima and Harshita deliver a hand-drawn sketch (photographed into `docs/prospero/mockups/<part>/`) and a Figma frame or Claude Artifact, then reviews it with Anant and Harshita. Nobody builds a screen until its mockup is marked approved. Whoever builds it then writes the screen spec (`docs/prospero/screens/<part>.md`). The UI parts and their required states are listed in `MODULES.md` → D.
- **Goals are pass/fail.** Every module in `MODULES.md` lists goals that can be checked by looking, running or counting. "Done" means every goal has been shown to Anant.
- **Status:** each module in `MODULES.md` has a status line (`planned` → `in progress` → `in review` → `live`). Owners update it in their PRs.

---

## 8. Order of work

**Target: everything is done by the end of December 2026.** Anant sets individual deadlines. This section only says what starts when, and what waits on what.

**Starting now, in parallel:**

| Who | What | Unblocks |
|---|---|---|
| **Garima + Harshita** | Brand kit, then round 1 mockups: home, sign-in and verification, clubs, Lost & Found, GPA, classroom finder, faculty finder, module page + video playback. Do these quickly | Mohnish's start; all of Harshita's screens; M7 |
| **Anant + Krishna** | M0: Mumbai server, `api/` skeleton and CI, sign-in, accounts (`/v2/me`), verification (`role_requests` + admin approve/reject), the platform kit, the legacy security fix, the hash router. DNS request to Suraj | Mohnish (M1, M2), Harsh (M3 imports, M4 verification) |
| **Harsh** | Move his timetable work into `api/`, get Anant's four decisions answered, calendars, the M3 and M4 endpoints with contract fixtures | Harshita's room and faculty screens; M1's venue picker |

**Next, as soon as their inputs are ready:**

| Who | What | Waits on |
|---|---|---|
| **Mohnish** | M1 club postings and M2 Lost & Found: backend, then screens | Approved clubs and Lost & Found mockups; M0 endpoints live |
| **Harshita** | M5 GPA calculator (the first feature to ship), then the M3 and M4 screens | Approved GPA mockup; then Harsh's contract fixtures |
| **Anant + Krishna** | M12 admin gateway (verification queue, imports, moderation), email outbox | M0 |

**Then:**

| Who | What | Waits on |
|---|---|---|
| **Anant + Krishna** | M8 videos in the API, M7 subject and module pages, M6 Labs & Practice hub | Approved module page mockup; M9 notes organised |
| **Anant + Krishna** | M10 DSA makeover and M11 simulators (Electrical, then Electronics, Physics, Chemistry) | M6; round 2 mockups |
| **Garima + Harshita** | Round 2 mockups: subject page, Labs & Practice hub, admin gateway, DSA and simulator shell | Round 1 approved |

Each feature goes upstream as its own PR after a full cleanUrls test and a mobile check.

---

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Mockups take too long and block Mohnish and Harshita | medium | the whole chain slips | Round 1 covers only what unblocks people; Anant reviews each mockup as it arrives |
| Frontend and backend drift apart | medium | screens break on connect | Contracts and fixtures merged first; backend tests check real responses against them |
| No DNS access to bithub.co.in | medium | auth and email domain | Path B is designed in from the start; only `provider.ts` changes |
| Institute email policy forbids bulk mail | medium | club notifications | Email behind a flag; the in-app feed still works; digests are opt-in |
| Clerk free-tier limits or pricing change | low | auth cost | The provider interface allows a move to Path B |
| GPA data incomplete or inconsistent across documents | medium | wrong SGPA shown | Official sources only, cited per number; second-person check; missing programmes show "data pending" |
| Faculty don't opt in | high | M4 thin | Ship M4 last; useful even with a few faculty; never list without consent |
| Timetable data is messy or changes mid-semester | high | M3 wrong answers | Effective date ranges, versioned imports with diff and rollback, "last updated" shown |
| Upstream merge delays | medium | slower releases | Batch PRs, feature flags, keep PRs small and well described |
| YouTube videos removed | medium | dead embeds | Weekly worker link check (oEmbed 404) feeds an admin queue |
| Legacy backend breaks during the Mumbai move | low | site down | Keep the Sydney host until the new frontend PR is merged and verified |
| Spam or abuse on lost & found and clubs | medium | trust | Institute-only sign-in, rate limits, flagging, organizer moderation, audit |

---

## 10. Definition of done (every module)
1. Endpoints validated with zod, tested (happy path, auth failure, bad input) and documented in `MODULES.md`.
2. UI built from the `src/ui` kit, checked at 360 px and 1280 px, in light and dark themes, keyboard-only, and with reduced motion.
3. No new endpoint without `requireUser`, unless it is explicitly public, and every write is audited.
4. Feature flag on in production only after Anant signs off.
5. `MODULES.md` status line updated.

---

## 11. Immediate next actions
- [ ] **Garima + Harshita:** agree the brand kit, then the round 1 mockups (`MODULES.md` → D), including written answers to the module page and video playback brief. Review each with Anant.
- [ ] **Anant + Krishna (+ Claude):** M0 accounts, auth and verification endpoints and the platform kit; Mumbai EC2; legacy hardening PR; hash router; replace Minisha with Meghana in `CreatorsSection`.
- [ ] **Anant:** send Suraj the DNS request (template in `MODULES.md` → M0); answer Harsh's four data decisions (`MODULES.md` → M3); confirm whether CR-15 exists; ask the institute about the email policy; get Meghana's notes onto disk for M9.
- [ ] **Harsh:** move the `harsh` branch work into BitHub-Jaipur (`tools/timetable/`, `api/`); collect the academic calendar and holiday list; build the M3 endpoints and commit their contract fixtures; then M4.
- [ ] **Mohnish:** collect the club list with coordinators and faculty in-charges, and the campus location list; read M0's platform kit; start M1 and M2 when the mockups are approved and M0 is live.
- [ ] **Harshita:** after the mockups, M5 step 1 → 3; list every programme and semester (§ M5 table) with its official source document.
- [ ] **Meghana:** nothing for now.
