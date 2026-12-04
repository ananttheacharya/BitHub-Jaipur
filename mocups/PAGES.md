# Home Page Mockup Specification (`PAGES.md`)

Specification for the **BitHub – Prospero Home Page** (`/#/`) built in [`index.html`](./index.html) from [`home-reference-sketch.jpg`](./home-reference-sketch.jpg). Mockups for all secondary pages will be added later.

---

## Top Navigation Header

- **Left:** BitHub book mark (`logo-icon-wrapper` in `--accent`) + `BitHub` wordmark (`Advercase` Bold).
- **Center Nav (exact match to sketch):**
  - `Home` (`/#/`, active with bottom `--accent` underline)
  - `Classroom` (`/#/rooms` & `/#/faculty` — mockup later)
  - `Labs` (`/#/labs` — mockup later)
  - `Clubs` (`/#/clubs` — mockup later)
  - `L&F` (`/#/lost-found` — mockup later)
  - `CGPA` (`/#/gpa` — mockup later)
- **Right Controls:**
  - BitHub sliding Sun/Moon theme toggle (`data-theme="light" | "dark"`)
  - `LOGIN` outline pill button (signed-out) ↔ `@bitmesra.ac.in` account pill (signed-in preview)

---

## Home Page (`/#/`) Layout & States

- **System 1 Glance:** Ring-bound **Course Material** notebook open to `Sem 1` + companion elastic-banded **LABS** journal right beside it, with one quiet `"Next up"` club event chip above the fold.
- **Clutter Budget:** 1 primary notebook focus, 2 semester folder tabs (`Sem 1` / `Sem 2`), 1 `"Next up"` chip, 1 `"More courses..."` tucked tag.
- **Required States (all interactive in `index.html`):**
  - Light theme (beige/maroon/rose) & Dark theme (cosmic night/wine/pink/lavender)
  - Signed-out (`LOGIN`) & Signed-in (`@bitmesra.ac.in`) header states
  - `Sem 1` & `Sem 2` folder tab switching
  - Desktop (`1280px` 2-column asymmetric spread) & Mobile (`360px` single-column stack with 44px touch targets)

### Left Column — Ring-Bound Ruled Notebook (`Course Material`)
- Protruding top-left folder tabs: **`Sem 1`** (active, merged into the sheet) and **`Sem 2`** (recessed behind).
- Left binder margin strip with 6 recessed punch holes (`O`) and rose vertical margin rule.
- Horizontal ruled lines framing the heading (`Sem 1 Subjects` / `Sem 2 Subjects`) and 5 numbered rows (`01`–`05`):
  - **Sem 1:** `01 Mathematics 1 (MA24101)`, `02 Basics of Electronic Engineering (EC24101)`, `03 Chemistry (CH24101)`, `04 Environmental Sciences (CE24101)`, `05 Basics of Mechanical Engineering (ME24101)`.
  - **Sem 2:** `01 Programming for Problem Solving (CS24101)`, `02 Mathematics 2 (MA24103)`, `03 Physics (PH24101)`, `04 Basics of Electrical Engineering (EE24101)`, `05 Biological Science for Engineers (BE24101)`.
- Bottom-right slightly tilted tucked tag **`More courses...`** paired with curved-arrow note `"More courses coming soon"`.

### Right Column — Elastic-Banded Hardcover Lab Journal (`LABS`)
- Signature vertical elastic strap along the right edge.
- Header: **`LABS`** (`Advercase` Bold) + subline `Simulators, practical guides & practice`.
- 3 numbered ruled entries:
  - **`01` Practical Guides & Viva** — `Practical guides & viva for Sem 1 & 2`
  - **`02` DSD Lab** — `Trainer-kit simulator · 22 experiments`
  - **`03` DSA** — `Slides, visualizers, past papers, practice mode`
- Single primary footer button: **`Open Labs & Practice Hub →`** (`/#/labs`).
