/**
 * BitHub Jaipur — Shared Mockup Shell & Navigation
 * Keeps header, theme toggle, 360px preview toggle, and mockup switcher consistent across all pages.
 */
(function () {
  const THEME_KEY = 'bithub_mockup_theme';

  const MOCKUP_PAGES = [
    { label: 'Home', href: './index.html', navKey: 'home' },
    { label: 'Labs Landing', href: './labs.html', navKey: 'labs' },
    { label: 'Individual Lab (DSD / DSA)', href: './lab-detail.html?lab=dsd', navKey: 'lab-detail' },
    { label: 'Video Player (Math 1)', href: './subject-learn.html', navKey: 'subject' },
    { label: 'Clubs & Events', href: './clubs.html', navKey: 'clubs' },
    { label: 'Lost & Found', href: './lost-found.html', navKey: 'lost-found' },
    { label: 'Sign In', href: './auth.html', navKey: 'auth' },
    { label: 'OTP Verification', href: './verify.html', navKey: 'verify' },
  ];

  const state = {
    theme: localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light',
    mobilePreview: false,
  };

  document.documentElement.setAttribute('data-theme', state.theme);

  window.showToast = function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => t.classList.remove('show'), 2600);
  };

  function renderThemeIcon() {
    const slot = document.getElementById('theme-icon-slot');
    if (!slot) return;
    slot.innerHTML =
      state.theme === 'light'
        ? '<svg class="toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
        : '<svg class="toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  }

  window.toggleTheme = function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem(THEME_KEY, state.theme);
    document.documentElement.setAttribute('data-theme', state.theme);
    renderThemeIcon();
  };

  window.toggleViewport = function toggleViewport() {
    state.mobilePreview = !state.mobilePreview;
    document.body.classList.toggle('viewport-mobile', state.mobilePreview);
    const btn = document.getElementById('viewport-toggle-btn');
    if (btn) btn.textContent = state.mobilePreview ? 'Desktop View' : '360px View';
    window.showToast(state.mobilePreview ? 'Mobile 360px preview enabled' : 'Desktop layout restored');
  };

  window.openMockupMap = function openMockupMap() {
    const modal = document.getElementById('mockup-map-modal');
    if (modal) modal.classList.add('open');
  };

  window.closeMockupMap = function closeMockupMap() {
    const modal = document.getElementById('mockup-map-modal');
    if (modal) modal.classList.remove('open');
  };

  window.initMockupShell = function initMockupShell(activeNavKey) {
    const header = document.getElementById('top-header');
    if (header) {
      header.innerHTML = `
        <a class="logo-container" href="./index.html" aria-label="BitHub Jaipur Home">
          <span class="logo-icon-wrapper" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 19.5V15a2 2 0 0 1 2-2h14M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V17" />
              <path d="M6 2v11" />
            </svg>
          </span>
          <span class="logo-text">BitHub</span>
        </a>

        <nav class="top-nav" aria-label="Primary Navigation">
          <a class="nav-link ${activeNavKey === 'home' ? 'active' : ''}" href="./index.html">Home</a>
          <a class="nav-link ${activeNavKey === 'subject' ? 'active' : ''}" href="./subject-learn.html">Classroom</a>
          <a class="nav-link ${activeNavKey === 'labs' || activeNavKey === 'lab-detail' ? 'active' : ''}" href="./labs.html">Labs</a>
          <a class="nav-link ${activeNavKey === 'clubs' ? 'active' : ''}" href="./clubs.html">Clubs</a>
          <a class="nav-link ${activeNavKey === 'lost-found' ? 'active' : ''}" href="./lost-found.html">L&amp;F</a>
          <a class="nav-link" href="../Front-End%20New/" onclick="event.preventDefault(); showToast('CGPA Calculator implemented in Front-End New app')">CGPA</a>
        </nav>

        <div class="header-right">
          <button class="theme-toggle-btn" onclick="toggleTheme()" aria-label="Toggle Light and Dark theme" title="Toggle Light / Dark Mode">
            <span id="theme-icon-slot" aria-hidden="true"></span>
            <span class="theme-toggle-slider"><span class="theme-toggle-knob"></span></span>
          </button>
          <a class="login-btn" href="./auth.html">LOGIN</a>
        </div>
      `;
      renderThemeIcon();
    }

    if (!document.getElementById('toast')) {
      const toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }

    if (!document.getElementById('inspector-dock')) {
      const dock = document.createElement('div');
      dock.id = 'inspector-dock';
      dock.className = 'inspector-dock';
      dock.innerHTML = `
        <button class="dock-btn" id="viewport-toggle-btn" onclick="toggleViewport()">360px View</button>
        <button class="dock-btn primary-dock" onclick="openMockupMap()">All Mockups · ${MOCKUP_PAGES.length}</button>
      `;
      document.body.appendChild(dock);
    }

    if (!document.getElementById('mockup-map-modal')) {
      const modal = document.createElement('div');
      modal.id = 'mockup-map-modal';
      modal.className = 'modal-backdrop';
      modal.onclick = (e) => {
        if (e.target === modal) window.closeMockupMap();
      };
      modal.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="All BitHub Mockup Screens">
          <div class="modal-head">
            <div>
              <div class="mono" style="font-size:.76rem;color:var(--accent-text);font-weight:700">/mocups · Wireframe UI Suite</div>
              <h2 class="display" style="font-size:1.35rem;margin-top:2px">Navigate Mockup Screens</h2>
            </div>
            <button class="close-btn" onclick="closeMockupMap()" aria-label="Close">&times;</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
            ${MOCKUP_PAGES.map(
              (p) => `
              <a href="${p.href}" class="btn ${p.navKey === activeNavKey ? 'primary' : ''}" style="justify-content:space-between;width:100%;">
                <span>${p.label}</span>
                <span>&rarr;</span>
              </a>
            `
            ).join('')}
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest('.spotlight');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeMockupMap();
    });
  };
})();
