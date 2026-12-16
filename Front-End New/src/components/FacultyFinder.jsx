import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { fetchFacultyList, fetchFacultyStatus } from '../services/prosperoApi';

const IS_DEV = Boolean(import.meta.env.DEV);
const IST_TIMEZONE = 'Asia/Kolkata';

const STATE_META = {
  in_class: { label: 'In Class', className: 'state-in-class' },
  away: { label: 'Away', className: 'state-away' },
  no_class: { label: 'No Class Scheduled', className: 'state-no-class' },
  outside_hours: { label: 'Outside Hours', className: 'state-outside' },
};

const VISIBILITY_LABELS = {
  status_only: 'Status Only',
  status_and_room: 'Status & Room',
  full_timetable: 'Full Timetable',
};

function getIstDatetimeInputValue(date = new Date()) {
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
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

function toIsoWithIstOffset(localDatetimeStr) {
  if (!localDatetimeStr) return undefined;
  const trimmed = String(localDatetimeStr).trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return undefined;
  return `${match[1]}T${match[2]}:${match[3]}:${match[4] || '00'}+05:30`;
}

async function loadFixturesModule() {
  if (!import.meta.env.DEV) return null;
  return import('../data/prosperoFixtures');
}

function FacultyFinder({ theme, onToggleTheme, onBack, onBackToLanding, headerSlot }) {
  const [useFixtureFallback, setUseFixtureFallback] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [atLocal, setAtLocal] = useState(() => getIstDatetimeInputValue(new Date()));
  const [fixtureScenario, setFixtureScenario] = useState('default'); // 'default' | 'away'

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [facultyItems, setFacultyItems] = useState([]);
  const [knownDepartments, setKnownDepartments] = useState([]);

  // Faculty detail modal state (abortable + request-ID guarded)
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const detailAbortRef = useRef(null);
  const detailReqIdRef = useRef(0);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = useCallback(() => setReloadTick((n) => n + 1), []);

  // Debounce search input (~250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().slice(0, 60));
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const closeFacultyDetail = useCallback(() => {
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
      detailAbortRef.current = null;
    }
    detailReqIdRef.current += 1;
    setSelectedFaculty(null);
    setDetailLoading(false);
  }, []);

  useEffect(() => {
    if (!selectedFaculty) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeFacultyDetail();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFaculty, closeFacultyDetail]);

  useEffect(() => {
    return () => {
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, []);

  const mergeKnownDepartments = useCallback((items) => {
    const incoming = (items || []).map((f) => f.department).filter(Boolean);
    if (incoming.length === 0) return;
    setKnownDepartments((prev) => {
      const nextSet = new Set([...prev, ...incoming]);
      if (nextSet.size === prev.length) return prev;
      return [...nextSet].sort((a, b) => a.localeCompare(b));
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      const atIso = toIsoWithIstOffset(atLocal);
      const q = debouncedQuery || undefined;
      const dept = deptFilter !== 'all' ? deptFilter : undefined;

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (cancelled || !fx) return;
        const res = fx.getFacultyListFixture({ q, dept });
        const items = (res.items || []).map((item) => {
          if (fixtureScenario === 'away' && item.facultyCode === 'ABM') {
            return fx.getFacultyStatusFixture('ABM', { scenario: 'away' }) || item;
          }
          return item;
        });
        setFacultyItems(items);
        mergeKnownDepartments(items);
        setLoading(false);
        return;
      }

      try {
        const res = await fetchFacultyList({ q, dept, at: atIso }, { signal: controller.signal });
        if (!cancelled) {
          const items = res.items || [];
          setFacultyItems(items);
          mergeKnownDepartments(items);
        }
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [useFixtureFallback, debouncedQuery, deptFilter, atLocal, fixtureScenario, reloadTick, mergeKnownDepartments]);

  const openFacultyDetail = useCallback(
    async (item) => {
      if (detailAbortRef.current) detailAbortRef.current.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      const reqId = detailReqIdRef.current + 1;
      detailReqIdRef.current = reqId;

      setSelectedFaculty(item);
      setDetailLoading(true);
      setDetailError(null);
      setDetailData(null);

      if (IS_DEV && useFixtureFallback) {
        const fx = await loadFixturesModule();
        if (detailReqIdRef.current === reqId && fx) {
          const res = fx.getFacultyStatusFixture(item.facultyCode, { scenario: fixtureScenario });
          setDetailData(res || item);
          setDetailLoading(false);
        }
        return;
      }

      try {
        const res = await fetchFacultyStatus(
          item.facultyCode,
          { at: toIsoWithIstOffset(atLocal) },
          { signal: controller.signal }
        );
        if (detailReqIdRef.current === reqId) setDetailData(res);
      } catch (err) {
        if (detailReqIdRef.current === reqId && err.name !== 'AbortError') {
          setDetailError(err);
        }
      } finally {
        if (detailReqIdRef.current === reqId) setDetailLoading(false);
      }
    },
    [useFixtureFallback, fixtureScenario, atLocal]
  );

  const switchSource = useCallback((nextFixture) => {
    setKnownDepartments([]);
    setDeptFilter('all');
    setUseFixtureFallback(nextFixture);
    if (nextFixture) {
      setAtLocal('2026-12-08T09:20');
    } else {
      setAtLocal(getIstDatetimeInputValue(new Date()));
    }
  }, []);

  const visibleItems = useMemo(() => {
    if (stateFilter === 'all') return facultyItems;
    return facultyItems.filter((f) => f.state === stateFilter);
  }, [facultyItems, stateFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setDeptFilter('all');
    setStateFilter('all');
  };

  const isAuthError = error?.status === 401;
  const canUseFixtures = IS_DEV && Boolean(error?.isUnavailable) && !isAuthError;

  return (
    <div className="selector-page-container ff-page" id="faculty-finder-page">
      {headerSlot || (
        <header className="dash-header" id="faculty-header">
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
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              aria-label="Toggle theme mode"
              id="faculty-theme-toggle"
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
              type="button"
              className="campus-select-btn cgpa-back-header-btn"
              onClick={onBack}
              id="faculty-back-btn"
            >
              <svg className="campus-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Subjects</span>
            </button>
          </div>
        </header>
      )}

      <main className="selector-main-content cgpa-main-content ff-main">
        {/* Hero Box */}
        <div className="subject-header-box cgpa-header-box">
          <div className="subject-meta-left">
            <div className="math-logo-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="math-logo-svg">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div className="subject-titles">
              <h1 className="subject-title-name cgpa-programme-title">Faculty Finder</h1>
              <div className="subject-title-sub">
                <span>BIT Mesra Jaipur</span>
                <span className="bullet-separator">•</span>
                <span>Consented Faculty Directory &amp; Live Status</span>
              </div>
            </div>
          </div>

          {IS_DEV && (
            <div className="cgpa-header-actions">
              <button
                type="button"
                className="back-subjects-btn cgpa-change-prog-btn"
                onClick={() => switchSource(!useFixtureFallback)}
                id="faculty-source-toggle-btn"
              >
                {useFixtureFallback ? 'Sample Fixtures (Switch to Live)' : 'Live /v2 API'}
              </button>
            </div>
          )}

          <div className="subject-header-hills" aria-hidden="true">
            <svg viewBox="0 0 250 120" className="hills-svg" preserveAspectRatio="none">
              <path d="M0,120 C50,40 120,80 180,30 C210,5 240,40 250,20 L250,120 Z" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.6" />
              <path d="M30,120 C80,60 140,100 200,50 C225,30 245,60 250,50" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
            </svg>
          </div>
        </div>

        {/* Sample Fixture Notice (dev only) */}
        {IS_DEV && useFixtureFallback ? (
          <div className="cgpa-data-notice is-partial" role="status" id="faculty-sample-notice">
            <strong>Sample Fixture Data — Dev Preview</strong>
            <p>
              Placeholder records from <code>api/test/fixtures/faculty/</code>. In live mode, only
              verified faculty who have opted in appear.
            </p>
          </div>
        ) : (
          <p className="ff-consent-line" role="note">
            Showing verified faculty who have opted in, limited to their chosen visibility tier.
          </p>
        )}

        {/* Search & Filters */}
        <section className="dashboard-card finder-controls-card">
          <div className="finder-filters-grid">
            <div className="cgpa-field-group finder-search-span">
              <label htmlFor="faculty-search-input" className="cgpa-field-label">
                Search Faculty Name or Code
              </label>
              <input
                id="faculty-search-input"
                type="search"
                maxLength={60}
                className="finder-text-input"
                placeholder="e.g. Name or code (ABT)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="cgpa-field-group">
              <label htmlFor="faculty-dept-select" className="cgpa-field-label">
                Department
              </label>
              <select
                id="faculty-dept-select"
                className="cgpa-select-input"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="all">All Departments</option>
                {knownDepartments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="cgpa-field-group">
              <label htmlFor="faculty-state-select" className="cgpa-field-label">
                Status
              </label>
              <select
                id="faculty-state-select"
                className="cgpa-select-input"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="in_class">In Class</option>
                <option value="away">Away</option>
                <option value="no_class">No Class Scheduled</option>
                <option value="outside_hours">Outside Hours</option>
              </select>
            </div>

            <div className="cgpa-field-group">
              <label htmlFor="faculty-at-input" className="cgpa-field-label">
                Check At Time (IST)
              </label>
              <input
                id="faculty-at-input"
                type="datetime-local"
                className="finder-text-input"
                value={atLocal}
                onChange={(e) => setAtLocal(e.target.value)}
              />
            </div>
          </div>

          <div className="finder-quick-row">
            <button
              type="button"
              className="filter-badge-btn"
              onClick={() => setAtLocal(getIstDatetimeInputValue(new Date()))}
            >
              Use Current Time
            </button>
            {(searchQuery || deptFilter !== 'all' || stateFilter !== 'all') && (
              <button type="button" className="filter-badge-btn" onClick={resetFilters}>
                Clear Filters
              </button>
            )}
            {IS_DEV && useFixtureFallback && (
              <button
                type="button"
                className={`filter-badge-btn ${fixtureScenario === 'away' ? 'filtered' : ''}`}
                onClick={() =>
                  setFixtureScenario((prev) => (prev === 'default' ? 'away' : 'default'))
                }
                id="faculty-away-scenario-btn"
              >
                {fixtureScenario === 'away'
                  ? 'Showing Sample Away Note (Switch to Default)'
                  : 'Preview Away State Fixture (ABM)'}
              </button>
            )}
          </div>
        </section>

        {/* Loading / Error / Empty / Results */}
        {loading ? (
          <div className="dashboard-card finder-state-card" id="faculty-loading-state">
            <div className="practice-spinner" style={{ margin: '0 auto' }} />
            <p className="card-title-sub">Searching consented faculty directory...</p>
          </div>
        ) : error ? (
          <div className="dashboard-card finder-state-card finder-error-card" role="alert" id="faculty-error-state">
            <div className="finder-state-badge error">
              {isAuthError ? 'SIGN IN REQUIRED' : error.code || 'API_ERROR'}
            </div>
            <h3 className="card-title-main">
              {isAuthError
                ? 'Institute sign-in required'
                : 'Unable to load live Faculty Finder data'}
            </h3>
            <p className="card-title-sub" style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
              {isAuthError
                ? 'Sign in with your @bitmesra.ac.in account to view the consented faculty directory.'
                : error.message}
            </p>
            <div className="finder-state-actions">
              <button type="button" className="filter-badge-btn" onClick={triggerReload}>
                Try again
              </button>
              {canUseFixtures && (
                <button
                  type="button"
                  className="start-practice-btn finder-fallback-btn"
                  onClick={() => switchSource(true)}
                  id="faculty-load-fixture-btn"
                >
                  Load Sample Fixture Preview
                </button>
              )}
            </div>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="dashboard-card finder-state-card" id="faculty-empty-state">
            <h3 className="card-title-main">No matching faculty members found</h3>
            <p className="card-title-sub">
              No consented faculty records match your search or filters.
            </p>
            <div className="finder-state-actions">
              <button type="button" className="filter-badge-btn" onClick={resetFilters}>
                Reset Search &amp; Filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="finder-results-meta">
              <span>
                Showing <strong>{visibleItems.length}</strong> faculty{' '}
                {visibleItems.length === 1 ? 'member' : 'members'}
              </span>
              {IS_DEV && useFixtureFallback && (
                <span className="finder-meta-muted">Sample Fixture Mode</span>
              )}
            </div>

            <div className="finder-cards-grid" id="faculty-cards-grid">
              {visibleItems.map((fac) => {
                const stateInfo = STATE_META[fac.state] || {
                  label: fac.state,
                  className: 'state-no-class',
                };
                const canShowRoom = fac.visibility !== 'status_only';
                return (
                  <article key={fac.facultyCode} className="dashboard-card finder-room-card">
                    <div className="finder-card-top">
                      <div className="ff-card-ident">
                        <span className="cgpa-code-pill">{fac.facultyCode}</span>
                        <h3 className="finder-card-title">{fac.name}</h3>
                        <p className="card-title-sub">
                          {fac.department || 'Department not listed'}
                        </p>
                      </div>
                      <span className={`finder-status-pill ${stateInfo.className}`}>
                        {stateInfo.label}
                      </span>
                    </div>

                    <div className="finder-faculty-status-box">
                      <strong>{fac.label}</strong>
                      <span className="finder-meta-muted">
                        Visibility: {VISIBILITY_LABELS[fac.visibility] || fac.visibility}
                      </span>
                    </div>

                    <div className="finder-card-details">
                      {canShowRoom ? (
                        <>
                          <div className="finder-detail-row">
                            <span className="finder-detail-lbl">Room</span>
                            <span>{fac.room || '—'}</span>
                          </div>
                          <div className="finder-detail-row">
                            <span className="finder-detail-lbl">Until</span>
                            <span>{fac.until || '—'}</span>
                          </div>
                        </>
                      ) : (
                        <div className="finder-detail-row">
                          <span className="finder-detail-lbl">Room Details</span>
                          <span>Hidden (Status Only)</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      className="subject-selection-btn finder-card-action"
                      onClick={() => openFacultyDetail(fac)}
                      id={`view-faculty-${fac.facultyCode.toLowerCase()}`}
                    >
                      <span className="btn-primary-title" style={{ fontSize: '0.92rem' }}>
                        View Status &amp; Details
                      </span>
                      <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* ==================== FACULTY DETAIL SHEET / MODAL ==================== */}
      {selectedFaculty && (
        <div
          className="cf-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFacultyDetail();
          }}
        >
          <div className="cf-sheet" role="dialog" aria-modal="true" id="faculty-detail-modal">
            <div className="cf-sheet-head">
              <div>
                <span className="cf-sheet-code">{selectedFaculty.facultyCode}</span>
                <h2 className="cf-sheet-title">
                  {detailData?.name || selectedFaculty.name}
                </h2>
                <p className="cf-sheet-sub">
                  {detailData?.department || selectedFaculty.department || 'Department not listed'}
                </p>
              </div>
              <button
                type="button"
                className="cf-sheet-close"
                onClick={closeFacultyDetail}
                aria-label="Close faculty detail modal"
              >
                &times;
              </button>
            </div>

            <div className="cf-sheet-body">
              {detailLoading ? (
                <div className="finder-state-card" style={{ padding: '2rem' }}>
                  <div className="practice-spinner" style={{ margin: '0 auto' }} />
                </div>
              ) : detailError ? (
                <div className="finder-state-card">
                  <p className="cgpa-input-error">
                    {detailError.status === 401
                      ? 'Sign in with your @bitmesra.ac.in account to view detailed status.'
                      : detailError.message}
                  </p>
                </div>
              ) : detailData ? (
                <>
                  <div className="finder-detail-summary">
                    <div>
                      <span className="cgpa-field-label">Current Status</span>
                      <p style={{ fontWeight: 700, fontSize: '1.02rem', marginTop: '4px' }}>
                        {detailData.label}
                      </p>
                    </div>
                    <span className="cgpa-code-pill">
                      {VISIBILITY_LABELS[detailData.visibility] || detailData.visibility}
                    </span>
                  </div>

                  {detailData.visibility === 'status_only' && (
                    <p className="card-title-sub">
                      This faculty member shares status only. Room and daily schedule are not
                      exposed under their consent setting.
                    </p>
                  )}

                  {detailData.visibility !== 'status_only' && (
                    <div className="finder-card-details">
                      <div className="finder-detail-row">
                        <span className="finder-detail-lbl">Current Room</span>
                        <span>{detailData.room || '—'}</span>
                      </div>
                      <div className="finder-detail-row">
                        <span className="finder-detail-lbl">Until</span>
                        <span>{detailData.until || '—'}</span>
                      </div>
                    </div>
                  )}

                  {detailData.visibility === 'full_timetable' && (
                    <div>
                      <h4 className="cf-sheet-section-title">
                        Today&rsquo;s Classes ({detailData.today?.length || 0})
                      </h4>
                      {!detailData.today?.length ? (
                        <p className="cf-empty-inline">No classes scheduled today.</p>
                      ) : (
                        <div className="finder-day-rows">
                          {detailData.today.map((cls, idx) => (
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
                                  <span> · Room: {cls.room || 'Not assigned'}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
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

export default FacultyFinder;
