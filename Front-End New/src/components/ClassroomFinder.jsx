import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchRooms,
  fetchFreeRooms,
  fetchRoomGrid,
  fetchRoomDay,
  fetchCohorts,
  fetchTimetable,
} from '../services/prosperoApi';
import {
  getRoomsFixture,
  getFreeRoomsFixture,
  getRoomGridFixture,
  getRoomDayFixture,
  getCohortsFixture,
  getTimetableFixture,
} from '../data/prosperoFixtures';

const VENUE_LABELS = {
  CLASSROOM: 'Classroom',
  COMPUTER_LAB: 'Computer Lab',
  SPECIALIZED_LAB: 'Specialized Lab',
  WORKSHOP: 'Workshop',
  DRAWING_HALL: 'Drawing Hall',
  SEMINAR_HALL: 'Seminar Hall',
  SPORTS_OUTDOOR: 'Sports / Outdoor',
  NON_PHYSICAL: 'Non-Physical',
  COMPOSITE_OTHER: 'Other Venue',
};

const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function toLocalDatetimeInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function toIsoWithIstOffset(localDatetimeStr) {
  if (!localDatetimeStr) return undefined;
  return `${localDatetimeStr}:00+05:30`;
}

function ClassroomFinder({ theme, onToggleTheme, onBack, onBackToLanding }) {
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'grid' | 'timetable'
  const [useFixtureFallback, setUseFixtureFallback] = useState(false);

  // Filters & query controls
  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'free'
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [venueFilter, setVenueFilter] = useState('all');
  const [atLocal, setAtLocal] = useState('2026-12-08T15:15');
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [gridDate, setGridDate] = useState('2026-12-08');

  // Directory + Free Rooms state
  const [dirLoading, setDirLoading] = useState(true);
  const [dirError, setDirError] = useState(null);
  const [allRooms, setAllRooms] = useState([]);
  const [freeData, setFreeData] = useState(null);

  // Room Day Modal state
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomDayLoading, setRoomDayLoading] = useState(false);
  const [roomDayError, setRoomDayError] = useState(null);
  const [roomDayData, setRoomDayData] = useState(null);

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

  const selectedDateOnly = useMemo(() => {
    if (atLocal && atLocal.includes('T')) return atLocal.split('T')[0];
    return gridDate;
  }, [atLocal, gridDate]);

  // Fetch Directory + Free Rooms
  useEffect(() => {
    if (activeTab !== 'directory') return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setDirLoading(true);
      setDirError(null);
      const atIso = toIsoWithIstOffset(atLocal);

      if (useFixtureFallback) {
        const rData = getRoomsFixture();
        const fData = getFreeRoomsFixture({ at: atIso, minutes: durationMinutes });
        if (!cancelled) {
          setAllRooms(rData.rooms || []);
          setFreeData(fData);
          setDirLoading(false);
        }
        return;
      }

      try {
        const [rData, fData] = await Promise.all([
          fetchRooms({ signal: controller.signal }),
          fetchFreeRooms({ at: atIso, minutes: durationMinutes }, { signal: controller.signal }),
        ]);
        if (!cancelled) {
          setAllRooms(rData.rooms || []);
          setFreeData(fData);
        }
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setDirError(err);
      } finally {
        if (!cancelled) setDirLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTab, useFixtureFallback, atLocal, durationMinutes, reloadTick]);

  // Fetch Daily Grid
  useEffect(() => {
    if (activeTab !== 'grid') return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setGridLoading(true);
      setGridError(null);

      if (useFixtureFallback) {
        if (!cancelled) {
          setGridData(getRoomGridFixture({ date: gridDate }));
          setGridLoading(false);
        }
        return;
      }

      try {
        const data = await fetchRoomGrid({ date: gridDate }, { signal: controller.signal });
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
  }, [activeTab, useFixtureFallback, gridDate, reloadTick]);

  // Fetch Cohorts
  useEffect(() => {
    if (activeTab !== 'timetable') return undefined;
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setCohortsLoading(true);
      setCohortsError(null);

      if (useFixtureFallback) {
        const data = getCohortsFixture();
        const list = data.cohorts || [];
        if (!cancelled) {
          setCohorts(list);
          setSelectedCohortKey((prev) => {
            if (prev || list.length === 0) return prev;
            const defaultIdx = list.findIndex(
              (c) => c.course === 'B.Tech CSE' && c.semester === 5 && c.section === 'A'
            );
            const first = list[defaultIdx >= 0 ? defaultIdx : 0];
            return `${first.course}|${first.semester ?? ''}|${first.section ?? ''}`;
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
  }, [activeTab, useFixtureFallback, reloadTick]);

  // Fetch selected cohort timetable
  useEffect(() => {
    if (activeTab !== 'timetable' || !selectedCohortKey) return undefined;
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

      if (useFixtureFallback) {
        if (!cancelled) {
          setTimetableData(getTimetableFixture({ course, semester, section: section || null }));
          setTimetableLoading(false);
        }
        return;
      }

      try {
        const data = await fetchTimetable({ course, semester, section }, { signal: controller.signal });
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
  }, [activeTab, selectedCohortKey, useFixtureFallback, reloadTick]);

  // Open Room Day detail modal
  const openRoomDayModal = useCallback(
    async (roomObj) => {
      setSelectedRoom(roomObj);
      setRoomDayLoading(true);
      setRoomDayError(null);
      setRoomDayData(null);

      const dateForRoom = activeTab === 'grid' ? gridDate : selectedDateOnly;

      if (useFixtureFallback) {
        setRoomDayData(getRoomDayFixture(roomObj.classroomId, { date: dateForRoom }));
        setRoomDayLoading(false);
        return;
      }

      try {
        const data = await fetchRoomDay(roomObj.classroomId, { date: dateForRoom });
        setRoomDayData(data);
      } catch (err) {
        setRoomDayError(err);
      } finally {
        setRoomDayLoading(false);
      }
    },
    [activeTab, gridDate, selectedDateOnly, useFixtureFallback]
  );

  // Merge `/v2/rooms` inventory with `/v2/rooms/free` availability
  const freeRoomMap = useMemo(() => {
    const map = new Map();
    if (freeData?.rooms) {
      freeData.rooms.forEach((r) => map.set(r.classroomId, r));
    }
    return map;
  }, [freeData]);

  const mergedRooms = useMemo(() => {
    const baseList = allRooms.length > 0 ? allRooms : freeData?.rooms || [];
    return baseList.map((r) => {
      const freeMatch = freeRoomMap.get(r.classroomId);
      return {
        ...r,
        isFreeAtMoment: Boolean(freeMatch),
        freeUntil: freeMatch ? freeMatch.freeUntil : null,
      };
    });
  }, [allRooms, freeData, freeRoomMap]);

  const buildingOptions = useMemo(() => {
    const set = new Set();
    mergedRooms.forEach((r) => {
      if (r.building) set.add(r.building);
    });
    return [...set].sort();
  }, [mergedRooms]);

  const floorOptions = useMemo(() => {
    const set = new Set();
    mergedRooms.forEach((r) => {
      if (r.floor) set.add(r.floor);
    });
    return [...set].sort();
  }, [mergedRooms]);

  const venueOptions = useMemo(() => {
    const set = new Set();
    mergedRooms.forEach((r) => {
      if (r.venueType) set.add(r.venueType);
    });
    return [...set].sort();
  }, [mergedRooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedRooms.filter((r) => {
      if (availabilityFilter === 'free' && !r.isFreeAtMoment) return false;
      if (buildingFilter !== 'all' && (r.building || '__none__') !== buildingFilter) return false;
      if (floorFilter !== 'all' && (r.floor || '__none__') !== floorFilter) return false;
      if (venueFilter !== 'all' && r.venueType !== venueFilter) return false;
      if (q) {
        const hay = `${r.classroomId} ${r.displayName} ${r.building || ''} ${r.floor || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedRooms, availabilityFilter, buildingFilter, floorFilter, venueFilter, searchQuery]);

  const groupedTimetable = useMemo(() => {
    if (!timetableData?.entries) return [];
    const groups = new Map();
    DAYS_ORDER.forEach((d) => groups.set(d, []));
    timetableData.entries.forEach((entry) => {
      if (!groups.has(entry.day)) groups.set(entry.day, []);
      groups.get(entry.day).push(entry);
    });
    return [...groups.entries()].filter(([, rows]) => rows.length > 0);
  }, [timetableData]);

  const resetFilters = () => {
    setSearchQuery('');
    setAvailabilityFilter('all');
    setBuildingFilter('all');
    setFloorFilter('all');
    setVenueFilter('all');
  };

  const renderApiErrorBanner = (err, onRetry) => (
    <div className="dashboard-card finder-state-card finder-error-card" role="alert" id="rooms-error-state">
      <div className="finder-state-badge error">{err.code || 'API_ERROR'}</div>
      <h3 className="card-title-main">Unable to load live Classroom Finder data</h3>
      <p className="card-title-sub" style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
        {err.message}
      </p>
      <div className="finder-state-actions">
        <button type="button" className="filter-badge-btn" onClick={onRetry}>
          Retry Live /v2 API
        </button>
        <button
          type="button"
          className="start-practice-btn finder-fallback-btn"
          onClick={() => setUseFixtureFallback(true)}
          id="rooms-load-fixture-btn"
        >
          Load Sample Fixture Preview (api/test/fixtures)
        </button>
      </div>
    </div>
  );

  return (
    <div className="selector-page-container" id="classroom-finder-page">
      {/* TOP HEADER */}
      <header className="dash-header" id="rooms-header">
        <div className="dash-header__left">
          <div
            className="logo-container"
            onClick={onBackToLanding}
            title="Go back to campus landing page"
          >
            <div className="logo-icon-wrapper">
              <svg className="logo-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M4 19.5V15a2 2 0 0 1 2-2h14M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V17" />
                <path d="M6 2v11" />
              </svg>
            </div>
            <span className="logo-text">BitHub</span>
          </div>
        </div>

        <div className="dash-header__right">
          <button
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme mode"
            id="rooms-theme-toggle"
          >
            {theme === 'light' ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="toggle-icon">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="toggle-icon">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span className="theme-toggle-slider">
              <span className="theme-toggle-knob" />
            </span>
          </button>

          <button
            className="campus-select-btn cgpa-back-header-btn"
            onClick={onBack}
            id="rooms-back-btn"
          >
            <svg className="campus-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Back to Subjects</span>
          </button>
        </div>
      </header>

      <main className="selector-main-content cgpa-main-content">
        {/* Hero Box */}
        <div className="subject-header-box cgpa-header-box">
          <div className="subject-meta-left">
            <div className="math-logo-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="math-logo-svg">
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
                <path d="M9 10h.01M15 10h.01" />
              </svg>
            </div>
            <div className="subject-titles">
              <h1 className="subject-title-name cgpa-programme-title">Classroom Finder</h1>
              <div className="subject-title-sub">
                <span>BIT Mesra Jaipur</span>
                <span className="bullet-separator">•</span>
                <span>M3 Room Availability, Daily Grid &amp; Timetables</span>
              </div>
            </div>
          </div>

          <div className="cgpa-header-actions">
            <button
              type="button"
              className="back-subjects-btn cgpa-change-prog-btn"
              onClick={() => setUseFixtureFallback((prev) => !prev)}
              id="rooms-source-toggle-btn"
            >
              {useFixtureFallback ? 'Sample Fixtures (Switch to Live)' : 'Live /v2 API'}
            </button>
          </div>

          <div className="subject-header-hills" aria-hidden="true">
            <svg viewBox="0 0 250 120" className="hills-svg" preserveAspectRatio="none">
              <path d="M0,120 C50,40 120,80 180,30 C210,5 240,40 250,20 L250,120 Z" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.6" />
              <path d="M30,120 C80,60 140,100 200,50 C225,30 245,60 250,50" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
            </svg>
          </div>
        </div>

        {/* Sample Fixture Indicator Banner */}
        {useFixtureFallback && (
          <div className="cgpa-data-notice is-partial" role="status" id="rooms-fixture-banner">
            <strong>Development Fallback Active — Sample Fixture Data</strong>
            <p>
              Displaying static sample responses from <code>api/test/fixtures/rooms/</code> because the
              live <code>/v2</code> router is unavailable on the current backend. Building, floor, and
              capacity fields are <code>null</code> where unpopulated in the inventory fixture.
            </p>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="finder-tabs-bar" role="tablist" aria-label="Classroom Finder Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'directory'}
            className={`finder-tab-btn ${activeTab === 'directory' ? 'active' : ''}`}
            onClick={() => setActiveTab('directory')}
            id="tab-rooms-directory"
          >
            Rooms &amp; Availability
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'grid'}
            className={`finder-tab-btn ${activeTab === 'grid' ? 'active' : ''}`}
            onClick={() => setActiveTab('grid')}
            id="tab-rooms-grid"
          >
            Daily Room Grid
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'timetable'}
            className={`finder-tab-btn ${activeTab === 'timetable' ? 'active' : ''}`}
            onClick={() => setActiveTab('timetable')}
            id="tab-rooms-timetable"
          >
            Cohort Timetable
          </button>
        </div>

        {/* ==================== TAB 1: DIRECTORY & FREE ROOMS ==================== */}
        {activeTab === 'directory' && (
          <>
            <section className="dashboard-card finder-controls-card">
              <div className="finder-filters-grid">
                <div className="cgpa-field-group finder-search-span">
                  <label htmlFor="rooms-search-input" className="cgpa-field-label">
                    Search Classroom or Building
                  </label>
                  <input
                    id="rooms-search-input"
                    type="search"
                    className="finder-text-input"
                    placeholder="Search e.g. CR-04, Classroom 11..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-availability-select" className="cgpa-field-label">
                    Availability
                  </label>
                  <select
                    id="rooms-availability-select"
                    className="cgpa-select-input"
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                  >
                    <option value="all">All Classrooms</option>
                    <option value="free">No Scheduled Class (Free)</option>
                  </select>
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-building-select" className="cgpa-field-label">
                    Building
                  </label>
                  <select
                    id="rooms-building-select"
                    className="cgpa-select-input"
                    value={buildingFilter}
                    onChange={(e) => setBuildingFilter(e.target.value)}
                  >
                    <option value="all">
                      {buildingOptions.length === 0 ? 'All (Not tagged in data)' : 'All Buildings'}
                    </option>
                    {buildingOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-floor-select" className="cgpa-field-label">
                    Floor
                  </label>
                  <select
                    id="rooms-floor-select"
                    className="cgpa-select-input"
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                  >
                    <option value="all">
                      {floorOptions.length === 0 ? 'All (Not tagged in data)' : 'All Floors'}
                    </option>
                    {floorOptions.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-venue-select" className="cgpa-field-label">
                    Venue Type
                  </label>
                  <select
                    id="rooms-venue-select"
                    className="cgpa-select-input"
                    value={venueFilter}
                    onChange={(e) => setVenueFilter(e.target.value)}
                  >
                    <option value="all">All Types</option>
                    {venueOptions.map((vt) => (
                      <option key={vt} value={vt}>
                        {VENUE_LABELS[vt] || vt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-at-input" className="cgpa-field-label">
                    Check At Time (IST)
                  </label>
                  <input
                    id="rooms-at-input"
                    type="datetime-local"
                    className="finder-text-input"
                    value={atLocal}
                    onChange={(e) => setAtLocal(e.target.value)}
                  />
                </div>

                <div className="cgpa-field-group">
                  <label htmlFor="rooms-duration-select" className="cgpa-field-label">
                    Free Window
                  </label>
                  <select
                    id="rooms-duration-select"
                    className="cgpa-select-input"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  >
                    <option value={15}>15 mins</option>
                    <option value={30}>30 mins</option>
                    <option value={50}>50 mins (1 period)</option>
                    <option value={100}>100 mins (2 periods)</option>
                    <option value={180}>180 mins</option>
                  </select>
                </div>
              </div>

              <div className="finder-quick-row">
                <button
                  type="button"
                  className="filter-badge-btn"
                  onClick={() => setAtLocal(toLocalDatetimeInputValue(new Date()))}
                >
                  Use Current Time
                </button>
                <button
                  type="button"
                  className="filter-badge-btn"
                  onClick={() => setAtLocal('2026-12-08T15:15')}
                >
                  Sample Teaching Day (Dec 8)
                </button>
                <button
                  type="button"
                  className="filter-badge-btn"
                  onClick={() => setAtLocal('2026-12-25T15:15')}
                  id="rooms-holiday-preset-btn"
                >
                  Sample Holiday (Dec 25)
                </button>
              </div>
            </section>

            {/* Day Kind / Warning Banners */}
            {!dirLoading && !dirError && freeData && (
              <>
                {freeData.dayKind !== 'teaching' && (
                  <div className="cgpa-data-notice is-partial" role="status" id="rooms-daykind-banner">
                    <strong>
                      {freeData.dayKind.toUpperCase()}: {freeData.label || freeData.day}
                    </strong>
                    <p>
                      {freeData.warning ||
                        'Regular timetable classes are not scheduled on this dayKind; all listed rooms have no scheduled class.'}
                    </p>
                  </div>
                )}
                {freeData.warning && freeData.dayKind === 'teaching' && (
                  <div className="cgpa-data-notice is-missing" role="status">
                    <strong>Timetable Notice</strong>
                    <p>{freeData.warning}</p>
                  </div>
                )}
                {!freeData.calendarKnown && (
                  <div className="cgpa-data-notice is-partial" role="status">
                    <strong>Calendar Entry Missing</strong>
                    <p>No academic calendar row exists for {freeData.day}; assumed a normal teaching day.</p>
                  </div>
                )}
              </>
            )}

            {/* Loading / Error / Empty / Results */}
            {dirLoading ? (
              <div className="dashboard-card finder-state-card" id="rooms-loading-state">
                <div className="practice-spinner" style={{ margin: '0 auto' }} />
                <p className="card-title-sub">Loading classroom inventory and availability...</p>
              </div>
            ) : dirError ? (
              renderApiErrorBanner(dirError, triggerReload)
            ) : filteredRooms.length === 0 ? (
              <div className="dashboard-card finder-state-card" id="rooms-empty-state">
                <h3 className="card-title-main">No classrooms match your filters</h3>
                <p className="card-title-sub">
                  Try clearing your search text, switching availability back to All Classrooms, or
                  picking a different time.
                </p>
                <div className="finder-state-actions">
                  <button type="button" className="filter-badge-btn" onClick={resetFilters}>
                    Reset Filters
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="finder-results-meta">
                  <span>
                    Showing <strong>{filteredRooms.length}</strong> classroom(s) ·{' '}
                    <strong>{freeRoomMap.size}</strong> with no scheduled class at selected time
                  </span>
                  {freeData && (
                    <span className="finder-meta-muted">
                      {freeData.day} ({freeData.dayKind}) · {freeData.term}
                    </span>
                  )}
                </div>

                <div className="finder-cards-grid" id="rooms-cards-grid">
                  {filteredRooms.map((room) => (
                    <article
                      key={room.classroomId}
                      className={`dashboard-card finder-room-card ${
                        room.isFreeAtMoment ? 'is-free' : ''
                      }`}
                    >
                      <div className="finder-card-top">
                        <div>
                          <span className="cgpa-code-pill">{room.classroomId}</span>
                          <h3 className="finder-card-title">{room.displayName}</h3>
                        </div>
                        <span
                          className={`finder-status-pill ${
                            room.isFreeAtMoment ? 'status-free' : 'status-busy'
                          }`}
                        >
                          {room.isFreeAtMoment
                            ? room.freeUntil
                              ? `No class · until ${room.freeUntil}`
                              : 'No further class today'
                            : 'Scheduled class'}
                        </span>
                      </div>

                      <div className="finder-card-details">
                        <div className="finder-detail-row">
                          <span className="finder-detail-lbl">Type</span>
                          <span>{VENUE_LABELS[room.venueType] || room.venueType || 'Classroom'}</span>
                        </div>
                        <div className="finder-detail-row">
                          <span className="finder-detail-lbl">Building</span>
                          <span>{room.building || 'Not specified'}</span>
                        </div>
                        <div className="finder-detail-row">
                          <span className="finder-detail-lbl">Floor</span>
                          <span>{room.floor || 'Not specified'}</span>
                        </div>
                        <div className="finder-detail-row">
                          <span className="finder-detail-lbl">Capacity</span>
                          <span>{room.capacity ? `${room.capacity} seats` : 'Not specified'}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="subject-selection-btn finder-card-action"
                        onClick={() => openRoomDayModal(room)}
                        id={`view-room-${room.classroomId.toLowerCase()}`}
                      >
                        <span className="btn-primary-title" style={{ fontSize: '0.92rem' }}>
                          View Day Schedule
                        </span>
                        <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    </article>
                  ))}
                </div>

                {/* Honest Data Basis Footer */}
                {freeData && (
                  <footer className="dashboard-card light-cream-card finder-basis-footer" id="rooms-basis-footer">
                    <div>
                      <strong>Availability Basis ({freeData.term})</strong>
                      <p>
                        Counted timetable slots: <strong>{freeData.basis.countedSlots}</strong> · Excluded
                        unvalidated slots: <strong>{freeData.basis.excludedUnvalidatedSlots}</strong>
                      </p>
                    </div>
                    <span className="finder-meta-muted">
                      Timetable updated: {new Date(freeData.timetableUpdatedAt).toLocaleString()} ·
                      &ldquo;No scheduled class&rdquo; reflects academic timetable entries only.
                    </span>
                  </footer>
                )}
              </>
            )}
          </>
        )}

        {/* ==================== TAB 2: DAILY ROOM GRID ==================== */}
        {activeTab === 'grid' && (
          <>
            <section className="dashboard-card finder-controls-card">
              <div className="cgpa-controls-row">
                <div className="cgpa-semester-select-wrap">
                  <label htmlFor="grid-date-input" className="cgpa-field-label">
                    Select Date
                  </label>
                  <input
                    id="grid-date-input"
                    type="date"
                    className="finder-text-input"
                    value={gridDate}
                    onChange={(e) => setGridDate(e.target.value)}
                  />
                </div>
                {gridData && (
                  <div className="finder-meta-muted">
                    <strong>{gridData.day}</strong> ({gridData.dayKind}) · {gridData.term}
                  </div>
                )}
              </div>
            </section>

            {gridLoading ? (
              <div className="dashboard-card finder-state-card">
                <div className="practice-spinner" style={{ margin: '0 auto' }} />
                <p className="card-title-sub">Loading daily room grid...</p>
              </div>
            ) : gridError ? (
              renderApiErrorBanner(gridError, triggerReload)
            ) : !gridData || !gridData.rooms?.length ? (
              <div className="dashboard-card finder-state-card">
                <h3 className="card-title-main">No grid data available</h3>
                <p className="card-title-sub">No rooms returned for {gridDate}.</p>
              </div>
            ) : (
              <div className="dashboard-card cgpa-scorecard-card">
                <div className="finder-grid-scroll">
                  <table className="finder-grid-table" id="rooms-daily-grid-table">
                    <thead>
                      <tr>
                        <th className="finder-grid-sticky-col">Room</th>
                        {gridData.slots.map((s) => (
                          <th key={`${s.start}-${s.end}`}>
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
                              className={`finder-grid-cell ${
                                cell.state === 'class' ? 'cell-busy' : 'cell-free'
                              }`}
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
          </>
        )}

        {/* ==================== TAB 3: COHORT TIMETABLE ==================== */}
        {activeTab === 'timetable' && (
          <>
            <section className="dashboard-card finder-controls-card">
              <div className="cgpa-controls-row">
                <div className="cgpa-semester-select-wrap" style={{ maxWidth: '520px' }}>
                  <label htmlFor="cohort-select" className="cgpa-field-label">
                    Select Academic Cohort (Course · Semester · Section)
                  </label>
                  <select
                    id="cohort-select"
                    className="cgpa-select-input"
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
            </section>

            {cohortsLoading || timetableLoading ? (
              <div className="dashboard-card finder-state-card">
                <div className="practice-spinner" style={{ margin: '0 auto' }} />
                <p className="card-title-sub">Loading cohort timetable...</p>
              </div>
            ) : cohortsError ? (
              renderApiErrorBanner(cohortsError, triggerReload)
            ) : timetableError ? (
              renderApiErrorBanner(timetableError, triggerReload)
            ) : !timetableData || groupedTimetable.length === 0 ? (
              <div className="dashboard-card finder-state-card">
                <h3 className="card-title-main">No timetable entries found</h3>
                <p className="card-title-sub">Select another cohort to view scheduled classes.</p>
              </div>
            ) : (
              <div className="finder-timetable-days" id="cohort-timetable-list">
                {groupedTimetable.map(([day, rows]) => (
                  <section key={day} className="dashboard-card">
                    <div className="card-header" style={{ justifyContent: 'space-between' }}>
                      <h3 className="card-title-main">{day}</h3>
                      <span className="cgpa-code-pill">{rows.length} session(s)</span>
                    </div>
                    <div className="finder-day-rows">
                      {rows.map((entry, idx) => (
                        <div key={`${day}-${idx}`} className="finder-timetable-row">
                          <div className="finder-tt-time">
                            {entry.start && entry.end ? `${entry.start} – ${entry.end}` : 'Unvalidated time'}
                          </div>
                          <div className="finder-tt-main">
                            <strong>{entry.subject}</strong>
                            <div className="finder-tt-sub">
                              <span>Venue: {entry.classroomId || entry.venueRaw}</span>
                              {entry.facultyCodes?.length > 0 && (
                                <span> · Faculty: {entry.facultyCodes.join(', ')}</span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`finder-slot-badge status-${entry.status.toLowerCase()}`}
                          >
                            {entry.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* ==================== ROOM DAY SCHEDULE MODAL ==================== */}
      {selectedRoom && (
        <div
          className="notes-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRoom(null);
          }}
        >
          <div className="notes-modal-container finder-modal-container" role="dialog" aria-modal="true" id="room-day-modal">
            <div className="notes-modal-header">
              <div className="notes-modal-title">
                <span className="cgpa-code-pill" style={{ alignSelf: 'flex-start' }}>
                  {selectedRoom.classroomId}
                </span>
                <h3 className="card-title-main" style={{ marginTop: '4px' }}>
                  {selectedRoom.displayName} — Day Schedule
                </h3>
                <span className="card-title-sub">
                  Date: {roomDayData?.date || (activeTab === 'grid' ? gridDate : selectedDateOnly)}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedRoom(null)}
                aria-label="Close room schedule modal"
              >
                &times;
              </button>
            </div>

            <div className="finder-modal-body">
              {roomDayLoading ? (
                <div className="finder-state-card" style={{ padding: '2rem' }}>
                  <div className="practice-spinner" style={{ margin: '0 auto' }} />
                </div>
              ) : roomDayError ? (
                <div className="finder-state-card">
                  <p className="cgpa-input-error">{roomDayError.message}</p>
                </div>
              ) : roomDayData ? (
                <>
                  {roomDayData.gaps?.length > 0 && (
                    <div className="finder-gaps-box">
                      <strong>Open Intervals (09:00–19:00):</strong>
                      <div className="finder-gaps-pills">
                        {roomDayData.gaps.map((g, i) => (
                          <span key={i} className="finder-status-pill status-free">
                            {g.start} – {g.end}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <h4 className="cgpa-field-label" style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>
                    Scheduled Classes ({roomDayData.classes?.length || 0})
                  </h4>
                  {!roomDayData.classes?.length ? (
                    <p className="card-title-sub">No classes scheduled on this date.</p>
                  ) : (
                    <div className="finder-day-rows">
                      {roomDayData.classes.map((cls, idx) => (
                        <div key={idx} className="finder-timetable-row">
                          <div className="finder-tt-time">
                            {cls.start} – {cls.end}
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
                                <span> · Faculty: {cls.facultyCodes.join(', ')}</span>
                              )}
                            </div>
                          </div>
                          <span className={`finder-slot-badge status-${cls.status.toLowerCase()}`}>
                            {cls.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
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
