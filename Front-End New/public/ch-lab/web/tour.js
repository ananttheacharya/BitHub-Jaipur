/* ============================================================
 * tour.js — First-visit interactive tour for CH24102 Lab.
 * ============================================================ */
(function () {
  'use strict';
  const CH = window.CHLab, UI = CH.UI, { h } = UI;

  const STEPS = [
    { title: 'Welcome to CH24102 Chemistry Lab', text: 'Practice all 7 BIT Jaipur Engineering Chemistry titrations & colorimetry experiments with a live burette, indicator color transitions, pH/conductance curves, and concordance checker.' },
    { sel: '.lab-nav', title: 'Select Experiment', text: 'Switch between Acid-Base Titration, EDTA Water Hardness, Water Alkalinity (P & M), Winkler’s DO, pH-metric, Conductometric, and Beer–Lambert Colorimetry.' },
    { sel: '.lab-btn.power', title: 'Start Stirrer / Bench', text: 'Turn the Bench ON to activate the magnetic stirrer, digital meter, and burette stopcock.' },
    { sel: '.lab-left', title: 'Burette Stopcock Controls', text: 'Dispense titrant Fast, Slow, or Dropwise (+0.05 mL) to catch the exact indicator endpoint without overshooting.' },
    { sel: '.lab-right', title: 'Concordance & Viva', text: 'Record trials to automatically check concordance (±0.1 mL), export CSV, and review viva questions.' },
    { sel: '#lab-help', title: 'Replay Tour', text: 'Click ? anytime to replay this tour.' },
  ];

  UI.startTour = (onDone) => {
    const steps = STEPS.filter((st) => !st.sel || document.querySelector(st.sel));
    let i = 0;
    const spot = h('div', { class: 'tour-spot' });
    const card = h('div', { class: 'tour-card', role: 'dialog', 'aria-modal': 'true' });
    const ov = h('div', { class: 'tour-ov' }, spot, card);
    document.body.appendChild(ov);
    const end = () => { ov.remove(); window.removeEventListener('resize', place); document.removeEventListener('keydown', key); if (onDone) onDone(); };
    const key = (e) => { if (e.key === 'Escape') end(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    function go(d) { i += d; if (i >= steps.length) return end(); if (i < 0) i = 0; show(); }
    function place() {
      const st = steps[i], el = st.sel && document.querySelector(st.sel);
      if (!el) { spot.style.cssText = 'left:50%;top:45%;width:0;height:0;'; card.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,92vw);'; return; }
      const r = el.getBoundingClientRect(), pad = 7;
      spot.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px;`;
      const cw = Math.min(350, window.innerWidth - 24), ch = card.offsetHeight || 190;
      let x = r.right + 16, y = r.top;
      if (x + cw > window.innerWidth - 12) x = r.left - cw - 16;
      if (x < 12) { x = Math.max(12, Math.min(window.innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)); y = r.bottom + 14 + ch > window.innerHeight ? r.top - ch - 14 : r.bottom + 14; }
      y = Math.max(12, Math.min(window.innerHeight - ch - 12, y));
      card.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;`;
    }
    function show() {
      const st = steps[i], el = st.sel && document.querySelector(st.sel);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      UI.fill(card,
        h('div', { class: 'tour-step' }, `${i + 1} / ${steps.length}`),
        h('h3', { class: 'tour-title' }, st.title),
        h('p', { class: 'tour-text' }, st.text),
        h('div', { class: 'tour-btns' },
          h('button', { class: 'lab-btn ghost small', onclick: end }, 'Skip'),
          h('span', { class: 'lab-spacer' }),
          i ? h('button', { class: 'lab-btn small', onclick: () => go(-1) }, 'Back') : null,
          h('button', { class: 'lab-btn small primary', onclick: () => go(1) }, i === steps.length - 1 ? 'Start Lab' : 'Next')));
      requestAnimationFrame(place);
    }
    window.addEventListener('resize', place);
    document.addEventListener('keydown', key);
    show();
  };
})();
