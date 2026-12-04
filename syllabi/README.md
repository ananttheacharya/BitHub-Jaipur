# BIT Mesra, Jaipur Off-Campus — Official Syllabi & Grading Regulations

Verified, up-to-date official **Course Structures**, **Full Syllabi**, and **Academic / Examination Ordinances** for every undergraduate and postgraduate programme offered at **BIT Mesra, Jaipur Off-Campus**, fetched directly from `https://bitmesra.ac.in` on **2026-12-04** and cross-checked against BIT Jaipur's live cohort timetable (`master_timetable.csv`, 36 cohorts) and all campus department portals.

> **Why this folder exists:** Ground-truth official reference for **Prospero M5 (SGPA/CGPA Calculator & Target Predictor)** and **M7/M8/M9 (Course Catalogue, Subject Codes, Notes & Labs)**. Never guess credits, grade bands, or evaluation weights—always cite the PDFs in this directory.

---

## Directory Layout

```text
syllabi/
├── README.md                          # Programme matrix, credit summary & verified CGPA rules
├── SOURCES.md                         # Exact bitmesra.ac.in URLs, SHA-256 hashes & known gaps
├── regulations/                       # 2026 UG/PG Ordinance, 2021 Ordinance, Exam Regs, CGPA->% Circular
├── btech/
│   ├── cse/                           # B.Tech CSE (NEP MO2026 + CBCS 2021-22 Senior)
│   ├── aiml/                          # B.Tech CSE (AI & ML) (NEP MO2026)
│   ├── ai/                            # B.Tech AI (BIT Jaipur 2023 CBCS Senior Cohort)
│   ├── ece/                           # B.Tech ECE (NEP Rev Sep 2025 + Signed Jan 2025 + CBCS 2021 Senior)
│   └── eee/                           # B.Tech EEE (NEP Rev Dec 2025 + Signed 2024 + CBCS 2021 Senior)
├── bca/                               # BCA NEP 2025-26 (AI&ML, Data Science, HPC) + NEP 2023-24 Senior
├── bba/                               # BBA NEP 2025-26 BOS Approved (6 Elective Groups) + NEP 2023-24 Full Syllabus
├── bsc/
│   ├── ai-ds/                         # B.Sc. (AI & Data Science) NEP 2025-26 (Structure + Full Syllabus)
│   ├── business-analytics/            # B.Sc. (Business Analytics) NEP 2025-26 (Structure + Full Syllabus)
│   ├── visual-communication/          # B.Sc. (Visual Communication) NEP 2025-26 Signed Final Structure
│   └── animation-multimedia/          # B.Sc. (Hons.) Animation & Multimedia NEP 2023-24 + CBCS 2022 Senior
├── mca/                               # MCA 2-Year NEP 2026 (Structure + Full Syllabus) + CBCS 2-Year Senior
└── msc/
    ├── ai-ds/                         # M.Sc. (AI & Data Science) NEP 2025-26 BIT Jaipur Structure
    ├── animation-design/              # M.Sc. Animation Design / Master of Animation Design (BIT Jaipur)
    └── bioinformatics/                # M.Sc. Bioinformatics & Computational Biology (BIT Jaipur 2023 Full Syllabus)
```

> **Note on MBA:** MBA is **not** offered at BIT Mesra Jaipur Off-Campus (confirmed via `bitmesra.ac.in/bitjaipur` and live Jaipur timetables).
> **Note on B.Tech 1st Year Common:** Common 1st-year courses (`MA24101`, `CH24101`, `EC24101`, `ME24101`, `CE24101`, `CH24102`, `EC24102`, `ME24102`, `PE24102`, `MA24103`, `PH24101`, `BE24101`, `CS24101`, `EE24101`, `PH24102`, `CS24102`, `EE24102`, `HS24131`, `MC24101–110`; **Sem 1 = 22 cr, Sem 2 = 22.5 cr, Year 1 = 44.5 cr**) are included in full inside every B.Tech NEP Curriculum Book (`cse/`, `aiml/`, `ece/`, `eee/`).

---

## Programme & Specialisation Matrix (BIT Jaipur)

| Programme | Specialisation / Track | Latest Scheme (Active Junior/Mid Cohorts) | Active Senior Cohort Scheme | Verified Course Code Prefixes | Verified Total Credits (Semester Breakdown) | Files Included |
|---|---|---|---|---|---|---|
| **B.Tech** | Computer Science & Engineering (CSE) | NEP-2020 w.e.f. MO 2024 (rev. MO 2026) | CBCS 2021-22 Revised (Sem 7 / 2023 batch) | `CS24xxx` / `CSxxx` | **168** (`22 + 22.5 + 24 + 25.5 + 26 + 21.5 + 17.5 + 9`) | `btech/cse/` (2 PDFs: Structure + Full Syllabus for both) |
| **B.Tech** | CSE — Artificial Intelligence & Machine Learning (AI & ML) | NEP-2020 w.e.f. MO 2024 (rev. MO 2026) | See B.Tech AI (2023 batch) | `AI24xxx`, `CS24xxx` | **168** (`22 + 22.5 + 24 + 25.5 + 26 + 21.5 + 17.5 + 9`) | `btech/aiml/` (1 PDF: Complete Structure + Full Syllabus) |
| **B.Tech** | Artificial Intelligence (BIT Jaipur 2023 Intake) | Superseded by B.Tech AI & ML NEP 2024+ | CBCS 2023 (Sem 7 / 2023 batch) | `AI2xx`, `AI3xx`, `AI4xx` | **169** (`24 + 25 + 24 + 24 + 24 + 21.5 + 16.5 + 10`) | `btech/ai/` (2 PDFs: Jaipur 2023 Structure + CBCS AI&ML Syllabus) |
| **B.Tech** | Electronics & Communication Engineering (ECE) | NEP-2020 (Signed Jan 2025; Full Book rev. 22 Sep 2025) | CBCS 2021 Batch Onwards (Sem 7 / 2023 batch) | `EC24xxx` / `EC4xx` | **168** (`22 + 22.5 + 23 + 21 + 24 + 23.5 + 24 + 8`) | `btech/ece/` (3 PDFs: Full NEP Book, Signed Structure, Full CBCS Book) |
| **B.Tech** | Electrical & Electronics Engineering (EEE) | NEP-2020 (Full Book rev. 10 Dec 2025) | CBCS 2021-22 (Sem 7 / 2023 batch) | `EE24xxx` / `EE3xx–EE5xx` | **168** (`22 + 22.5 + 23 + 24.5 + 24 + 22.5 + 22.5 + 7`) | `btech/eee/` (3 PDFs: Full NEP Dec 2025 Book, Signed Structure, CBCS Structure) |
| **BCA** | General + Sem 7–8 Specialisations: **AI & ML**, **Data Science**, **High Performance Computing (HPC)** | NEP-2020 w.e.f. MO 2025-26 | NEP-2020 w.e.f. 2023-24 (Sem 5) | `CA25xxx` / `CN1xx–CN4xx` | **121** (3-yr: `41 + 40 + 40`) / **161** (4-yr Hons) | `bca/` (3 PDFs: 2025-26 Structure + Full Syllabus; 2023-24 Final Book) |
| **BBA** | 6 Elective Specialisation Groups: **Finance**, **HRM**, **IT**, **Marketing**, **Business Analytics**, **Digital Marketing** | NEP-2020 Revised w.e.f. 2025-26 (BOS Approved) | NEP-2020 w.e.f. 2023-24 (Sem 5) | `MN25xxx`, `CA25xxx` / `MN1xx–MN4xx` | **121** (3-yr) / **161** (4-yr Hons) | `bba/` (3 PDFs: 2025-26 Structure, 2025-26 Revised Sem I Papers, 2023-24 Full 547p Syllabus) |
| **B.Sc.** | Artificial Intelligence & Data Science (AI & DS) | NEP-2020 w.e.f. 2025-26 (BIT Jaipur) | — | `SC25xxx`, `CA25xxx`, `MN25xxx` | **121** (3-yr: `40.5 + 40 + 40.5`) / **161** (4-yr Hons: `+40`) | `bsc/ai-ds/` (2 PDFs: Jaipur 8-Sem Structure + 222p Full Syllabus) |
| **B.Sc.** | Business Analytics | NEP-2020 w.e.f. 2025-26 (BIT Jaipur Mgmt Dept) | — | `BA25xxx`, `MN25xxx` | **123** (3-yr) / **163** (4-yr Hons) | `bsc/business-analytics/` (2 PDFs: Jaipur Structure + 99p Full Syllabus) |
| **B.Sc.** | Visual Communication | NEP-2020 w.e.f. 2025-26 Signed Final (BIT Jaipur) | — | `VC25xxx`, `AN25xxx`, `MN25xxx` | **124** (3-yr) / **164** (4-yr Hons; Sem 1–4 = `21` each, Sem 5 = `20`) | `bsc/visual-communication/` (1 PDF: Signed Final Structure; see `SOURCES.md` note) |
| **B.Sc.** | Animation & Multimedia (Hons.) | NEP-2020 Hons. w.e.f. 2023-24 (BIT Jaipur) | CBCS 2022 (Sem 5 active cohort) | `AN1xx–AN4xx` / `AM1xx–AM3xx` | **170** (4-yr NEP Hons: `22 + 21 + 22 + 23 + 21 + 21 + 20 + 20`) | `bsc/animation-multimedia/` (2 PDFs: NEP Hons Structure + CBCS 2022 Structure) |
| **MCA** | Master of Computer Applications (2-Year) | NEP-2020 Proposed from MO 2026 | CBCS 2-Year (Sem 3 active cohort) | `CA265xx–CA266xx` / `CA4xx–CA5xx` | **86** NEP (`20 + 22 + 24 + 20`; Yr 1 exit PG Dip = `46`) / **90** CBCS | `mca/` (4 PDFs: NEP 2026 Structure + 312p Full Syllabus; CBCS Structure + Syllabus) |
| **M.Sc.** | Artificial Intelligence & Data Science (AI & DS) | NEP-2020 w.e.f. 2025-26 (BIT Jaipur) | — | `SC2545x–SC255xx` | **82.5** (`21 + 21 + 20.5 + 20`) | `msc/ai-ds/` (1 PDF: BIT Jaipur Structure; see `SOURCES.md` note) |
| **M.Sc.** | Animation Design (Master of Animation Design) | CBCS 2022-23 (BIT Jaipur active Sem 1 & 3) | — | `AM4xx–AM5xx` | **80** minimum credits | `msc/animation-design/` (1 PDF: BIT Jaipur Structure) |
| **M.Sc.** | Bioinformatics & Computational Biology | BIT Jaipur 2-Year (2023) | — | `BI1xx–BI4xx` | **83** (`22.5 + 27 + 25.5 + 8`; Yr 1 exit PG Dip = `49.5`) | `msc/bioinformatics/` (1 PDF: BIT Jaipur 143p Full Syllabus) |

---

## Verified Official BIT Mesra Grading, Assessment & CGPA Rules (For M5 Calculator)

Every rule below is extracted directly from the official PDFs in `syllabi/regulations/` (verified visually from the signed scans):

### 1. Credit Formula (`BIT_UG_PG_Ordinance_2026.pdf`, Clause 2, Doc p. 1 / PDF p. 3)
- `Credit = L + T + 0.5 * P` (1 credit = 30 learning hours per semester).
- Normal semester load is ~20 credits.

### 2. Grading System (`BIT_UG_PG_Ordinance_2026.pdf`, Clause 4, Doc pp. 3–6 / PDF pp. 5–8)

#### Undergraduate (UG) Programmes — B.Tech, BCA, BBA, B.Sc.
- **Relative Grading** applies to all UG batches admitted from **A.Y. 2023–24 (MO 2023 onwards)** whenever class strength is **≥ 20** (DMC determines cut-offs based on batch distribution).
- **Absolute Grading** applies when class strength is **< 20**, when excessive bunching occurs per DMC, or for pre-MO 2023 batches.

| Letter Grade | Grade Point | Remarks | Absolute Marks Band (`Ordinance 2021`, Clause 4.1, PDF p. 3 — used when strength < 20 / pre-2023) |
|---|---:|---|---|
| **A+** | **10** | Superlative | 90 and above |
| **A** | **9** | Outstanding | 80 to 89 |
| **B** | **8** | Excellent | 70 to 79 |
| **C** | **7** | Very Good | 60 to 69 |
| **D** | **6** | Good | 50 to 59 |
| **E** | **5** | Pass *(min UG pass grade)* | 40 to 49 |
| **F** | **0** | Fail | Less than 40 |
| **Ab** | **0** | Absent / Fail | Absent |
| **F\*** | **0** | Fail & Repeat | Shortage of attendance (< 75%) |

#### Postgraduate (PG) Programmes — MCA, M.Sc.
- **Absolute Grading** (`BIT_UG_PG_Ordinance_2026.pdf`, Clause 4, Doc p. 6 / PDF p. 8):

| Marks (out of 100) | Letter Grade | Grade Point | Remarks |
|---|---|---:|---|
| 90 and above | **A+** | **10** | Superlative |
| 80 to 89 | **A** | **9** | Outstanding |
| 70 to 79 | **B** | **8** | Excellent |
| 60 to 69 | **C** | **7** | Very Good |
| 50 to 59 | **D** | **6** | Good *(min PG pass grade — no `E` grade in PG)* |
| Less than 50 | **F** | **0** | Fail |
| Absent | **Ab** | **0** | Absent / Fail |
| Shortage of attendance | **F\*** | **0** | Fail & Repeat |

### 3. Assessment Weightage (`BIT_UG_PG_Ordinance_2026.pdf` Clause 10 + `BIT_Examination_Regulations_CBCS_2021.pdf`, Doc pp. 1–4 / PDF pp. 3–6)
- **UG Theory (100 marks):**
  - **Semester End Examination (SEE):** **50%** *(5 questions, 1 per module, no choice; appearance mandatory)*
  - **Continuous Internal Assessment (CIA):** **50%** = Mid-Semester Exam **25%** *(5 × 5 marks)* + Two Quizzes **20%** *(2 × 10%)* + Teacher's Assessment **5%**
- **UG & PG Laboratory (100 marks):**
  - **CIA:** **60%** = Day-to-day performance & Lab files **30%** + Quiz(es) **10%** + Viva **20%**
  - **SEE:** **40%** = Examination Experiment Performance **30%** + Quiz **10%**
- **PG Theory (100 marks):**
  - **SEE:** **50%**
  - **CIA:** **50%** = Three Quizzes **30%** *(3 × 10%)* + Assignment(s) **10%** + Seminar before Committee **10%**
- **UG & PG Project (100 marks):** External Examiner **50%** + Project Guide **25%** + DPEC **25%**.

### 4. Degree Award, Class, CGPA-to-Percentage & Backlogs
- **CGPA to Percentage (`BIT_CGPA_to_Percentage_Conversion_Formula.pdf`, Circular No. 60/2018-19, dated 16 May 2019):**
  $$\text{Mark in Percentage} = 10 \times \text{CGPA}$$
- **Degree & Class Requirements (`BIT_UG_PG_Ordinance_2026.pdf`, Clause 15, Doc p. 16 / PDF p. 18):**
  - **UG:** Grade **E** or higher in all registered courses; minimum **CGPA 5.00** to graduate.
    - **First Class with Distinction:** Final CGPA **≥ 7.5** and all courses cleared in **one attempt**.
    - **First Class:** CGPA **≥ 6.00**.
    - **Second Class:** CGPA **5.00 – 5.99**.
  - **PG:** Grade **D** or higher in all registered courses; minimum **CGPA 6.00** to graduate; **First Class** awarded at CGPA **≥ 6.00**.
- **Minor / In-Depth Specialisation (B.Tech, Clause 3, Doc p. 2 / PDF p. 4):** 18–20 additional credits from 5th semester onwards; requires minimum **CGPA 7.5** at end of 4th semester with all courses cleared in first attempt.
- **Make-up & Summer Short Semester (`Ordinance 2026` Clause 6 + `Exam Regs 2021` Sec. IV):**
  - Make-up exam is only for theory **`F`** grades (not `F*` or labs), max **16 credits** in 2026 Ordinance, and caps the awarded grade at **`C`** (GP = 7).
  - Summer Short Semester allows up to **15 credits** (2026 Ordinance; was 12 credits in 2021).
  - Minimum mandatory attendance is **75%** (relaxable to 65% for official institute events / serious medical cases; 40% theory for approved Start-Ups per 2026 Ordinance Clause 14).
