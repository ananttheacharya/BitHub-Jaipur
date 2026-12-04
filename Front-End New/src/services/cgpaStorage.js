/**
 * CGPA Persistence Adapter
 *
 * Currently stores student marks, semester snapshots, and active programme selection
 * in browser `localStorage`, namespaced by account/user scope (`local` by default).
 *
 * Ready for Firebase Integration:
 * When Firebase Auth + Firestore are added, swap `readStore` / `writeStore` to read/write
 * `users/{uid}/cgpa_profiles/{programmeKey}` using `firebaseAuth.currentUser.uid`.
 */

const STORAGE_PREFIX = 'bithub_cgpa_v1';
const SELECTION_KEY = `${STORAGE_PREFIX}:active_selection`;

function buildProgrammeKey(departmentId, specializationId, userId = 'local') {
  return `${STORAGE_PREFIX}:${userId}:${departmentId}:${specializationId}`;
}

export function loadActiveSelection() {
  try {
    const raw = window.localStorage.getItem(SELECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        departmentId: parsed.departmentId || '',
        specializationId: parsed.specializationId || '',
        semester: Number(parsed.semester) || 1,
        scorecardOpen: Boolean(parsed.scorecardOpen),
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

export function loadProgrammeMarks(departmentId, specializationId, userId = 'local') {
  if (!departmentId || !specializationId) return {};
  try {
    const key = buildProgrammeKey(departmentId, specializationId, userId);
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.marksBySemester) {
      return parsed.marksBySemester;
    }
  } catch (err) {
    console.warn('Unable to load saved CGPA marks:', err);
  }
  return {};
}

export function saveProgrammeMarks(
  departmentId,
  specializationId,
  marksBySemester,
  summaryMeta = {},
  userId = 'local'
) {
  if (!departmentId || !specializationId) return;
  try {
    const key = buildProgrammeKey(departmentId, specializationId, userId);
    const payload = {
      departmentId,
      specializationId,
      marksBySemester,
      summaryMeta,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn('Unable to save CGPA marks:', err);
  }
}

export function clearProgrammeMarks(departmentId, specializationId, userId = 'local') {
  if (!departmentId || !specializationId) return;
  try {
    const key = buildProgrammeKey(departmentId, specializationId, userId);
    window.localStorage.removeItem(key);
  } catch (err) {
    console.warn('Unable to clear saved CGPA marks:', err);
  }
}
