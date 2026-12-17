/**
 * App.jsx — BitHub – Prospero Hash Router & State Controller
 *
 * Hash routes (Cloudflare Pages cleanUrls safe):
 *   (no hash)            → Campus Landing Page (or SubjectSelector if ?view=jaipur)
 *   #/                   → Subject Selector (Prospero Notebook Home)
 *   #/s/:code            → Subject Workspace (M7/M8)
 *   #/s/:code/m/:n       → Subject Module Workspace
 *   #/practice/:code     → Subject Practice Mode (?module=n)
 *   #/labs               → Unified Labs & Practice Hub (M6)
 *   #/labs/:labAction    → Practical Guides & CS24102 Judge
 *   #/clubs              → Clubs & Events Hub (M1)
 *   #/clubs/:slug        → Single Club Page (M1)
 *   #/events/:publicId   → Event Detail (M1)
 *   #/lost-found         → Lost & Found Board (M2)
 *   #/rooms              → Classroom Finder (M3)
 *   #/faculty            → Faculty Finder Directory (M4)
 *   #/faculty/me         → Faculty Self-Service Consent & Away (M4)
 *   #/gpa                → SGPA / CGPA Calculator (M5)
 */

import { useState, useCallback, useRef, useEffect, lazy, Suspense } from 'react';
import CampusCard from './components/CampusCard';
import Toast from './components/Toast';
import ProsperoHeader from './components/ProsperoHeader';
import AuthModal from './components/AuthModal';
import { ProsperoAuthProvider } from './services/authContext';

const SubjectSelector = lazy(() => import('./components/SubjectSelector'));
const JaipurDashboard = lazy(() => import('./components/JaipurDashboard'));
const LabDashboard = lazy(() => import('./components/LabDashboard'));
const LabsHub = lazy(() => import('./components/LabsHub'));
const CgpaCalculator = lazy(() => import('./components/CgpaCalculator'));
const ClassroomFinder = lazy(() => import('./components/ClassroomFinder'));
const FacultyFinder = lazy(() => import('./components/FacultyFinder'));
const ClubsHub = lazy(() => import('./components/ClubsHub'));
const LostFoundBoard = lazy(() => import('./components/LostFoundBoard'));
import confetti from 'canvas-confetti';

import jaipurImg from '../images/jaipur.png';
import mesraImg from '../images/mesra.png';

function parseHashRoute() {
  const rawHash = window.location.hash || '';
  const searchParams = new URLSearchParams(window.location.search);

  if (!rawHash || rawHash === '#') {
    if (searchParams.get('view') === 'jaipur') {
      return { view: 'subject-selector' };
    }
    return { view: 'landing' };
  }

  const withoutHash = rawHash.replace(/^#/, '');
  const [pathPart, queryPart = ''] = withoutHash.split('?');
  const hashQuery = new URLSearchParams(queryPart);
  const parts = pathPart.split('/').filter(Boolean);

  if (parts.length === 0) return { view: 'subject-selector' };

  const head = parts[0].toLowerCase();
  if (head === 'landing') return { view: 'landing' };
  if (head === 'rooms') return { view: 'classroom-finder' };
  if (head === 'faculty') {
    return { view: 'faculty-finder', selfService: parts[1]?.toLowerCase() === 'me' };
  }
  if (head === 'gpa' || head === 'cgpa') return { view: 'cgpa-calculator' };
  if (head === 'clubs') {
    return { view: 'clubs', clubSlug: parts[1] ? decodeURIComponent(parts[1]) : null };
  }
  if (head === 'events') {
    return { view: 'clubs', eventId: parts[1] ? decodeURIComponent(parts[1]) : null };
  }
  if (head === 'lost-found' || head === 'lf') return { view: 'lost-found' };
  if (head === 'labs') {
    if (parts[1]) {
      return {
        view: 'lab-files',
        subjectCode: decodeURIComponent(parts[1]).toUpperCase(),
        labCode: parts[2] ? decodeURIComponent(parts[2]).toUpperCase() : null,
      };
    }
    return { view: 'labs-hub' };
  }
  if (head === 's' && parts[1]) {
    const modNum = parts[2]?.toLowerCase() === 'm' && parts[3] ? Number(parts[3]) || null : null;
    return {
      view: 'subject-dashboard',
      subjectCode: decodeURIComponent(parts[1]).toUpperCase(),
      moduleNum: modNum,
      practice: false,
    };
  }
  if (head === 'practice' && parts[1]) {
    const modNum = hashQuery.get('module') ? Number(hashQuery.get('module')) || null : null;
    return {
      view: 'subject-dashboard',
      subjectCode: decodeURIComponent(parts[1]).toUpperCase(),
      moduleNum: modNum,
      practice: true,
    };
  }
  return { view: 'subject-selector' };
}

function setHash(path) {
  const target = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

function AppShell() {
  const [route, setRoute] = useState(() => parseHashRoute());
  const [theme, setTheme] = useState(() =>
    new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light'
  );
  const [activeSemester, setActiveSemester] = useState(1);

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const timerRef = useRef(null);
  const wobbleTimeoutRef = useRef(null);

  // Sync with browser hash navigation (back / forward / shared deep links)
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  /* Synchronize html theme attribute and browser theme-color with React state */
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#000000' : '#faf0e4');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const showToast = useCallback((message) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToastMessage(message);
    setToastVisible(true);
    timerRef.current = setTimeout(() => setToastVisible(false), 2800);
  }, []);

  const navigateHash = useCallback((hashPath) => {
    setHash(hashPath);
    setRoute(parseHashRoute());
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleProsperoNavigate = useCallback(
    (navId) => {
      if (navId === 'home') navigateHash('#/');
      else if (navId === 'classroom') navigateHash('#/rooms');
      else if (navId === 'faculty') navigateHash('#/faculty');
      else if (navId === 'cgpa') navigateHash('#/gpa');
      else if (navId === 'labs') navigateHash('#/labs');
      else if (navId === 'clubs') navigateHash('#/clubs');
      else if (navId === 'lf') navigateHash('#/lost-found');
    },
    [navigateHash]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  /* Easter egg: listen for '67' to trigger confetti and wobbly page tilt (respects reduced motion) */
  useEffect(() => {
    let keyBuffer = '';
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const key = e.key;
      if (key && key.length === 1) {
        keyBuffer = (keyBuffer + key).slice(-10);
        if (keyBuffer.endsWith('67')) {
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          if (!reduced) {
            confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
            confetti({ particleCount: 60, angle: 60, spread: 55, origin: { x: 0 } });
            confetti({ particleCount: 60, angle: 120, spread: 55, origin: { x: 1 } });
            if (wobbleTimeoutRef.current) clearTimeout(wobbleTimeoutRef.current);
            document.body.classList.remove('easter-egg-wobble');
            void document.body.offsetWidth;
            document.body.classList.add('easter-egg-wobble');
            wobbleTimeoutRef.current = setTimeout(() => {
              document.body.classList.remove('easter-egg-wobble');
              wobbleTimeoutRef.current = null;
            }, 1300);
          }
          keyBuffer = '';
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (wobbleTimeoutRef.current) clearTimeout(wobbleTimeoutRef.current);
    };
  }, []);

  const renderProsperoHeader = useCallback(
    (activeRoute) => (
      <ProsperoHeader
        activeRoute={activeRoute}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={handleProsperoNavigate}
        onBackToLanding={() => navigateHash('#/landing')}
      />
    ),
    [theme, toggleTheme, handleProsperoNavigate, navigateHash]
  );

  const loader = (
    <div className="practice-loader-container">
      <div className="practice-spinner" />
    </div>
  );

  let content;
  if (route.view === 'cgpa-calculator') {
    content = (
      <Suspense fallback={loader}>
        <CgpaCalculator
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateHash('#/')}
          onBackToLanding={() => navigateHash('#/landing')}
          headerSlot={renderProsperoHeader('cgpa')}
        />
      </Suspense>
    );
  } else if (route.view === 'classroom-finder') {
    content = (
      <Suspense fallback={loader}>
        <ClassroomFinder
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateHash('#/')}
          onBackToLanding={() => navigateHash('#/landing')}
          headerSlot={renderProsperoHeader('classroom')}
        />
      </Suspense>
    );
  } else if (route.view === 'faculty-finder') {
    content = (
      <Suspense fallback={loader}>
        <FacultyFinder
          key={route.selfService ? 'faculty-me' : 'faculty-dir'}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateHash('#/')}
          onBackToLanding={() => navigateHash('#/landing')}
          onNotify={showToast}
          initialSelfService={Boolean(route.selfService)}
          headerSlot={renderProsperoHeader('faculty')}
        />
      </Suspense>
    );
  } else if (route.view === 'clubs') {
    content = (
      <Suspense fallback={loader}>
        <ClubsHub
          initialClubSlug={route.clubSlug || null}
          initialEventId={route.eventId || null}
          onSelectClubSlug={(slug) => navigateHash(slug ? `#/clubs/${encodeURIComponent(slug)}` : '#/clubs')}
          onSelectEventId={(evId) => {
            if (evId) setHash(`#/events/${encodeURIComponent(evId)}`);
            else if (route.clubSlug) setHash(`#/clubs/${encodeURIComponent(route.clubSlug)}`);
            else setHash('#/clubs');
          }}
          onBack={() => navigateHash('#/')}
          onNotify={showToast}
          headerSlot={renderProsperoHeader('clubs')}
        />
      </Suspense>
    );
  } else if (route.view === 'lost-found') {
    content = (
      <Suspense fallback={loader}>
        <LostFoundBoard
          onBack={() => navigateHash('#/')}
          onNotify={showToast}
          headerSlot={renderProsperoHeader('lf')}
        />
      </Suspense>
    );
  } else if (route.view === 'labs-hub') {
    content = (
      <Suspense fallback={loader}>
        <LabsHub
          theme={theme}
          initialSemester="all"
          onOpenLabFiles={(actionCode, itemCode) =>
            navigateHash(itemCode ? `#/labs/${actionCode}/${itemCode}` : `#/labs/${actionCode}`)
          }
          onOpenPractice={(code) => navigateHash(`#/practice/${code}`)}
          onBack={() => navigateHash('#/')}
          headerSlot={renderProsperoHeader('labs')}
        />
      </Suspense>
    );
  } else if (route.view === 'lab-files' && route.subjectCode) {
    content = (
      <Suspense fallback={loader}>
        <LabDashboard
          key={`${route.subjectCode}-${route.labCode || 'menu'}`}
          subjectCode={route.subjectCode}
          initialLab={route.labCode || null}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateHash('#/labs')}
          headerSlot={renderProsperoHeader('labs')}
        />
      </Suspense>
    );
  } else if (route.view === 'subject-dashboard' && route.subjectCode) {
    content = (
      <Suspense fallback={loader}>
        <JaipurDashboard
          key={`${route.subjectCode}-${route.moduleNum || '1'}-${route.practice ? 'prac' : 'notes'}`}
          subjectCode={route.subjectCode}
          initialModule={route.moduleNum || null}
          initialPractice={Boolean(route.practice)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateHash('#/')}
          onOpenLab={(actionCode, labItemCode) => {
            if (actionCode?.startsWith('LAB-')) {
              navigateHash(labItemCode ? `#/labs/${actionCode}/${labItemCode}` : `#/labs/${actionCode}`);
            } else {
              navigateHash('#/labs');
            }
          }}
          headerSlot={renderProsperoHeader('home')}
        />
      </Suspense>
    );
  } else if (route.view === 'subject-selector') {
    content = (
      <Suspense fallback={loader}>
        <SubjectSelector
          theme={theme}
          onToggleTheme={toggleTheme}
          onSelectSubject={(code) => {
            if (code.startsWith('LAB-')) navigateHash(`#/labs/${code}`);
            else navigateHash(`#/s/${code}`);
          }}
          activeSemester={activeSemester}
          onChangeSemester={setActiveSemester}
          onOpenCgpaCalculator={() => navigateHash('#/gpa')}
          onOpenClassroomFinder={() => navigateHash('#/rooms')}
          onOpenFacultyFinder={() => navigateHash('#/faculty')}
          onOpenClubs={(slug) => navigateHash(slug ? `#/clubs/${encodeURIComponent(slug)}` : '#/clubs')}
          onOpenLabsHub={() => navigateHash('#/labs')}
          onBackToLanding={() => navigateHash('#/landing')}
          onNotify={showToast}
          headerSlot={renderProsperoHeader('home')}
        />
      </Suspense>
    );
  } else {
    content = (
      <main className="landing-page" id="landing-page">
        <div className="landing-theme-toggle-wrapper">
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme mode"
            id="landing-theme-toggle"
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
        </div>

        <h1 className="landing-title" id="bithub-title">BitHub</h1>
        <p className="landing-subtitle" id="campus-subtitle">Select your campus</p>

        <div className="campus-grid" id="campus-grid">
          <CampusCard
            name="JAIPUR"
            image={jaipurImg}
            href="#/"
            disabled={false}
            onClick={() => navigateHash('#/')}
          />
          <CampusCard
            name="MESRA"
            image={mesraImg}
            href="/dev-root/index.html"
            disabled={false}
          />
        </div>

        <footer className="landing-footer" id="landing-footer">
          © 2025–2026 Birla Institute of Technology | Team BitHub
        </footer>
      </main>
    );
  }

  return (
    <>
      {content}
      <AuthModal onNotify={showToast} />
      <Toast message={toastMessage} visible={toastVisible} />
    </>
  );
}

function App() {
  return (
    <ProsperoAuthProvider>
      <AppShell />
    </ProsperoAuthProvider>
  );
}

export default App;
