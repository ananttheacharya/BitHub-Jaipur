# BitHub – Prospero · API & Endpoint Reference (`ENDPOINTS.md`)

Endpoints consumed by the **Home Page (`/#/`)** and the live/planned modules wired from the Home navigation bar. Aligned with `api/src/http/routers.ts`, `api/src/contracts/`, and `docs/prospero/MODULES.md`.

## Conventions
- **New API Base (`/v2`):** `https://api.bithub.co.in/v2` (Path A) or `https://<eip>.nip.io/v2` (Path B). In `Front-End New`, configured via `VITE_V2_API_BASE_URL` (falls back to `VITE_API_BASE_URL`, or relative `/v2` proxy in Vite dev mode).
- **Legacy Content API (`/api`):** Frozen `Backend/` (hardening PR only), serving `Study Material/` and practice questions.
- **Auth Header:** `Authorization: Bearer <session-jwt>`.
- **Auth Legend:** `🌐` Public · `👤` Signed-in `@bitmesra.ac.in` student/faculty · `🎓` Verified faculty self-service.
- **Error Envelope (`/v2`):** `{ "error": { "code": "SNAKE_CASE", "message": "…", "details"?: … } }`.
- **Status tags:** **Implemented** = contract & router exist in `api/` (PR #8) · **Legacy** = frozen `Backend/` · **Planned** = target spec from `MODULES.md`.

---

## 1. Direct Home Page Endpoints (`/#/`)

| Method | Endpoint | Auth | Status | Query / Purpose |
|---|---|---|---|---|
| `GET` | `/v2/rooms/free` | 🌐 | Implemented | `?minutes=50` — Quiet live Classroom glance chip above the fold (fails silently when `/v2` is offline). |
| `GET` | `/v2/subjects` | 🌐 | Planned (M7) | `?semester=1\|2` — Populates `Sem 1` / `Sem 2` notebook rows (currently bundled client-side). |
| `GET` | `/v2/events` | 🌐 | Planned (M1) | `?from=ISO&to=ISO&limit=1` — Feeds the single `"Next up"` club event chip once M1 ships. |
| `GET` | `/v2/me` | 👤 | Planned (M0) | Hydrates the signed-in header account pill, roles, and pending verification requests. |
| `GET` | `/v2/health` | 🌐 | Planned (M0) | Service, DB, and email outbox lag check (`{ ok, db, outboxLagSec, version }`). |

---

## 2. Outgoing Home Links & Active Endpoints

| UI Trigger on Home | View / Target Route | Endpoint(s) | Status |
|---|---|---|---|
| Subject row (`01`–`05`) | `subject-dashboard` (`/#/s/:code`) | `GET /api/subjects/:code/materials` · `GET /api/practice/meta?subject=:code` · `GET /api/practice/questions` | Legacy (Planned M7: `GET /v2/subjects/:code`) |
| `More courses...` tag | Toast (Sem 3–8 pending) | `GET /v2/subjects?semester=3..8` | Planned (M7) |
| `LABS · 01` Practical Guides & Viva | `LAB-SEM1` / `LAB-SEM2` | `GET /api/subjects/:code/materials` | Legacy (Planned M6: `/#/labs`) |
| `LABS · 02` DSD Lab | `<base>/dsd/?from=bithub&theme=<theme>` | Static simulator (no backend) | Live |
| `LABS · 03` DSA | `<base>/dsa/?from=bithub&theme=<theme>&api=<base>` | Static sub-app + `/api/practice/*` | Live |
| Nav / Chip · `Classroom` | `classroom-finder` (`/#/rooms`) | M3 `roomsRouter` (see §3.1) | Implemented (UI + `/v2` router) |
| Nav / Chip · `Faculty` | `faculty-finder` (`/#/faculty`) | M4 `facultyRouter` (see §3.2) | Implemented (UI + `/v2` router; auth pending M0) |
| Nav · `CGPA` | `cgpa-calculator` (`/#/gpa`) | Client-side `cgpaCalculator.js` (`localStorage`) | Live |
| Nav · `Clubs` | Toast (pending) | `GET /v2/clubs` · `GET /v2/events` | Planned (M1) |
| Nav · `L&F` | Toast (pending) | `GET /v2/lf/items` | Planned (M2) |
| Header · `LOGIN` | Toast (pending) | Clerk OTP (Path A) or `POST /v2/auth/otp/{send,verify}` (Path B) | Planned (M0) |

---

## 3. Implemented M3 & M4 Endpoints (`api/src/http/routers.ts`)

### 3.1 Classroom Finder — `roomsRouter` (Public · M3)

| Method | Endpoint | Query Parameters | Purpose |
|---|---|---|---|
| `GET` | `/v2/rooms` | — | Lists schedulable classrooms (`CR-01`–`CR-14`) with `displayName`, `building`, `floor`, `capacity`, `venueType`. |
| `GET` | `/v2/rooms/free` | `?at=ISO+05:30&minutes=50` | Rooms with no scheduled class for `[at, at + minutes)`. Returns `dayKind`, `label`, `calendarKnown`, `warning`, `basis`, and `freeUntil` per room. Outside `09:00–19:00` returns `rooms: []` with an outside-hours warning. |
| `GET` | `/v2/rooms/grid` | `?date=YYYY-MM-DD` | Full `rooms × slots` daily grid (`cell.state`: `"class"` or open). |
| `GET` | `/v2/rooms/:classroomId/day` | `?date=YYYY-MM-DD` | Single room's day schedule: `dayKind`, `label`, `classes[]`, and `gaps[]` (`09:00–19:00`). |
| `GET` | `/v2/timetable/cohorts` | — | All academic cohorts (`course`, `semester`, `section`). |
| `GET` | `/v2/timetable` | `?course=&semester=&section=` | Weekly timetable entries for one cohort (`status`: `CONFIRMED` \| `INFERRED` \| `UNVALIDATED`). |
| `GET` | `/v2/calendar` | `?from=YYYY-MM-DD&to=YYYY-MM-DD` | Term calendar overrides (holidays, exams, swapped teaching days). |

### 3.2 Faculty Finder — `facultyRouter` (Signed-in · M4)

> **Contract note:** Mount `requireUser` only on `facultyRouter` (not `roomsRouter`). Faculty status responses use the field name **`state`** (not `"status"`), matching `api/src/contracts/faculty.ts`.

| Method | Endpoint | Auth | Query / Body | Purpose |
|---|---|---|---|---|
| `GET` | `/v2/faculty` | 👤 | `?q=&dept=&at=ISO` (`q` max 60 chars) | Consented faculty directory with live `state` & `label`. Non-consented faculty are omitted. |
| `GET` | `/v2/faculty/:facultyCode/status` | 👤 | `?at=ISO` | Single faculty member's status (`room`, `until`, `today` respecting `visibility` tier). Returns `404` if unconsented or unknown. |
| `GET` | `/v2/faculty/me` | 🎓 | — | Signed-in faculty member's own consent record and active away windows. |
| `PUT` | `/v2/faculty/me/consent` | 🎓 | JSON (`granted`, `visibility`, …) | Create or update consent and visibility tier. |
| `POST` | `/v2/faculty/me/away` | 🎓 | JSON (`fromAt`, `untilAt`, `note`?) | Add an away window (returns `201`). |
| `DELETE` | `/v2/faculty/me/away/:id` | 🎓 | — | Remove an away window (returns `204`). |
