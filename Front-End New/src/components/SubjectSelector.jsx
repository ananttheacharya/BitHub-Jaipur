import { useState, useEffect, useMemo } from 'react';
import CreatorsSection from './CreatorsSection';
import subjectsSnapshot from '../data/subjectsSnapshot.json';
import { fetchEvents, fetchFreeRooms } from '../services/prosperoApi';
import { BIT_JAIPUR_EVENTS_SEED } from '../data/clubsAndLfSeed';

const SEMESTER_ORDER = {
  1: ['MA24101', 'EC24101', 'CH24101', 'CE24101', 'ME24101'],
  2: ['CS24101', 'MA24103', 'PH24101', 'EE24101', 'BE24101'],
  3: ['CS24201', 'CS24205', 'EC24203', 'MA24205', 'AI24201', 'MT24131'],
};

function buildSemestersFromSnapshot(snapshot) {
  const bySem = { 1: [], 2: [], 3: [] };
  const all = Object.values(snapshot?.subjects || {});
  for (const sub of all) {
    if (!sub || !sub.semester) continue;
    if (!bySem[sub.semester]) bySem[sub.semester] = [];
    bySem[sub.semester].push(sub);
  }
  const result = {};
  for (const semKey of Object.keys(bySem).sort((a, b) => Number(a) - Number(b))) {
    const sem = Number(semKey);
    const preferred = SEMESTER_ORDER[sem] || [];
    const sorted = [...bySem[sem]].sort((a, b) => {
      const ia = preferred.indexOf(a.code);
      const ib = preferred.indexOf(b.code);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.code.localeCompare(b.code);
    });
    result[sem] = sorted.map((sub, i) => ({
      idx: String(i + 1).padStart(2, '0'),
      name: sub.name,
      code: sub.code,
    }));
  }
  return result;
}

const SEMESTERS = buildSemestersFromSnapshot(subjectsSnapshot);
const SEMESTER_NUMS = Object.keys(SEMESTERS).map(Number).sort((a, b) => a - b);

function SubjectSelector({
  onSelectSubject,
  onOpenClassroomFinder,
  onOpenFacultyFinder,
  onOpenClubs,
  onOpenLabsHub,
  onNotify,
  activeSemester: controlledSemester,
  onChangeSemester,
  theme,
  headerSlot,
}) {
  const [internalSemester, setInternalSemester] = useState(1);
  const activeSemester = controlledSemester ?? internalSemester;
  const setActiveSemester = onChangeSemester || setInternalSemester;

  // Subtle live room glance + nearest upcoming club event ("Next up" chip)
  const [roomGlance, setRoomGlance] = useState(null);
  const [nextEvent, setNextEvent] = useState(() => BIT_JAIPUR_EVENTS_SEED[0] || null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchFreeRooms({ minutes: 50 }, { signal: controller.signal })
      .then((data) => {
        if (cancelled || !data) return;
        const outside = /outside college hours/i.test(data.warning || '');
        if (outside) {
          setRoomGlance({ outside: true, count: 0 });
        } else if (Array.isArray(data.rooms)) {
          setRoomGlance({ outside: false, count: data.rooms.length });
        }
      })
      .catch(() => {
        // Silent fallback: keep the chip clean without alarming offline banners
      });

    fetchEvents({ limit: 1 }, { signal: controller.signal })
      .then((data) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.items) && data.items.length > 0) {
          setNextEvent(data.items[0]);
        }
      })
      .catch(() => {
        // Keep seed event quietly when API is offline
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const subjects = SEMESTERS[activeSemester] || SEMESTERS[1] || [];
  const isSem3 = activeSemester === 3;
  const labCode = activeSemester === 1 ? 'LAB-SEM1' : activeSemester === 2 ? 'LAB-SEM2' : 'LAB-ALL';

  // The page may be served as /bit-jaipur (clean URL, no trailing slash), so build sub-app URLs from pathname
  const { dsaHref, dsdHref } = useMemo(() => {
    const basePath = window.location.pathname.replace(/(\/index\.html)?\/?$/, '');
    const apiParam = import.meta.env.VITE_API_BASE_URL
      ? `&api=${encodeURIComponent(import.meta.env.VITE_API_BASE_URL)}`
      : '';
    return {
      dsaHref: `${basePath}/dsa/?from=bithub&theme=${theme}${apiParam}`,
      dsdHref: `${basePath}/dsd/?from=bithub&theme=${theme}`,
    };
  }, [theme]);

  const handleSpotlightMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="ph-page" id="selector-page-container">
      {headerSlot}

      <main className="ph-wrap" id="selector-main-content">
        {/* Quiet Quick-Glance Strip */}
        <div className="ph-glance-bar">
          <div className="ph-glance-chips">
            {onOpenClassroomFinder && (
              <button
                type="button"
                className="ph-glance-chip"
                onClick={onOpenClassroomFinder}
                id="btn-classroom-finder"
              >
                <span
                  className={`ph-glance-dot ${roomGlance && !roomGlance.outside && roomGlance.count > 0 ? 'is-live' : ''}`}
                  aria-hidden="true"
                />
                <span className="ph-muted">Classrooms ·</span>
                <strong>
                  {roomGlance
                    ? roomGlance.outside
                      ? 'Outside hours'
                      : `${roomGlance.count} with no class now`
                    : 'Check availability'}
                </strong>
                <span className="ph-chip-arrow" aria-hidden="true">&rarr;</span>
              </button>
            )}

            {onOpenFacultyFinder && (
              <button
                type="button"
                className="ph-glance-chip is-secondary"
                onClick={onOpenFacultyFinder}
                id="btn-faculty-finder"
              >
                <span>Faculty</span>
                <span className="ph-chip-arrow" aria-hidden="true">&rarr;</span>
              </button>
            )}

            {onOpenClubs && nextEvent && (
              <button
                type="button"
                className="ph-glance-chip is-nextup"
                onClick={() => onOpenClubs(nextEvent.clubSlug)}
                id="btn-next-up-event"
                title={`${nextEvent.clubName}: ${nextEvent.title}`}
              >
                <span className="ph-muted ph-nowrap">Next ·</span>
                <strong className="ph-chip-truncate">
                  {nextEvent.clubName === 'Google Developer Groups' ? 'GDG' : nextEvent.clubName} · {nextEvent.title}
                </strong>
                <span className="ph-chip-arrow" aria-hidden="true">&rarr;</span>
              </button>
            )}
          </div>

          <span className="ph-pill plain mono ph-campus-tag">BIT Jaipur</span>
        </div>

        {/* Page Title */}
        <header className="ph-hero-head">
          <h1 className="ph-title">Course Material</h1>
          <p className="ph-sub">Pick a subject. Syllabus-verified notes, PYQs &amp; practice.</p>
        </header>

        {/* Two-Column Asymmetric Spread: Notebook + Elastic-Banded Labs Journal */}
        <section className="ph-spread" aria-label="Course Material and Labs">
          {/* LEFT: Ring-Bound Folder-Tab Notebook */}
          <div className="ph-notebook-wrap">
            <div className="ph-notebook-tabs" role="tablist" aria-label="Semester selector">
              {SEMESTER_NUMS.map((sem) => (
                <button
                  key={sem}
                  type="button"
                  id={`tab-sem-${sem}`}
                  role="tab"
                  aria-selected={activeSemester === sem}
                  className={`ph-nb-tab ${activeSemester === sem ? 'active' : ''}`}
                  onClick={() => setActiveSemester(sem)}
                >
                  Sem {sem}
                </button>
              ))}
            </div>

            <div className="ph-notebook-sheet" role="tabpanel" aria-label={`Semester ${activeSemester} subjects`}>
              <div className="ph-notebook-margin" aria-hidden="true">
                <span className="ph-binder-hole" />
                <span className="ph-binder-hole" />
                <span className="ph-binder-hole" />
                <span className="ph-binder-hole" />
                <span className="ph-binder-hole" />
                <span className="ph-binder-hole" />
              </div>

              <div className="ph-notebook-body">
                <div className="ph-notebook-head">
                  <h2 className="ph-notebook-title">Sem {activeSemester} Subjects</h2>
                  <span className="ph-pill plain mono">{subjects.length} courses</span>
                </div>

                <div className="ph-subject-list">
                  {subjects.map((sub) => (
                    <button
                      key={sub.code}
                      type="button"
                      id={`btn-${sub.code.toLowerCase()}`}
                      className="ph-nb-row ph-spotlight"
                      onPointerMove={handleSpotlightMove}
                      onClick={() => onSelectSubject(sub.code)}
                    >
                      <span className="ph-nb-idx tabular">{sub.idx}</span>
                      <span className="ph-nb-name">{sub.name}</span>
                      <span className="ph-nb-code">{sub.code}</span>
                      <svg
                        className="ph-nb-chev"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  ))}
                </div>

                <div className="ph-nb-footer">
                  <button
                    type="button"
                    className="ph-more-tag"
                    onClick={() => onNotify?.('Semesters 4–8 courses are coming soon!')}
                  >
                    More courses...
                  </button>
                </div>
              </div>
            </div>

            <div className="ph-more-note" aria-hidden="true">
              <svg width="20" height="16" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M18 1C12 1 6 5 4 14M4 14L1 9.5M4 14L9 12" />
              </svg>
              <span>Semesters 4–8 coming soon</span>
            </div>
          </div>

          {/* RIGHT: Hardcover Elastic-Banded LABS Journal */}
          <aside
            className="ph-labs-journal ph-spotlight"
            id="labs-journal"
            aria-label="Labs and Simulators"
            onPointerMove={handleSpotlightMove}
          >
            <div className="ph-journal-strap" aria-hidden="true" />

            <div className="ph-labs-head">
              <div>
                <h2 className="ph-labs-title">LABS</h2>
                <p className="ph-labs-sub">Simulators, practical guides &amp; practice</p>
              </div>
              <span className="ph-pill">Sem {activeSemester}</span>
            </div>

            <div className="ph-labs-list">
              {isSem3 ? (
                <>
                  <a className="ph-labs-entry" href={dsaHref} id="btn-dsa">
                    <span className="ph-labs-num tabular">01</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">DSA</span>
                      <span className="ph-labs-entry-desc">
                        Animated slides, visualizers, past papers &amp; practice
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </a>

                  <a className="ph-labs-entry" href={dsdHref} id="btn-dsd-lab">
                    <span className="ph-labs-num tabular">02</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">DSD Lab</span>
                      <span className="ph-labs-entry-desc">
                        Breadboard &amp; trainer-kit simulator · 22 experiments
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </a>

                  <button
                    type="button"
                    className="ph-labs-entry"
                    id="btn-labs-sem3"
                    onClick={() => onSelectSubject('LAB-ALL')}
                  >
                    <span className="ph-labs-num tabular">03</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">Sem 1 &amp; 2 Practical Guides</span>
                      <span className="ph-labs-entry-desc">
                        Manuals, lab files, PPS judge &amp; viva prep
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="ph-labs-entry"
                    id={`btn-labs-sem${activeSemester}`}
                    onClick={() => onSelectSubject(labCode)}
                  >
                    <span className="ph-labs-num tabular">01</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">Practical Guides &amp; Viva</span>
                      <span className="ph-labs-entry-desc">
                        Manuals, lab files &amp; viva prep for Semester {activeSemester}
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </button>

                  <a className="ph-labs-entry" href={dsdHref} id="btn-dsd-lab">
                    <span className="ph-labs-num tabular">02</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">DSD Lab</span>
                      <span className="ph-labs-entry-desc">
                        Breadboard &amp; trainer-kit simulator · 22 experiments
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </a>

                  <a className="ph-labs-entry" href={dsaHref} id="btn-dsa">
                    <span className="ph-labs-num tabular">03</span>
                    <div className="ph-labs-copy">
                      <span className="ph-labs-entry-title">DSA</span>
                      <span className="ph-labs-entry-desc">
                        Animated slides, visualizers, past papers &amp; practice
                      </span>
                    </div>
                    <span className="ph-labs-arrow" aria-hidden="true">&rsaquo;</span>
                  </a>
                </>
              )}
            </div>

            <div className="ph-labs-foot">
              <button
                type="button"
                className="ph-btn-primary"
                onClick={() => (onOpenLabsHub ? onOpenLabsHub() : onSelectSubject(labCode))}
              >
                Open Labs &amp; Practice Hub &rarr;
              </button>
            </div>
          </aside>
        </section>
      </main>

      <CreatorsSection />

      <footer className="ph-site-footer">
        <span>© 2025–2026 Birla Institute of Technology, Jaipur · Team BitHub</span>
      </footer>
    </div>
  );
}

export default SubjectSelector;
