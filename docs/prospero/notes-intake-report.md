# Notes Intake & Syllabus Verification Report (2026-12-16)

- **Source archive:** `BITHUB NEW NOTES.zip` (`422` files, `2,184.8 MB` uncompressed, supplied by Meghana Garg).
- **Exact duplicates already in `Study Material/` (SHA-256):** `100` files skipped (existing paths kept untouched).
- **Exact internal duplicates inside archive (SHA-256):** `14` files skipped (e.g. `(1)`/`(2)` copies, `1. MOSFE.pptx`, `ece_1.pdf`, `ece_2.pdf`).
- **Curated skips (near-duplicates, combined syllabus duplicates, student screenshots):** `20` files.
- **New verified PDFs copied into `Study Material/`:** `288` files (`1329.9 MiB` after compression & conversion), plus `6` per-subject syllabus PDFs (`CH24101`, `CS24205`, `EC24203`, `MA24205`, `AI24201`, `MT24131`) and `1` lab write-up (`EC24102`).
- **Manifests generated:** `16` subjects (Sem 1: 5, Sem 2: 5, Sem 3: 6) following `PLAN.md` §6.3 & `MODULES.md` M9. All existing `/study-material/...` URLs remain untouched.

## Syllabus Mismatches Caught & Corrected

1. **Old frontend module titles replaced with official syllabi:** `MA24101` (Module 1 is *Sequences and Series*, Module 2 *Matrices*, Module 3 *Advance Differential Calculus*, Module 4 *Advance Integral Calculus*, Module 5 *Vector Calculus*) and `CH24101` (Module 1 *Coordination Complexes*, Module 2 *Organic Structure & Reactivity*, Module 3 *Kinetics & Catalysis*, Module 4 *Spectroscopic Techniques*, Module 5 *Phase & Chemical Equilibrium*) plus verified titles/topics for all 16 subjects.
2. **`MA24205` (Discrete Mathematics) — sequentially numbered problem sheets re-mapped to syllabus modules:**
   - `Problem_sheet_2.pdf` (Mathematical Induction): `module 2/` → **MOD1**.
   - `Problem_sheet_3.pdf` (Recurrence Relations): `module 3/` → **MOD2**.
   - `Problem_sheet_4.pdf` (Generating Functions): `Module 4/` → **MOD2**.
3. **`AI24201` (Mathematics for AI & ML) — misplaced root and Module 3 files:**
   - `mod 3/SVD (1).pdf` and `mod 3/LDA.pdf` → **MOD4** (*Dimensionality Reduction, Classification & Regression*).
   - `EVALUATING ML MODELS.pdf` and `CROSS VALIDATION TECHNIQUES.pdf` → **MOD5** (*Optimization, Evaluation & Validation*).
   - `mod 1/mod 1(1).pdf` identified as a 26-page problem set → **MOD1 `practice`**.
4. **`EE24101` (Electrical) — legacy misfiled scan:**
   - `EE24101/MOD2/DOC-20240123-WA0013..pdf` covers *Single-Phase AC Circuits* (old Module 2, NEP 2024 Module 3). Kept on disk at `MOD2/` for URL compatibility and indexed in `manifest.json` under **MOD3**.
5. **`MA24103` (Maths 2) — unnamed scanned `New Doc` PDFs titled from page 1:**
   - `2020-04-03` → Complex Variables Pt 1 (pp. 1–13), `2020-04-06` → Pt 2 Connected Regions (pp. 14–19), `2020-04-12` → Pt 3 Cauchy's Theorem (pp. 20–29), `2024-03-20` → Tutorial 4 (SP-2020, `practice`).
6. **`CH24101` (Chemistry) — 5 root handwritten PDFs mapped to MOD1–MOD5** (`Coordination_complex` → M1, `organic_chemistry` → M2, `kinetics_and_catalysis` → M3, `spectroscopy` → M4, `phase_and_chemical_equilibrium` → M5), plus digital syllabus sliced from `BTech_ECE_NEP_CourseStructure_Syllabus_Rev_Sep2025.pdf` pp. 22–24 (existing `CH24101 Syllabus.pdf` had 0 extractable pages).
7. **Multi-module packs linked without duplicating blobs:** `ME101 BME Theory Slides M1 to M5 MO24.pdf`, `Bee Notes Bit Jaipur Whole.pdf`, `ALL modules.pdf`, `DSD 1+2 combined.pdf`, `DSD_Handwritten_Module1-2`, `EE24101 module 1+2 combined.pdf`, `EC24101 M-1 and M-2.pdf`, `Summary of BJT & FET`, etc. stored once and linked via `modules[]` / `coursePacks[]`.
8. **`CE24101` root `EVS.pdf`:** Verified from scan as `CE101` End-Sem Exam (SP/2024) → indexed under **QPA**.
9. **Note on student-authored COA PYQ PDFs:** `CS24205` `PYQ-M-4.pdf` and `PYQ-M-4-1.pdf` carry student names on their cover pages as authors; `IMG-20240927-WA0004.jpg` and `0005.jpg` (phone screenshots with a student's name/roll number) were skipped.

## Office-to-PDF Conversions (`LibreOffice`)

| Source | Pages | PDF Size |
|---|---:|---:|
| `sem 1/ECE/Module 3/1. MOSFET.pptx` | 31 | 1.51 MB |
| `sem 1/ECE/Module 3/1. ppt JFET.pptx` | 37 | 2.27 MB |
| `sem 1/ECE/Module 3/FET notes.docx` | 28 | 0.57 MB |
| `sem 1/ECE/extra pdfs/BJT notes.docx` | 56 | 1.04 MB |
| `sem 1/ECE/extra pdfs/Transistor.ppt` | 19 | 0.87 MB |
| `sem 1/ECE/extra pdfs/diode-resistance, temperature-dependence, diode-capacitance_(1).pptx` | 13 | 0.78 MB |
| `sem 3/COA/extras/COA_EndSem_Model QuestionPaper_Set A.docx` | 2 | 0.06 MB |
| `sem 3/COA/extras/COA_EndSem_Model Solutions_Set A.docx` | 8 | 0.30 MB |
| `sem 3/COA/extras/COA_EndSem_QuestionPaper_SetB.docx` | 2 | 0.06 MB |
| `sem 3/COA/extras/COA_EndSem_Solutions_SetB.docx` | 7 | 0.22 MB |

## Oversized PDFs Compressed (`tools/compress-pdfs.py`, target ≤ 24 MiB)

| Source | Before | After | Profile | Pages |
|---|---:|---:|---|---:|
| `sem 1/ECE/extra pdfs/EC 24101-Basic Electronics MO24-to be shared.pdf` | 28.9 MiB | 19.3 MiB | `/ebook@140dpi/q72` | 378 |
| `sem 1/MATHS/Module 2/class notes.pdf` | 55.3 MiB | 3.1 MiB | `/ebook@140dpi/q72` | 38 |
| `sem 2/MATHS/MODULE 1/Maths module 1 (1).pdf` | 38.4 MiB | 14.8 MiB | `/ebook@140dpi/q72` | 57 |
| `sem 3/COA/books/David A. Patterson & John L. Hennessy- Computer Organization and Design- The HW_SW Inteface.pdf` | 33.9 MiB | 12.1 MiB | `/ebook@140dpi/q72` | 1024 |
| `sem 3/COA/books/Mano M. Morris, Computer System Architecture, Revised 3rd Edition, Pearson..pdf` | 28.8 MiB | 11.3 MiB | `/ebook@140dpi/q72` | 524 |
| `sem 3/DSA/books/Data Structures & Algorithms Through _C.pdf` | 55.5 MiB | 28.7 MiB | `/screen@78dpi/q45` | 581 |
| `sem 3/DSA/books/annotated book.pdf` | 49.2 MiB | 25.8 MiB | `/screen@78dpi/q45` | 489 |
| `sem 3/DSD/DSD 1+2 combined.pdf` | 78.1 MiB | 23.9 MiB | `/screen@78dpi/q45` | 339 |
| `sem 3/DSD/DSD_Handwritten_Module1-2 (1).pdf` | 62.3 MiB | 14.7 MiB | `/ebook@140dpi/q72` | 125 |
| `sem 3/DSD/book/Digital Electronics Moris Mano.pdf` | 54.7 MiB | 36.6 MiB | `/screen@78dpi/q45` | 599 |

> **Note:** Three scanned reference textbooks (`annotated book.pdf` 25.8 MiB, `Data Structures & Algorithms Through _C.pdf` 28.7 MiB, and `Digital Electronics Moris Mano.pdf` 36.6 MiB) remained above Cloudflare Pages' 25 MiB single-asset cap after the lowest readable Ghostscript pass. They are served from the backend/Caddy `/study-material/` route (not static Pages) and are well below GitHub's 100 MiB file limit. Total reduction across the 10 compressed PDFs: `484.9 MiB → 190.3 MiB` (`294.6 MiB` saved, all page counts verified).

## Curated Skips

| Source | Reason |
|---|---|
| `sem 1/1st year syllabus of BTech as per NEP2020 recommendations to be implemented from MO2024.pdf` | Combined 54p scanned syllabus; individual digital per-subject syllabi used instead |
| `sem 1/EC electronics Lab/EC lab first sem file work writeup notes.pdf` | Copied to EC24102 lab folder |
| `sem 1/ECE/extra pdfs/Copy of EC24101-BASIC ELECTRONICS.doc` | Duplicate .doc syllabus copy; EC24101 Syllabus.pdf already present |
| `sem 1/ECE/extra pdfs/EC 101-Basics of Electronics & Communication Engineering(1).pdf` | Legacy EC101 syllabus sheet; EC24101 Syllabus.pdf already present |
| `sem 1/ECE/extra pdfs/IMG-20240927-WA0004.jpg` | Skipped phone screenshot containing student name/roll number |
| `sem 1/ECE/extra pdfs/IMG-20240927-WA0005.jpg` | Skipped phone screenshot containing student name/roll number |
| `sem 1/ECE/extra pdfs/Tutorials-EC 101-Basics of Electronics & Communication Engineering(1).docx` | Duplicate .docx of Tutorials-EC 101-...pdf |
| `sem 1/MECHANICAL/Complete Course Material.pdf` | Near-duplicate of existing ME24101 Complete Course Material.pdf (5.33 MB vs 5.36 MB) |
| `sem 1/MECHANICAL/Module 5/ME24101 BME Module 5[1].pdf` | Variant of existing ME24101 BME Module 5.pdf (indexed below as additional revision only if needed; skipping duplicate) |
| `sem 2/ELECTRICAL/books/full book.pdf` | Near-duplicate of existing B.L. Theraja Vol I in Study Material/EE24101/ |
| `sem 2/PROGRAMMING/books/Let Us C Yashavant Kanetkar.pdf` | Near-duplicate of existing Let us c - Yashwant Kanetkar.pdf in Study Material/CS24101/ |
| `sem 2/SYLLABUS.pdf` | Combined 5p Sem 2 syllabus; individual per-subject syllabi already present |
| `sem 2/biology /module 4/Module IV 04- Cell Signaling.pdf` | Legacy M4-labeled Cell Signaling deck; Cell Communication & Signaling already covered in MOD3 (M3-3, M3-4) |
| `sem 3/Maths for AI-ML/CROSS VALIDATION TECHNIQUES(1).pdf` | Near-duplicate (identical 5p / 599,440 B) of CROSS VALIDATION TECHNIQUES.pdf |
| `sem 3/Maths for AI-ML/NORMS and DISTANCE MEASURES.pdf` | Near-duplicate (15p) of mod 3/NORMS and DISTANCE MEASURES.pdf |
| `sem 3/Maths for AI-ML/SVD (1).pdf` | Near-duplicate (15p) of mod 3/SVD (1).pdf |
| `sem 3/Maths for AI-ML/books/Linear Algebra with ML and DS.pdf` | 31p excerpt of Crista Arangala (310p full book included) |
| `sem 3/Maths for AI-ML/relation and function.pdf` | Near-duplicate (34p) of mod 1/relation and function.pdf |
| `sem 3/SYLLABUS.pdf` | Combined 8p scanned Sem 3 syllabus; individual digital NEP 2026 syllabi sliced instead |
| `sem 3/UHV/UHV-II_Syllabus_MT131.pdf` | Copied as MT24131 subject syllabus |
