import { useState, useMemo } from 'react';
import { LABS_REGISTRY, buildStaticSubAppUrl } from '../data/labsRegistry';

const SECTIONS = [
  { kind: 'simulator', title: 'Interactive Lab Simulators', sub: 'Virtual trainer kits, circuit solvers, titration benches & algorithm timelines' },
  { kind: 'judge', title: 'Coding Online Judge', sub: 'Run & verify C lab assignments directly in the browser' },
  { kind: 'practice', title: 'Module PYQ Practice', sub: 'Filtered previous-year questions with LaTeX solutions' },
  { kind: 'lab-files', title: 'Practical Guides & Lab Manuals', sub: 'Official manuals, observation sheets, CAD drawings & viva prep' },
];

function LabsHub({
  theme = 'light',
  initialSemester = 'all',
  onOpenLabFiles,
  onOpenPractice,
  onBack,
  headerSlot,
}) {
  const [semesterFilter, setSemesterFilter] = useState(initialSemester); // 'all' | 1 | 2 | 3

  const grouped = useMemo(() => {
    const filtered = LABS_REGISTRY.filter(
      (item) => semesterFilter === 'all' || item.semester === Number(semesterFilter)
    );
    return SECTIONS.map((sec) => ({
      ...sec,
      items: filtered.filter((item) => item.kind === sec.kind),
    })).filter((g) => g.items.length > 0);
  }, [semesterFilter]);

  return (
    <div className="ph-page" id="labs-hub-page">
      {headerSlot}

      <main className="ph-wrap">
        <div className="clubs-header-row">
          <div>
            <button type="button" className="ph-back-link" onClick={onBack}>
              &larr; Back to Home
            </button>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <span className="ph-pill">Labs &amp; Practice Hub</span>
              <span className="ph-pill plain mono">6 Simulators · Online Judge · PYQ Practice</span>
            </div>
            <h1 className="ph-title" style={{ marginTop: '8px' }}>Labs &amp; Practice</h1>
            <p className="ph-sub">
              Every virtual lab simulator, coding judge, practical manual, and module practice bank in one workbench.
            </p>
          </div>

          <div className="prospero-segmented" role="tablist" aria-label="Filter labs by semester">
            {[
              { id: 'all', label: 'All Sems' },
              { id: 1, label: 'Sem 1' },
              { id: 2, label: 'Sem 2' },
              { id: 3, label: 'Sem 3' },
            ].map((tab) => (
              <button
                key={String(tab.id)}
                type="button"
                role="tab"
                aria-selected={semesterFilter === tab.id}
                className={`prospero-seg-btn ${semesterFilter === tab.id ? 'active' : ''}`}
                onClick={() => setSemesterFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="labs-hub-sections">
          {grouped.map((group) => (
            <section key={group.kind} className="labs-hub-section" aria-label={group.title}>
              <div className="labs-hub-sec-head">
                <h2>{group.title}</h2>
                <p className="ph-muted">{group.sub}</p>
              </div>

              <div className="labs-hub-grid">
                {group.items.map((item) => {
                  const isStatic = Boolean(item.staticFolder);
                  const href = isStatic
                    ? buildStaticSubAppUrl(item.staticFolder, { theme, api: Boolean(item.includeApi) })
                    : null;

                  const cardBody = (
                    <>
                      <div className="labs-hub-card-top">
                        <span className="ph-pill mono">Sem {item.semester} · {item.subjectCode}</span>
                        <span className={`status-tag status-${item.status === 'live' ? 'approved' : 'pending'}`}>
                          {item.status}
                        </span>
                      </div>
                      <h3>{item.title}</h3>
                      <p className="ph-muted">{item.blurb}</p>
                      <div className="labs-hub-card-foot">
                        <span className="mono ph-muted" style={{ fontSize: '0.78rem' }}>{item.meta}</span>
                        <span className="labs-hub-launch">
                          {isStatic ? 'Launch Simulator →' : item.kind === 'practice' ? 'Practice Now →' : 'Open →'}
                        </span>
                      </div>
                    </>
                  );

                  if (isStatic) {
                    return (
                      <a key={item.id} href={href} className="prospero-card labs-hub-card is-simulator">
                        {cardBody}
                      </a>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="prospero-card labs-hub-card"
                      onClick={() => {
                        if (item.kind === 'practice') {
                          onOpenPractice?.(item.subjectCode);
                        } else {
                          onOpenLabFiles?.(item.labActionCode || `LAB-SEM${item.semester}`, item.labItemCode);
                        }
                      }}
                    >
                      {cardBody}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

export default LabsHub;
