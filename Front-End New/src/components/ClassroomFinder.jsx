import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  fetchRooms,
  fetchFreeRooms,
  fetchRoomGrid,
  fetchRoomDay,
  fetchCohorts,
  fetchTimetable,
} from '../services/prosperoApi';

const IS_DEV = Boolean(import.meta.env.DEV);
const IST_TIMEZONE = 'Asia/Kolkata';
const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DURATION_OPTIONS = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 50, label: '50m' },
  { value: 100, label: '100m' },
  { value: 180, label: '3h' },
];
const DAY_KIND_LABELS = {
  teaching: 'Teaching day',
  holiday: 'Holiday',
  exam: 'Exam day',
  no_class: 'No classes scheduled',
  break: 'Academic break',
};

function getIstParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${hour}:${map.minute}`,
  };
}

function toIsoWithIstOffset(dateStr, timeStr) {
  if (!dateStr || !timeStr) return undefined;
  const cleanDate = String(dateStr).trim();
  const cleanTime = String(timeStr).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return undefined;
  const timeMatch = cleanTime.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!timeMatch) return undefined;
  const seconds = timeMatch[3] || '00';
  return `${cleanDate}T${timeMatch[1]}:${timeMatch[2]}:${seconds}+05:30`;
}

function formatTime12(hhmm) {
  if (!hhmm) return '';
  const match = String(hhmm).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return hhmm;
  const h24 = Number(match[1]);
  const m = match[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${suffix}`;
}

function formatShortDate(dateStr) {
  const iso = toIsoWithIstOffset(dateStr, '12:00');
  if (!iso) return dateStr || '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

function formatIstTimestamp(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

function formatDayKind(dayKind) {
  if (!dayKind) return 'Special day';
  return DAY_KIND_LABELS[dayKind] || dayKind.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function shiftIst(dateStr, timeStr, { hours = 0, days = 0, overrideTime = null } = {}) {
  const iso = toIsoWithIstOffset(dateStr, timeStr) || new Date().toISOString();
  const base = new Date(iso);
  const shifted = new Date(base.getTime() + (days * 24 + hours) * 60 * 60 * 1000);
  const parts = getIstParts(shifted);
  return {
    date: parts.date,
    time: overrideTime || parts.time,
  };
}

function isOutsideHoursResponse(freeData) {
  if (!freeData) return false;
  return /outside college hours/i.test(freeData.warning || '');
}

function buildCalendarNotices(freeData) {
  if (!freeData) return [];
  const notices = [];
  const outside = isOutsideHoursResponse(freeData);

  if (freeData.dayKind !== 'teaching') {
    const kindLabel = formatDayKind(freeData.dayKind);
    const detail = freeData.label || freeData.day;
    notices.push({
      id: 'rooms-daykind-banner',
      tone: 'info',
      title: detail && detail.toLowerCase() !== kindLabel.toLowerCase()
        ? `${kindLabel} · ${detail}`
        : kindLabel,
      body: outside
        ? 'Regular timetable classes are not scheduled on this day. Check between 9:00 AM and 7:00 PM IST to inspect rooms.'
        : 'Regular timetable classes are not scheduled on this day; all listed classrooms have no scheduled class.',
    });
    return notices;
  }

  if (freeData.label) {
    notices.push({
      id: 'rooms-daylabel-banner',
      tone: 'info',
      title: freeData.label,
      body: `Following ${freeData.day}\u2019s regular timetable.`,
    });
  }

  if (!outside && freeData.warning) {
    notices.push({
      id: 'rooms-warning-banner',
      tone: 'warn',
      title: 'Calendar notice',
      body: freeData.warning,
    });
  } else if (!outside && freeData.calendarKnown === false) {
    notices.push({
      id: 'rooms-calendar-missing-banner',
      tone: 'warn',
      title: 'Calendar notice',
      body: `Holiday list is not loaded for this date; showing the normal ${freeData.day} timetable.`,
    });
  }

  return notices;
}

async function loadFixturesModule() {
  if (!import.meta.env.DEV) return null;
  return import('../data/prosperoFixtures');
}

function ClassroomFinder({ theme, onToggleTheme, onBack, onBackToLanding, headerSlot }) {
  const initialIst = useMemo(() => getIstParts(new Date()), []);

  const [activeView, setActiveView] = useState('now'); // 'now' | 'grid' | 'timetable'
  const [useFixtureFallback, setUseFixtureFallback] = useState(false);

  // Query state (defaults to live IST clock)
  const [atDate, setAtDate] = useState(initialIst.date);
  const [atTime, setAtTime] = useState(initialIst.time);
  const [isNowMode, setIsNowMode] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [showOccupied, setShowOccupied] = useState(false);
  const [desktopSearch, setDesktopSearch] = useState('');
  const [gridDate, setGridDate] = useState(initialIst.date);

  // Static classroom directory (fetched once per source/reload, not on time changes)
  const [allRooms, setAllRooms] = useState([]);
  const [roomsError, setRoomsError] = useState(null);

  // Free rooms response for selected instant
  const [freeLoading, setFreeLoading] = useState(true);
  const [freeError, setFreeError] = useState(null);
  const [freeData, setFreeData] = useState(null);

  // Room Day Modal / Sheet state (guarded with AbortController + request ID)
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomDayLoading, setRoomDayLoading] = useState(false);
  const [roomDayError, setRoomDayError] = useState(null);
  const [roomDayData, setRoomDayData] = useState(null);
  const roomDayAbortRef = useRef(null);
  const roomDayReqIdRef = useRef(0);

  // Daily Grid state
  const [gridLoading, setGridLoading] = useState(false);
  const [gridError, setGridError] = useState(null);
  const [gridData, setGridData] = useState(null);

  // Cohort Timetable state
  const [cohortsLoading, setCohortsLoading] = useState(false);
  const [cohortsError, setCohortsError] = useState(null);
  const [cohorts, setCohorts] = useState([]);
  const [selectedCohortKey, setSelectedCohortKey] = useState('');
  const [timetableLoading, setTimetableLoading] = useState(false);
  const [timetableError, setTimetableError] = useState(null);
  const [timetableData, setTimetableData] = useState(null);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = useCallback(() => setReloadTick((n) => n + 1), []);

  const validAtIso = useMemo(() => toIsoWithIstOffset(atDate, atTime), [atDate, atTime]);
  const validGridDate = /^\d{4}-\d{2}-\d{2}$/.test(gridDate) ? gridDate : null;

  const enableFixturePreview = useCallback(() => {
    if (!IS_DEV) return;
    setUseFixtureFallback(true);
    setAtDate('2026-12-08');
    setAtTime('15:15');
    setGridDate('2026-12-08');
    setIsNowMode(false);
  }, []);

  const disableFixturePreview = useCallback(() => {
    const now = getIstParts(new Date());
    setUseFixtureFallback(false);
    setAtDate(now.date);
    setAtTime(now.time);
    setGridDate(now.date);
    setIsNowMode(true);
  }, []);

  const snapToNow = useCallback(() => {
    const now = getIstParts(new Date());
    setAtDate(now.date);
    setAtTime(now.time);
    setIsNowMode(true);
    setPickerOpen(false);
  }, []);

  const applyCustomTime = useCallback((nextDate, nextTime) => {
    setAtDate(nextDate);
    setAtTime(nextTime);
    setIsNowMode(false);
  }, []);

  const closeRoomDayModal = useCallback(() => {
    if (roomDayAbortRef.current) {
      roomDayAbortRef.current.abort();
      roomDayAbortRef.current = null;
    }
    roomDayReqIdRef.current += 1;
    setSelectedRoom(null);
    setRoomDayLoading(false);
  }, []);

  // Close room sheet on Escape
  useEffect(() => {
    if (!selectedRoom) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeRoomDayModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRoom, closeRoomDayModal]);

  // Abort pending room-day fetch on unmount
  useEffect(() => {
    return () => {
      if (roomDayAbortRef.current) roomDayAbortRef.current.abort();
    };
  }, []);

  // 1. Fetch classroom inventory separately (never re-fetched on time/duration changes)
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setRoomsError(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (!cancelled && fx) setAllRooms(fx.getRoomsFixture().rooms || []);
        return;
      }

      try {
        const data = await fetchRooms({ signal: controller.signal });
        if (!cancelled) setAllRooms(data.rooms || []);
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setRoomsError(err);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [useFixtureFallback, reloadTick]);

  // 2. Fetch available rooms for the selected instant
  useEffect(() => {
    if (activeView !== 'now' || !validAtIso) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setFreeLoading(true);
      setFreeError(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (!cancelled && fx) {
          setFreeData(fx.getFreeRoomsFixture({ at: validAtIso, minutes: durationMinutes }));
          setFreeLoading(false);
        }
        return;
      }

      try {
        const data = await fetchFreeRooms(
          { at: validAtIso, minutes: durationMinutes },
          { signal: controller.signal }
        );
        if (!cancelled) setFreeData(data);
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setFreeError(err);
      } finally {
        if (!cancelled) setFreeLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeView, useFixtureFallback, validAtIso, durationMinutes, reloadTick]);

  // 3. Fetch Daily Grid (guarded against empty/invalid date)
  useEffect(() => {
    if (activeView !== 'grid' || !validGridDate) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setGridLoading(true);
      setGridError(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (!cancelled && fx) {
          setGridData(fx.getRoomGridFixture({ date: validGridDate }));
          setGridLoading(false);
        }
        return;
      }

      try {
        const data = await fetchRoomGrid({ date: validGridDate }, { signal: controller.signal });
        if (!cancelled) setGridData(data);
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setGridError(err);
      } finally {
        if (!cancelled) setGridLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeView, useFixtureFallback, validGridDate, reloadTick]);

  // 4. Fetch Cohorts for Timetable view
  useEffect(() => {
    if (activeView !== 'timetable') return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setCohortsLoading(true);
      setCohortsError(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (!cancelled && fx) {
          const list = fx.getCohortsFixture().cohorts || [];
          setCohorts(list);
          setSelectedCohortKey((prev) => {
            if (prev || list.length === 0) return prev;
            const preferred = list.find(
              (c) => c.course === 'B.Tech CSE' && c.semester === 5 && c.section === 'A'
            ) || list[0];
            return `${preferred.course}|${preferred.semester ?? ''}|${preferred.section ?? ''}`;
          });
          setCohortsLoading(false);
        }
        return;
      }

      try {
        const data = await fetchCohorts({ signal: controller.signal });
        const list = data.cohorts || [];
        if (!cancelled) {
          setCohorts(list);
          setSelectedCohortKey((prev) => {
            if (prev || list.length === 0) return prev;
            const first = list[0];
            return `${first.course}|${first.semester ?? ''}|${first.section ?? ''}`;
          });
        }
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setCohortsError(err);
      } finally {
        if (!cancelled) setCohortsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeView, useFixtureFallback, reloadTick]);

  // 5. Fetch selected cohort timetable
  useEffect(() => {
    if (activeView !== 'timetable' || !selectedCohortKey) return undefined;
    const [course, semRaw, secRaw] = selectedCohortKey.split('|');
    const semester = semRaw ? Number(semRaw) : undefined;
    const section = secRaw || undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setTimetableLoading(true);
      setTimetableError(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (!cancelled && fx) {
          setTimetableData(fx.getTimetableFixture({ course, semester, section: section || null }));
          setTimetableLoading(false);
        }
        return;
      }

      try {
        const data = await fetchTimetable(
          { course, semester, section },
          { signal: controller.signal }
        );
        if (!cancelled) setTimetableData(data);
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setTimetableError(err);
      } finally {
        if (!cancelled) setTimetableLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeView, selectedCohortKey, useFixtureFallback, reloadTick]);

  // Open Room Day sheet with AbortController + request ID guard
  const openRoomDayModal = useCallback(
    async (roomObj) => {
      if (roomDayAbortRef.current) roomDayAbortRef.current.abort();
      const controller = new AbortController();
      roomDayAbortRef.current = controller;
      const reqId = roomDayReqIdRef.current + 1;
      roomDayReqIdRef.current = reqId;

      setSelectedRoom(roomObj);
      setRoomDayLoading(true);
      setRoomDayError(null);
      setRoomDayData(null);

      const dateForRoom = activeView === 'grid' && validGridDate ? validGridDate : atDate;

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (roomDayReqIdRef.current === reqId && fx) {
          setRoomDayData(fx.getRoomDayFixture(roomObj.classroomId, { date: dateForRoom }));
          setRoomDayLoading(false);
        }
        return;
      }

      try {
        const data = await fetchRoomDay(
          roomObj.classroomId,
          { date: dateForRoom },
          { signal: controller.signal }
        );
        if (roomDayReqIdRef.current === reqId) setRoomDayData(data);
      } catch (err) {
        if (roomDayReqIdRef.current === reqId && err.name !== 'AbortError') {
          setRoomDayError(err);
        }
      } finally {
        if (roomDayReqIdRef.current === reqId) setRoomDayLoading(false);
      }
    },
    [activeView, validGridDate, atDate, useFixtureFallback]
  );

  // Derived room partitions
  const outsideHours = isOutsideHoursResponse(freeData);
  const notices = useMemo(() => buildCalendarNotices(freeData), [freeData]);

  const { availableRooms, occupiedRooms, totalRooms } = useMemo(() => {
    const freeList = freeData?.rooms || [];
    const freeMap = new Map(freeList.map((r) => [r.classroomId, r]));
    const inventory = allRooms.length > 0 ? allRooms : freeList;
    const q = desktopSearch.trim().toLowerCase();

    const matchesQuery = (r) => {
      if (!q) return true;
      return `${r.classroomId} ${r.displayName || ''}`.toLowerCase().includes(q);
    };

    const open = [];
    const busy = [];
    for (const room of inventory) {
      if (!matchesQuery(room)) continue;
      const match = freeMap.get(room.classroomId);
      if (match) {
        open.push({ ...room, freeUntil: match.freeUntil });
      } else {
        busy.push({ ...room, freeUntil: null });
      }
    }

    // Sort open rooms: longest open (null = rest of day) first, then latest freeUntil, then room ID
    open.sort((a, b) => {
      if (!a.freeUntil && b.freeUntil) return -1;
      if (a.freeUntil && !b.freeUntil) return 1;
      if (a.freeUntil && b.freeUntil && a.freeUntil !== b.freeUntil) {
        return b.freeUntil.localeCompare(a.freeUntil);
      }
      return a.classroomId.localeCompare(b.classroomId);
    });

    return {
      availableRooms: open,
      occupiedRooms: busy,
      totalRooms: inventory.length,
    };
  }, [allRooms, freeData, desktopSearch]);

  const groupedTimetable = useMemo(() => {
    if (!timetableData?.entries) return [];
    const groups = new Map(DAYS_ORDER.map((d) => [d, []]));
    for (const entry of timetableData.entries) {
      if (!groups.has(entry.day)) groups.set(entry.day, []);
      groups.get(entry.day).push(entry);
    }
    return [...groups.entries()].filter(([, rows]) => rows.length > 0);
  }, [timetableData]);

  const activeError = freeError || roomsError;
  const isNowContextLabel = isNowMode
    ? `Right now · ${formatTime12(atTime)} IST`
    : `${formatShortDate(atDate)} · ${formatTime12(atTime)} IST`;

  const renderErrorState = (err, onRetry) => {
    const canUseFixtures = IS_DEV && Boolean(err?.isUnavailable);
    return (
      <div className="cf-state-card" role="alert" id="rooms-error-state">
        <span className="cf-state-tag">{err?.isUnavailable ? 'Offline' : err?.code || 'Error'}</span>
        <h3 className="cf-state-title">
          {err?.isUnavailable ? 'Classroom data is temporarily unavailable' : 'Could not load that request'}
        </h3>
        <p className="cf-state-desc">{err?.message}</p>
        <div className="cf-state-actions">
          <button type="button" className="cf-btn cf-btn-primary" onClick={onRetry}>
            Try again
          </button>
          {canUseFixtures && (
            <button
              type="button"
              className="cf-btn"
              onClick={enableFixturePreview}
              id="rooms-load-fixture-btn"
            >
              Preview dev fixtures
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="cf-page" id="classroom-finder-page">
      {/* Header (uses shared ProsperoHeader when supplied by App, else compact header) */}
      {headerSlot || (
        <header className="cf-header" id="rooms-header">
          <div className="cf-header-left">
            <button
              type="button"
              className="cf-back-btn"
              onClick={onBack}
              id="rooms-back-btn"
              aria-label="Back to home"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Home</span>
            </button>
            <button
              type="button"
              className="cf-brand-btn"
              onClick={onBackToLanding}
              title="Back to campus selector"
            >
              <span className="cf-brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4 19.5V15a2 2 0 0 1 2-2h14M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V17" />
                  <path d="M6 2v11" />
                </svg>
              </span>
              <span className="cf-brand-name">BitHub</span>
            </button>
          </div>

          <div className="cf-header-right">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              aria-label="Toggle theme mode"
              id="rooms-theme-toggle"
            >
              {theme === 'light' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" className="toggle-icon">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" className="toggle-icon">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
              <span className="theme-toggle-slider">
                <span className="theme-toggle-knob" />
              </span>
            </button>
          </div>
        </header>
      )}

      <main className={`cf-main ${activeView === 'grid' ? 'is-wide' : ''}`}>
        {/* Dev-only fixture badge */}
        {IS_DEV && useFixtureFallback && (
          <div className="cf-dev-banner" role="status" id="rooms-fixture-banner">
            <span>Dev sample fixtures active</span>
            <button type="button" className="cf-link-btn" onClick={disableFixturePreview}>
              Switch to live API
            </button>
          </div>
        )}

        {/* ==================== GLANCE VIEW (DEFAULT) ==================== */}
        {activeView === 'now' && (
          <>
            <div className="cf-fold-split">
            <section className="cf-hero" aria-live="polite">
              <p className="cf-kicker">
                {isNowMode && !outsideHours && !freeLoading && !activeError && (
                  <span className="cf-live-dot" aria-hidden="true" />
                )}
                <span>Classroom Finder</span>
              </p>

              {freeLoading && !freeData ? (
                <div className="cf-hero-skeleton" id="rooms-loading-state">
                  <div className="cf-skel-num" />
                  <div className="cf-skel-line" />
                </div>
              ) : outsideHours ? (
                <div className="cf-hero-answer">
                  <h1 className="cf-hero-title is-outside">Outside hours</h1>
                  <p className="cf-hero-sub">
                    College hours are 9:00 AM – 7:00 PM IST. Pick another time to look ahead.
                  </p>
                </div>
              ) : (
                <div className="cf-hero-answer">
                  <h1 className="cf-hero-count">
                    <span className="cf-count-num tabular">
                      {freeData ? freeData.rooms.length : '—'}
                    </span>
                    <span className="cf-count-unit">
                      {freeData?.rooms.length === 1 ? 'classroom' : 'classrooms'}
                    </span>
                  </h1>
                  <p className="cf-hero-sub">
                    with no scheduled class ·{' '}
                    <span className="cf-hero-when">{isNowContextLabel}</span>
                    {durationMinutes !== 50 ? ` · ${durationMinutes} min+` : ''}
                  </p>
                </div>
              )}

              {/* Primary Control: Now vs Pick date & time */}
              <div className="cf-time-bar" role="group" aria-label="Choose time to check">
                <button
                  type="button"
                  className={`cf-seg-btn ${isNowMode && !pickerOpen ? 'active' : ''}`}
                  onClick={snapToNow}
                  id="rooms-now-btn"
                >
                  Now
                </button>
                <button
                  type="button"
                  className={`cf-seg-btn cf-seg-pick ${!isNowMode || pickerOpen ? 'active' : ''}`}
                  onClick={() => setPickerOpen((open) => !open)}
                  aria-expanded={pickerOpen}
                  aria-controls="rooms-time-picker"
                  id="rooms-pick-time-btn"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>
                    {isNowMode ? 'Pick date & time' : `${formatShortDate(atDate)} · ${formatTime12(atTime)}`}
                  </span>
                </button>
              </div>

              {/* Clean expandable Date & Time Picker */}
              {pickerOpen && (
                <div className="cf-picker-panel" id="rooms-time-picker">
                  <div className="cf-picker-inputs">
                    <label className="cf-field">
                      <span className="cf-field-label">Date</span>
                      <input
                        id="rooms-date-input"
                        type="date"
                        className="cf-input"
                        value={atDate}
                        onChange={(e) => applyCustomTime(e.target.value, atTime)}
                      />
                    </label>
                    <label className="cf-field">
                      <span className="cf-field-label">Time (IST)</span>
                      <input
                        id="rooms-time-input"
                        type="time"
                        className="cf-input"
                        value={atTime}
                        onChange={(e) => applyCustomTime(atDate, e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="cf-picker-row">
                    <button type="button" className="cf-chip" onClick={snapToNow}>
                      Now
                    </button>
                    <button
                      type="button"
                      className="cf-chip"
                      onClick={() => {
                        const next = shiftIst(atDate, atTime, { hours: 1 });
                        applyCustomTime(next.date, next.time);
                      }}
                    >
                      +1 hr
                    </button>
                    <button
                      type="button"
                      className="cf-chip"
                      onClick={() => {
                        const next = shiftIst(getIstParts().date, '09:00', { days: 1, overrideTime: '09:00' });
                        applyCustomTime(next.date, next.time);
                      }}
                    >
                      Tomorrow 9 AM
                    </button>
                    {IS_DEV && useFixtureFallback && (
                      <>
                        <button
                          type="button"
                          className="cf-chip"
                          onClick={() => applyCustomTime('2026-12-08', '15:15')}
                        >
                          Dec 8 sample
                        </button>
                        <button
                          type="button"
                          className="cf-chip"
                          id="rooms-holiday-preset-btn"
                          onClick={() => applyCustomTime('2026-12-25', '15:15')}
                        >
                          Dec 25 holiday
                        </button>
                      </>
                    )}
                  </div>

                  <div className="cf-picker-duration">
                    <span className="cf-field-label">Window</span>
                    <div className="cf-dur-group" role="group" aria-label="Minimum open window">
                      {DURATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`cf-dur-btn ${durationMinutes === opt.value ? 'active' : ''}`}
                          onClick={() => setDurationMinutes(opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="cf-done-btn"
                      onClick={() => setPickerOpen(false)}
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </section>

            <div className="cf-fold-results">
            {/* Desktop-only quiet secondary options bar (hidden on mobile above the fold) */}
            <div className="cf-desktop-bar" aria-label="Additional views and filters">
              <div className="cf-view-pills" role="tablist" aria-label="Classroom Finder views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'now'}
                  className="cf-view-pill active"
                  onClick={() => setActiveView('now')}
                  id="tab-rooms-directory"
                >
                  Open now
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className="cf-view-pill"
                  onClick={() => {
                    setGridDate(atDate || initialIst.date);
                    setActiveView('grid');
                  }}
                  id="tab-rooms-grid"
                >
                  Daily grid
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className="cf-view-pill"
                  onClick={() => setActiveView('timetable')}
                  id="tab-rooms-timetable"
                >
                  Timetable
                </button>
              </div>

              <div className="cf-desktop-tools">
                <select
                  aria-label="Minimum open duration"
                  className="cf-mini-select"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  id="rooms-duration-select"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value} min window
                    </option>
                  ))}
                </select>
                <input
                  type="search"
                  aria-label="Filter rooms"
                  className="cf-mini-search"
                  placeholder="Find CR-04..."
                  value={desktopSearch}
                  onChange={(e) => setDesktopSearch(e.target.value)}
                  id="rooms-search-input"
                />
              </div>
            </div>

            {/* Contextual Calendar / Schedule Notices (deduplicated) */}
            {!activeError && !freeLoading && notices.length > 0 && (
              <div className="cf-notices">
                {notices.map((n) => (
                  <div key={n.id} id={n.id} className={`cf-notice is-${n.tone}`} role="status">
                    <strong>{n.title}</strong>
                    <span>{n.body}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Main Results Area */}
            {activeError ? (
              renderErrorState(activeError, triggerReload)
            ) : !validAtIso ? (
              <div className="cf-state-card">
                <p className="cf-state-desc">Choose a valid date and time above to check availability.</p>
              </div>
            ) : freeLoading && !freeData ? null : outsideHours ? (
              <section className="cf-outside-card" id="rooms-outside-state">
                <p className="cf-outside-hint">
                  Want to plan ahead for the next campus day?
                </p>
                <div className="cf-outside-actions">
                  <button
                    type="button"
                    className="cf-btn cf-btn-primary"
                    onClick={() => {
                      const isEvening = Number((atTime || '00').slice(0, 2)) >= 19;
                      const next = shiftIst(atDate, '09:00', { days: isEvening ? 1 : 0, overrideTime: '09:00' });
                      applyCustomTime(next.date, next.time);
                    }}
                  >
                    {Number((atTime || '00').slice(0, 2)) >= 19 ? 'Check tomorrow 9 AM' : 'Check 9:00 AM'}
                  </button>
                  <button
                    type="button"
                    className="cf-btn"
                    onClick={() => setPickerOpen(true)}
                  >
                    Pick another time
                  </button>
                </div>

                {allRooms.length > 0 && (
                  <div className="cf-disclosure">
                    <button
                      type="button"
                      className="cf-disclosure-btn"
                      onClick={() => setShowOccupied((v) => !v)}
                      aria-expanded={showOccupied}
                      id="rooms-toggle-occupied-btn"
                    >
                      <span>Browse all {allRooms.length} classrooms</span>
                      <svg
                        className={`cf-chev ${showOccupied ? 'is-open' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        aria-hidden="true"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                    {showOccupied && (
                      <div className="cf-rooms-grid is-muted" id="rooms-occupied-grid">
                        {occupiedRooms.map((room) => (
                          <button
                            key={room.classroomId}
                            type="button"
                            className="cf-room-tile is-outside"
                            onClick={() => openRoomDayModal(room)}
                            id={`view-room-${room.classroomId.toLowerCase()}`}
                          >
                            <div className="cf-tile-top">
                              <span className="cf-tile-id">{room.classroomId}</span>
                              <span className="cf-dot is-muted" aria-hidden="true" />
                            </div>
                            <span className="cf-tile-name">{room.displayName}</span>
                            <span className="cf-tile-meta">Outside hours</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <section className={`cf-results ${freeLoading ? 'is-updating' : ''}`}>
                {availableRooms.length > 0 ? (
                  <div className="cf-rooms-grid" id="rooms-cards-grid">
                    {availableRooms.map((room) => (
                      <button
                        key={room.classroomId}
                        type="button"
                        className="cf-room-tile is-open"
                        onClick={() => openRoomDayModal(room)}
                        id={`view-room-${room.classroomId.toLowerCase()}`}
                      >
                        <div className="cf-tile-top">
                          <span className="cf-tile-id">{room.classroomId}</span>
                          <span className="cf-dot is-open" aria-hidden="true" />
                        </div>
                        <span className="cf-tile-name">{room.displayName}</span>
                        <span className="cf-tile-meta is-open tabular">
                          {room.freeUntil ? `Until ${formatTime12(room.freeUntil)}` : 'Rest of day'}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="cf-state-card" id="rooms-empty-state">
                    <h2 className="cf-state-title">
                      {desktopSearch.trim()
                        ? 'No matching classrooms'
                        : `All ${totalRooms || ''} classrooms have a scheduled class`.trim()}
                    </h2>
                    <p className="cf-state-desc">
                      {desktopSearch.trim()
                        ? 'Clear your search to see all classrooms.'
                        : 'Try checking an hour later or picking a shorter window.'}
                    </p>
                    <div className="cf-state-actions">
                      {desktopSearch.trim() ? (
                        <button type="button" className="cf-btn" onClick={() => setDesktopSearch('')}>
                          Clear search
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cf-btn cf-btn-primary"
                          onClick={() => {
                            const next = shiftIst(atDate, atTime, { hours: 1 });
                            applyCustomTime(next.date, next.time);
                          }}
                        >
                          Check +1 hr
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Collapsible occupied rooms */}
                {occupiedRooms.length > 0 && (
                  <div className="cf-disclosure">
                    <button
                      type="button"
                      className="cf-disclosure-btn"
                      onClick={() => setShowOccupied((v) => !v)}
                      aria-expanded={showOccupied}
                      id="rooms-toggle-occupied-btn"
                    >
                      <span>
                        {occupiedRooms.length}{' '}
                        {occupiedRooms.length === 1 ? 'classroom has' : 'classrooms have'} a scheduled class
                      </span>
                      <svg
                        className={`cf-chev ${showOccupied ? 'is-open' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        aria-hidden="true"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>

                    {showOccupied && (
                      <div className="cf-rooms-grid is-muted" id="rooms-occupied-grid">
                        {occupiedRooms.map((room) => (
                          <button
                            key={room.classroomId}
                            type="button"
                            className="cf-room-tile is-busy"
                            onClick={() => openRoomDayModal(room)}
                            id={`view-room-${room.classroomId.toLowerCase()}`}
                          >
                            <div className="cf-tile-top">
                              <span className="cf-tile-id">{room.classroomId}</span>
                              <span className="cf-dot is-muted" aria-hidden="true" />
                            </div>
                            <span className="cf-tile-name">{room.displayName}</span>
                            <span className="cf-tile-meta">Scheduled class</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
            </div>
            </div>

            {/* Mobile-only quiet secondary links tucked below results */}
            <nav className="cf-mobile-more" aria-label="More schedule views">
              <button
                type="button"
                className="cf-more-pill"
                onClick={() => {
                  setGridDate(atDate || initialIst.date);
                  setActiveView('grid');
                }}
              >
                Daily grid
              </button>
              <button
                type="button"
                className="cf-more-pill"
                onClick={() => setActiveView('timetable')}
              >
                Cohort timetable
              </button>
            </nav>

            {/* Honest Data Basis Footer */}
            {freeData && (
              <footer className="cf-basis-footer" id="rooms-basis-footer">
                <p>
                  {freeData.term} · {freeData.basis.countedSlots} scheduled slots
                  {freeData.basis.excludedUnvalidatedSlots > 0
                    ? ` (${freeData.basis.excludedUnvalidatedSlots} excluded)`
                    : ''}{' '}
                  · Updated {formatIstTimestamp(freeData.timetableUpdatedAt)} IST
                </p>
                <p className="cf-basis-caveat">
                  &ldquo;No scheduled class&rdquo; reflects the academic timetable only.
                </p>
                {IS_DEV && !useFixtureFallback && (
                  <button
                    type="button"
                    className="cf-dev-link"
                    onClick={enableFixturePreview}
                    id="rooms-source-toggle-btn"
                  >
                    Use dev sample fixtures
                  </button>
                )}
              </footer>
            )}
          </>
        )}

        {/* ==================== DAILY GRID VIEW ==================== */}
        {activeView === 'grid' && (
          <section className="cf-subview">
            <div className="cf-subview-head">
              <div>
                <button
                  type="button"
                  className="cf-inline-back"
                  onClick={() => setActiveView('now')}
                >
                  &larr; Back to quick view
                </button>
                <h1 className="cf-subview-title">Daily room grid</h1>
              </div>

              <div className="cf-subview-controls">
                <input
                  id="grid-date-input"
                  type="date"
                  aria-label="Grid date"
                  className="cf-input"
                  value={gridDate}
                  onChange={(e) => setGridDate(e.target.value)}
                />
                {gridData && (
                  <span className="cf-subview-meta">
                    {gridData.day}
                    {gridData.label ? ` · ${gridData.label}` : ''} · {gridData.term}
                  </span>
                )}
              </div>
            </div>

            {!validGridDate ? (
              <div className="cf-state-card">
                <p className="cf-state-desc">Pick a date to load the daily room grid.</p>
              </div>
            ) : gridLoading ? (
              <div className="cf-state-card">
                <div className="practice-spinner" />
                <p className="cf-state-desc">Loading daily room grid…</p>
              </div>
            ) : gridError ? (
              renderErrorState(gridError, triggerReload)
            ) : !gridData?.rooms?.length ? (
              <div className="cf-state-card">
                <p className="cf-state-desc">No rooms returned for {validGridDate}.</p>
              </div>
            ) : (
              <div className="cf-table-card">
                <div className="finder-grid-scroll">
                  <table className="finder-grid-table" id="rooms-daily-grid-table">
                    <thead>
                      <tr>
                        <th className="finder-grid-sticky-col">Room</th>
                        {gridData.slots.map((s) => (
                          <th key={`${s.start}-${s.end}`} className="tabular">
                            {s.start}–{s.end}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {gridData.rooms.map((r) => (
                        <tr key={r.classroomId}>
                          <td className="finder-grid-sticky-col">
                            <button
                              type="button"
                              className="finder-grid-room-link"
                              onClick={() => openRoomDayModal(r)}
                            >
                              <strong>{r.classroomId}</strong>
                              <span>{r.displayName}</span>
                            </button>
                          </td>
                          {r.cells.map((cell, idx) => (
                            <td
                              key={idx}
                              className={`finder-grid-cell ${cell.state === 'class' ? 'cell-busy' : 'cell-free'}`}
                              title={cell.subject || 'No scheduled class'}
                            >
                              {cell.state === 'class' ? cell.subject || 'Class' : '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ==================== COHORT TIMETABLE VIEW ==================== */}
        {activeView === 'timetable' && (
          <section className="cf-subview">
            <div className="cf-subview-head">
              <div>
                <button
                  type="button"
                  className="cf-inline-back"
                  onClick={() => setActiveView('now')}
                >
                  &larr; Back to quick view
                </button>
                <h1 className="cf-subview-title">Cohort timetable</h1>
              </div>

              <div className="cf-subview-controls">
                <select
                  id="cohort-select"
                  aria-label="Select academic cohort"
                  className="cf-input cf-cohort-select"
                  value={selectedCohortKey}
                  onChange={(e) => setSelectedCohortKey(e.target.value)}
                  disabled={cohortsLoading || cohorts.length === 0}
                >
                  {cohorts.length === 0 && <option value="">No cohorts loaded</option>}
                  {cohorts.map((c) => {
                    const key = `${c.course}|${c.semester ?? ''}|${c.section ?? ''}`;
                    const label = [
                      c.course,
                      c.semester ? `Sem ${c.semester}` : null,
                      c.section ? `Sec ${c.section}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {cohortsLoading || timetableLoading ? (
              <div className="cf-state-card">
                <div className="practice-spinner" />
                <p className="cf-state-desc">Loading cohort timetable…</p>
              </div>
            ) : cohortsError ? (
              renderErrorState(cohortsError, triggerReload)
            ) : timetableError ? (
              renderErrorState(timetableError, triggerReload)
            ) : groupedTimetable.length === 0 ? (
              <div className="cf-state-card">
                <p className="cf-state-desc">No scheduled classes found for this cohort.</p>
              </div>
            ) : (
              <div className="cf-tt-days" id="cohort-timetable-list">
                {groupedTimetable.map(([day, rows]) => (
                  <section key={day} className="cf-tt-card">
                    <div className="cf-tt-card-head">
                      <h2>{day}</h2>
                      <span>{rows.length} {rows.length === 1 ? 'session' : 'sessions'}</span>
                    </div>
                    <div className="finder-day-rows">
                      {rows.map((entry, idx) => (
                        <div key={`${day}-${idx}`} className="finder-timetable-row">
                          <div className="finder-tt-time tabular">
                            {entry.start && entry.end
                              ? `${formatTime12(entry.start)} – ${formatTime12(entry.end)}`
                              : 'Unvalidated time'}
                          </div>
                          <div className="finder-tt-main">
                            <strong>{entry.subject}</strong>
                            <div className="finder-tt-sub">
                              <span>{entry.classroomId || entry.venueRaw}</span>
                              {entry.facultyCodes?.length > 0 && (
                                <span> · {entry.facultyCodes.join(', ')}</span>
                              )}
                            </div>
                          </div>
                          <span className={`finder-slot-badge status-${entry.status.toLowerCase()}`}>
                            {entry.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* ==================== ROOM DAY SHEET / MODAL ==================== */}
      {selectedRoom && (
        <div
          className="cf-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeRoomDayModal();
          }}
        >
          <div
            className="cf-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-day-modal-title"
            id="room-day-modal"
          >
            <div className="cf-sheet-head">
              <div>
                <span className="cf-sheet-code">{selectedRoom.classroomId}</span>
                <h2 id="room-day-modal-title" className="cf-sheet-title">
                  {selectedRoom.displayName}
                </h2>
                <p className="cf-sheet-sub">
                  {formatShortDate(roomDayData?.date || (activeView === 'grid' && validGridDate ? validGridDate : atDate))}
                  {roomDayData?.dayKind && roomDayData.dayKind !== 'teaching'
                    ? ` · ${formatDayKind(roomDayData.dayKind)}`
                    : ''}
                  {roomDayData?.label ? ` · ${roomDayData.label}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="cf-sheet-close"
                onClick={closeRoomDayModal}
                aria-label="Close room schedule"
              >
                &times;
              </button>
            </div>

            <div className="cf-sheet-body">
              {roomDayLoading ? (
                <div className="cf-state-card is-compact">
                  <div className="practice-spinner" />
                </div>
              ) : roomDayError ? (
                <div className="cf-state-card is-compact">
                  <p className="cf-state-desc">{roomDayError.message}</p>
                </div>
              ) : roomDayData ? (
                <>
                  {roomDayData.gaps?.length > 0 && (
                    <div className="cf-gaps-block">
                      <h3 className="cf-sheet-section-title">No scheduled class (09:00–19:00)</h3>
                      <div className="cf-gaps-list">
                        {roomDayData.gaps.map((g, i) => (
                          <span key={i} className="cf-gap-pill tabular">
                            {formatTime12(g.start)} – {formatTime12(g.end)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="cf-classes-block">
                    <h3 className="cf-sheet-section-title">
                      Scheduled classes ({roomDayData.classes?.length || 0})
                    </h3>
                    {!roomDayData.classes?.length ? (
                      <p className="cf-empty-inline">No classes scheduled on this date.</p>
                    ) : (
                      <div className="finder-day-rows">
                        {roomDayData.classes.map((cls, idx) => (
                          <div key={idx} className="finder-timetable-row">
                            <div className="finder-tt-time tabular">
                              {formatTime12(cls.start)} – {formatTime12(cls.end)}
                            </div>
                            <div className="finder-tt-main">
                              <strong>{cls.subject}</strong>
                              <div className="finder-tt-sub">
                                <span>
                                  {cls.course}
                                  {cls.semester ? ` · Sem ${cls.semester}` : ''}
                                  {cls.section ? ` · Sec ${cls.section}` : ''}
                                </span>
                                {cls.facultyCodes?.length > 0 && (
                                  <span> · {cls.facultyCodes.join(', ')}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClassroomFinder;
