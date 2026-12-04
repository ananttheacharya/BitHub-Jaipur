# BitHub – Prospero · Open Endpoints Reference (`ENDPOINTS.md`)

Complete catalog of every open API endpoint referenced by the Prospero UI mockups, aligned 1:1 with `docs/prospero/MODULES.md` and `Backend/index.js`.

## Global API Conventions

- **New API Base (`/v2`):** `https://api.bithub.co.in/v2` (Path A) or `https://<eip>.nip.io/v2` (Path B), served by `BitHub-Jaipur/api/` on port `3002`.
- **Legacy API Base (`/api`):** Frozen & hardened `Backend/` on port `3001` (SQL-parameterised, path-traversal guarded, CORS allowlisted).
- **Static Media & Notes:** Served via Caddy at `/study-material/<CODE>/...` (notes/PYQs/books) and S3 `bithub-media` under `media/<uuid>.webp` (EXIF-stripped posters & L&F photos).
- **Auth Header:** `Authorization: Bearer <session-jwt>` (never cross-site cookies).
- **Auth Legend:** `🌐` Public · `👤` Signed-in `@bitmesra.ac.in` student · `🎟` Verified club coordinator (own club) · `🎓` Verified faculty · `🛡` Organizer (MFA) · `👑` Admin (MFA).
- **Error Envelope:**
  ```json
  { "error": { "code": "SNAKE_CASE", "message": "Human-readable description", "details": {} } }
  ```
  Common auth errors: `401 NO_SESSION`, `403 EMAIL_DOMAIN`, `403 FORBIDDEN_ROLE`, `403 MFA_REQUIRED`, `403 SUSPENDED`, `429 RATE_LIMITED`.
- **Pagination:** Cursor-based `?cursor=&limit=20` (max `50`) returning `{ "items": [...], "nextCursor": "..." | null }`.
- **IDs & Time:** Public IDs are 26-char ULIDs (`public_id`). Timestamps are ISO 8601 with offset (`+05:30`); recurring timetable slots are `TIME` in `Asia/Kolkata`.

---

## 1. Home Page (`/#/`) & System Health

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/health` | 🌐 | — | Service status `{ ok, db, outboxLagSec, version }` |
| `GET` | `/v2/subjects` | 🌐 | `?semester=1\|2` | Populates Sem 1 / Sem 2 notebook tabs; falls back to bundled `snapshot.json` offline |
| `GET` | `/v2/events` | 🌐 | `?from=ISO&to=ISO&limit=1` | Feeds the Home page `"Next up"` club event chip |
| `GET` | `/v2/me` | 👤 | — | Hydrates signed-in header badge, roles, and pending verification requests |

---

## 2. Sign-in, Accounts & Verification (`/#/auth` — M0)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `POST` | `/v2/auth/otp/send` | 🌐 | `{ email }` | Path B: sends 6-digit OTP to verified `@bitmesra.ac.in` email (`403 EMAIL_DOMAIN` otherwise). Path A uses Clerk email-code widget. |
| `POST` | `/v2/auth/otp/verify` | 🌐 | `{ email, code }` | Path B: verifies 10-min OTP and returns `{ token, user }` |
| `POST` | `/v2/auth/sign-out` | 👤 | — | Invalidates current session |
| `GET` | `/v2/me` | 👤 | — | `{ publicId, email, displayName, rollNo, programmeCode, batchYear, roles[], pendingRoleRequests[], notificationPrefs }` |
| `PATCH` | `/v2/me` | 👤 | `{ displayName?, programmeCode?, batchYear? }` | Updates student profile fields |
| `POST` | `/v2/me/role-requests` | 👤 | Coordinator: `{ role: "coordinator", clubSlug, position, rollNo, evidence }`<br>Faculty: `{ role: "faculty", facultyCode, fullName, department }` | Shared verification request (at most 1 pending per target) |
| `GET` | `/v2/me/role-requests` | 👤 | — | Lists own verification requests (`pending` / `approved` / `rejected` / `withdrawn`) |
| `DELETE` | `/v2/me/role-requests/:id` | 👤 | — | Withdraws a `pending` verification request |
| `POST` | `/v2/media` | 👤 | `multipart/form-data`: `file` (≤5 MB), `purpose` (`event_poster` \| `lf_item`) | Sniffs MIME bytes, resizes ≤1600px webp, strips EXIF/GPS, uploads to S3 → `{ publicId, url, width, height }` |
| `GET` | `/v2/unsubscribe/:token` | 🌐 | Signed token in path | One-click email unsubscribe (no login required) |

---

## 3. Subject & Module Pages + Curated Videos (`/#/s/:code`, `/#/s/:code/m/:n` — M7 & M8)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/subjects` | 🌐 | `?semester=` | Subject list `{ items: [{ code, name, semester, kind, moduleCount }] }` |
| `GET` | `/v2/subjects/:code` | 🌐 | — | Subject overview + module cards (`n`, `title`, `summary`, note/video/PYQ counts) + syllabus & subject-level books |
| `GET` | `/v2/subjects/:code/modules/:n` | 🌐 | — | Single payload for the entire Module Page: `{ subject, module, notes: { handwritten, quick, full, slides }, topics: [{ id, title, videos: [opt1, opt2] }], pyq: { questionCount, years, papers }, practice: { available, route }, books[], lab, prev, next }` |
| `GET` | `/v2/subjects/:code/pyqs` | 🌐 | — | Subject PYQ paper list grouped by year and term (`MID` / `END`) |
| `GET` | `/v2/me/progress` | 👤 | `?subject=CODE` | Returns the signed-in student's completed topic IDs for that subject |
| `PUT` | `/v2/me/progress/topics/:topicId` | 👤 | — | Marks a curriculum topic done (quiet tick, per-user only) |
| `DELETE` | `/v2/me/progress/topics/:topicId` | 👤 | — | Unmarks a curriculum topic |
| `GET` | `/study-material/:code/...` | 🌐 | Static Caddy path | Direct PDF/document serving for notes, syllabus, PYQs, and reference books |

---

## 4. Labs & Practice Hub (`/#/labs`, `/#/practice/:code` — M6, M10, M11)

- Hub cards are driven by the static frontend registry `src/features/labs/registry.js` (zero backend dependency to load).
- Static simulators are served directly from Cloudflare Pages:
  - `/bit-jaipur/dsd/?from=bithub&theme=<light|dark>` (DSD Trainer-Kit Simulator · 22 experiments)
  - `/bit-jaipur/dsa/?from=bithub&theme=<light|dark>&api=<API_BASE>` (DSA A2Z + Exam Mode)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape (Hardened Legacy `/api`) |
|---|---|---|---|---|
| `GET` | `/api/practice/meta` | 🌐 | `?subject=CODE` | Available modules, marks, and question counts for subject practice |
| `GET` | `/api/practice/questions` | 🌐 | `?subject=CODE&modules=1,2&count=10` | Fetches practice questions (parameterised SQL in M0.1) |
| `POST` | `/api/practice/check` | 🌐 | `{ questionId, answer }` | Validates practice answer and returns solution |
| `POST` | `/api/practice/compile` | 🌐 | `{ code, language, stdin }` | Runs C/C++/Python code for CS24102 Online Judge & DSA practice |
| `GET` | `/api/cs-problems` | 🌐 | — | Lists PPS (`CS24102`) Online Judge coding problems |
| `GET` | `/api/subjects/:code/materials` | 🌐 | — | Legacy lab file listing for `LabDashboard` (`^[A-Z]{2}\d{5}$` validated) |

---

## 5. Classroom Finder (`/#/rooms` — M3)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/rooms` | 🌐 | — | Lists schedulable classrooms (`CR-01`..`CR-14`, metadata) |
| `GET` | `/v2/rooms/free` | 🌐 | `?at=ISO&minutes=50` | Rooms with **no scheduled class** in `[at, at + minutes]`, plus `{ day, dayKind, calendarKnown, term, timetableUpdatedAt, basis: { countedSlots, excludedUnvalidatedSlots }, rooms: [{ classroomId, displayName, freeUntil }] }` |
| `GET` | `/v2/rooms/:classroomId/day` | 🌐 | `?date=YYYY-MM-DD` | Full day schedule (`classes[]` and `gaps[]`) for one room |
| `GET` | `/v2/rooms/grid` | 🌐 | `?date=YYYY-MM-DD` | Rooms × time-slots matrix for the grid view |
| `GET` | `/v2/timetable` | 🌐 | `?course=&semester=&section=` | Weekly timetable for one cohort (`"My Timetable"`) |
| `GET` | `/v2/timetable/cohorts` | 🌐 | — | All 36 cohort combinations (`course`, `semester`, `section`) for the picker |
| `GET` | `/v2/calendar` | 🌐 | `?from=YYYY-MM-DD&to=YYYY-MM-DD` | Academic calendar & holiday days (`teaching`, `holiday`, `exam`, `no_class`, `event`, `followsDay`) |

---

## 6. Faculty Finder (`/#/faculty`, `/#/faculty/me` — M4)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/faculty` | 👤 | `?q=&dept=` | Lists **only** faculty with `faculty_consent.status = granted` |
| `GET` | `/v2/faculty/:facultyCode/status` | 👤 | `?at=ISO` | Status bounded strictly by consent `visibility` (`status_only`, `status_and_room`, `full_timetable`): `{ facultyCode, name, department, status, label, room?, until?, visibility }` |
| `GET` | `/v2/faculty/me` | 🎓 | — | Faculty member's own verified record, consent state, and active away entries |
| `PUT` | `/v2/faculty/me/consent` | 🎓 | `{ status: "granted"\|"revoked", visibility }` | Updates consent & visibility (audited, stores `consent_text_version`; revoke hides immediately) |
| `POST` | `/v2/faculty/me/away` | 🎓 | `{ fromAt, untilAt, note }` | Sets manual away override (`"Away · until 3 pm"`) |
| `DELETE` | `/v2/faculty/me/away/:id` | 🎓 | — | Clears an away entry |

---

## 7. Clubs & Events (`/#/clubs`, `/#/clubs/:slug`, `/#/events/:id` — M1)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/clubs` | 🌐 | `?category=&q=` | Club cards with follower counts and nearest upcoming event |
| `GET` | `/v2/clubs/:slug` | 🌐 | `?cursor=&limit=` | Club profile (`about_md`, links, logo) + upcoming & past events |
| `GET` | `/v2/events` | 🌐 | `?from=ISO&to=ISO&club=slug` | Event feed (defaults to next 30 days) |
| `GET` | `/v2/events/:publicId` | 🌐 | — | Full event detail (client generates `.ics` calendar file locally) |
| `POST` | `/v2/clubs/:slug/follow` | 👤 | — | Follows a club |
| `DELETE` | `/v2/clubs/:slug/follow` | 👤 | — | Unfollows a club |
| `POST` | `/v2/clubs/:slug/events` | 🎟 | `{ title, bodyMd, startsAt, endsAt?, venue, classroomId?, posterMediaId?, registrationUrl?, audience }` | Publishes event immediately (no per-event approval; max 10/day) |
| `PATCH` | `/v2/events/:publicId` | 🎟 | Partial event fields or `{ status: "cancelled" }` | Edits or cancels an own-club event |
| `PATCH` | `/v2/clubs/:slug` | 🎟 | `{ shortDesc?, aboutMd?, logoMediaId?, contactEmail?, instagram? }` | Edits club profile (name/slug are admin-only) |
| `PUT` | `/v2/me/notification-prefs` | 👤 | `{ clubEmail: "off"\|"digest_daily"\|"digest_weekly"\|"instant" }` | Sets club email notification cadence |

---

## 8. Lost & Found (`/#/lost-found` — M2)

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/lf/items` | 🌐 | `?kind=lost\|found&category=&location=&q=&status=open&cursor=&limit=` | Public paginated board — **never includes contact details** |
| `GET` | `/v2/lf/items/:publicId` | 🌐 / 👤 | — | Item detail; includes `{ posterName, posterEmail }` **only** when request carries valid student session |
| `POST` | `/v2/lf/items` | 👤 | `{ kind, title, description, category, locationId?, locationText, occurredAt, photoMediaId?, contactPref }` | Creates post (max 5/day; expires in +30 days) |
| `PATCH` | `/v2/lf/items/:publicId` | 👤 (owner) | `{ title?, description?, status?: "resolved", renew?: true }` | Edit, mark resolved, or renew (+30 days, max 2 renewals) |
| `DELETE` | `/v2/lf/items/:publicId` | 👤 (owner) | — | Soft deletes own item |
| `POST` | `/v2/lf/items/:publicId/report` | 👤 | `{ reason, note? }` | Flags an item (3 unique open reports auto-hide until organizer review) |
| `GET` | `/v2/lf/locations` | 🌐 | — | Preset campus locations (`Library`, `Canteen`, `CR-01..14`, `Hostel H1`, etc.) |

---

## 9. SGPA / CGPA Calculator (`/#/gpa` — M5)

- **Primary Runtime:** 100% frontend (`src/features/gpa/engine.js` + `src/features/gpa/data/*.json` + `localStorage` key prefix `gpa.v1.*`). Zero network calls required after initial load.
- **Optional Future Sync Endpoint:**

| Method | Endpoint | Auth | Query / Body | Purpose & Response Shape |
|---|---|---|---|---|
| `GET` | `/v2/me/gpa` | 👤 | — | Optional future sync of saved semester plans (JSON blob) |
| `PUT` | `/v2/me/gpa` | 👤 | `{ schemaVersion: 1, plans: [...] }` | Saves student's GPA plans to account |

---

## 10. Admin Gateway Endpoints (Separate Host `admin.*` — M12)

Never linked from or bundled in the student SPA. Every route requires `requireUser({ role: 'organizer' | 'admin', mfa: true })` and writes an insert-only `audit_log` entry.

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/v2/admin/role-requests?role=&status=` | 🛡 | Coordinator & faculty verification queue |
| `POST` | `/v2/admin/role-requests/:id/approve` · `/reject` | 🛡 | Approve (grants `user_roles` row) or reject with `{ note }` |
| `GET` | `/v2/admin/users?q=` · `/v2/admin/users/:id` | 👑 | User lookup, roles, audit history |
| `POST` / `DELETE` | `/v2/admin/users/:id/roles` · `/:roleId` | 👑 | Direct grant/revoke (`admin` grant requires 4-eyes `pending_actions`) |
| `POST` | `/v2/admin/users/:id/suspend` · `/unsuspend` | 👑 | Suspend or restore user |
| `POST` | `/v2/admin/events/:publicId/takedown` | 🛡 | Remove club event with reason |
| `POST` / `PATCH` | `/v2/admin/clubs` | 👑 | Create or rename clubs |
| `POST` | `/v2/admin/lf/items/:publicId/remove` | 🛡 | Remove flagged Lost & Found item |
| `POST` | `/v2/admin/lf/reports/:id/action` · `/dismiss` | 🛡 | Resolve moderation flags |
| `POST` | `/v2/admin/import/{classrooms,timetable,calendar,faculty,content,videos}` | 👑 | CSV / manifest / `.xlsx` dry-run diff |
| `POST` | `/v2/admin/import/:batchId/apply` · `/rollback` | 👑 | Apply or roll back an import batch |
| `POST` / `DELETE` | `/v2/admin/room-overrides` | 🛡 | One-off room blocks or frees |
| `GET` | `/v2/admin/videos/unavailable` | 🛡 | Dead YouTube links queued by weekly oEmbed worker |
