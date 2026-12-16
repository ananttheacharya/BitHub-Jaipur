# Review: M3 & M4 Backend, Schema, and Timetable Data (Harsh Patidar)

- **Target:** PR #8 — `feat(rooms): classroom finder data, contracts and MySQL schema` (merge commit `933d467`, head `95fcc1e`, branch `harshp07/feat/rooms` → `prospero`)
- **Author:** Harsh Patidar (`@harshp07`)
- **Date:** 2026-12-16
- **Scope:** Contracts, HTTP router, handlers, pure logic, Drizzle/MySQL schema & repos, and timetable/faculty data. Tested live against **MariaDB 12.2.2** (`utf8mb4_unicode_ci`, UTC `+00:00`, strict mode) with `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `mysql2@3.22.5`, `express@5.2.1`, and `zod@4.4.3`, wired behind Harshita's `prosperoApi.js` and frontend (`87001d3`).

---

## Summary & what works well

Solid, clean foundation — the Drizzle schema maps directly to MariaDB with zero edits, and the HTTP layer connects cleanly to Harshita's frontend once mounted:

- **Schema & Drizzle DDL:** `drizzle-kit generate` emitted 23 statements (10 tables, 8 foreign keys, 5 secondary indexes, 1 unique index) from `api/src/db/schema/rooms.ts` and `faculty.ts`; all 23 applied cleanly under MariaDB strict mode.
- **Import pipeline:** `prepareTimetableImport` parsed all 711 rows (`393` confirmed, `318` inferred, `0` unvalidated, `521` with classroom, `9` composite venues, `0` multi-room rows, `0` warnings).
- **Live read/write verification:** All rooms, free-rooms (normal, holiday, swapped Saturday, composite venue Monday, outside hours), grid (`14×10`), all 14 room-days, all 36 cohorts / 711 timetable entries, and calendar endpoints validated against the Zod contracts. `room_overrides` (`blocked`) immediately affected `/v2/rooms/free`. `PUT /v2/faculty/me/consent` (upsert), `POST /v2/faculty/me/away` (`201`), `GET /v2/faculty/me`, and `DELETE /v2/faculty/me/away/:id` (`204`) all round-tripped cleanly against MariaDB.
- **Privacy behavior:** Verified faculty without granted consent are omitted from `/v2/faculty` and return the same `404 FACULTY_NOT_FOUND` response as nonexistent codes.
- **Fixtures:** `api/test/fixtures/` matches the frontend copy byte-for-byte, and `/v2/rooms/free` matches `free.json` (same instant for `timetableUpdatedAt`, returned in UTC).

*(Note: `tools/timetable/scripts/verify.sh` was not run during this review; items below marked "by inspection" were verified from code rather than executed.)*

---

## Bugs & functional issues

### High

1. **`faculty_away` UTC timestamps are sliced as IST** (`api/src/logic/faculty.ts:80-86`) — *confirmed live*
   - `drizzleFacultyRepo` returns `away.untilAt` via `.toISOString()` (UTC, e.g. `"2026-12-16T09:30:00.000Z"` for `15:00 IST`), while `facultyStatus` slices `away.untilAt.slice(0, 10)` and `away.untilAt.slice(11, 16)` without converting to IST.
   - **Observed:** An away window of `2026-12-16 09:00–15:00 IST` returned `until: "09:30"` and `label: "Away · until 9:30 am"` (5.5 hours off, and also the wrong calendar date after `18:30 UTC`). Unit tests missed this because `memoryFacultyRepo` preserved the raw `+05:30` input string.
   - **Fix:** Convert `new Date(away.untilAt)` with `collegeClock(...)` and compare `clock.date === inp.date`, then use `clock.time` for `until` and `clock12(clock.time)`.

2. **Router mount example gates public M3 endpoints behind `requireUser`** (`api/src/http/routers.ts:4`)
   - The comment `app.use("/v2", requireUser, v2Router(...))` would block `/v2/rooms*`, `/v2/timetable*`, and `/v2/calendar` for anonymous users. Per `docs/prospero/MODULES.md`, M3 is public and only M4 (`/v2/faculty*`) requires sign-in.
   - **Fix:** Mount `roomsRouter` publicly and apply `requireUser` only to `facultyRouter` (and update the comment/helper so M0 doesn't copy it verbatim).

### Medium

3. **`removeAway` doesn't validate non-numeric `:id`** (`api/src/db/repos.ts:98-104`, `api/src/handlers/faculty.ts:106-113`) — *by inspection*
   - `drizzleFacultyRepo.removeAway` runs `eq(facultyAway.id, Number(id))`. A non-numeric ID like `DELETE /v2/faculty/me/away/abc` passes `NaN` to MySQL/MariaDB instead of returning `404 AWAY_NOT_FOUND` (masked by `memoryFacultyRepo`, which uses `"A1"` string IDs).
   - **Fix:** Guard with `/^\d+$/` (return `false` for `404` or `400 INVALID_REQUEST`).

4. **Mixed-case faculty code `ABTh` breaks `memoryFacultyRepo`** (`api/src/handlers/faculty.ts:39`, `api/src/handlers/memory.ts:21`) — *by inspection*
   - `getFacultyStatus` uppercases the lookup via `code.trim().toUpperCase()` (`"ABTH"`). This works on MariaDB because `utf8mb4_unicode_ci` is case-insensitive (verified live for `ABTh`, `abth`, and `ABTH`), but `memoryFacultyRepo` compares with strict `===` and would return `404` for `"ABTh"`.
   - **Fix:** Compare case-insensitively in `memoryFacultyRepo` (and consider normalizing/comparing faculty codes consistently everywhere, since `parseFacultyLegend` also uppercases codes).

5. **`parseCalendarCsv` and `resolveDay` disagree on plain teaching days** (`api/src/import/calendar.ts:45`, `api/src/logic/calendar.ts:34-42`)
   - `parseCalendarCsv` rejects plain teaching rows (*"a plain teaching day needs no row"*), while `resolveDay` treats every missing weekday row as `calendarKnown: false` with warning *"Holiday list not loaded for this date. Showing the normal timetable."* Notably, `api/test/fixtures/rooms/calendar.json` includes plain teaching rows (`2026-12-07`, `2026-12-08`) that `parseCalendarCsv` would reject.
   - **Fix:** Align on one rule — e.g. track calendar-coverage bounds on `terms` (so uncovered dates are `calendarKnown: false` while covered dates without a special row are normal `calendarKnown: true` teaching days), or allow plain teaching rows.

6. **`cohortsResponse` allows `semester: null`, `timetableQuery` forbids it** (`api/src/contracts/rooms.ts:117-121, 141-147`)
   - `cohortsResponse` types `semester` as `nullable()`, while `timetableQuery` requires `1..12`. All 36 current cohorts have numeric semesters, so all 36 work today, but any future cohort with `semester: null` will fail with `400`.
   - **Fix:** Either make `semester` optional in `timetableQuery` (matching `null` when omitted) or mark it non-nullable in `cohortsResponse` if every cohort must have one.

7. **Labs cannot be queried via room-day** (`api/src/db/repos.ts:44-48`, `api/src/handlers/rooms.ts:38-39`)
   - `docs/prospero/rooms-schema.md` (§11, line 488) and `MODULES.md` (line 353) state labs remain reachable through the room-day view. Currently `drizzleRoomsRepo.listRooms()` filters `is_schedulable_classroom = true` and `getRoomDay` checks room existence against `listRooms()`, so non-schedulable labs return `404`.
   - **Fix:** Add a separate lookup (e.g. `getRoom(classroomId)` without the `is_schedulable_classroom` filter) for `getRoomDay` once labs are seeded into `classrooms` with `is_schedulable_classroom = 0`.

8. **Document/enforce `timezone: "Z"` on `mysql2` pools** (`api/src/db/repos.ts:65-82`)
   - `DATETIME` columns store UTC with no offset. On non-UTC hosts (like an IST dev machine), `mysql2` must be configured with `timezone: "Z"` or Drizzle `Date` round-trips shift by the host timezone offset.
   - Also note `drizzleFacultyRepo` (line 70) loads `faculty_away` with `until_at > new Date()`, so historical `?at=` queries omit ended away notes (matches the inline comment; fine if intentional).

### Low

9. **`rowToEntry` ignores `timetable_entry_faculty` and stores one room** (`api/src/db/repos.ts:25-35`)
   - `facultyCodes` is reconstructed by splitting `faculty_code_raw` rather than querying `timetable_entry_faculty`, and `roomIds` is `r.classroomId ? [r.classroomId] : []` (safe today since 0/711 rows contain more than one CR room). Keep in mind if multiple-room composite venues or junction edits are added later.

10. **`compositeCountsAsBusy` drift between code, tests, and fixture script** (`api/src/logic/entries.ts:18-28`, `api/test/http.routers.test.ts:23`, `tools/timetable/scripts/make_rooms_fixtures.py`)
    - `prepareEntries` defaults to `true` (matching the PR #8 description), `entries.ts:19` still describes the decision as open, `http.routers.test.ts:23` passes `false`, and `make_rooms_fixtures.py` does not expand composites. Both agree on Tuesday `15:15`, but diverge on composite slots like Monday `15:15` (`OD/CR 04`).

11. **Doc drift in `MODULES.md` example response** (`docs/prospero/MODULES.md:472` vs `api/src/contracts/faculty.ts:25`)
    - The example in `MODULES.md` says `"status": "in_class"`, while the Zod contract (and Harshita's frontend) use `"state": "in_class"`. Update `MODULES.md` to match.

---

## Timetable & faculty data issues (`tools/timetable/data/`)

1. **Venue names leaked into `faculty_code`:**
   - `LL` — `master_timetable.csv` row 554 (`BSc AI&DS sem 3.csv`, row 13: `SEG / LL`, venue `LL`).
   - `LL Lab` — `master_timetable.csv` row 654 (`MSc (AI & DS) Semester 1.csv`, row 17: `SKA / LL Lab`, venue `LL Lab`).
   - Clean these in the raw CSVs and re-run `merge_timetables.py` so Language Lab isn't imported into `faculty`.
2. **Duplicate code `GMS` / `GSM` for Dr. Gurminder Singh:**
   - `GMS` (7 rows): `B.Tech. 1st Year, Sem 1 — Section C.csv` (rows 4, 7, 17, 19) and `BSc AI&DS sem 3.csv` (rows 9, 10, 21).
   - `GSM` (6 rows): `B.Tech CSE, Sem 3 - Section A.csv` (rows 6, 13, 24) and `Section B.csv` (rows 14, 18, 23).
   - Normalize `GMS` → `GSM` (otherwise he splits into two faculty records with half his schedule in each).
3. **Verify `ABT` vs `ABTh` on B.Tech 1st Year 1C/1D lab:**
   - `ABT` = Dr. Abhishek Tiwari (CSE/BCA, 9 rows); `ABTh` = Dr. Abhishek Thakur (EEE3, 7 rows).
   - The 4 `EC24102 Lab` rows (`B.Tech. 1st Year, Sem 1 — Section C.csv` rows 12, 15 and `Section D.csv` rows 18, 21) are tagged `ABTh`, whereas the MO26 PDF legend for `BT 1st Yr 1D` listed `Mr. Abhishek tiwari | ABT`. Confirm which instructor actually takes 1C/1D lab.
4. **Faculty legend & directory:**
   - An initial 58-entry `tools/timetable/data/faculty_legend.csv` (extracted from the MO26 PDF legends) was drafted locally alongside this review (`58` entries, `0` parser errors, only `LL` and `LL LAB` unnamed; not pushed yet). Please confirm spelling variants (`IKD`: Inder vs Indra Kumar Dadheech) and initials (`BKS`: `Mr. B. K. Singh`, `DDG`: `Mr. D. D. Gupta`) when the official directory is collected.

---

## Faculty endpoint / contract notes (for coordination)

- Currently `GET /v2/faculty` and `GET /v2/faculty/:code/status` use `.strict()` and expose only `facultyCode`, `name`, `department`, `at`, `state`, `label`, `visibility` (plus `room`, `until`, `today`). Weekly timetable, subjects/courses taught, designation, and email are not exposed to students. If we decide to show any of those on the Faculty Finder page, agree on a contract update with Harshita before changing schemas.
- `GET /v2/faculty/me` returns `409 ACCOUNT_INCOMPLETE` if `faculty.email` is `null` (`api/src/handlers/faculty.ts:65`) — ensure M0 approval always populates `email` (as planned).
- **Still pending for M0 / wiring:** `api/package.json`, server entrypoint, `drizzle.config.ts` & checked-in migrations, `POST /v2/admin/import/*`, `POST/DELETE /v2/admin/room-overrides`, real academic calendar/holiday CSV, and updating the M3/M4 status lines in `docs/prospero/MODULES.md`.
- **Process note:** PR #8 was merged to `prospero` with 0 review comments; going forward, wait for a review pass before merging into `prospero`.

---

## Follow-up (2026-12-16) — Academic, holiday & exam calendars not synced

Double-checked the repo before redoing the Classroom Finder UI: the real **holiday, exam, and academic calendars** are not synced yet. Only `api/test/fixtures/rooms/calendar.json` (and its frontend mirror) exists, with 4 sample rows (`2026-12-07`, `2026-12-08`, `2026-12-12` `"Saturday follows Wednesday (sample)"`, and `2026-12-25` `"Christmas (sample)"`).

Please import a real MO 2026 calendar CSV covering holidays, mid-sem/end-sem exam days, and swapped working days (and align `parseCalendarCsv` vs `resolveDay` per item #5 above so normal teaching days inside the covered range resolve with `calendarKnown: true`). Both official PDF URLs are already recorded in `syllabi/SOURCES.md` (lines 57–59):

- **MO 2026 Academic Calendar:** `https://bitmesra.ac.in/UploadedDocuments/adminjaipur/FooterLinks/FLada5bed1c3b2488e88dded382ef9f99b_Academic_calendar_MO26.pdf`
- **1st Sem MO 2026 Calendar:** `https://bitmesra.ac.in/UploadedDocuments/adminjaipur/FooterLinks/FLd1a0b54402674f449f431742d21fe6e6_Academic_Calendar_I_Sem_MO_2026.pdf`
