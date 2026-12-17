/**
 * BitHub – Prospero Unified /v2 API Client
 * Covers M0 (Auth/Me/Verification/Media), M1 (Clubs), M2 (Lost & Found),
 * M3 (Classroom Finder), M4 (Faculty Finder & Self-Service), M7/M8 (Subjects & Lectures).
 */

import { V2_API_BASE } from '../config';

let authTokenProvider = async () => null;

export function setAuthTokenProvider(fn) {
  authTokenProvider = typeof fn === 'function' ? fn : async () => null;
}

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

async function requestV2(path, { method = 'GET', body, signal, authToken, isFormData = false } = {}) {
  const url = `${V2_API_BASE}${path}`;
  const headers = { Accept: 'application/json' };
  const resolvedToken = authToken !== undefined ? authToken : await authTokenProvider();
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    throw new ProsperoApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the /v2 API server. Start the Prospero API on port 3002.',
      isUnavailable: true,
    });
  }

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ProsperoApiError({
      status: res.status,
      code: 'ENDPOINT_NOT_MOUNTED',
      message: `Endpoint ${path} returned non-JSON (${res.status}).`,
      isUnavailable: true,
    });
  }

  const parsed = await res.json().catch(() => null);
  if (!res.ok) {
    const errPayload = parsed && parsed.error ? parsed.error : {};
    throw new ProsperoApiError({
      status: res.status,
      code: errPayload.code || `HTTP_${res.status}`,
      message: errPayload.message || `Request failed with status ${res.status}`,
      details: errPayload.details ?? null,
      isUnavailable: res.status === 404 && errPayload.code === 'NOT_FOUND',
    });
  }

  return parsed;
}

// ---------- M0 Platform, Profile, Verification & Media ----------
export function fetchMe(opts) {
  return requestV2('/v2/me', opts);
}

export function patchMe(body, opts) {
  return requestV2('/v2/me', { method: 'PATCH', body, ...opts });
}

export function fetchRoleRequests(opts) {
  return requestV2('/v2/me/role-requests', opts);
}

export function createRoleRequest(body, opts) {
  return requestV2('/v2/me/role-requests', { method: 'POST', body, ...opts });
}

export function withdrawRoleRequest(id, opts) {
  return requestV2(`/v2/me/role-requests/${encodeURIComponent(id)}`, { method: 'DELETE', ...opts });
}

export function uploadMedia(file, purpose = 'lf_item', opts) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('purpose', purpose);
  return requestV2('/v2/media', { method: 'POST', body: fd, isFormData: true, ...opts });
}

// ---------- M1 Clubs & Events ----------
export function fetchClubs({ category } = {}, opts) {
  return requestV2(`/v2/clubs${buildQuery({ category })}`, opts);
}

export function fetchClubDetail(slug, opts) {
  return requestV2(`/v2/clubs/${encodeURIComponent(slug)}`, opts);
}

export function fetchEvents({ from, to, club, limit } = {}, opts) {
  return requestV2(`/v2/events${buildQuery({ from, to, club, limit })}`, opts);
}

export function fetchEventDetail(publicId, opts) {
  return requestV2(`/v2/events/${encodeURIComponent(publicId)}`, opts);
}

export function followClub(slug, opts) {
  return requestV2(`/v2/clubs/${encodeURIComponent(slug)}/follow`, { method: 'POST', ...opts });
}

export function unfollowClub(slug, opts) {
  return requestV2(`/v2/clubs/${encodeURIComponent(slug)}/follow`, { method: 'DELETE', ...opts });
}

export function createClubEvent(slug, body, opts) {
  return requestV2(`/v2/clubs/${encodeURIComponent(slug)}/events`, { method: 'POST', body, ...opts });
}

export function patchClubEvent(publicId, body, opts) {
  return requestV2(`/v2/events/${encodeURIComponent(publicId)}`, { method: 'PATCH', body, ...opts });
}

export function patchClubProfile(slug, body, opts) {
  return requestV2(`/v2/clubs/${encodeURIComponent(slug)}`, { method: 'PATCH', body, ...opts });
}

export function updateNotificationPrefs(clubEmail, opts) {
  return requestV2('/v2/me/notification-prefs', { method: 'PUT', body: { clubEmail }, ...opts });
}

// ---------- M2 Lost & Found ----------
export function fetchLfLocations(opts) {
  return requestV2('/v2/lf/locations', opts);
}

export function fetchLfItems({ kind, category, location, q, status = 'open' } = {}, opts) {
  return requestV2(`/v2/lf/items${buildQuery({ kind, category, location, q, status })}`, opts);
}

export function fetchLfItemDetail(publicId, opts) {
  return requestV2(`/v2/lf/items/${encodeURIComponent(publicId)}`, opts);
}

export function createLfItem(body, opts) {
  return requestV2('/v2/lf/items', { method: 'POST', body, ...opts });
}

export function patchLfItem(publicId, body, opts) {
  return requestV2(`/v2/lf/items/${encodeURIComponent(publicId)}`, { method: 'PATCH', body, ...opts });
}

export function deleteLfItem(publicId, opts) {
  return requestV2(`/v2/lf/items/${encodeURIComponent(publicId)}`, { method: 'DELETE', ...opts });
}

export function reportLfItem(publicId, body, opts) {
  return requestV2(`/v2/lf/items/${encodeURIComponent(publicId)}/report`, { method: 'POST', body, ...opts });
}

// ---------- M3 Classroom Finder ----------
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

// ---------- M4 Faculty Finder & Self-Service ----------
export function fetchFacultyList({ q, dept, at } = {}, opts) {
  return requestV2(`/v2/faculty${buildQuery({ q, dept, at })}`, opts);
}

export function fetchFacultyStatus(facultyCode, { at } = {}, opts) {
  return requestV2(`/v2/faculty/${encodeURIComponent(facultyCode)}/status${buildQuery({ at })}`, opts);
}

export function fetchFacultyMe(opts) {
  return requestV2('/v2/faculty/me', opts);
}

export function putFacultyConsent(body, opts) {
  return requestV2('/v2/faculty/me/consent', { method: 'PUT', body, ...opts });
}

export function postFacultyAway(body, opts) {
  return requestV2('/v2/faculty/me/away', { method: 'POST', body, ...opts });
}

export function deleteFacultyAway(id, opts) {
  return requestV2(`/v2/faculty/me/away/${encodeURIComponent(id)}`, { method: 'DELETE', ...opts });
}

// ---------- M7/M8 Subjects, Modules & Curated Lectures ----------
export function fetchSubjectsV2({ semester } = {}, opts) {
  return requestV2(`/v2/subjects${buildQuery({ semester })}`, opts);
}

export function fetchModuleV2(code, moduleNum, opts) {
  return requestV2(`/v2/subjects/${encodeURIComponent(code)}/modules/${encodeURIComponent(moduleNum)}`, opts);
}

export function fetchTopicProgress({ subject } = {}, opts) {
  return requestV2(`/v2/me/progress${buildQuery({ subject })}`, opts);
}

export function markTopicDone(topicId, opts) {
  return requestV2(`/v2/me/progress/topics/${encodeURIComponent(topicId)}`, { method: 'PUT', ...opts });
}

export function unmarkTopicDone(topicId, opts) {
  return requestV2(`/v2/me/progress/topics/${encodeURIComponent(topicId)}`, { method: 'DELETE', ...opts });
}
