# BitHub Jaipur — Prospero UI Mockups (`/mocups`)

Interactive UI mockup and page/endpoint reference for **BitHub – Prospero** (BIT Mesra, Jaipur Campus), built on branch `prospero` in `ananttheacharya/BitHub-Jaipur`.

The Home page layout follows the hand-drawn reference sketch (`home-reference-sketch.jpg`) while preserving 100% of the BitHub Jaipur design tokens, typography (`Advercase` + `Inter`), light/dark themes, component anatomy, and Prospero design rules (`docs/prospero/PLAN.md` & `docs/prospero/MODULES.md`).

---

## Files in `/mocups`

| File | Purpose |
|---|---|
| [`index.html`](./index.html) | Self-contained interactive multi-page UI mockup (all Prospero views, light/dark toggle, 360px/desktop viewport switcher, signed-in/signed-out states, and live **API & Page Info** drawer with open endpoints & contract JSON fixtures). |
| [`PAGES.md`](./PAGES.md) | Page-by-page UI specification: hash route, System 1 glance answer, clutter budget (1 primary action + ≤3 secondary pills), required states, tactile micro-interactions, and answers to Garima's Module Page & Video Playback brief. |
| [`ENDPOINTS.md`](./ENDPOINTS.md) | Complete open-endpoint catalog for every page (`/v2/*` Prospero API + frozen hardened legacy `/api/*` endpoints), including HTTP method, auth role badge, query/body params, contract shapes, error codes, and offline fallbacks. |
| [`home-reference-sketch.jpg`](./home-reference-sketch.jpg) | Original hand-drawn notebook sketch for the new BitHub Jaipur Home page. |
| [`fonts/`](./fonts/) | Local copies of `Advercase-Regular.woff2` and `Advercase-Bold.woff2` so the mockup renders identically offline. |

---

## How to Preview

Open `mocups/index.html` directly in any modern browser, or serve locally from the repository root:

```bash
npx serve mocups
```

Use the top navigation bar (`Home`, `Classroom`, `Labs`, `Clubs`, `L&F`, `CGPA`, `LOGIN`), the **Sun/Moon** theme toggle, the **360px / Desktop** preview pill, and the **API & Page Info** button on every screen to inspect endpoints, contract payloads, and states.

---

## Design Tokens (Shared with Production `bit-jaipur-src` & `dsa`/`dsd`)

### Color Palette & WCAG AA Contrast

| Token | Light Theme (Beige & Rose) | Dark Theme (Cosmic Night & Wine/Pink) | Role |
|---|---|---|---|
| `--dash-bg` | Warm peach/cream radial gradient (`#fdf6ee` → `#f8ead5`) | `#120f22` (`radial-gradient(#20151b, #120f22)`) | Page canvas |
| `--dash-panel-bg` | `#fffaf5` | `#20151b` (Deep Wine) | Cards, notebook sheet, drawers |
| `--dash-sidebar-bg` | `#fcf1e5` | `#20151b` | Sticky top bar, notebook binder margin |
| `--dash-panel-border` | `#f3dec9` (`#ecd7c4` ruled lines) | `#3c2a35` | Card borders, ruled lines |
| `--dash-text-color` | `#4A0E0E` (Maroon, 13.5:1 vs panel) | `#fdf5ef` (Warm Ivory, 16.4:1 vs panel) | Headings & primary copy |
| `--dash-text-muted` | `#664031` (Warm Umber, 8.2:1 vs panel) | `#d5a8f2` / `#c79be6` (Lavender, 8.9:1) | Subtitles, metadata, secondary icons |
| `--accent` | `#c65575` (`#b4466a` text/hover, 4.9:1) | `#fe69b2` (Neon Pink; `#1e1119` ink on fill, 7.1:1) | Primary buttons, active tabs, pills |
| `--brown` | `#8b4512` (hover `#a35518`) | `#e0a36b` | Secondary accent / warm emphasis |
| `--good` / `--warn` / `--bad` | `#2f8a4a` / `#b7791f` / `#c0392b` | `#5fd28a` / `#f3b955` / `#ff7a6e` | Status badges (no scheduled class, away, error) |

### Typography, Spacing, Radius & Motion

- **Display:** `'Advercase', Georgia, serif` (`400`, `700`) — wordmark, page titles, notebook headers, display metrics (SGPA, room count).
- **Body & UI:** `'Inter', system-ui, sans-serif` (`400`, `500`, `600`, `700`) — navigation, forms, subject titles, cards.
- **Monospace:** `ui-monospace, 'SF Mono', Menlo, Consolas, monospace` — course codes (`MA24101`), HTTP paths, time slots (`09:00–09:50`).
- **Spacing Scale:** `4px / 8px / 12px / 16px / 24px / 32px` (44px minimum touch targets on mobile).
- **Radii:** `8px` (inputs/chips), `12px` (buttons), `16–22px` (cards/notebook/journal), `999px` (pills/segmented toggles).
- **Motion:** `150ms` / `250ms` `cubic-bezier(0.22, 1, 0.36, 1)`; all motion disables automatically under `@media (prefers-reduced-motion: reduce)`.
- **Tactile Micro-Interactions (React Bits Philosophy):** subtle pointer-tracking radial sheen on cards/rows, spring-eased folder tab transitions (`Sem 1` ↔ `Sem 2`), binder-hole depth & ruled-paper lines on Course Material, elastic bookmark ribbon on the `LABS` journal, tabular-numeral live SGPA transitions — with **zero gamification** (no XP, streaks, stars, or confetti).

---

## Core Prospero Design Rules Enforced

1. **System 1 first, System 2 on request** — every screen opens with the immediate glance answer; filters, breakdowns, and deep lists stay one tap away.
2. **Clutter budget** — one primary action and at most three secondary pills above the fold per screen.
3. **Hash routing (`createHashRouter`)** — all client routes use `/#/...` because Cloudflare Pages disables SPA path fallbacks; static simulators stay at `/bit-jaipur/dsd/` and `/bit-jaipur/dsa/` with trailing-slash safety.
4. **Honest data** — Classroom & Faculty finders always say `"No scheduled class"` (never `"empty"` or `"free"`), show last-updated & excluded-slot counts, and hide unconsented faculty completely.
5. **Mobile-first 360px & WCAG 2.1 AA** — zero horizontal overflow, full keyboard focus rings, and both light & dark themes verified.
