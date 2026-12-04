/**
 * Official BIT Mesra Undergraduate Grading System & SGPA/CGPA Calculator
 *
 * Grading Ordinance Reference (bitmesra.ac.in — UG Grading Structure):
 *   90 - 100 : A+ (10) — Superlative
 *   80 - 89  : A  (9)  — Outstanding
 *   70 - 79  : B  (8)  — Excellent
 *   60 - 69  : C  (7)  — Very Good
 *   50 - 59  : D  (6)  — Good
 *   40 - 49  : E  (5)  — Pass
 *   < 40     : F  (0)  — Fail
 *
 * Configurable so future ordinance updates (e.g., NEP O/A+/B+ labels)
 * can be updated in a single table without touching UI or math logic.
 */

export const GRADING_SYSTEM_META = {
  institution: 'Birla Institute of Technology (BIT), Mesra',
  schemeName: 'Official BIT Mesra UG 10-Point Absolute Grading Scale',
  minMarks: 0,
  maxMarks: 100,
  cgpaToPercentageMultiplier: 10,
};

export const BIT_MESRA_GRADING_SCALE = [
  { min: 90, max: 100, grade: 'A+', gradePoint: 10, remark: 'Superlative' },
  { min: 80, max: 89, grade: 'A', gradePoint: 9, remark: 'Outstanding' },
  { min: 70, max: 79, grade: 'B', gradePoint: 8, remark: 'Excellent' },
  { min: 60, max: 69, grade: 'C', gradePoint: 7, remark: 'Very Good' },
  { min: 50, max: 59, grade: 'D', gradePoint: 6, remark: 'Good' },
  { min: 40, max: 49, grade: 'E', gradePoint: 5, remark: 'Pass' },
  { min: 0, max: 39, grade: 'F', gradePoint: 0, remark: 'Fail' },
];

/**
 * Validates raw user input for marks (0–100).
 * Empty string / null / undefined represents an incomplete subject (excluded from SGPA/CGPA).
 */
export function validateMarks(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, isEmpty: true, marks: null, error: null };
  }

  const trimmed = String(rawValue).trim();
  if (trimmed === '') {
    return { valid: true, isEmpty: true, marks: null, error: null };
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric)) {
    return { valid: false, isEmpty: false, marks: null, error: 'Enter a valid number (0–100)' };
  }

  if (numeric < GRADING_SYSTEM_META.minMarks || numeric > GRADING_SYSTEM_META.maxMarks) {
    return {
      valid: false,
      isEmpty: false,
      marks: null,
      error: `Marks must be between ${GRADING_SYSTEM_META.minMarks} and ${GRADING_SYSTEM_META.maxMarks}`,
    };
  }

  return { valid: true, isEmpty: false, marks: numeric, error: null };
}

/**
 * Converts numeric marks (0–100) into official BIT Mesra letter grade & grade point.
 * Evaluates thresholds descending by `min` so decimal values (e.g., 89.5) map cleanly.
 */
export function getGradeFromMarks(marks) {
  if (marks === null || marks === undefined || !Number.isFinite(marks)) {
    return null;
  }

  for (const rule of BIT_MESRA_GRADING_SCALE) {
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

/**
 * Computes semester metrics for a given list of subjects and marks map `{ [subjectCode]: rawValue }`.
 * Only subjects with valid, non-empty marks and positive credits are included in SGPA.
 */
export function calculateSemesterResult(subjects = [], marksMap = {}) {
  let totalSubjects = subjects.length;
  let totalSemesterCredits = 0;
  let completedSubjects = 0;
  let includedCredits = 0;
  let totalCreditPoints = 0;
  let hasValidationError = false;

  const subjectRows = subjects.map((subject) => {
    const credits = Number(subject.credits) || 0;
    totalSemesterCredits += credits;

    const rawMarks = Object.prototype.hasOwnProperty.call(marksMap, subject.code)
      ? marksMap[subject.code]
      : '';
    const validation = validateMarks(rawMarks);

    if (!validation.valid) {
      hasValidationError = true;
      return {
        ...subject,
        rawMarks,
        validation,
        gradeInfo: null,
        creditPoints: null,
        isIncluded: false,
      };
    }

    if (validation.isEmpty) {
      return {
        ...subject,
        rawMarks: '',
        validation,
        gradeInfo: null,
        creditPoints: null,
        isIncluded: false,
      };
    }

    const gradeInfo = getGradeFromMarks(validation.marks);
    const creditPoints = credits * gradeInfo.gradePoint;
    completedSubjects += 1;
    includedCredits += credits;
    totalCreditPoints += creditPoints;

    return {
      ...subject,
      rawMarks,
      validation,
      gradeInfo,
      creditPoints,
      isIncluded: credits > 0,
    };
  });

  const sgpa = includedCredits > 0 ? totalCreditPoints / includedCredits : null;

  return {
    subjectRows,
    totalSubjects,
    completedSubjects,
    totalSemesterCredits,
    includedCredits,
    totalCreditPoints,
    sgpa,
    hasValidationError,
  };
}

/**
 * Computes credit-weighted Overall CGPA across all semesters (1..8) of a programme:
 *   CGPA = Σ(Semester Credits × Semester SGPA) / Σ(All included Semester Credits)
 *
 * Semesters without any completed valid subjects are excluded.
 */
export function calculateOverallCGPA(semestersData = {}, marksBySemester = {}) {
  let totalIncludedCredits = 0;
  let weightedSgpaSum = 0;
  let includedSemestersCount = 0;
  const semesterSummaries = {};

  for (let sem = 1; sem <= 8; sem += 1) {
    const semInfo = semestersData[sem];
    const subjects = semInfo?.subjects || [];
    const marksMap = marksBySemester[sem] || {};
    const semResult = calculateSemesterResult(subjects, marksMap);

    semesterSummaries[sem] = semResult;

    if (semResult.includedCredits > 0 && semResult.sgpa !== null) {
      weightedSgpaSum += semResult.includedCredits * semResult.sgpa;
      totalIncludedCredits += semResult.includedCredits;
      includedSemestersCount += 1;
    }
  }

  const cgpa = totalIncludedCredits > 0 ? weightedSgpaSum / totalIncludedCredits : null;

  return {
    cgpa,
    totalIncludedCredits,
    includedSemestersCount,
    semesterSummaries,
  };
}

export function formatGPA(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return value.toFixed(2);
}
