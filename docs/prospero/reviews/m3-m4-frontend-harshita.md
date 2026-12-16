# Review: M3 & M4 Frontend — Classroom Finder & Faculty Finder (Harshita)

- **Target:** Commit `87001d3` — `feat(frontend): implement Classroom Finder (M3) and Faculty Finder (M4) UI` (pushed directly to `prospero`, 23 files, +4,303 / −1)
- **Author:** Harshita (`@Harshitaps07`)
- **Date:** 2026-12-16
- **Scope:** API/contract integration, functional bugs, faculty endpoints, and repo workflow. Tested live against Harsh Patidar's `v2Router` + MariaDB 12.2.2 (711 timetable rows, 14 classrooms, 58 faculty staged) through Vite's `/v2` proxy and headless Chrome. **A full visual/UI, layout, and accessibility review will be done separately later.**

---

## Summary & what works well

The API client (`Front-End New/src/services/prosperoApi.js`) matches Harsh's contracts cleanly — once `/v2` is mounted, both screens connect and render live data with zero console or runtime errors:

- **Contract alignment:** All 8 endpoints currently called by the UI work against the real `v2Router` + MariaDB. Query encoding for `+05:30` timestamps and `&` course names (`BSc AI&DS`, `MSc (AI & DS)`) survives Vite's `/v2` proxy intact.
- **Live data walkthrough:** Directory (14 rooms), Room Day modal, Holiday preset, Daily Room Grid (`14×10` slots), Cohort Timetable (all 36 cohorts / 711 entries), and Faculty Finder (all 58 staged faculty across 8 departments + detail modal) all rendered cleanly with 0 browser errors.
- **Fixtures:** `Front-End New/src/data/fixtures/` is byte-for-byte identical to `api/test/fixtures/`.
- **Build & lint:** `npm run build` succeeds cleanly (658 ms). **0 ESLint errors** in `ClassroomFinder.jsx`, `FacultyFinder.jsx`, `prosperoApi.js`, `prosperoFixtures.js`, and `SubjectSelector.jsx` (the failing repo-wide lint is from pre-existing files plus `process` `no-undef` in `vite.config.js`).

---

## Bugs & functional issues

### High

1. **Outside college hours mislabels every room as `"Scheduled class"`** (`Front-End New/src/components/ClassroomFinder.jsx:305-315, 774-778`)
   - Outside 09:00–19:00, `/v2/rooms/free` returns `rooms: []` with `warning: "Outside college hours (09:00 to 19:00)."`. Because `mergedRooms` treats every room absent from `freeData.rooms` as `isFreeAtMoment: false`, all 14 cards show `"Scheduled class"` (e.g. at 20:00) right below the outside-hours banner.
   - **Fix:** Check for outside-hours (ideally via an explicit contract flag coordinated with Harsh, or handling the outside-hours state) and show `"Outside college hours"` instead of `"Scheduled class"`.

2. **Auth is not wired, and M4 faculty self-service (`/v2/faculty/me*`) is missing** (`Front-End New/src/services/prosperoApi.js:33-42`, `Front-End New/src/components/FacultyFinder.jsx:80, 110`)
   - `requestV2` supports an optional `authToken` (`Authorization: Bearer ...`), does not pass `credentials: 'include'` (required if M0 uses session cookies), and `FacultyFinder.jsx` never passes an `authToken` to `fetchFacultyList` or `fetchFacultyStatus`. Once M0 mounts `requireUser` on `facultyRouter`, live Faculty Finder calls will return `401` — handle `401` with a sign-in prompt rather than the generic "API unavailable" / fixture fallback.
   - Only 8 of 13 `v2Router` endpoints are called (`fetchCalendar` in `prosperoApi.js:104-106` is exported but unused). The 4 faculty self-service endpoints (`GET /v2/faculty/me`, `PUT /v2/faculty/me/consent`, `POST /v2/faculty/me/away`, `DELETE /v2/faculty/me/away/:id`) and the `/#/faculty/me` screen (consent toggle + visibility tier + "away until…" quick action) are not implemented yet (even though `me.json` was copied into `src/data/fixtures/faculty/`).

3. **Production builds point `/v2` at Render** (`Front-End New/.env.production:2`, `Front-End New/src/services/prosperoApi.js:8-9`)
   - Because `VITE_V2_API_BASE_URL` isn't defined, `npm run build` bakes `https://bithub-jaipur.onrender.com` into the bundle, bypassing any relative `/v2` proxy. `vite.config.js:66-69` only proxies `/v2` during `vite` dev mode against `http://localhost:3001`, and neither Render nor `Backend/index.js` mounts `/v2` yet. Ensure the deploy/staging config sets `VITE_V2_API_BASE_URL` explicitly once the `/v2` host is live.

### Medium

4. **Day-kind and calendar banner bugs** (`Front-End New/src/components/ClassroomFinder.jsx:695-717`)
   - **Raw field name leaked** (line 702, observed live on Dec 25): *"Regular timetable classes are not scheduled on this `dayKind`; all listed rooms have no scheduled class."* Replace `dayKind` with plain wording (e.g. *"this day"*).
   - **Swapped teaching days are hidden** (line 695): On `2026-12-12`, the API returns `dayKind: "teaching"`, `day: "Wednesday"`, `label: "Saturday follows Wednesday (sample)"`. Because `freeData.label` is only rendered when `dayKind !== 'teaching'`, the swapped-day notice is silently dropped.
   - **Duplicate banners on unknown weekdays** (e.g. `2026-12-15`): Both `freeData.warning` (*"Holiday list not loaded..."*) and `!freeData.calendarKnown` (*"Calendar Entry Missing"*) render stacked on top of each other.
   - **Contradictory banners on unknown Sundays** (e.g. `2026-12-13`): The API returns `dayKind: "no_class"`, `calendarKnown: false`, `label: "Sunday"`, so the UI displays both `NO_CLASS: Sunday` and *"assumed a normal teaching day"*. Only show the missing-calendar warning when `dayKind === 'teaching'` (and skip the duplicate when `freeData.warning` is already shown).

5. **Hardcoded `2026-12-08` initial dates in live mode** (`ClassroomFinder.jsx:55-57`, `FacultyFinder.jsx:35`)
   - `ClassroomFinder` starts at `'2026-12-08T15:15'` / `'2026-12-08'` and `FacultyFinder` starts at `'2026-12-08T09:20'` even when `useFixtureFallback` is `false`.
   - **Fix:** Default to current IST time in live mode (only switch to `2026-12-08` when entering sample fixture mode).

6. **Department filter dropdown shrinks itself** (`FacultyFinder.jsx:123-129`)
   - `departmentOptions` is derived from `facultyItems` (the already-filtered server response for `?dept=&q=`). Picking a department (e.g. `Management`) causes all other departments to vanish from the dropdown until you switch back to `All Departments`.
   - **Fix:** Maintain the known department list separately from unfiltered `/v2/faculty` responses (or merge seen departments without discarding them when a filter is active).

7. **`400` validation errors show the "API unavailable / Load Fixtures" banner** (`ClassroomFinder.jsx:375-396, 869-870`, `FacultyFinder.jsx:268-275, 360-380`)
   - Clearing the date input on the Daily Room Grid calls `/v2/rooms/grid` with no `date` → `400 INVALID_REQUEST`.
   - Typing >60 characters in the Faculty Finder search (the `<input>` has no `maxLength={60}` to match `facultyListQuery` in `api/src/contracts/faculty.ts:59`) → `400 INVALID_REQUEST`.
   - `prosperoApi.js:71` already computes `err.isUnavailable`, but neither component checks it — so `400` validation errors replace the screen with *"Unable to load live ... data"* and the fixture fallback button. Add `maxLength={60}`, guard empty `gridDate`, and only show the fixture fallback when `err.isUnavailable` is true (in dev).

8. **No abort/cancellation guard in detail modals** (`ClassroomFinder.jsx:269-294`, `FacultyFinder.jsx:95-121`)
   - Unlike the tab `useEffect` fetches, `openRoomDayModal` and `openFacultyDetail` do not pass an `AbortController` or track the active request. Quickly opening Room/Faculty A then B allows a slower A response to overwrite B's modal.

9. **Sample fixture toggle & fake data are exposed unconditionally in production builds** (`ClassroomFinder.jsx:475-482`, `FacultyFinder.jsx:221-228`)
   - The `Live /v2 API` / `Sample Fixtures` toggle and `Load Sample Fixture Preview` button are always visible and bundle `prosperoFixtures` (~24.5 kB) into `dist/`, allowing real users to see fake `Sample Faculty` data.
   - **Fix:** Gate fixture mode behind `import.meta.env.DEV` (or an explicit dev flag) before shipping.

### Low

10. **IST timestamp formatting edge cases** (`ClassroomFinder.jsx:33-43, 829`, `FacultyFinder.jsx:18-28`)
    - `toLocalDatetimeInputValue` reads the browser's local clock and `toIsoWithIstOffset` blindly appends `:00+05:30` (wrong outside IST, and produces invalid ISO `...:SS:00+05:30` if an input ever includes seconds).
    - `ClassroomFinder.jsx:829` calls `new Date(freeData.timetableUpdatedAt).toLocaleString()` without `timeZone: 'Asia/Kolkata'`.

11. **Redundant `/v2/rooms` refetches & un-debounced faculty search** (`ClassroomFinder.jsx:94-137`, `FacultyFinder.jsx:51-93`)
    - `fetchRooms` shares the same `useEffect` as `fetchFreeRooms`, so changing `atLocal` or `durationMinutes` re-fetches `/v2/rooms` every time. Split it into its own effect.
    - `FacultyFinder` fires `GET /v2/faculty` on every keystroke (prior requests are aborted, which is good); add a short debounce (~250 ms) once backed by a live DB.

12. **Cohort `semester: null` handling** (`ClassroomFinder.jsx:230-235`)
    - If a future cohort has `semester: null` (permitted by `cohortsResponse`), omitting `semester` currently produces a `400` from `GET /v2/timetable`. Coordinate with Harsh on the contract fix.

13. **Room Day modal omits `dayKind` / `label`** (`ClassroomFinder.jsx:1015-1106`)
    - On holidays, exams, or swapped days, `roomDayData.dayKind` and `roomDayData.label` aren't shown inside the modal.

14. **Minor wording & unused files**
    - `FacultyFinder.jsx:272` placeholder still says `e.g. Sample Faculty ABT`.
    - `ClassroomFinder.jsx:569` (`No Scheduled Class (Free)`) and `SubjectSelector.jsx:372` (`free rooms`) — check against the open-world wording rule (`"No scheduled class"`, avoiding `"empty"`/`"vacant"` and avoiding `"free"` on M4).
    - `fetchCalendar` (`prosperoApi.js:104-106`) and `status_status_and_room.json` / `me.json` under `src/data/fixtures/faculty/` are currently unused.
    - *(Note: `FacultyFinder` correctly reads `state` from the API, matching Harsh's Zod contract; the `"status"` key in `MODULES.md:472` is stale doc copy.)*

---

## Workflow & repo notes (per `docs/prospero/PLAN.md` §7.1)

- **Direct push without PR:** `87001d3` was pushed directly to `prospero` with no PR or review. Please open a PR into `prospero` for changes going forward (and wait for review before merging PRs like #8).
- **Target repo for shipping:** Per `PLAN.md:319-326`, production frontend work lives in `ananttheacharya/BitHubv2` (`bit_jaipur`, `bit-jaipur-src/`), not `BitHub-Jaipur/Front-End New/`. Plan to port these screens once the bugs above and the upcoming UI review are resolved.
- **Routing:** Uses `App.jsx` state (`view === 'classroom-finder'` / `'faculty-finder'`) rather than hash routes `/#/rooms`, `/#/faculty`, `/#/faculty/me` from `MODULES.md` (matches legacy `AGENT_GUIDE.md`; expected until M0 adds the hash router, track for follow-up).
- **Docs & mockups:** No approved mockup or screen spec exists under `docs/prospero/mockups/` or `docs/prospero/screens/` (`mocups/README.md:5` still lists the Classroom mockup as pending), no module feature flag is wired in `src/config.js`, and the M3/M4 status lines in `docs/prospero/MODULES.md` were not updated.
- **UI review deferred:** Visual hierarchy, clutter budget (1 primary action + ≤3 secondary pills), spacing/responsive layout, accessibility, and status-pill colors will be reviewed separately.

---

## Follow-up (2026-12-16) — Quick UI note

First off, genuinely great job getting the `/v2` API client wired up so cleanly — everything connects smoothly with zero console errors.

On the Classroom Finder UI itself (saying this casually and with love!): **this is good, but it is giving a whole Boeing 737 cockpit for someone who just wants to drive an Activa.** Most students opening it on their phone just want to glance at which classrooms have no scheduled class right now, and maybe pick a different date and time to check later — that's really the whole job. We can definitely allow for more options (daily grid, cohort timetable, duration, filters) in desktop mode, just much better placed and tucked away so mobile stays super clean and effortless to scan.

I'm going to do a mobile-first, quick-glance UI pass on top of your API wiring (and clean up the functional bugs above) so you can see the target feel.
