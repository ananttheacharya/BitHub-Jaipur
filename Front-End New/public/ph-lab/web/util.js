/* ============================================================
 * util.js — DOM helpers, ph.v1.* localStorage, icons, modal,
 * toast & report/CSV exporter for PH24102 Physics Lab.
 * ============================================================ */
(function () {
  'use strict';
  const PH = (window.PHLab = window.PHLab || {});
  const UI = (PH.UI = {});
  const SVGNS = 'http://www.w3.org/2000/svg';

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? document.createTextNode(String(kid)) : kid);
    }
    return el;
  }

  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      el.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? document.createTextNode(String(kid)) : kid);
    }
    return el;
  }

  const clean = (kids) => kids.flat(Infinity).filter((k) => k != null && k !== false).map((k) => (typeof k === 'object' ? k : document.createTextNode(String(k))));
  UI.fill = (el, ...kids) => { el.replaceChildren(...clean(kids)); return el; };
  UI.h = h; UI.s = s;

  UI.store = {
    get(k, d) { try { const v = localStorage.getItem('ph.v1.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('ph.v1.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  let toastEl, toastT;
  UI.toast = (msg, kind) => {
    if (!toastEl) { toastEl = h('div', { class: 'lab-toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastEl); }
    toastEl.className = 'lab-toast show ' + (kind || '');
    toastEl.textContent = msg;
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.className = 'lab-toast ' + (kind || ''); }, 3000);
  };

  UI.modal = ({ title, body }) => {
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const box = h('div', { class: 'modal-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' },
        h('h2', { class: 'modal-title' }, title),
        h('button', { class: 'lab-icon-btn', title: 'Close', 'aria-label': 'Close', onclick: close }, UI.icon('close'))),
      h('div', { class: 'modal-body' }, body));
    const ov = h('div', { class: 'modal-overlay', onpointerdown: (e) => { if (e.target === ov) close(); } }, box);
    document.body.appendChild(ov);
    document.addEventListener('keydown', onKey);
    return { close };
  };

  UI.downloadReport = (filename, exp, rows, analysis) => {
    const lines = [
      `BIT Jaipur — PH24102 Engineering Physics Lab Report`,
      `Experiment ${exp.no}: ${exp.title}`,
      `Aim: ${exp.aim}`,
      `Standard Value: ${exp.standardLabel}`,
      `Result: ${analysis.summary}`,
      Number.isFinite(analysis.errPct) ? `Percentage Error: ${analysis.errPct.toFixed(2)}%` : '',
      `R^2 (Linearity): ${analysis.reg.r2.toFixed(4)}`,
      '',
      exp.columns.join(','),
      ...rows.map((r) => r.join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const ICONS = {
    close: 'M6 6l12 12M18 6L6 18', left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6', down: 'M6 9l6 6 6-6',
    check: 'M5 12.5l4.5 4.5L19 7',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
    moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
    help: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    home: 'M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10',
    atom: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M4.93 4.93c3.9-3.9 10.24-3.9 14.14 0s3.9 10.24 0 14.14s-10.24 3.9-14.14 0s-3.9-10.24 0-14.14',
    plus: 'M12 5v14M5 12h14', download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    rotate: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  };

  UI.icon = (name, cls) => s('svg', {
    viewBox: '0 0 24 24', class: 'ic ' + (cls || ''), 'aria-hidden': 'true',
    fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  }, s('path', { d: ICONS[name] || '' }));
})();
