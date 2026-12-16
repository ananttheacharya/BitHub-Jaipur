# docs/prospero

Planning docs for **BitHub – Prospero**, the next major update to the BIT Jaipur app.

| File | For | Read when |
|---|---|---|
| [`PLAN.md`](PLAN.md) | everyone, agents included | first: decisions, constraints, architecture, crew, timeline |
| [`MODULES.md`](MODULES.md) | whoever builds a module | before touching a module: tables, endpoints, screens, tests, "done when" |
| [`BitHub-Prospero-Dossier.pdf`](BitHub-Prospero-Dossier.pdf) | the team | to find your own page: role, first tasks, handoffs |
| [`dossier.html`](dossier.html) | editors | the PDF's source (see below) |
| [`reviews/m3-m4-backend-harsh.md`](reviews/m3-m4-backend-harsh.md) | Harsh, Anant | PR #8 (`933d467`) backend, schema, and timetable data review |
| [`reviews/m3-m4-frontend-harshita.md`](reviews/m3-m4-frontend-harshita.md) | Harshita, Anant | commit `87001d3` M3/M4 frontend integration & functional review |
| [`notes-intake-report.md`](notes-intake-report.md) | Anant, content crew | 2026-12-16 notes zip audit, syllabus verification fixes, PDF compression & skips |

## Notes for agents syncing from another device
- `PLAN.md` and `MODULES.md` are the source of truth. If code and docs disagree, raise it; don't silently pick one.
- Backend and admin work happens on branches off `prospero` in this repo (`ananttheacharya/BitHub-Jaipur`).
- Frontend work happens in the fork `ananttheacharya/BitHubv2` (branch `bit_jaipur`, `bit-jaipur-src/` only) and reaches production by a PR to `Suraj766325/BitHuB`, following its `CONTRIBUTING.md` exactly.
- Open decision: **DNS access to bithub.co.in** (Path A, Clerk, or Path B, self-hosted OTP). See PLAN §4.3. Until it is settled, build against the `requireUser()` interface only.
- When a module's status changes, update its **Status** line in `MODULES.md` in the same PR.

## Rebuilding the PDF
```bash
cd docs/prospero
google-chrome-stable --headless --no-pdf-header-footer \
  --print-to-pdf=BitHub-Prospero-Dossier.pdf dossier.html
```
The fonts load from `../../Front-End New/src/fonts/` (Advercase) and Google Fonts (Inter).
