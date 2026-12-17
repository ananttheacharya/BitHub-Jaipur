/* ============================================================
 * app.js — PH24102 Engineering Physics Lab Simulator Shell.
 * ============================================================ */
(function () {
  'use strict';
  const PH = window.PHLab, UI = PH.UI, Exp = PH.Exp, { h, store } = UI;
  const qs = new URLSearchParams(location.search);

  let theme = qs.get('theme') || store.get('theme', 'light');
  const applyTheme = () => { document.documentElement.setAttribute('data-theme', theme); store.set('theme', theme); };
  applyTheme();

  // savedObs[expKey] = [{ row: [...], point: { x, y } }]
  const savedObs = store.get('obs', {});
  const state = {
    key: (Exp.EXPERIMENTS.find((e) => e.key === (qs.get('exp') || store.get('lastKey'))) || Exp.EXPERIMENTS[0]).key,
    power: false,
    noise: store.get('noise', true),
    params: {},
    openPills: { obs: true, proc: true, viva: false },
  };

  const curExp = () => Exp.byKey(state.key);
  const doneCount = () => Exp.EXPERIMENTS.filter((e) => (savedObs[e.key] || []).length >= 3).length;

  function initParams(exp) {
    const saved = store.get('params.' + exp.key, {});
    state.params = {};
    for (const c of exp.controls) state.params[c.id] = saved[c.id] != null ? saved[c.id] : c.def;
  }
  initParams(curExp());

  let appCanvas = null, graphCanvas = null;
  const root = document.getElementById('app');
  const header = h('header', { class: 'dash-header' });
  const hero = h('section', { class: 'lab-hero' });
  const left = h('aside', { class: 'lab-left' });
  const center = h('section', { class: 'lab-center' });
  const right = h('aside', { class: 'lab-right' });
  UI.fill(root, header, hero, h('main', { class: 'lab-main' }, left, center, right));

  function loadExp(key) {
    state.key = key; store.set('lastKey', key);
    state.power = false;
    initParams(curExp());
    renderAll();
  }

  function renderHeader() {
    const e = curExp();
    const backHref = `../?theme=${theme}#/labs`;
    UI.fill(header,
      h('div', { class: 'dash-header__left' },
        h('a', { class: 'logo-container', href: backHref, title: 'Back to BitHub Labs' },
          h('div', { class: 'logo-icon-wrapper' }, UI.icon('atom')),
          h('span', { class: 'logo-text' }, 'BitHub')),
        h('span', { class: 'lab-crumb' }, h('span', { class: 'lab-crumb-sep' }, '/'), 'PH24102 Physics Lab')),
      h('div', { class: 'lab-nav' },
        h('button', { class: 'lab-icon-btn', title: 'Previous experiment', 'aria-label': 'Previous experiment', onclick: () => stepExp(-1) }, UI.icon('left')),
        h('button', { class: 'lab-nav-btn', title: 'Select experiment', onclick: openNavModal },
          h('span', { class: 'lab-nav-no' }, String(e.no).padStart(2, '0')),
          h('span', { class: 'lab-nav-title' }, e.short), UI.icon('down')),
        h('button', { class: 'lab-icon-btn', title: 'Next experiment', 'aria-label': 'Next experiment', onclick: () => stepExp(1) }, UI.icon('right'))),
      h('div', { class: 'dash-header__right' },
        h('span', { class: 'lab-done-count' }, UI.icon('check'), `${doneCount()} / ${Exp.EXPERIMENTS.length}`),
        h('button', { class: 'lab-icon-btn round', id: 'lab-help', title: 'Guided tour', 'aria-label': 'Guided tour', onclick: () => UI.startTour() }, UI.icon('help')),
        h('button', { class: 'theme-toggle-btn', title: 'Toggle theme', 'aria-label': 'Toggle theme', onclick: () => { theme = theme === 'light' ? 'dark' : 'light'; applyTheme(); renderAll(); } },
          UI.icon(theme === 'light' ? 'sun' : 'moon'),
          h('span', { class: 'theme-toggle-slider' }, h('span', { class: 'theme-toggle-knob' }))),
        h('a', { class: 'back-btn', href: backHref }, UI.icon('home'), h('span', {}, 'Labs'))));
  }

  function stepExp(d) {
    const idx = Exp.EXPERIMENTS.findIndex((e) => e.key === state.key);
    loadExp(Exp.EXPERIMENTS[(idx + d + Exp.EXPERIMENTS.length) % Exp.EXPERIMENTS.length].key);
  }

  function openNavModal() {
    let m;
    m = UI.modal({
      title: 'PH24102 Experiments (1–8)',
      body: h('div', { class: 'nav-grid' }, Exp.EXPERIMENTS.map((e) => {
        const done = (savedObs[e.key] || []).length >= 3;
        return h('button', { class: 'exp-pick' + (e.key === state.key ? ' current' : ''), onclick: () => { m.close(); loadExp(e.key); } },
          h('span', { class: 'exp-pick-no' }, String(e.no).padStart(2, '0')),
          h('span', {}, h('span', { class: 'exp-pick-title' }, e.short, done ? ' ✓' : ''), h('span', { class: 'exp-pick-sub' }, e.tag)));
      })),
    });
  }

  function renderHero() {
    const e = curExp();
    UI.fill(hero,
      h('div', { class: 'lab-eyebrow' }, `Experiment ${e.no}`, h('span', { class: 'lab-tag' }, e.tag), h('span', { class: 'lab-tag' }, `Std: ${e.standardLabel}`)),
      h('h1', { class: 'lab-title' }, e.title),
      h('p', { class: 'lab-aim' }, h('b', {}, 'Aim: '), e.aim));
  }

  function renderLeft() {
    const e = curExp();
    UI.fill(left,
      h('div', { class: 'lab-card' },
        h('div', { class: 'lab-card-head' },
          h('h3', {}, 'Apparatus Controls'),
          h('button', { class: 'lab-btn small ghost', onclick: () => { for (const c of e.controls) state.params[c.id] = c.def; store.set('params.' + e.key, state.params); renderAll(); } }, UI.icon('rotate'), 'Reset')),
        h('div', { class: 'ctrl-list' }, e.controls.map((c) => {
          if (c.type === 'select') {
            return h('label', { class: 'ctrl-row' },
              h('span', { class: 'ctrl-top' }, h('span', { class: 'ctrl-label' }, c.label)),
              h('select', { class: 'ctrl-select', value: state.params[c.id], onchange: (ev) => { state.params[c.id] = ev.target.value; store.set('params.' + e.key, state.params); renderCenter(); } },
                c.options.map((o) => h('option', { value: o.value, selected: state.params[c.id] === o.value }, o.label))));
          }
          const valEl = h('span', { class: 'ctrl-val' }, `${state.params[c.id]} ${c.unit || ''}`);
          return h('label', { class: 'ctrl-row' },
            h('span', { class: 'ctrl-top' }, h('span', { class: 'ctrl-label' }, c.label), valEl),
            h('input', {
              class: 'ctrl-range', type: 'range', min: c.min, max: c.max, step: c.step, value: state.params[c.id],
              oninput: (ev) => {
                state.params[c.id] = Number(ev.target.value);
                valEl.textContent = `${state.params[c.id]} ${c.unit || ''}`;
                store.set('params.' + e.key, state.params);
                renderCenter();
              },
            }));
        })),
        h('label', { class: 'noise-toggle' },
          h('input', { type: 'checkbox', checked: state.noise, onchange: (ev) => { state.noise = ev.target.checked; store.set('noise', state.noise); renderCenter(); } }),
          'Simulate realistic lab noise (±1%)')));
  }

  function renderCenter() {
    const e = curExp();
    const reading = e.measure(state.params, state.noise);
    const items = savedObs[e.key] || [];
    const pts = items.map((it) => it.point);
    const analysis = e.analyze(pts, state.params);

    const record = () => {
      if (!state.power) { UI.toast('Switch Apparatus ON before taking a reading.', 'warn'); return; }
      savedObs[e.key] = items.concat([{ row: reading.row, point: reading.point }]);
      store.set('obs', savedObs);
      UI.toast('Reading recorded & least-squares graph updated.', 'good');
      renderHeader(); renderCenter(); renderRight();
    };

    const toolbar = h('div', { class: 'lab-toolbar' },
      h('button', {
        class: 'lab-btn big power ' + (state.power ? 'on' : 'off'),
        'aria-pressed': String(state.power),
        onclick: () => { state.power = !state.power; renderCenter(); },
      }, h('span', { class: 'pwr-dot' }), state.power ? 'Apparatus ON' : 'Apparatus OFF'),
      h('button', { class: 'lab-btn big primary', onclick: record }, UI.icon('plus'), 'Record Reading'),
      h('span', { class: 'lab-spacer' }),
      h('span', { class: 'lab-pill ' + (pts.length >= 2 ? 'good' : '') }, analysis.summary));

    appCanvas = h('canvas', { class: 'apparatus-canvas', 'aria-label': `Visual apparatus for ${e.short}` });
    const appCard = h('div', { class: 'lab-card' },
      h('div', { class: 'lab-card-head' }, h('h3', {}, 'Live Optical / Physics Apparatus'), h('span', { class: 'lab-pill' }, state.noise ? 'Noise ±1%' : 'Ideal')),
      appCanvas);

    const readouts = h('div', { class: 'readout-grid' }, reading.readouts.map((r) =>
      h('div', { class: 'readout-box' },
        h('span', { class: 'readout-k' }, r.label),
        h('span', { class: 'readout-v' }, state.power ? r.value : '—'))));

    graphCanvas = h('canvas', { class: 'graph-canvas', 'aria-label': 'Least-squares regression graph' });
    const graphCard = h('div', { class: 'lab-card' },
      h('div', { class: 'lab-card-head' }, h('h3', {}, 'Least-Squares Graph & Error Analysis'), h('span', { class: 'lab-pill good' }, `${pts.length} pts`)),
      graphCanvas,
      h('div', { class: 'analysis-bar' },
        h('span', {}, 'Result: ', h('b', {}, analysis.summary)),
        pts.length >= 2 ? h('span', {}, 'Slope: ', h('b', {}, analysis.reg.slope.toExponential(3))) : null,
        pts.length >= 2 ? h('span', {}, 'R²: ', h('b', {}, analysis.reg.r2.toFixed(4))) : null,
        Number.isFinite(analysis.measured) ? h('span', {}, 'Error: ', h('b', {}, `${analysis.errPct.toFixed(2)}%`)) : null));

    UI.fill(center, toolbar, appCard, readouts, graphCard);
    requestAnimationFrame(() => {
      UI.drawApparatus(appCanvas, e, state.params, reading, state.power);
      UI.drawGraph(graphCanvas, e, pts, analysis);
    });
  }

  function pillSection(id, title, badgeTxt, content) {
    const open = !!state.openPills[id];
    return h('div', { class: 'pill-sec' + (open ? ' open' : '') },
      h('button', { class: 'pill-btn', 'aria-expanded': String(open), onclick: () => { state.openPills[id] = !open; renderRight(); } },
        h('span', { class: 'pill-title' }, title), badgeTxt ? h('span', { class: 'lab-pill' }, badgeTxt) : null, UI.icon('down', 'chev')),
      open ? h('div', { class: 'pill-body' }, content) : null);
  }

  function renderRight() {
    const e = curExp();
    const items = savedObs[e.key] || [];
    const rows = items.map((it) => it.row);
    const analysis = e.analyze(items.map((it) => it.point), state.params);

    const obsContent = h('div', {},
      h('div', { class: 'obs-scroll' },
        h('table', { class: 'obs-table' },
          h('thead', {}, h('tr', {}, e.columns.map((c) => h('th', {}, c)))),
          h('tbody', {}, rows.length
            ? rows.map((r) => h('tr', {}, r.map((cell) => h('td', {}, cell))))
            : h('tr', {}, h('td', { colspan: e.columns.length, class: 'muted' }, 'No readings yet — switch Apparatus ON and record 3+ readings.'))))),
      h('div', { class: 'obs-actions' },
        h('button', { class: 'lab-btn small', disabled: !rows.length, onclick: () => UI.downloadReport(`PH24102_${e.key}_report.csv`, e, rows, analysis) }, UI.icon('download'), 'Export Report'),
        h('button', { class: 'lab-btn small ghost', disabled: !rows.length, onclick: () => { savedObs[e.key] = []; store.set('obs', savedObs); renderAll(); } }, UI.icon('trash'), 'Clear')));

    UI.fill(right,
      pillSection('obs', 'Observation Table', `${rows.length} rows`, obsContent),
      pillSection('proc', 'Procedure', `${e.procedure.length} steps`, h('ol', { class: 'proc-list' }, e.procedure.map((st) => h('li', {}, st)))),
      pillSection('viva', 'Viva Voce Notes', `${e.viva.length} Q&A`, h('ul', { class: 'viva-list' }, e.viva.map((q) => h('li', {}, q)))));
  }

  function renderAll() { renderHeader(); renderHero(); renderLeft(); renderCenter(); renderRight(); }
  renderAll();

  window.addEventListener('resize', () => {
    const e = curExp();
    const items = savedObs[e.key] || [];
    if (appCanvas) UI.drawApparatus(appCanvas, e, state.params, e.measure(state.params, state.noise), state.power);
    if (graphCanvas) UI.drawGraph(graphCanvas, e, items.map((i) => i.point), e.analyze(items.map((i) => i.point), state.params));
  });

  if (!store.get('tourSeen', false)) setTimeout(() => UI.startTour(() => store.set('tourSeen', true)), 350);
})();
