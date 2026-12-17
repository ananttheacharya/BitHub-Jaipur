/* ============================================================
 * app.js — CH24102 Engineering Chemistry Lab Simulator Shell.
 * Includes interactive burette stopcock (Fast/Slow/Dropwise),
 * concordance checker, live titration curves & viva notes.
 * ============================================================ */
(function () {
  'use strict';
  const CH = window.CHLab, UI = CH.UI, Exp = CH.Exp, Chem = CH.Chem, { h, store } = UI;
  const qs = new URLSearchParams(location.search);

  let theme = qs.get('theme') || store.get('theme', 'light');
  const applyTheme = () => { document.documentElement.setAttribute('data-theme', theme); store.set('theme', theme); };
  applyTheme();

  // savedObs[key] = [{ row: [...], vol: number }]
  const savedObs = store.get('obs', {});
  const state = {
    key: (Exp.EXPERIMENTS.find((e) => e.key === (qs.get('exp') || store.get('lastKey'))) || Exp.EXPERIMENTS[0]).key,
    power: false,
    vol: 0,
    dripMode: null, // null | 'slow' | 'fast'
    params: {},
    openPills: { obs: true, proc: true, viva: false },
  };
  let dripTimer = null;

  const curExp = () => Exp.byKey(state.key);
  const doneCount = () => Exp.EXPERIMENTS.filter((e) => (savedObs[e.key] || []).length >= 2).length;

  function initParams(exp) {
    const saved = store.get('params.' + exp.key, {});
    state.params = {};
    for (const c of exp.controls) state.params[c.id] = saved[c.id] != null ? saved[c.id] : c.def;
  }
  initParams(curExp());

  function stopDrip() {
    if (dripTimer) { clearInterval(dripTimer); dripTimer = null; }
    state.dripMode = null;
  }

  function startDrip(mode) {
    if (!state.power) { UI.toast('Switch Bench ON before opening the burette stopcock.', 'warn'); return; }
    if (state.dripMode === mode) { stopDrip(); renderLeft(); renderCenter(); return; }
    stopDrip();
    state.dripMode = mode;
    const step = mode === 'fast' ? 0.35 : 0.05;
    const ms = mode === 'fast' ? 140 : 260;
    dripTimer = setInterval(() => {
      if (!state.power || state.vol >= 50) { stopDrip(); renderLeft(); renderCenter(); return; }
      state.vol = Math.min(50, Math.round((state.vol + step) * 100) / 100);
      renderCenter();
    }, ms);
    renderLeft();
    renderCenter();
  }

  function addVol(dv) {
    if (!state.power) { UI.toast('Switch Bench ON first.', 'warn'); return; }
    stopDrip();
    state.vol = Math.max(0, Math.min(50, Math.round((state.vol + dv) * 100) / 100));
    renderLeft(); renderCenter();
  }

  let curveCanvas = null;
  const root = document.getElementById('app');
  const header = h('header', { class: 'dash-header' });
  const hero = h('section', { class: 'lab-hero' });
  const left = h('aside', { class: 'lab-left' });
  const center = h('section', { class: 'lab-center' });
  const right = h('aside', { class: 'lab-right' });
  UI.fill(root, header, hero, h('main', { class: 'lab-main' }, left, center, right));

  function loadExp(key) {
    stopDrip();
    state.key = key; store.set('lastKey', key);
    state.power = false; state.vol = 0;
    initParams(curExp());
    renderAll();
  }

  function renderHeader() {
    const e = curExp();
    const backHref = `../?theme=${theme}#/labs`;
    UI.fill(header,
      h('div', { class: 'dash-header__left' },
        h('a', { class: 'logo-container', href: backHref, title: 'Back to BitHub Labs' },
          h('div', { class: 'logo-icon-wrapper' }, UI.icon('flask')),
          h('span', { class: 'logo-text' }, 'BitHub')),
        h('span', { class: 'lab-crumb' }, h('span', { class: 'lab-crumb-sep' }, '/'), 'CH24102 Chemistry Lab')),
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
      title: 'CH24102 Experiments (1–7)',
      body: h('div', { class: 'nav-grid' }, Exp.EXPERIMENTS.map((e) => {
        const done = (savedObs[e.key] || []).length >= 2;
        return h('button', { class: 'exp-pick' + (e.key === state.key ? ' current' : ''), onclick: () => { m.close(); loadExp(e.key); } },
          h('span', { class: 'exp-pick-no' }, String(e.no).padStart(2, '0')),
          h('span', {}, h('span', { class: 'exp-pick-title' }, e.short, done ? ' ✓' : ''), h('span', { class: 'exp-pick-sub' }, e.tag)));
      })),
    });
  }

  function renderHero() {
    const e = curExp();
    UI.fill(hero,
      h('div', { class: 'lab-eyebrow' }, `Experiment ${e.no}`, h('span', { class: 'lab-tag' }, e.tag)),
      h('h1', { class: 'lab-title' }, e.title),
      h('p', { class: 'lab-aim' }, h('b', {}, 'Aim: '), e.aim));
  }

  function renderLeft() {
    const e = curExp();
    const setupCard = h('div', { class: 'lab-card' },
      h('div', { class: 'lab-card-head' }, h('h3', {}, 'Reagents & Sample')),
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
            oninput: (ev) => { state.params[c.id] = Number(ev.target.value); valEl.textContent = `${state.params[c.id]} ${c.unit || ''}`; store.set('params.' + e.key, state.params); renderCenter(); },
          }));
      })));

    const buretteCard = e.mode === 'titration' ? h('div', { class: 'lab-card' },
      h('div', { class: 'lab-card-head' }, h('h3', {}, 'Burette Stopcock'), h('span', { class: 'lab-pill' }, `${state.vol.toFixed(2)} mL`)),
      h('div', { class: 'burette-controls' },
        h('button', { class: 'lab-btn ' + (state.dripMode === 'fast' ? 'active' : ''), onclick: () => startDrip('fast') }, state.dripMode === 'fast' ? 'Stop Fast' : 'Fast Drip'),
        h('button', { class: 'lab-btn ' + (state.dripMode === 'slow' ? 'active' : ''), onclick: () => startDrip('slow') }, state.dripMode === 'slow' ? 'Stop Slow' : 'Slow Drip'),
        h('button', { class: 'lab-btn small', onclick: () => addVol(0.05) }, '+0.05 mL (1 drop)'),
        h('button', { class: 'lab-btn small', onclick: () => addVol(0.5) }, '+0.50 mL'),
        h('button', { class: 'lab-btn small', onclick: () => addVol(1.0) }, '+1.00 mL'),
        h('button', { class: 'lab-btn small', onclick: () => { stopDrip(); state.vol = 0; renderLeft(); renderCenter(); } }, UI.icon('rotate'), 'Refill 0 mL'),
        h('input', {
          class: 'ctrl-range full', type: 'range', min: 0, max: 35, step: 0.05, value: Math.min(35, state.vol),
          'aria-label': 'Fine burette volume slider',
          oninput: (ev) => { if (!state.power) { UI.toast('Switch Bench ON first.', 'warn'); return; } stopDrip(); state.vol = Number(ev.target.value); renderCenter(); },
        }))) : null;

    UI.fill(left, setupCard, buretteCard);
  }

  function renderCenter() {
    const e = curExp();
    const ev = e.evaluate(state.params, state.vol);

    const record = () => {
      if (!state.power) { UI.toast('Switch Bench ON before recording.', 'warn'); return; }
      stopDrip();
      const prev = savedObs[e.key] || [];
      const row = ev.makeRow(prev.length + 1);
      savedObs[e.key] = prev.concat([{ row, vol: state.vol }]);
      store.set('obs', savedObs);
      UI.toast('Trial recorded in observation table.', 'good');
      renderHeader(); renderLeft(); renderRight();
    };

    const toolbar = h('div', { class: 'lab-toolbar' },
      h('button', {
        class: 'lab-btn big power ' + (state.power ? 'on' : 'off'),
        'aria-pressed': String(state.power),
        onclick: () => { state.power = !state.power; if (!state.power) stopDrip(); renderLeft(); renderCenter(); },
      }, h('span', { class: 'pwr-dot' }), state.power ? 'Bench ON' : 'Bench OFF'),
      h('button', { class: 'lab-btn big primary', onclick: record }, UI.icon('plus'), e.mode === 'titration' ? 'Record Trial' : 'Record Absorbance'),
      h('span', { class: 'lab-spacer' }),
      h('span', { class: 'lab-pill ' + (ev.atEndpoint && state.power ? 'good' : '') }, state.power ? ev.color.name : 'Standby'));

    const benchCard = h('div', { class: 'bench-stage' }, UI.renderBench(e, state.vol, ev, state.power, !!state.dripMode));

    const readouts = h('div', { class: 'readout-grid' }, ev.readouts.map((r) =>
      h('div', { class: 'readout-box ' + (state.power && r.state ? r.state : '') },
        h('span', { class: 'readout-k' }, r.label),
        h('span', { class: 'readout-v' }, state.power ? r.value : '—'))));

    curveCanvas = h('canvas', { class: 'curve-canvas', 'aria-label': ev.curve.title });
    const curveCard = h('div', { class: 'lab-card' },
      h('div', { class: 'lab-card-head' }, h('h3', {}, 'Analytical Curve'), h('span', { class: 'lab-pill' }, e.tag)),
      curveCanvas);

    UI.fill(center, toolbar, benchCard, readouts, curveCard);
    requestAnimationFrame(() => UI.drawCurve(curveCanvas, ev.curve, state.power));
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
    const conc = e.mode === 'titration' ? Chem.checkConcordance(items.map((it) => it.vol), 0.1) : null;

    const obsContent = h('div', {},
      h('div', { class: 'obs-scroll' },
        h('table', { class: 'obs-table' },
          h('thead', {}, h('tr', {}, e.columns.map((c) => h('th', {}, c)))),
          h('tbody', {}, rows.length
            ? rows.map((r) => h('tr', {}, r.map((cell) => h('td', {}, cell))))
            : h('tr', {}, h('td', { colspan: e.columns.length, class: 'muted' }, 'No trials recorded yet.'))))),
      conc ? h('div', { class: 'concord-banner ' + (conc.concordant ? 'ok' : '') },
        conc.concordant
          ? `Concordant Reading Found: ${conc.value.toFixed(2)} mL (within ±0.10 mL)`
          : 'Record at least 2 trials within ±0.10 mL to achieve concordance.') : null,
      h('div', { class: 'obs-actions' },
        h('button', { class: 'lab-btn small', disabled: !rows.length, onclick: () => UI.downloadCSV(`CH24102_${e.key}_observations.csv`, e.columns, rows) }, UI.icon('download'), 'Export CSV'),
        h('button', { class: 'lab-btn small ghost', disabled: !rows.length, onclick: () => { savedObs[e.key] = []; store.set('obs', savedObs); renderHeader(); renderRight(); } }, UI.icon('trash'), 'Clear')));

    UI.fill(right,
      pillSection('obs', 'Concordant Readings Table', `${rows.length} trials`, obsContent),
      pillSection('proc', 'Procedure', `${e.procedure.length} steps`, h('ol', { class: 'proc-list' }, e.procedure.map((st) => h('li', {}, st)))),
      pillSection('viva', 'Viva Voce Notes', `${e.viva.length} Q&A`, h('ul', { class: 'viva-list' }, e.viva.map((q) => h('li', {}, q)))));
  }

  function renderAll() { renderHeader(); renderHero(); renderLeft(); renderCenter(); renderRight(); }
  renderAll();

  window.addEventListener('resize', () => {
    if (curveCanvas) UI.drawCurve(curveCanvas, curExp().evaluate(state.params, state.vol).curve, state.power);
  });

  if (!store.get('tourSeen', false)) setTimeout(() => UI.startTour(() => store.set('tourSeen', true)), 350);
})();
