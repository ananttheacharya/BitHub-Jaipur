/**
 * M3 Classroom Finder & M4 Faculty Finder API Client
 *
 * Strictly adheres to the backend HTTP router (`api/src/http/routers.ts`)
 * and Zod contracts (`api/src/contracts/rooms.ts` & `api/src/contracts/faculty.ts`).
 */

const getApiBase = () =>
  (import.meta.env.VITE_V2_API_BASE_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ProsperoApiError extends Error {
  constructor({ status = 0, code = 'UNAVAILABLE', message = 'Endpoint unavailable', details = null, isUnavailable = false }) {
    super(message);
    this.name = 'ProsperoApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isUnavailable = isUnavailable;
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function requestV2(path, { signal, authToken } = {}) {
  const url = `${getApiBase()}${path}`;
  const headers = { Accept: 'application/json' };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let res;
  try {
    res = await fetch(url, { headers, signal });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    throw new ProsperoApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the /v2 API server. Make sure the backend is running with /v2 routes mounted.',
      isUnavailable: true,
    });
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ProsperoApiError({
      status: res.status,
      code: 'ENDPOINT_NOT_MOUNTED',
      message: `Endpoint ${path} returned non-JSON (${res.status}). The /v2 router in api/src/http/routers.ts is not mounted on the active backend yet.`,
      isUnavailable: true,
    });
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const errPayload = body && body.error ? body.error : {};
    throw new ProsperoApiError({
      status: res.status,
      code: errPayload.code || `HTTP_${res.status}`,
      message: errPayload.message || `Request failed with status ${res.status}`,
      details: errPayload.details ?? null,
      isUnavailable: res.status === 404 && errPayload.code === 'NOT_FOUND',
    });
  }

  return body;
}

// ---------- M3 Classroom Finder Endpoints ----------

export function fetchRooms(opts) {
  return requestV2('/v2/rooms', opts);
}

export function fetchFreeRooms({ at, minutes = 50 } = {}, opts) {
  return requestV2(`/v2/rooms/free${buildQuery({ at, minutes })}`, opts);
}

export function fetchRoomGrid({ date } = {}, opts) {
  return requestV2(`/v2/rooms/grid${buildQuery({ date })}`, opts);
}

export function fetchRoomDay(classroomId, { date } = {}, opts) {
  return requestV2(`/v2/rooms/${encodeURIComponent(classroomId)}/day${buildQuery({ date })}`, opts);
}

export function fetchCohorts(opts) {
  return requestV2('/v2/timetable/cohorts', opts);
}

export function fetchTimetable({ course, semester, section } = {}, opts) {
  return requestV2(`/v2/timetable${buildQuery({ course, semester, section })}`, opts);
}

export function fetchCalendar({ from, to } = {}, opts) {
  return requestV2(`/v2/calendar${buildQuery({ from, to })}`, opts);
}

// ---------- M4 Faculty Finder Endpoints ----------

export function fetchFacultyList({ q, dept, at } = {}, opts) {
  return requestV2(`/v2/faculty${buildQuery({ q, dept, at })}`, opts);
}

export function fetchFacultyStatus(facultyCode, { at } = {}, opts) {
  return requestV2(`/v2/faculty/${encodeURIComponent(facultyCode)}/status${buildQuery({ at })}`, opts);
}
