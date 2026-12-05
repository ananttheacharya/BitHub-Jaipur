/**
 * CGPA Persistence Adapter (v2 — Component-Split + Degree/Specialisation + Past SGPA)
 *
 * Persists student component marks, quick totals, relative letter grades, manual past-semester
 * SGPAs, and active degree/specialisation selection in browser `localStorage`, namespaced by
 * user scope (`local` until Prospero M0 `/v2/me/gpa` account sync is live).
 */

const STORAGE_PREFIX = 'bithub_cgpa_v2';
const SELECTION_KEY = `${STORAGE_PREFIX}:active_selection`;

function buildProgrammeKey(degreeId, specializationId, userId = 'local') {
  return `${STORAGE_PREFIX}:${userId}:${degreeId}:${specializationId}`;
}

export function loadActiveSelection() {
  try {
    const raw = window.localStorage.getItem(SELECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        degreeId: parsed.degreeId || '',
        specializationId: parsed.specializationId || '',
        semester: Number(parsed.semester) || 1,
        scorecardOpen: Boolean(parsed.scorecardOpen),
        inputMode: ['components', 'total', 'grade'].includes(parsed.inputMode)
          ? parsed.inputMode
          : 'components',
      };
    }
  } catch (err) {
    console.warn('Unable to read saved CGPA selection:', err);
  }
  return null;
}

export function saveActiveSelection(selection) {
  try {
    window.localStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
  } catch (err) {
    console.warn('Unable to persist CGPA selection:', err);
  }
}

export function loadProgrammeState(degreeId, specializationId, userId = 'local') {
  const empty = { entriesBySemester: {}, manualSgpaBySemester: {} };
  if (!degreeId || !specializationId) return empty;
  try {
    const key = buildProgrammeKey(degreeId, specializationId, userId);
    const raw = window.localStorage.getItem(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        entriesBySemester:
          parsed.entriesBySemester && typeof parsed.entriesBySemester === 'object'
            ? parsed.entriesBySemester
            : {},
        manualSgpaBySemester:
          parsed.manualSgpaBySemester && typeof parsed.manualSgpaBySemester === 'object'
            ? parsed.manualSgpaBySemester
            : {},
      };
    }
  } catch (err) {
    console.warn('Unable to load saved CGPA state:', err);
  }
  return empty;
}

export function saveProgrammeState(
  degreeId,
  specializationId,
  { entriesBySemester = {}, manualSgpaBySemester = {} },
  summaryMeta = {},
  userId = 'local'
) {
  if (!degreeId || !specializationId) return;
  try {
    const key = buildProgrammeKey(degreeId, specializationId, userId);
    const payload = {
      degreeId,
      specializationId,
      entriesBySemester,
      manualSgpaBySemester,
      summaryMeta,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn('Unable to save CGPA state:', err);
  }
}

export function clearProgrammeState(degreeId, specializationId, userId = 'local') {
  if (!degreeId || !specializationId) return;
  try {
    const key = buildProgrammeKey(degreeId, specializationId, userId);
    window.localStorage.removeItem(key);
  } catch (err) {
    console.warn('Unable to clear saved CGPA state:', err);
  }
}

/** Lightweight peek at saved CGPA badge for specialization cards without loading full entries. */
export function getSavedSummaryForProgramme(degreeId, specializationId, userId = 'local') {
  if (!degreeId || !specializationId) return null;
  try {
    const raw = window.localStorage.getItem(buildProgrammeKey(degreeId, specializationId, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.summaryMeta?.includedSemestersCount > 0) {
      return parsed.summaryMeta;
    }
  } catch {
    return null;
  }
  return null;
}
