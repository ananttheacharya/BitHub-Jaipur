/* ============================================================
 * curve.js — Live Titration / Derivative / Conductance /
 * Beer-Lambert Calibration Curve Plotter for CH24102 Lab.
 * ============================================================ */
(function () {
  'use strict';
  const CH = window.CHLab, UI = CH.UI;

  UI.drawCurve = (canvas, curve, power) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect.width || 540));
    const H = Math.max(200, Math.round(rect.height || 225));
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--dash-text-color').trim() || '#4A0E0E';
    const muted = cs.getPropertyValue('--dash-text-muted').trim() || '#6e4530';
    const grid = cs.getPropertyValue('--grid-line').trim() || 'rgba(0,0,0,0.09)';
    const accent = cs.getPropertyValue('--accent').trim() || '#c65575';

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink; ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(curve.title || 'Titration Curve', 14, 20);

    if (!power) {
      ctx.fillStyle = muted; ctx.font = '500 12.5px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Switch Bench ON to trace live titration / calibration curve', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    const series = curve.series || [];
    const pts = series.flatMap((s) => s.pts);
    if (!pts.length) return;
    const padL = 50, padR = 18, padT = 34, padB = 36;
    const cw = W - padL - padR, ch = H - padT - padB;
    const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(0, ...pts.map((p) => p.y)), maxY = Math.max(1, ...pts.map((p) => p.y));
    const sx = (x) => padL + ((x - minX) / Math.max(1e-9, maxX - minX)) * cw;
    const sy = (y) => padT + ch - ((y - minY) / Math.max(1e-9, maxY - minY)) * ch;

    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = padT + (ch * k) / 4;
      const v = maxY - ((maxY - minY) * k) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(1), padL - 6, y + 3);
    }
    ctx.textAlign = 'center';
    for (let k = 0; k <= 4; k++) {
      const x = padL + (cw * k) / 4;
      const v = minX + ((maxX - minX) * k) / 4;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ch); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(v.toFixed(1), x, padT + ch + 14);
    }
    ctx.fillStyle = muted; ctx.font = '600 10px Inter, sans-serif';
    ctx.fillText(curve.xLabel || '', padL + cw / 2, H - 6);
    ctx.textAlign = 'left';

    series.forEach((sr) => {
      ctx.strokeStyle = sr.color || accent; ctx.lineWidth = 2.2;
      ctx.beginPath();
      sr.pts.forEach((pt, idx) => {
        const px = sx(pt.x), py = sy(pt.y);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });

    if (curve.marker) {
      const mx = sx(curve.marker.x), my = sy(curve.marker.y);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
    }
  };
})();
