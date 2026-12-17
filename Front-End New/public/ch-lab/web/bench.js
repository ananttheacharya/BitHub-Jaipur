/* ============================================================
 * bench.js — Interactive Virtual Chemistry Titration Bench
 * & Colorimeter Cuvette SVG for CH24102 Chemistry Lab.
 * Shows 50 mL burette with meniscus, stopcock valve, falling
 * droplet, conical flask with live indicator color, magnetic
 * stirrer, and digital pH / conductance / absorbance meter.
 * ============================================================ */
(function () {
  'use strict';
  const CH = window.CHLab, UI = CH.UI, { s } = UI;

  UI.renderBench = (exp, V, ev, power, dripping) => {
    if (exp.mode === 'colorimetry') {
      // Spectrophotometer / Colorimeter optical path SVG
      const T = Math.pow(10, -Number(ev.meterVal || 0));
      return s('svg', { class: 'bench-svg', viewBox: '0 0 580 265', role: 'img', 'aria-label': 'Beer-Lambert colorimeter setup' },
        // Lamp
        s('rect', { x: 26, y: 98, width: 74, height: 64, rx: 10, fill: 'var(--dash-sidebar-bg)', stroke: 'var(--dash-panel-border)', 'stroke-width': 2 }),
        s('circle', { cx: 63, cy: 130, r: 16, fill: power ? '#fde047' : '#6b7280' }),
        s('text', { x: 63, y: 180, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-weight': 600 }, 'Lamp (480nm)'),
        // Incident beam I0
        power ? s('rect', { x: 100, y: 121, width: 130, height: 18, fill: 'rgba(56, 189, 248, 0.7)' }) : null,
        s('text', { x: 165, y: 112, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, 'I₀ (100%)'),
        // Cuvette with colored Fe3+-SCN- solution
        s('rect', { x: 230, y: 74, width: 72, height: 112, rx: 6, fill: ev.color.css, stroke: 'var(--dash-text-color)', 'stroke-width': 2.2 }),
        s('text', { x: 266, y: 205, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 11.5, 'font-weight': 700 }, 'Cuvette l = 1.0 cm'),
        // Transmitted beam I
        power ? s('rect', { x: 302, y: 121, width: 118, height: 18, fill: `rgba(56, 189, 248, ${(0.12 + 0.7 * T).toFixed(2)})` }) : null,
        s('text', { x: 360, y: 112, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, `I (${(T * 100).toFixed(1)}%)`),
        // Photodetector & digital meter
        s('rect', { x: 420, y: 88, width: 135, height: 84, rx: 12, fill: '#14171c', stroke: 'var(--accent)', 'stroke-width': 2 }),
        s('text', { x: 487, y: 114, 'text-anchor': 'middle', fill: '#9ca3af', 'font-size': 10.5, 'font-weight': 700 }, 'ABSORBANCE (A)'),
        s('text', { x: 487, y: 150, 'text-anchor': 'middle', fill: power ? '#4ade80' : '#6b7280', 'font-size': 26, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, power ? ev.meterVal : '---'));
    }

    // Standard Virtual Titration Bench: Stand + 50 mL Burette + Meniscus + Stopcock + Conical Flask + Magnetic Stirrer + Meter
    const maxV = 50;
    const fillFrac = Math.max(0, Math.min(1, (maxV - V) / maxV));
    const burTop = 18, burH = 114;
    const liqY = burTop + (1 - fillFrac) * burH;
    const liqH = fillFrac * burH;

    const ticks = [];
    for (let m = 0; m <= 50; m += 10) {
      const ty = burTop + (m / 50) * burH;
      ticks.push(s('line', { x1: 256, y1: ty, x2: 266, y2: ty, stroke: 'var(--dash-text-muted)', 'stroke-width': 1 }));
      ticks.push(s('text', { x: 248, y: ty + 3, 'text-anchor': 'end', fill: 'var(--dash-text-muted)', 'font-size': 9, 'font-family': 'var(--font-mono)' }, String(m)));
    }

    // Flask liquid level rises slightly as V increases
    const flaskTopY = Math.max(198, 218 - V * 0.45);
    const flaskPoly = `254,${flaskTopY} 296,${flaskTopY} 312,246 238,246`;

    return s('svg', { class: 'bench-svg', viewBox: '0 0 580 280', role: 'img', 'aria-label': `Titration bench at ${V.toFixed(2)} mL` },
      // Retort stand
      s('rect', { x: 150, y: 252, width: 220, height: 12, rx: 4, fill: '#4b5563' }),
      s('rect', { x: 170, y: 12, width: 8, height: 242, fill: '#6b7280' }),
      s('rect', { x: 178, y: 58, width: 84, height: 6, fill: '#9ca3af' }),
      // Burette glass tube
      s('rect', { x: 262, y: burTop, width: 26, height: burH, rx: 3, fill: 'rgba(186,230,253,0.14)', stroke: 'var(--dash-text-color)', 'stroke-width': 1.8 }),
      // Titrant liquid inside burette + curved meniscus
      s('rect', { x: 263.5, y: liqY, width: 23, height: Math.max(0, liqH), fill: 'rgba(56, 189, 248, 0.36)' }),
      s('path', { d: `M263.5 ${liqY} Q275 ${liqY + 4} 286.5 ${liqY}`, fill: 'none', stroke: '#0284c7', 'stroke-width': 1.8 }),
      ...ticks,
      // Burette tip & stopcock
      s('path', { d: 'M268 132 L273 160 L277 160 L282 132 Z', fill: 'rgba(186,230,253,0.16)', stroke: 'var(--dash-text-color)', 'stroke-width': 1.6 }),
      s('rect', { x: 258, y: 141, width: 34, height: 7, rx: 3, fill: dripping ? 'var(--good)' : 'var(--accent)' }),
      // Falling drop when dripping
      (power && dripping) ? s('circle', { class: 'drip-drop', cx: 275, cy: 164, r: 3.6, fill: '#38bdf8' }) : null,
      // Conical flask liquid
      s('polygon', { points: flaskPoly, fill: ev.color.css }),
      // Magnetic stir bar inside flask
      s('rect', { class: power ? 'stir-bar' : '', x: 266, y: 240, width: 18, height: 4, rx: 2, fill: '#ffffff', stroke: '#9ca3af', 'stroke-width': 0.8 }),
      // Conical flask glass outline
      s('path', { d: 'M262 174 L262 192 L236 247 Q234 252 240 252 L310 252 Q316 252 314 247 L288 192 L288 174', fill: 'none', stroke: 'var(--dash-text-color)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }),
      // Burette & Flask labels
      s('text', { x: 304, y: 40, fill: 'var(--dash-text-color)', 'font-size': 11.5, 'font-weight': 700 }, exp.buretteLabel),
      s('text', { x: 304, y: 56, fill: 'var(--accent)', 'font-size': 12, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, `Meniscus: ${V.toFixed(2)} mL`),
      s('text', { x: 275, y: 274, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-weight': 600 }, `${exp.flaskLabel} · ${ev.color.name}`),
      // Digital Lab Meter Box on right
      s('rect', { x: 408, y: 78, width: 152, height: 112, rx: 14, fill: '#14171c', stroke: ev.atEndpoint && power ? '#4ade80' : 'var(--accent)', 'stroke-width': 2 }),
      s('text', { x: 484, y: 103, 'text-anchor': 'middle', fill: '#9ca3af', 'font-size': 10.5, 'font-weight': 700 }, ev.meterLabel.toUpperCase()),
      s('text', { x: 484, y: 142, 'text-anchor': 'middle', fill: power ? '#4ade80' : '#6b7280', 'font-size': 28, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, power ? ev.meterVal : '---'),
      s('text', { x: 484, y: 172, 'text-anchor': 'middle', fill: ev.atEndpoint && power ? '#4ade80' : '#cbd5e1', 'font-size': 10.5, 'font-weight': 600 }, power ? (ev.atEndpoint ? 'ENDPOINT REACHED' : 'STIRRER ACTIVE') : 'BENCH STANDBY'));
  };
})();
