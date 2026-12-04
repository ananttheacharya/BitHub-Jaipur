# BitHub – Prospero · Home Page Open Endpoints (`ENDPOINTS.md`)

Open endpoints consumed directly by the **Home Page (`/#/`)** mockup, plus the outgoing route and endpoint contracts wired from each Home button and navigation item. Aligned with `docs/prospero/MODULES.md`.

## Conventions
- **New API Base (`/v2`):** `https://api.bithub.co.in/v2` (Path A) or `https://<eip>.nip.io/v2` (Path B).
- **Auth Header:** `Authorization: Bearer <session-jwt>`.
- **Auth Legend:** `🌐` Public · `👤` Signed-in `@bitmesra.ac.in` student.
- **Error Envelope:** `{ "error": { "code": "SNAKE_CASE", "message": "…", "details"?: … } }`.

---

## 1. Direct Home Page Endpoints (`/#/`)

| Method | Endpoint | Auth | Query / Purpose |
|---|---|---|---|
| `GET` | `/v2/subjects` | 🌐 | `?semester=1\|2` — Populates the `Sem 1` / `Sem 2` notebook rows. Falls back to bundled `snapshot.json` when offline. |
| `GET` | `/v2/events` | 🌐 | `?from=ISO&to=ISO&limit=1` — Feeds the single `"Next up"` club event chip above the fold. |
| `GET` | `/v2/me` | 👤 | Called once on sign-in to hydrate the header account pill, roles, and pending verification requests. |
| `GET` | `/v2/health` | 🌐 | Service, DB, and email outbox lag check (`{ ok, db, outboxLagSec, version }`). |

### Sample Payloads

```jsonc
// GET /v2/subjects?semester=1
{
  "semester": 1,
  "items": [
    { "code": "MA24101", "name": "Mathematics 1", "moduleCount": 5 },
    { "code": "EC24101", "name": "Basics of Electronic Engineering", "moduleCount": 5 },
    { "code": "CH24101", "name": "Chemistry", "moduleCount": 5 },
    { "code": "CE24101", "name": "Environmental Sciences", "moduleCount": 5 },
    { "code": "ME24101", "name": "Basics of Mechanical Engineering", "moduleCount": 5 }
  ]
}

// GET /v2/events?from=2026-12-04T00:00:00+05:30&to=2027-01-03T00:00:00+05:30&limit=1
{
  "items": [
    {
      "publicId": "01J9IZAR01...",
      "clubSlug": "izar",
      "title": "IZAR Stargazing Night",
      "startsAt": "2026-12-11T19:00:00+05:30",
      "venue": "RIC Rooftop"
    }
  ]
}

// GET /v2/me  (Authorization: Bearer <token>)
{
  "publicId": "01J9USER01...",
  "email": "btech10101.25@bitmesra.ac.in",
  "displayName": "Anant",
  "roles": [{ "role": "student" }]
}
```

---

## 2. Outgoing Home Links & Target Endpoints (Mockups Added Later)

| UI Trigger on Home | Target Route | Primary Endpoint(s) |
|---|---|---|
| Subject row (`01`–`05`) | `/#/s/:code` | `GET /v2/subjects/:code` · `GET /v2/subjects/:code/pyqs` |
| `More courses...` tag | `/#/subjects` (future Sem 3+) | `GET /v2/subjects?semester=3..8` |
| `LABS · 01` Practical Guides & Viva | `/#/labs?tab=lab-files` | `GET /api/subjects/:code/materials` (legacy hardened) |
| `LABS · 02` DSD Lab | `/bit-jaipur/dsd/?from=bithub&theme=<theme>` | Static simulator (no backend) |
| `LABS · 03` DSA | `/bit-jaipur/dsa/?from=bithub&theme=<theme>` | Static sub-app + `/api/practice/*` |
| `Open Labs & Practice Hub →` | `/#/labs` | Static `registry.js` + hardened `/api/practice/*` |
| Nav · `Classroom` | `/#/rooms` (and `/#/faculty`) | `GET /v2/rooms/free` · `GET /v2/faculty` |
| Nav · `Clubs` / `"Next up"` chip | `/#/clubs` · `/#/events/:id` | `GET /v2/clubs` · `GET /v2/events` |
| Nav · `L&F` | `/#/lost-found` | `GET /v2/lf/items` |
| Nav · `CGPA` | `/#/gpa` | Client-side `engine.js` (`localStorage` `gpa.v1.*`) |
| Header · `LOGIN` | `/#/auth` | Clerk OTP (Path A) or `POST /v2/auth/otp/{send,verify}` (Path B) |
