import { useMemo, useEffect, useRef } from 'react';
import { useProsperoAuth } from '../services/authContext';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'classroom', label: 'Classroom', domId: 'nav-classroom-finder' },
  { id: 'faculty', label: 'Faculty', domId: 'nav-faculty-finder' },
  { id: 'labs', label: 'Labs', domId: 'nav-labs' },
  { id: 'clubs', label: 'Clubs', domId: 'nav-clubs' },
  { id: 'lf', label: 'L&F', domId: 'nav-lf' },
  { id: 'cgpa', label: 'CGPA', domId: 'open-cgpa-calculator-btn' },
];

function ProsperoHeader({
  activeRoute = 'home',
  theme = 'light',
  onToggleTheme,
  onNavigate,
  onBackToLanding,
}) {
  const items = useMemo(() => NAV_ITEMS, []);
  const { isSignedIn, user, openAuthModal } = useProsperoAuth();
  const navRef = useRef(null);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const activeBtn = navEl.querySelector('.ph-nav-link.active');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeRoute]);

  const shortHandle = useMemo(() => {
    if (!user?.email) return 'Account';
    const local = user.email.split('@')[0] || 'Student';
    return local.length > 14 ? `${local.slice(0, 12)}…` : local;
  }, [user]);

  return (
    <header className="ph-header" id="prospero-header">
      <button
        type="button"
        className="ph-logo-btn"
        onClick={onBackToLanding}
        title="Back to campus selector"
        aria-label="BitHub — back to campus selector"
      >
        <span className="ph-logo-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5V15a2 2 0 0 1 2-2h14M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V17" />
            <path d="M6 2v11" />
          </svg>
        </span>
        <span className="ph-logo-text">BitHub</span>
      </button>

      <nav className="ph-nav" ref={navRef} aria-label="Primary navigation">
        {items.map((item) => {
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={item.domId}
              className={`ph-nav-link ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate?.(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="ph-header-right">
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          aria-label="Toggle theme mode"
          id="theme-toggle-button"
        >
          {theme === 'light' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" className="toggle-icon">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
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

        <button
          type="button"
          className={`ph-login-btn ${isSignedIn ? 'is-signed-in' : ''}`}
          id="header-login-btn"
          onClick={() => openAuthModal({ tab: isSignedIn ? 'account' : 'signin' })}
          title={isSignedIn ? user?.email : 'Sign in with @bitmesra.ac.in'}
        >
          {isSignedIn ? (
            <>
              <span className="ph-user-dot" aria-hidden="true" />
              <span>{shortHandle}</span>
            </>
          ) : (
            'Login'
          )}
        </button>
      </div>
    </header>
  );
}

export default ProsperoHeader;
