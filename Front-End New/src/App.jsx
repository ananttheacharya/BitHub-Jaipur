/**
 * App.jsx — BitHub Routing & State Controller
 *
 * Coordinates three views in the application:
 *   1. landing: Campus selection landing page (Jaipur / Mesra)
 *   2. subject-selector: Intermediate course selection arranged by Semester 1 & Semester 2
 *   3. subject-dashboard: Dynamic specific dashboard for active course codes or lab items
 */

import { useState, useCallback, useRef, useEffect, lazy, Suspense } from 'react';
import CampusCard from './components/CampusCard';
import Toast from './components/Toast';
import ProsperoHeader from './components/ProsperoHeader';

const SubjectSelector = lazy(() => import('./components/SubjectSelector'));
const JaipurDashboard = lazy(() => import('./components/JaipurDashboard'));
const LabDashboard = lazy(() => import('./components/LabDashboard'));
const CgpaCalculator = lazy(() => import('./components/CgpaCalculator'));
const ClassroomFinder = lazy(() => import('./components/ClassroomFinder'));
const FacultyFinder = lazy(() => import('./components/FacultyFinder'));
import confetti from 'canvas-confetti';

/* Import campus images from the images directory */
import jaipurImg from '../images/jaipur.png';
import mesraImg from '../images/mesra.png';
// import mananImg from '../ProfilePics/mananonhisweddingnight.jpg'; // BACKUP 69 EASTER EGG

function App() {
  // ?view=jaipur opens the Jaipur page directly (used by the DSD lab simulator's back link)
  const [view, setView] = useState(() => (new URLSearchParams(window.location.search).get('view') === 'jaipur' ? 'subject-selector' : 'landing')); // 'landing', 'subject-selector', 'subject-dashboard'
  const [theme, setTheme] = useState(() => (new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light')); // 'light', 'dark'
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(null);
  const [selectedLabCode, setSelectedLabCode] = useState(null);
  const [activeSemester, setActiveSemester] = useState(1);
  
  const [isMobileMode] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const timerRef = useRef(null);
  const wobbleTimeoutRef = useRef(null);

  /* Synchronize html theme attribute and browser theme-color with React state */
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#000000' : '#faf0e4');
    }
  }, [theme]);

  /* Synchronize force-mobile-mode class with React state */
  useEffect(() => {
    if (isMobileMode) {
      document.body.classList.add('force-mobile-mode');
    } else {
      document.body.classList.remove('force-mobile-mode');
    }
  }, [isMobileMode]);

  /* Toggle Light / Dark Mode globally */
  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  /* Show a transient notification toast across any view */
  const showToast = useCallback((message) => {
    if (timerRef.current) clearTimeout(timerRef.current);

    setToastMessage(message);
    setToastVisible(true);

    timerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2600);
  }, []);

  /* Unified Prospero top navigation handler */
  const handleProsperoNavigate = useCallback((route) => {
    if (route === 'home') {
      setView('subject-selector');
    } else if (route === 'classroom') {
      setView('classroom-finder');
    } else if (route === 'faculty') {
      setView('faculty-finder');
    } else if (route === 'cgpa') {
      setView('cgpa-calculator');
    } else if (route === 'labs') {
      setSelectedLabCode(null);
      setSelectedSubjectCode(activeSemester === 2 ? 'LAB-SEM2' : activeSemester === 3 ? 'LAB-ALL' : 'LAB-SEM1');
      setView('subject-dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeSemester]);

  /* Cleanup timer on unmount */
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  /* Easter egg: listen for '67' to trigger confetti and wobbly page tilt */
  useEffect(() => {
    let keyBuffer = '';
    
    const handleKeyDown = (e) => {
      // Ignore keys when modifier keys (like Ctrl, Alt, Meta) are held down
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      
      const key = e.key;
      if (key && key.length === 1) {
        keyBuffer += key;
        keyBuffer = keyBuffer.slice(-10); // Keep only the last 10 characters
        
        if (keyBuffer.endsWith('67')) {
          // Trigger confetti burst
          confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 }
          });
          
          confetti({
            particleCount: 60,
            angle: 60,
            spread: 55,
            origin: { x: 0 }
          });

          confetti({
            particleCount: 60,
            angle: 120,
            spread: 55,
            origin: { x: 1 }
          });
          
          // Clean up any existing wobble class and timer
          if (wobbleTimeoutRef.current) {
            clearTimeout(wobbleTimeoutRef.current);
          }
          document.body.classList.remove('easter-egg-wobble');
          
          // Trigger wobbly web page tilt (force reflow to restart animation if triggered rapidly)
          void document.body.offsetWidth;
          
          document.body.classList.add('easter-egg-wobble');
          
          wobbleTimeoutRef.current = setTimeout(() => {
            document.body.classList.remove('easter-egg-wobble');
            wobbleTimeoutRef.current = null;
          }, 1300); // matches the CSS animation duration

          keyBuffer = ''; // Reset the buffer
        }
        /* --- 69 EASTER EGG BACKUP ---
        else if (keyBuffer.endsWith('69')) {
          const duration = 3000;
          const end = Date.now() + duration;

          (function frame() {
            confetti({
              particleCount: 15,
              angle: 60,
              spread: 55,
              origin: { x: 0 },
              colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff']
            });
            confetti({
              particleCount: 15,
              angle: 120,
              spread: 55,
              origin: { x: 1 },
              colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff']
            });

            if (Date.now() < end) {
              requestAnimationFrame(frame);
            }
          }());

          // Brutalist animation
          const rootElement = document.getElementById('root');
          if (rootElement) {
            rootElement.classList.add('easter-egg-brutalist');
          }
          
          let img = document.getElementById('easter-egg-69-img');
          if (!img) {
            img = document.createElement('img');
            img.id = 'easter-egg-69-img';
            img.src = mananImg;
            img.className = 'easter-egg-image-overlay';
            document.body.appendChild(img);
          }
          img.style.display = 'block';

          setTimeout(() => {
            if (rootElement) {
              rootElement.classList.remove('easter-egg-brutalist');
            }
            if (img) {
              img.style.display = 'none';
            }
          }, 3000);

          keyBuffer = ''; // Reset the buffer
        }
        */
      }
    };
    
    window.addEventListener('keydown', handleKeyDown, true); // use capture to ensure it handles keyboard event anywhere
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (wobbleTimeoutRef.current) clearTimeout(wobbleTimeoutRef.current);
    };
  }, []);

  // PAGE VIEW ROUTER
  const renderContent = () => {
    let content;
    if (view === 'cgpa-calculator') {
      content = (
        <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
          <CgpaCalculator
            theme={theme}
            onToggleTheme={toggleTheme}
            onBack={() => setView('subject-selector')}
            onBackToLanding={() => setView('landing')}
          />
        </Suspense>
      );
    } else if (view === 'classroom-finder') {
      content = (
        <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
          <ClassroomFinder
            theme={theme}
            onToggleTheme={toggleTheme}
            onBack={() => setView('subject-selector')}
            onBackToLanding={() => setView('landing')}
            headerSlot={
              <ProsperoHeader
                activeRoute="classroom"
                theme={theme}
                onToggleTheme={toggleTheme}
                onNavigate={handleProsperoNavigate}
                onBackToLanding={() => setView('landing')}
                onComingSoon={showToast}
              />
            }
          />
        </Suspense>
      );
    } else if (view === 'faculty-finder') {
      content = (
        <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
          <FacultyFinder
            theme={theme}
            onToggleTheme={toggleTheme}
            onBack={() => setView('subject-selector')}
            onBackToLanding={() => setView('landing')}
          />
        </Suspense>
      );
    } else if (view === 'subject-dashboard' && selectedSubjectCode) {
      if (selectedSubjectCode.startsWith('LAB-')) {
        content = (
          <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
            <LabDashboard 
              key={`${selectedSubjectCode}-${selectedLabCode || 'menu'}`}
              subjectCode={selectedSubjectCode}
              initialLab={selectedLabCode}
              theme={theme} 
              onToggleTheme={toggleTheme} 
              onBack={() => {
                setSelectedLabCode(null);
                setView('subject-selector');
              }} 
            />
          </Suspense>
        );
      } else {
        content = (
          <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
            <JaipurDashboard
              key={selectedSubjectCode}
              subjectCode={selectedSubjectCode}
              theme={theme}
              onToggleTheme={toggleTheme}
              onBack={() => setView('subject-selector')}
              onOpenLab={(actionCode, labItemCode) => {
                setSelectedSubjectCode(actionCode);
                setSelectedLabCode(labItemCode || null);
                setView('subject-dashboard');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              headerSlot={
                <ProsperoHeader
                  activeRoute="home"
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  onNavigate={handleProsperoNavigate}
                  onBackToLanding={() => setView('landing')}
                  onComingSoon={showToast}
                />
              }
            />
          </Suspense>
        );
      }
    } else if (view === 'subject-selector') {
      content = (
        <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner"></div></div>}>
          <SubjectSelector
            theme={theme}
            onToggleTheme={toggleTheme}
            onSelectSubject={(code) => {
              setSelectedLabCode(null);
              setSelectedSubjectCode(code);
              setView('subject-dashboard');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            activeSemester={activeSemester}
            onChangeSemester={setActiveSemester}
            onOpenCgpaCalculator={() => setView('cgpa-calculator')}
            onOpenClassroomFinder={() => setView('classroom-finder')}
            onOpenFacultyFinder={() => setView('faculty-finder')}
            onBackToLanding={() => setView('landing')}
            onNotify={showToast}
            headerSlot={
              <ProsperoHeader
                activeRoute="home"
                theme={theme}
                onToggleTheme={toggleTheme}
                onNavigate={handleProsperoNavigate}
                onBackToLanding={() => setView('landing')}
                onComingSoon={showToast}
              />
            }
          />
        </Suspense>
      );
    } else {
      content = (
        <main className="landing-page" id="landing-page">
          {/* Light/Dark Toggle Switch on landing page top right */}
          <div className="landing-theme-toggle-wrapper">
            <button 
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
              href="#"
              disabled={false}
              onClick={() => setView('subject-selector')}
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
        <Toast message={toastMessage} visible={toastVisible} />
      </>
    );
  };

  return renderContent();
}

export default App;
