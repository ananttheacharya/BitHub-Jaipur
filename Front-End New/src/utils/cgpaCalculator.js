/**
 * Official BIT Mesra (Jaipur Off-Campus) SGPA / CGPA Calculation Engine
 *
 * Ground-truth Ordinance & Examination Regulation Citations (`syllabi/regulations/`):
 *   1. BIT_UG_PG_Ordinance_2026.pdf (123rd Academic Council, 23 Sep 2026, w.e.f. AY 2026-27):
 *      - Clause 2 (p. 1): Credit = L + T + 0.5P
 *      - Clause 4 (pp. 3-6):
 *          • UG (MO 2023+): Relative grading (strength >= 20), Absolute (< 20).
 *            Grades: A+(10), A(9), B(8), C(7), D(6), E(5, min pass), F/Ab/F*(0).
 *          • PG: Absolute grading: 90+=A+(10), 80-89=A(9), 70-79=B(8), 60-69=C(7),
 *            50-59=D(6, min pass — no E grade), <50=F(0), Ab/F*(0).
 *      - Clause 10 (p. 11): CIA 50% + Semester End Examination 50% (appearance mandatory).
 *      - Clause 15 (p. 16): UG min CGPA 5.00 (Distinction >= 7.50 single attempt, First >= 6.00,
 *        Second 5.00-5.99); PG min CGPA 6.00 (First Class >= 6.00).
 *   2. BIT_UG_PG_Ordinance_2021.pdf (Clause 4.1, p. 1):
 *      - UG Absolute Marks Bands: 90+=A+, 80-89=A, 70-79=B, 60-69=C, 50-59=D, 40-49=E, <40=F.
 *   3. BIT_Examination_Regulations_CBCS_2021.pdf (Sec. I & II, pp. 1-4):
 *      - UG Theory (100): Mid-Sem 25 + Quiz 1 (10) + Quiz 2 (10) + IA/TA 5 + End-Sem 50.
 *      - UG & PG Lab (100): Day-to-Day/File 30 + CIA Quiz 10 + Viva 20 + End Perf 30 + End Quiz 10.
 *      - PG Theory (100): Quiz 1 (10) + Quiz 2 (10) + Quiz 3 (10) + Assignment 10 + Seminar 10 + End-Sem 50.
 *      - Project / Dissertation (100): Guide 25 + DPEC 25 + External 50.
 *      - Summer / Industrial Training (100): Report/Progressive 50 + End-Sem Viva 50.
 *   4. BIT_CGPA_to_Percentage_Conversion_Formula.pdf (Circular 60/2018-19, 16 May 2019):
 *      - Mark in percentage = 10 * CGPA.
 */

export const GRADING_SYSTEM_META = {
  institution: 'Birla Institute of Technology (BIT), Mesra — Jaipur Campus',
  cgpaToPercentageMultiplier: 10,
  ordinanceRef: 'BIT UG & PG Ordinance 2026 (Clause 4, 10, 15) & Exam Regulations CBCS 2021',
};

/** Official UG & PG grading scales (marks bands + grade points). */
export const GRADING_SCALES = {
  UG: {
    label: 'UG 10-Point Scale (Relative ≥ 20 / Absolute < 20)',
    passGrade: 'E',
    minPassMarks: 40,
    minGraduationCgpa: 5.0,
    bands: [
      { min: 90, max: 100, grade: 'A+', gradePoint: 10, remark: 'Superlative' },
      { min: 80, max: 89, grade: 'A', gradePoint: 9, remark: 'Outstanding' },
      { min: 70, max: 79, grade: 'B', gradePoint: 8, remark: 'Excellent' },
      { min: 60, max: 69, grade: 'C', gradePoint: 7, remark: 'Very Good' },
      { min: 50, max: 59, grade: 'D', gradePoint: 6, remark: 'Good' },
      { min: 40, max: 49, grade: 'E', gradePoint: 5, remark: 'Pass' },
      { min: 0, max: 39, grade: 'F', gradePoint: 0, remark: 'Fail' },
    ],
    letterOptions: [
      { grade: 'A+', gradePoint: 10, remark: 'Superlative' },
      { grade: 'A', gradePoint: 9, remark: 'Outstanding' },
      { grade: 'B', gradePoint: 8, remark: 'Excellent' },
      { grade: 'C', gradePoint: 7, remark: 'Very Good' },
      { grade: 'D', gradePoint: 6, remark: 'Good' },
      { grade: 'E', gradePoint: 5, remark: 'Pass' },
      { grade: 'F', gradePoint: 0, remark: 'Fail' },
      { grade: 'Ab', gradePoint: 0, remark: 'Absent / Fail' },
      { grade: 'F*', gradePoint: 0, remark: 'Shortage of Attendance' },
    ],
  },
  PG: {
    label: 'PG 10-Point Absolute Scale (Ordinance 2026, Clause 4)',
    passGrade: 'D',
    minPassMarks: 50,
    minGraduationCgpa: 6.0,
    bands: [
      { min: 90, max: 100, grade: 'A+', gradePoint: 10, remark: 'Superlative' },
      { min: 80, max: 89, grade: 'A', gradePoint: 9, remark: 'Outstanding' },
      { min: 70, max: 79, grade: 'B', gradePoint: 8, remark: 'Excellent' },
      { min: 60, max: 69, grade: 'C', gradePoint: 7, remark: 'Very Good' },
      { min: 50, max: 59, grade: 'D', gradePoint: 6, remark: 'Good (Min Pass)' },
      { min: 0, max: 49, grade: 'F', gradePoint: 0, remark: 'Fail' },
    ],
    letterOptions: [
      { grade: 'A+', gradePoint: 10, remark: 'Superlative' },
      { grade: 'A', gradePoint: 9, remark: 'Outstanding' },
      { grade: 'B', gradePoint: 8, remark: 'Excellent' },
      { grade: 'C', gradePoint: 7, remark: 'Very Good' },
      { grade: 'D', gradePoint: 6, remark: 'Good (Min Pass)' },
      { grade: 'F', gradePoint: 0, remark: 'Fail' },
      { grade: 'Ab', gradePoint: 0, remark: 'Absent / Fail' },
      { grade: 'F*', gradePoint: 0, remark: 'Shortage of Attendance' },
    ],
  },
};

/** Legacy alias for backward compatibility. */
export const BIT_MESRA_GRADING_SCALE = GRADING_SCALES.UG.bands;

/**
 * Official BIT Mesra Marks Distribution Profiles per Course Type.
 * Every profile sums strictly to 100 marks (except `audit`, which is 0-credit).
 */
export const ASSESSMENT_PROFILES = {
  ug_theory: {
    id: 'ug_theory',
    label: 'UG Theory',
    shortBadge: 'Theory',
    ciaMax: 50,
    seeMax: 50,
    totalMax: 100,
    ruleSummary: 'CIA 50 (Mid-Sem 25 + Quiz 1 10 + Quiz 2 10 + IA/TA 5) + End-Sem 50',
    components: [
      { key: 'mid', label: 'Mid-Sem', shortLabel: 'Mid', max: 25, group: 'cia' },
      { key: 'q1', label: 'Quiz 1', shortLabel: 'Q1', max: 10, group: 'cia' },
      { key: 'q2', label: 'Quiz 2', shortLabel: 'Q2', max: 10, group: 'cia' },
      { key: 'ia', label: 'IA / TA', shortLabel: 'IA', max: 5, group: 'cia' },
      { key: 'end', label: 'End-Sem', shortLabel: 'End', max: 50, group: 'see' },
    ],
  },
  ug_lab: {
    id: 'ug_lab',
    label: 'Lab / Practical',
    shortBadge: 'Lab',
    ciaMax: 60,
    seeMax: 40,
    totalMax: 100,
    ruleSummary: 'CIA 60 (Day-to-Day/File 30 + Quiz 10 + Viva 20) + End-Sem 40 (Perf 30 + Quiz 10)',
    components: [
      { key: 'file', label: 'Lab File & Perf.', shortLabel: 'File', max: 30, group: 'cia' },
      { key: 'q1', label: 'CIA Quiz', shortLabel: 'Quiz', max: 10, group: 'cia' },
      { key: 'viva', label: 'Viva', shortLabel: 'Viva', max: 20, group: 'cia' },
      { key: 'endPerf', label: 'End-Sem Perf.', shortLabel: 'End', max: 30, group: 'see' },
      { key: 'endQuiz', label: 'End-Sem Quiz', shortLabel: 'E.Q', max: 10, group: 'see' },
    ],
  },
  pg_theory: {
    id: 'pg_theory',
    label: 'PG Theory',
    shortBadge: 'PG Theory',
    ciaMax: 50,
    seeMax: 50,
    totalMax: 100,
    ruleSummary: 'CIA 50 (3 Quizzes 30 + Assignment 10 + Seminar 10) + End-Sem 50',
    components: [
      { key: 'q1', label: 'Quiz 1', shortLabel: 'Q1', max: 10, group: 'cia' },
      { key: 'q2', label: 'Quiz 2', shortLabel: 'Q2', max: 10, group: 'cia' },
      { key: 'q3', label: 'Quiz 3', shortLabel: 'Q3', max: 10, group: 'cia' },
      { key: 'asgn', label: 'Assignment', shortLabel: 'Asgn', max: 10, group: 'cia' },
      { key: 'sem', label: 'Seminar', shortLabel: 'Sem', max: 10, group: 'cia' },
      { key: 'end', label: 'End-Sem', shortLabel: 'End', max: 50, group: 'see' },
    ],
  },
  pg_lab: {
    id: 'pg_lab',
    label: 'PG Lab / Skill',
    shortBadge: 'PG Lab',
    ciaMax: 60,
    seeMax: 40,
    totalMax: 100,
    ruleSummary: 'CIA 60 (Day-to-Day/File 30 + Quiz 10 + Viva 20) + End-Sem 40 (Perf 30 + Quiz 10)',
    components: [
      { key: 'file', label: 'Lab File & Perf.', shortLabel: 'File', max: 30, group: 'cia' },
      { key: 'q1', label: 'CIA Quiz', shortLabel: 'Quiz', max: 10, group: 'cia' },
      { key: 'viva', label: 'Viva', shortLabel: 'Viva', max: 20, group: 'cia' },
      { key: 'endPerf', label: 'End-Sem Perf.', shortLabel: 'End', max: 30, group: 'see' },
      { key: 'endQuiz', label: 'End-Sem Quiz', shortLabel: 'E.Q', max: 10, group: 'see' },
    ],
  },
  project: {
    id: 'project',
    label: 'Project / Dissertation',
    shortBadge: 'Project',
    ciaMax: 50,
    seeMax: 50,
    totalMax: 100,
    ruleSummary: 'Project Guide 25 + DPEC Committee 25 + External Examiner 50',
    components: [
      { key: 'guide', label: 'Project Guide', shortLabel: 'Guide', max: 25, group: 'cia' },
      { key: 'dpec', label: 'DPEC / Panel', shortLabel: 'DPEC', max: 25, group: 'cia' },
      { key: 'ext', label: 'External Exam', shortLabel: 'Ext', max: 50, group: 'see' },
    ],
  },
  training: {
    id: 'training',
    label: 'Training / Viva',
    shortBadge: 'Training',
    ciaMax: 50,
    seeMax: 50,
    totalMax: 100,
    ruleSummary: 'Progressive / Report 50 + End-Sem Viva-Voce 50',
    components: [
      { key: 'report', label: 'Report / Prog.', shortLabel: 'Report', max: 50, group: 'cia' },
      { key: 'viva', label: 'End-Sem Viva', shortLabel: 'Viva', max: 50, group: 'see' },
    ],
  },
  audit: {
    id: 'audit',
    label: 'Non-Credit Audit',
    shortBadge: 'Audit · 0 cr',
    ciaMax: 0,
    seeMax: 0,
    totalMax: 0,
    ruleSummary: 'Mandatory non-credit course (0 credits — excluded from SGPA / CGPA)',
    components: [],
  },
};

export function getAssessmentProfile(assessmentType = 'ug_theory', level = 'UG') {
  if (ASSESSMENT_PROFILES[assessmentType]) {
    return ASSESSMENT_PROFILES[assessmentType];
  }
  return level === 'PG' ? ASSESSMENT_PROFILES.pg_theory : ASSESSMENT_PROFILES.ug_theory;
}

export function getGradingScale(level = 'UG') {
  return level === 'PG' ? GRADING_SCALES.PG : GRADING_SCALES.UG;
}

/** Validates a numeric input against `[0, max]`. Empty is valid & unentered. */
export function validateScore(rawValue, max = 100) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, isEmpty: true, value: null, error: null };
  }
  const trimmed = String(rawValue).trim();
  if (trimmed === '') {
    return { valid: true, isEmpty: true, value: null, error: null };
  }
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric)) {
    return { valid: false, isEmpty: false, value: null, error: `0–${max}` };
  }
  if (numeric < 0 || numeric > max) {
    return { valid: false, isEmpty: false, value: null, error: `0–${max}` };
  }
  return { valid: true, isEmpty: false, value: numeric, error: null };
}

/** Backward-compatible 0-100 marks validator. */
export function validateMarks(rawValue) {
  const res = validateScore(rawValue, 100);
  return {
    valid: res.valid,
    isEmpty: res.isEmpty,
    marks: res.value,
    error: res.valid ? null : 'Marks must be between 0 and 100',
  };
}

/** Converts marks (0–100) to official BIT Mesra letter grade & GP for UG or PG. */
export function getGradeFromMarks(marks, level = 'UG') {
  if (marks === null || marks === undefined || !Number.isFinite(marks)) {
    return null;
  }
  const scale = getGradingScale(level);
  for (const rule of scale.bands) {
    if (marks >= rule.min) {
      return {
        grade: rule.grade,
        gradePoint: rule.gradePoint,
        remark: rule.remark,
      };
    }
  }
  return { grade: 'F', gradePoint: 0, remark: 'Fail' };
}

/** Converts direct letter grade (for Relative Grading / ERP grade cards) to grade info. */
export function getGradeFromLetter(letter, level = 'UG') {
  if (!letter) return null;
  const scale = getGradingScale(level);
  const found = scale.letterOptions.find((opt) => opt.grade === letter);
  if (!found) return null;
  return {
    grade: found.grade,
    gradePoint: found.gradePoint,
    remark: found.remark,
  };
}

/**
 * Normalizes a subject entry stored in state/localStorage.
 * Supports legacy plain strings/numbers (`"85"`) seamlessly by treating them as `total`.
 */
export function normalizeSubjectEntry(rawEntry) {
  if (rawEntry === null || rawEntry === undefined || rawEntry === '') {
    return { components: {}, total: '', grade: '' };
  }
  if (typeof rawEntry === 'string' || typeof rawEntry === 'number') {
    return { components: {}, total: String(rawEntry), grade: '' };
  }
  return {
    components: rawEntry.components && typeof rawEntry.components === 'object' ? rawEntry.components : {},
    total: rawEntry.total !== undefined && rawEntry.total !== null ? String(rawEntry.total) : '',
    grade: rawEntry.grade ? String(rawEntry.grade) : '',
  };
}

/**
 * Computes End-Sem marks needed for key target grades when CIA is partially/fully entered
 * and End-Sem (SEE) has not yet been entered.
 */
function computeNeededEndSemHints(ciaEarned, seeMax, level) {
  if (seeMax <= 0) return [];
  const targets =
    level === 'PG'
      ? [
          { grade: 'D', min: 50 },
          { grade: 'B', min: 70 },
          { grade: 'A', min: 80 },
          { grade: 'A+', min: 90 },
        ]
      : [
          { grade: 'E', min: 40 },
          { grade: 'B', min: 70 },
          { grade: 'A', min: 80 },
          { grade: 'A+', min: 90 },
        ];

  return targets.map((t) => {
    const needed = Math.max(0, Math.ceil((t.min - ciaEarned) * 10) / 10);
    return {
      grade: t.grade,
      minTotal: t.min,
      needed,
      possible: needed <= seeMax,
    };
  });
}

/**
 * Evaluates a single subject row under the chosen input mode (`'components' | 'total' | 'grade'`).
 */
export function evaluateSubjectRow(subject, rawEntry, inputMode = 'components', level = 'UG') {
  const credits = Number(subject.credits) || 0;
  const profile = getAssessmentProfile(subject.assessmentType, level);
  const entry = normalizeSubjectEntry(rawEntry);

  if (credits === 0 || profile.id === 'audit') {
    return {
      ...subject,
      profile,
      entry,
      isAudit: true,
      hasError: false,
      componentErrors: {},
      ciaEarned: null,
      seeEarned: null,
      totalMarks: null,
      gradeInfo: null,
      creditPoints: null,
      isIncluded: false,
      status: 'audit',
      neededEndSem: [],
    };
  }

  // MODE 1: DIRECT LETTER GRADE (Official Relative Grading / ERP Grade Card)
  if (inputMode === 'grade') {
    const gradeInfo = getGradeFromLetter(entry.grade, level);
    if (!gradeInfo) {
      return {
        ...subject,
        profile,
        entry,
        isAudit: false,
        hasError: false,
        componentErrors: {},
        ciaEarned: null,
        seeEarned: null,
        totalMarks: null,
        gradeInfo: null,
        creditPoints: null,
        isIncluded: false,
        status: 'empty',
        neededEndSem: [],
      };
    }
    return {
      ...subject,
      profile,
      entry,
      isAudit: false,
      hasError: false,
      componentErrors: {},
      ciaEarned: null,
      seeEarned: null,
      totalMarks: null,
      gradeInfo,
      creditPoints: credits * gradeInfo.gradePoint,
      isIncluded: true,
      status: 'complete',
      neededEndSem: [],
    };
  }

  // MODE 2: QUICK TOTAL (/100)
  if (inputMode === 'total') {
    const v = validateMarks(entry.total);
    if (!v.valid) {
      return {
        ...subject,
        profile,
        entry,
        isAudit: false,
        hasError: true,
        totalError: v.error,
        componentErrors: {},
        ciaEarned: null,
        seeEarned: null,
        totalMarks: null,
        gradeInfo: null,
        creditPoints: null,
        isIncluded: false,
        status: 'error',
        neededEndSem: [],
      };
    }
    if (v.isEmpty) {
      return {
        ...subject,
        profile,
        entry,
        isAudit: false,
        hasError: false,
        totalError: null,
        componentErrors: {},
        ciaEarned: null,
        seeEarned: null,
        totalMarks: null,
        gradeInfo: null,
        creditPoints: null,
        isIncluded: false,
        status: 'empty',
        neededEndSem: [],
      };
    }
    const gradeInfo = getGradeFromMarks(v.marks, level);
    return {
      ...subject,
      profile,
      entry,
      isAudit: false,
      hasError: false,
      totalError: null,
      componentErrors: {},
      ciaEarned: null,
      seeEarned: null,
      totalMarks: v.marks,
      gradeInfo,
      creditPoints: credits * gradeInfo.gradePoint,
      isIncluded: true,
      status: 'complete',
      neededEndSem: [],
    };
  }

  // MODE 3 (DEFAULT): OFFICIAL COMPONENT SPLIT (Mid-Sem / Q1 / Q2 / IA / End-Sem, Lab, PG, Project, Training)
  const componentErrors = {};
  let hasError = false;
  let ciaEarned = 0;
  let seeEarned = 0;
  let ciaEnteredCount = 0;
  let seeEnteredCount = 0;
  let blankCount = 0;

  for (const comp of profile.components) {
    const rawVal = entry.components[comp.key];
    const v = validateScore(rawVal, comp.max);
    if (!v.valid) {
      hasError = true;
      componentErrors[comp.key] = v.error;
    } else if (v.isEmpty) {
      blankCount += 1;
    } else if (comp.group === 'cia') {
      ciaEarned += v.value;
      ciaEnteredCount += 1;
    } else {
      seeEarned += v.value;
      seeEnteredCount += 1;
    }
  }

  const anyEntered = ciaEnteredCount > 0 || seeEnteredCount > 0;

  if (hasError) {
    return {
      ...subject,
      profile,
      entry,
      isAudit: false,
      hasError: true,
      componentErrors,
      ciaEarned: ciaEnteredCount > 0 ? round2(ciaEarned) : null,
      seeEarned: seeEnteredCount > 0 ? round2(seeEarned) : null,
      totalMarks: null,
      gradeInfo: null,
      creditPoints: null,
      isIncluded: false,
      status: 'error',
      neededEndSem: [],
    };
  }

  if (!anyEntered) {
    return {
      ...subject,
      profile,
      entry,
      isAudit: false,
      hasError: false,
      componentErrors: {},
      ciaEarned: null,
      seeEarned: null,
      totalMarks: null,
      gradeInfo: null,
      creditPoints: null,
      isIncluded: false,
      status: 'empty',
      neededEndSem: [],
    };
  }

  // Only CIA entered so far (End-Sem not yet taken): show live CIA + End-Sem targets, don't falsely grade as F!
  if (seeEnteredCount === 0 && profile.seeMax > 0) {
    const ciaRounded = round2(ciaEarned);
    return {
      ...subject,
      profile,
      entry,
      isAudit: false,
      hasError: false,
      componentErrors: {},
      ciaEarned: ciaRounded,
      seeEarned: null,
      totalMarks: ciaRounded,
      gradeInfo: null,
      creditPoints: null,
      isIncluded: false,
      status: 'cia_only',
      blankCount,
      neededEndSem: computeNeededEndSemHints(ciaRounded, profile.seeMax, level),
    };
  }

  // End-Sem entered → compute live total (/100) & official grade
  const totalMarks = round2(ciaEarned + seeEarned);
  const gradeInfo = getGradeFromMarks(totalMarks, level);

  return {
    ...subject,
    profile,
    entry,
    isAudit: false,
    hasError: false,
    componentErrors: {},
    ciaEarned: round2(ciaEarned),
    seeEarned: round2(seeEarned),
    totalMarks,
    gradeInfo,
    creditPoints: credits * gradeInfo.gradePoint,
    isIncluded: true,
    status: blankCount > 0 ? 'partial_complete' : 'complete',
    blankCount,
    neededEndSem: [],
  };
}

/**
 * Computes semester metrics (SGPA, credits, CIA-only rows, validation flags, or manual SGPA override).
 */
export function calculateSemesterResult(
  subjects = [],
  entriesMap = {},
  { inputMode = 'components', level = 'UG', manualSgpa = null, officialCredits = null } = {}
) {
  let totalCreditCourses = 0;
  let totalSemesterCredits = 0;
  let completedSubjects = 0;
  let ciaOnlySubjects = 0;
  let includedCredits = 0;
  let totalCreditPoints = 0;
  let hasValidationError = false;
  let failedSubjects = 0;

  const subjectRows = subjects.map((subject) => {
    const row = evaluateSubjectRow(subject, entriesMap[subject.code], inputMode, level);
    const credits = Number(subject.credits) || 0;
    if (!row.isAudit) {
      totalCreditCourses += 1;
      totalSemesterCredits += credits;
    }
    if (row.hasError) hasValidationError = true;
    if (row.status === 'cia_only') ciaOnlySubjects += 1;
    if (row.isIncluded && row.gradeInfo) {
      completedSubjects += 1;
      includedCredits += credits;
      totalCreditPoints += row.creditPoints;
      if (row.gradeInfo.gradePoint === 0) {
        failedSubjects += 1;
      }
    }
    return row;
  });

  const expectedCredits = officialCredits ?? totalSemesterCredits;

  // Check if user provided a direct known past SGPA for this semester (when no subject marks are entered)
  let usedManualSgpa = false;
  let manualSgpaError = null;
  let sgpa = includedCredits > 0 ? totalCreditPoints / includedCredits : null;

  if (completedSubjects === 0 && manualSgpa !== null && manualSgpa !== undefined && String(manualSgpa).trim() !== '') {
    const v = validateScore(manualSgpa, 10);
    if (!v.valid) {
      manualSgpaError = 'SGPA must be between 0.00 and 10.00';
      hasValidationError = true;
    } else if (!v.isEmpty && expectedCredits > 0) {
      usedManualSgpa = true;
      sgpa = v.value;
      includedCredits = expectedCredits;
      totalCreditPoints = expectedCredits * v.value;
    }
  }

  return {
    subjectRows,
    totalSubjects: subjects.length,
    totalCreditCourses,
    completedSubjects,
    ciaOnlySubjects,
    failedSubjects,
    totalSemesterCredits: round2(totalSemesterCredits),
    includedCredits: round2(includedCredits),
    remainingCredits: round2(Math.max(0, totalSemesterCredits - includedCredits)),
    totalCreditPoints: round2(totalCreditPoints),
    sgpa,
    usedManualSgpa,
    manualSgpaError,
    hasValidationError,
  };
}

/**
 * Computes credit-weighted Overall CGPA across all semesters of a programme (`1..semesterCount`).
 */
export function calculateOverallCGPA(
  curriculum,
  entriesBySemester = {},
  { inputMode = 'components', manualSgpaBySemester = {} } = {}
) {
  const semesterCount = curriculum?.semesterCount || 8;
  const level = curriculum?.level || 'UG';
  const semestersData = curriculum?.semesters || {};

  let totalIncludedCredits = 0;
  let totalProgrammeCredits = 0;
  let weightedSgpaSum = 0;
  let includedSemestersCount = 0;
  let totalFailedSubjects = 0;
  const semesterSummaries = {};

  for (let sem = 1; sem <= semesterCount; sem += 1) {
    const semInfo = semestersData[sem];
    const subjects = semInfo?.subjects || [];
    const entriesMap = entriesBySemester[sem] || {};
    const manualVal = manualSgpaBySemester[sem] ?? '';

    const semResult = calculateSemesterResult(subjects, entriesMap, {
      inputMode,
      level,
      manualSgpa: manualVal,
      officialCredits: semInfo?.officialCredits,
    });

    semesterSummaries[sem] = semResult;
    totalProgrammeCredits += semResult.totalSemesterCredits;
    totalFailedSubjects += semResult.failedSubjects;

    if (semResult.includedCredits > 0 && semResult.sgpa !== null) {
      weightedSgpaSum += semResult.includedCredits * semResult.sgpa;
      totalIncludedCredits += semResult.includedCredits;
      includedSemestersCount += 1;
    }
  }

  const cgpa = totalIncludedCredits > 0 ? weightedSgpaSum / totalIncludedCredits : null;
  const equivalentPercentage = cgpa !== null ? cgpa * GRADING_SYSTEM_META.cgpaToPercentageMultiplier : null;
  const standing = getDegreeStanding(cgpa, level, totalFailedSubjects);

  return {
    cgpa,
    equivalentPercentage,
    standing,
    level,
    semesterCount,
    totalProgrammeCredits: round2(totalProgrammeCredits),
    totalIncludedCredits: round2(totalIncludedCredits),
    remainingProgrammeCredits: round2(Math.max(0, totalProgrammeCredits - totalIncludedCredits)),
    includedSemestersCount,
    totalFailedSubjects,
    semesterSummaries,
  };
}

/**
 * Official BIT Mesra Degree Class & Standing (`BIT_UG_PG_Ordinance_2026.pdf`, Clause 15, p. 16).
 */
export function getDegreeStanding(cgpa, level = 'UG', failedSubjects = 0) {
  if (cgpa === null || cgpa === undefined || !Number.isFinite(cgpa)) {
    return null;
  }
  if (level === 'PG') {
    if (cgpa >= 6.0 && failedSubjects === 0) {
      return { label: 'First Class', tone: 'good', note: 'PG Ordinance Cl. 15 (CGPA ≥ 6.00)' };
    }
    if (cgpa >= 6.0 && failedSubjects > 0) {
      return { label: 'Backlog Pending', tone: 'warn', note: 'Clear F grade(s) (PG min pass: D)' };
    }
    return { label: 'Below Min PG CGPA (6.00)', tone: 'fail', note: 'PG requires min CGPA 6.00' };
  }

  // UG
  if (failedSubjects > 0) {
    return { label: 'Backlog Pending', tone: 'warn', note: 'Clear F/Ab/F* to qualify for degree' };
  }
  if (cgpa >= 7.5) {
    return {
      label: 'First Class w/ Distinction*',
      tone: 'distinction',
      note: 'UG Cl. 15: ≥ 7.50 (all papers cleared in 1st attempt)',
    };
  }
  if (cgpa >= 6.0) {
    return { label: 'First Class', tone: 'good', note: 'UG Ordinance Cl. 15 (CGPA ≥ 6.00)' };
  }
  if (cgpa >= 5.0) {
    return { label: 'Second Class', tone: 'neutral', note: 'UG Ordinance Cl. 15 (5.00–5.99)' };
  }
  return { label: 'Below Min UG CGPA (5.00)', tone: 'fail', note: 'UG requires min CGPA 5.00' };
}

/**
 * Reverse Target Predictor: calculates exact average Grade Point required across remaining
 * credits to reach `targetGpa`, plus the maximum mathematically possible GPA.
 */
export function calculateTargetPrediction(earnedCreditPoints, earnedCredits, remainingCredits, targetGpaRaw) {
  const v = validateScore(targetGpaRaw, 10);
  if (!v.valid) {
    return { status: 'error', message: 'Enter target GPA between 0.00 and 10.00' };
  }
  if (v.isEmpty) {
    return { status: 'idle' };
  }
  const target = v.value;
  const totalCredits = earnedCredits + remainingCredits;
  if (totalCredits <= 0) {
    return { status: 'idle' };
  }

  if (remainingCredits <= 0) {
    const actual = earnedCreditPoints / earnedCredits;
    return {
      status: actual >= target ? 'achieved' : 'unreachable',
      requiredAvgGp: null,
      maxPossibleGpa: actual,
      message:
        actual >= target
          ? `Already achieved (${actual.toFixed(2)} ≥ ${target.toFixed(2)})!`
          : `All credits entered (${actual.toFixed(2)}). Cannot reach ${target.toFixed(2)} without retaking.`,
    };
  }

  const neededPoints = target * totalCredits - earnedCreditPoints;
  const requiredAvgGp = neededPoints / remainingCredits;
  const maxPossibleGpa = (earnedCreditPoints + remainingCredits * 10) / totalCredits;

  if (requiredAvgGp <= 0) {
    return {
      status: 'achieved',
      requiredAvgGp: 0,
      maxPossibleGpa,
      message: `Target ${target.toFixed(2)} is already locked in (even with 0 GP on remaining ${remainingCredits} cr).`,
    };
  }
  if (requiredAvgGp > 10) {
    return {
      status: 'unreachable',
      requiredAvgGp,
      maxPossibleGpa,
      message: `Not reachable — even straight A+ (10 GP) across ${remainingCredits} remaining cr maxes out at ${maxPossibleGpa.toFixed(2)}.`,
    };
  }

  // Map requiredAvgGp to nearest next letter grade cue
  const gradeCue =
    requiredAvgGp > 9
      ? 'mostly A+ (10)'
      : requiredAvgGp > 8
      ? 'mix of A (9) & A+ (10)'
      : requiredAvgGp > 7
      ? 'mix of B (8) & A (9)'
      : requiredAvgGp > 6
      ? 'mix of C (7) & B (8)'
      : 'average D–C (6–7) or better';

  return {
    status: 'achievable',
    requiredAvgGp,
    maxPossibleGpa,
    message: `Need avg ${requiredAvgGp.toFixed(2)} GP across ${remainingCredits} remaining cr (${gradeCue}). Max possible: ${maxPossibleGpa.toFixed(2)}.`,
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function formatGPA(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return value.toFixed(2);
}

export function formatPercentage(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(2)}%`;
}
