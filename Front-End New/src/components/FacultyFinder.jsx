import { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchFacultyList, fetchFacultyStatus } from '../services/prosperoApi';
import { getFacultyListFixture, getFacultyStatusFixture } from '../data/prosperoFixtures';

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

function FacultyFinder({ theme, onToggleTheme, onBack, onBackToLanding }) {
  const [useFixtureFallback, setUseFixtureFallback] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [atLocal, setAtLocal] = useState('2026-12-08T09:20');
  const [fixtureScenario, setFixtureScenario] = useState('default'); // 'default' | 'away'

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [facultyItems, setFacultyItems] = useState([]);

  // Faculty detail modal state
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [detailData, setDetailData] = useState(null);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      const atIso = toIsoWithIstOffset(atLocal);
      const q = searchQuery.trim() || undefined;
      const dept = deptFilter !== 'all' ? deptFilter : undefined;

      if (useFixtureFallback) {
        const res = getFacultyListFixture({ q, dept });
        const items = (res.items || []).map((item) => {
          if (fixtureScenario === 'away' && item.facultyCode === 'ABM') {
            return getFacultyStatusFixture('ABM', { scenario: 'away' }) || item;
          }
          return item;
        });
        if (!cancelled) {
          setFacultyItems(items);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await fetchFacultyList({ q, dept, at: atIso }, { signal: controller.signal });
        if (!cancelled) setFacultyItems(res.items || []);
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
  }, [useFixtureFallback, searchQuery, deptFilter, atLocal, fixtureScenario, reloadTick]);

  const openFacultyDetail = useCallback(
    async (item) => {
      setSelectedFaculty(item);
      setDetailLoading(true);
      setDetailError(null);
      setDetailData(null);

      if (useFixtureFallback) {
        const res = getFacultyStatusFixture(item.facultyCode, { scenario: fixtureScenario });
        setDetailData(res || item);
        setDetailLoading(false);
        return;
      }

      try {
        const res = await fetchFacultyStatus(item.facultyCode, {
          at: toIsoWithIstOffset(atLocal),
        });
        setDetailData(res);
      } catch (err) {
        setDetailError(err);
      } finally {
        setDetailLoading(false);
      }
    },
    [useFixtureFallback, fixtureScenario, atLocal]
  );

  const departmentOptions = useMemo(() => {
    const set = new Set();
    facultyItems.forEach((f) => {
      if (f.department) set.add(f.department);
    });
    return [...set].sort();
  }, [facultyItems]);

  const visibleItems = useMemo(() => {
    if (stateFilter === 'all') return facultyItems;
    return facultyItems.filter((f) => f.state === stateFilter);
  }, [facultyItems, stateFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setDeptFilter('all');
    setStateFilter('all');
  };

  return (
    <div className="selector-page-container" id="faculty-finder-page">
      {/* TOP HEADER */}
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

      <main className="selector-main-content cgpa-main-content">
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
                <span>M4 Consented Faculty Directory &amp; Live Status</span>
              </div>
            </div>
          </div>

          <div className="cgpa-header-actions">
            <button
              type="button"
              className="back-subjects-btn cgpa-change-prog-btn"
              onClick={() => setUseFixtureFallback((prev) => !prev)}
              id="faculty-source-toggle-btn"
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

        {/* Sample Fixture & Privacy Notice */}
        {useFixtureFallback ? (
          <div className="cgpa-data-notice is-partial" role="status" id="faculty-sample-notice">
            <strong>Sample Fixture Data — Not Verified Real Faculty Information</strong>
            <p>
              Faculty names, codes (<code>ABT</code>, <code>ABM</code>, <code>SAMPLE2</code>), and
              departments displayed below are placeholder sample records from{' '}
              <code>api/test/fixtures/faculty/</code> for frontend preview. In production, only
              verified faculty members with granted consent appear.
            </p>
          </div>
        ) : (
          <div className="cgpa-data-notice" role="note">
            <strong>Faculty Visibility &amp; Consent</strong>
            <p>
              Only verified faculty members who have opted in (<code>consent = granted</code>) appear
              in results, limited to their chosen visibility tier (<code>status_only</code>,{' '}
              <code>status_and_room</code>, or <code>full_timetable</code>).
            </p>
          </div>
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
                className="finder-text-input"
                placeholder="Search by name or initials (e.g. Sample Faculty ABT)..."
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
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="cgpa-field-group">
              <label htmlFor="faculty-state-select" className="cgpa-field-label">
                Current Status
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
              onClick={() => setAtLocal(toLocalDatetimeInputValue(new Date()))}
            >
              Use Current Time
            </button>
            {useFixtureFallback && (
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
            <div className="finder-state-badge error">{error.code || 'API_ERROR'}</div>
            <h3 className="card-title-main">Unable to load live Faculty Finder data</h3>
            <p className="card-title-sub" style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
              {error.message}
            </p>
            <div className="finder-state-actions">
              <button type="button" className="filter-badge-btn" onClick={triggerReload}>
                Retry Live /v2 API
              </button>
              <button
                type="button"
                className="start-practice-btn finder-fallback-btn"
                onClick={() => setUseFixtureFallback(true)}
                id="faculty-load-fixture-btn"
              >
                Load Sample Fixture Preview (api/test/fixtures)
              </button>
            </div>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="dashboard-card finder-state-card" id="faculty-empty-state">
            <h3 className="card-title-main">No matching faculty members found</h3>
            <p className="card-title-sub">
              No consented faculty records match your search or filters. Teachers who have not opted
              in are omitted from directory responses.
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
                Showing <strong>{visibleItems.length}</strong> faculty record(s)
              </span>
              {useFixtureFallback && <span className="finder-meta-muted">Sample Fixture Mode</span>}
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
                      <div>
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
                          <span>Hidden (Status Only visibility)</span>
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

      {/* ==================== FACULTY DETAIL MODAL ==================== */}
      {selectedFaculty && (
        <div
          className="notes-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedFaculty(null);
          }}
        >
          <div className="notes-modal-container finder-modal-container" role="dialog" aria-modal="true" id="faculty-detail-modal">
            <div className="notes-modal-header">
              <div className="notes-modal-title">
                <span className="cgpa-code-pill" style={{ alignSelf: 'flex-start' }}>
                  {selectedFaculty.facultyCode}
                </span>
                <h3 className="card-title-main" style={{ marginTop: '4px' }}>
                  {detailData?.name || selectedFaculty.name}
                </h3>
                <span className="card-title-sub">
                  {detailData?.department || selectedFaculty.department || 'Department not listed'}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedFaculty(null)}
                aria-label="Close faculty detail modal"
              >
                &times;
              </button>
            </div>

            <div className="finder-modal-body">
              {detailLoading ? (
                <div className="finder-state-card" style={{ padding: '2rem' }}>
                  <div className="practice-spinner" style={{ margin: '0 auto' }} />
                </div>
              ) : detailError ? (
                <div className="finder-state-card">
                  <p className="cgpa-input-error">{detailError.message}</p>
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
                    <p className="card-title-sub" style={{ marginTop: '0.85rem' }}>
                      This faculty member shares status only. Room and daily schedule are not
                      exposed under their consent setting.
                    </p>
                  )}

                  {detailData.visibility !== 'status_only' && (
                    <div className="finder-card-details" style={{ marginTop: '1rem' }}>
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
                    <div style={{ marginTop: '1.2rem' }}>
                      <h4 className="cgpa-field-label" style={{ marginBottom: '0.5rem' }}>
                        Today&rsquo;s Classes ({detailData.today?.length || 0})
                      </h4>
                      {!detailData.today?.length ? (
                        <p className="card-title-sub">No classes scheduled today.</p>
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
