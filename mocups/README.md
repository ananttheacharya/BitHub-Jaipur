# BitHub Jaipur — Prospero Home Page Mockup (`/mocups`)

Interactive UI mockup and open-endpoint reference for the **BitHub – Prospero Home Page** (BIT Mesra, Jaipur Campus), on branch `prospero` in `ananttheacharya/BitHub-Jaipur`.

Modeled directly on [`home-reference-sketch.jpg`](./home-reference-sketch.jpg) using the exact BitHub Jaipur design tokens, `Advercase` + `Inter` typography, light/dark themes, and Prospero design rules (`docs/prospero/PLAN.md` & `docs/prospero/MODULES.md`). Mockups for other pages (`Classroom`, `Labs`, `Clubs`, `L&F`, `CGPA`, `Subject`, `Module`, `Auth`) will be added in separate iterations.

---

## Files in `/mocups`

| File | Purpose |
|---|---|
| [`index.html`](./index.html) | Self-contained interactive **Home Page** mockup with Light/Dark theme toggle, Signed-out/Signed-in header preview, `Sem 1` / `Sem 2` notebook tabs, 360px Mobile preview toggle, and **Home API & Info** endpoint drawer. |
| [`PAGES.md`](./PAGES.md) | Home page UI specification: header chrome, ring-bound Course Material notebook, elastic-banded LABS journal, clutter budget, required states, and outgoing route stubs. |
| [`ENDPOINTS.md`](./ENDPOINTS.md) | Open endpoints directly called by the Home page plus clearly defined target routes/endpoints wired from each Home button and nav link. |
| [`home-reference-sketch.jpg`](./home-reference-sketch.jpg) | Hand-drawn notebook reference sketch for the Home page. |
| [`fonts/`](./fonts/) | Local copies of `Advercase-Regular.woff2` and `Advercase-Bold.woff2`. |

---

## Design Tokens (Exact Parity with Production `bit-jaipur-src`)

| Token | Light Theme (Beige & Rose) | Dark Theme (Cosmic Night & Wine/Pink) |
|---|---|---|
| `--dash-bg` | Warm cream radial gradient (`#fdf6ee` → `#f8ead5`) | `#120f22` (`radial-gradient(#20151b, #120f22)`) |
| `--dash-panel-bg` | `#fffaf5` | `#20151b` |
| `--dash-sidebar-bg` | `#fcf1e5` | `#1c1219` |
| `--dash-panel-border` | `#edd5be` | `#3c2a35` |
| `--dash-text-color` | `#4A0E0E` (Maroon) | `#fdf5ef` (Warm Ivory) |
| `--dash-text-muted` | `#664031` (WCAG AA Umber) | `#d5a8f2` (WCAG AA Lavender) |
| `--accent` | `#c65575` (`#ffffff` ink) | `#fe69b2` (`#1c0f17` ink, 7.1:1 contrast) |

- **Fonts:** `'Advercase'` (display), `'Inter'` (UI/body), system monospace (course codes & endpoints).
- **Motion:** `150ms` / `250ms` `cubic-bezier(0.22, 1, 0.36, 1)` + pointer-reactive radial sheen; automatically disabled under `prefers-reduced-motion: reduce`.
