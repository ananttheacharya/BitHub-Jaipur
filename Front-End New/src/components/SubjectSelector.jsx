import { useState, useEffect } from 'react';
import CreatorsSection from './CreatorsSection';

function SubjectSelector({
  onSelectSubject,
  onOpenCgpaCalculator,
  onOpenClassroomFinder,
  onOpenFacultyFinder,
  onBackToLanding,
  theme,
  onToggleTheme,
}) {
  const [campusDropdownOpen, setCampusDropdownOpen] = useState(false);
  const [activeSemester, setActiveSemester] = useState(1);

  // Detect real mobile screen
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const semester1Subjects = [
    { name: "Mathematics 1", code: "MA24101" },
    { name: "Basics of Electronic Engineering", code: "EC24101", shortName: "Electronic" },
    { name: "Chemistry", code: "CH24101" },
    { name: "Environmental Sciences", code: "CE24101" },
    { name: "Basics of Mechanical Engineering", code: "ME24101", shortName: "Mechanical" }
  ];

  const semester2Subjects = [
    { name: "Programming for Problem Solving", code: "CS24101", shortName: "Programming" },
    { name: "Mathematics 2", code: "MA24103" },
    { name: "Physics", code: "PH24101" },
    { name: "Basics of Electrical Engineering", code: "EE24101", shortName: "Electrical" },
    { name: "Biological Science for Engineers", code: "BE24101", shortName: "Biology" }
  ];

  const closeDropdowns = () => {
    setCampusDropdownOpen(false);
  };

  return (
    <div className="selector-page-container" onClick={closeDropdowns} id="selector-page-container">
      
      {/* ============================================================
          TOP HEADER
          ============================================================ */}
      <header className="dash-header" id="selector-header">
        <div className="dash-header__left">
          {/* Logo */}
          <div className="logo-container" onClick={onBackToLanding} title="Go back to campus landing page">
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
          {/* Light/Dark Toggle Switch */}
          <button 
            className="theme-toggle-btn" 
            onClick={(e) => { e.stopPropagation(); onToggleTheme(); }}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme mode"
            id="theme-toggle-button"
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


          {/* CGPA Calculator Button */}
          {onOpenCgpaCalculator && (
            <button
              className="campus-select-btn cgpa-nav-btn"
              onClick={(e) => { e.stopPropagation(); onOpenCgpaCalculator(); }}
              title="Open BIT Mesra CGPA Calculator"
              id="open-cgpa-calculator-btn"
            >
              <svg className="campus-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <line x1="8" y1="6" x2="16" y2="6" />
                <line x1="8" y1="10" x2="8" y2="10.01" />
                <line x1="12" y1="10" x2="12" y2="10.01" />
                <line x1="16" y1="10" x2="16" y2="10.01" />
                <line x1="8" y1="14" x2="8" y2="14.01" />
                <line x1="12" y1="14" x2="12" y2="14.01" />
                <line x1="16" y1="14" x2="16" y2="14.01" />
                <line x1="8" y1="18" x2="12" y2="18" />
                <line x1="16" y1="18" x2="16" y2="18.01" />
              </svg>
              <span>CGPA Calculator</span>
            </button>
          )}

          {/* Campus Selector Dropdown (matches visual drawing) */}
          <div className="campus-dropdown-container" onClick={(e) => e.stopPropagation()}>
            <button 
              className={`campus-select-btn ${campusDropdownOpen ? 'active' : ''}`}
              onClick={() => { setCampusDropdownOpen(!campusDropdownOpen); }}
              id="campus-dropdown-trigger"
            >
              <svg className="campus-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Jaipur Campus</span>
              <svg className="arrow-down-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {campusDropdownOpen && (
              <div className="campus-dropdown-menu" id="campus-dropdown-menu">
                <div className="campus-dropdown-item active">Jaipur Campus (Active)</div>
                <div className="campus-dropdown-item" onClick={() => { onBackToLanding(); }}>
                  Change Campus
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ============================================================
          MAIN BODY LAYOUT (TWO COLUMNS AS PER THE SKETCH)
          ============================================================ */}
      <main className="selector-main-content" id="selector-main-content">
        <h1 className="selector-main-title">Select Course Material</h1>
        
        {isMobile ? (
          <div className="mobile-semester-selector">
            <p className="mobile-semester-prompt">Select your semester</p>
            
            {/* Segmented Control */}
            <div className="semester-segmented-control">
              <button 
                className={`segmented-btn ${activeSemester === 1 ? 'active' : ''}`}
                onClick={() => setActiveSemester(1)}
              >
                Semester 1
              </button>
              <button 
                className={`segmented-btn ${activeSemester === 2 ? 'active' : ''}`}
                onClick={() => setActiveSemester(2)}
              >
                Semester 2
              </button>
            </div>

            {/* Redesigned Slimmer Subjects List */}
            <div className="mobile-subjects-list">
              {(activeSemester === 1 ? semester1Subjects : semester2Subjects).map(sub => {
                // Generate a beautiful 2-letter badge for the subject
                const badgeText = sub.code.substring(0, 2);
                return (
                  <button 
                    key={sub.code} 
                    className="mobile-subject-btn"
                    onClick={() => onSelectSubject(sub.code)}
                    id={`btn-mobile-${sub.code.toLowerCase()}`}
                  >
                    <div className="mobile-btn-left">
                      <div className={`mobile-subject-badge badge-${badgeText.toLowerCase()}`}>
                        {badgeText}
                      </div>
                      <div className="mobile-btn-info">
                        <span className="mobile-subject-name">{sub.name}</span>
                        <span className="mobile-subject-code">{sub.code}</span>
                      </div>
                    </div>
                    <svg className="mobile-btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                );
              })}

              {/* Labs Button (Redesigned for Mobile) */}
              <button 
                className="mobile-subject-btn mobile-labs-btn"
                onClick={() => onSelectSubject(activeSemester === 1 ? "LAB-SEM1" : "LAB-SEM2")}
                id={`btn-mobile-labs-sem${activeSemester}`}
              >
                <div className="mobile-btn-left">
                  <div className="mobile-subject-badge badge-labs">
                    LB
                  </div>
                  <div className="mobile-btn-info">
                    <span className="mobile-subject-name">LABS (Semester {activeSemester})</span>
                    <span className="mobile-subject-code">Practical Guides & Viva Voice</span>
                  </div>
                </div>
                <div className="labs-indicator-dot" />
                <svg className="mobile-btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>
        ) : (
          <div className="semester-columns-grid">
            
            {/* COLUMN 1: SEMESTER 1 */}
            <section className="semester-column-card" id="semester-1-column">
              <div className="semester-pill-header">
                <span>Semester 1</span>
              </div>
              
              <div className="subjects-button-list">
                {semester1Subjects.map(sub => (
                  <button 
                    key={sub.code} 
                    className="subject-selection-btn"
                    onClick={() => onSelectSubject(sub.code)}
                    id={`btn-${sub.code.toLowerCase()}`}
                  >
                    <div className="btn-content-left">
                      <span className="btn-primary-title">{sub.shortName || sub.name}</span>
                      <span className="btn-secondary-code">{sub.code}</span>
                    </div>
                    <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                ))}

                {/* Bottom Extra Labs Button */}
                <button 
                  className="subject-selection-btn labs-btn-accent"
                  onClick={() => onSelectSubject("LAB-SEM1")}
                  id="btn-labs-sem1"
                >
                  <div className="btn-content-left">
                    <span className="btn-primary-title">LABS (Semester 1)</span>
                    <span className="btn-secondary-code">Practical Guides & Viva voice</span>
                  </div>
                  <div className="labs-indicator-dot" />
                  <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </section>

            {/* COLUMN 2: SEMESTER 2 */}
            <section className="semester-column-card" id="semester-2-column">
              <div className="semester-pill-header">
                <span>Semester 2</span>
              </div>

              <div className="subjects-button-list">
                {semester2Subjects.map(sub => (
                  <button 
                    key={sub.code} 
                    className="subject-selection-btn"
                    onClick={() => onSelectSubject(sub.code)}
                    id={`btn-${sub.code.toLowerCase()}`}
                  >
                    <div className="btn-content-left">
                      <span className="btn-primary-title">{sub.shortName || sub.name}</span>
                      <span className="btn-secondary-code">{sub.code}</span>
                    </div>
                    <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                ))}

                {/* Bottom Extra Labs Button */}
                <button 
                  className="subject-selection-btn labs-btn-accent"
                  onClick={() => onSelectSubject("LAB-SEM2")}
                  id="btn-labs-sem2"
                >
                  <div className="btn-content-left">
                    <span className="btn-primary-title">LABS (Semester 2)</span>
                    <span className="btn-secondary-code">Practical Guides & Viva voice</span>
                  </div>
                  <div className="labs-indicator-dot" />
                  <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </section>

          </div>
        )}

        {/* DSA (CS24201) learning site and DSD lab simulator: static sites served from public/dsa and public/dsd */}
        <section className="dsd-entry-section" id="dsd-entry-section">
          <a
            className="subject-selection-btn labs-btn-accent dsd-entry-btn"
            // the page may be served as /bit-jaipur (no trailing slash), so build the link from the pathname; the backend address is handed over so the site needs no rebuild when it moves
            href={`${window.location.pathname.replace(/(\/index\.html)?\/?$/, '')}/dsa/?from=bithub&theme=${theme}${import.meta.env.VITE_API_BASE_URL ? `&api=${encodeURIComponent(import.meta.env.VITE_API_BASE_URL)}` : ''}`}
            id="btn-dsa"
          >
            <div className="dsd-entry-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="5" r="2.5" />
                <circle cx="5.5" cy="18" r="2.5" />
                <circle cx="18.5" cy="18" r="2.5" />
                <path d="M10.8 7.200 6.800 15.800M13.2 7.200l4 8.600" />
              </svg>
            </div>
            <div className="btn-content-left">
              <span className="btn-primary-title dsd-entry-title">DSA</span>
              <span className="btn-secondary-code">Data Structures &amp; Algorithms · animated slides, visualizers, past papers &amp; practice</span>
            </div>
            <div className="labs-indicator-dot" />
            <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </a>
          <a
            className="subject-selection-btn labs-btn-accent dsd-entry-btn"
            // page may be served as /bit-jaipur (clean URL, no slash), so "./dsd/" would resolve to /dsd/
            href={`${window.location.pathname.replace(/(\/index\.html)?\/?$/, '')}/dsd/?from=bithub&theme=${theme}`}
            id="btn-dsd-lab"
          >
            <div className="dsd-entry-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="7" y="4" width="10" height="16" rx="1.5" />
                <path d="M4 7h3M4 11h3M4 15h3M17 7h3M17 11h3M17 15h3" />
              </svg>
            </div>
            <div className="btn-content-left">
              <span className="btn-primary-title dsd-entry-title">DSD</span>
              <span className="btn-secondary-code">Digital System Design Lab · breadboard &amp; trainer-kit simulator</span>
            </div>
            <div className="labs-indicator-dot" />
            <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </a>

          {onOpenClassroomFinder && (
            <button
              type="button"
              className="subject-selection-btn labs-btn-accent dsd-entry-btn"
              onClick={onOpenClassroomFinder}
              id="btn-classroom-finder"
            >
              <div className="dsd-entry-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
                </svg>
              </div>
              <div className="btn-content-left">
                <span className="btn-primary-title dsd-entry-title">CLASSROOMS</span>
                <span className="btn-secondary-code">Classroom Finder (M3) · free rooms, daily room grid &amp; cohort timetables</span>
              </div>
              <div className="labs-indicator-dot" />
              <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}

          {onOpenFacultyFinder && (
            <button
              type="button"
              className="subject-selection-btn labs-btn-accent dsd-entry-btn"
              onClick={onOpenFacultyFinder}
              id="btn-faculty-finder"
            >
              <div className="dsd-entry-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div className="btn-content-left">
                <span className="btn-primary-title dsd-entry-title">FACULTY</span>
                <span className="btn-secondary-code">Faculty Finder (M4) · consented teacher status, room &amp; today&rsquo;s schedule</span>
              </div>
              <div className="labs-indicator-dot" />
              <svg className="btn-arrow-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}
        </section>
      </main>

      <CreatorsSection />
    </div>
  );
}

export default SubjectSelector;
