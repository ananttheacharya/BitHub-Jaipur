/* ============================================================
 * plotter.js — Theme-aware V-I / BJT Load-Line / Op-Amp
 * Transfer Curve plotter for EC24102 Basic Electronics Lab.
 * ============================================================ */
(function () {
  'use strict';
  const EC = window.ECLab, UI = EC.UI;

  UI.drawPlot = (canvas, plot, power) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect.width || 540));
    const H = Math.max(240, Math.round(rect.height || 290));
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--dash-text-color').trim() || '#4A0E0E';
    const muted = cs.getPropertyValue('--dash-text-muted').trim() || '#6e4530';
    const grid = cs.getPropertyValue('--grid-line').trim() || 'rgba(0,0,0,0.09)';
    const accent = cs.getPropertyValue('--accent').trim() || '#c65575';

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink; ctx.font = '600 12.5px Inter, sans-serif';
    ctx.fillText(plot.title || 'Characteristic Curve', 14, 22);

    if (!power) {
      ctx.fillStyle = muted; ctx.font = '500 13px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Switch Power ON to bias device & trace V-I characteristics', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    const series = plot.series || [];
    const pts = series.flatMap((s) => s.pts);
    if (!pts.length) return;
    const padL = 54, padR = 20, padT = 40, padB = 40;
    const cw = W - padL - padR, ch = H - padT - padB;
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(0, ...pts.map((p) => p.y));
    const maxY = Math.max(0.5, ...pts.map((p) => p.y));
    const sx = (x) => padL + ((x - minX) / Math.max(1e-9, maxX - minX)) * cw;
    const sy = (y) => padT + ch - ((y - minY) / Math.max(1e-9, maxY - minY)) * ch;

    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = padT + (ch * k) / 4;
      const v = maxY - ((maxY - minY) * k) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(1), padL - 7, y + 3);
    }
    ctx.textAlign = 'center';
    for (let k = 0; k <= 4; k++) {
      const x = padL + (cw * k) / 4;
      const v = minX + ((maxX - minX) * k) / 4;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ch); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(v.toFixed(1), x, padT + ch + 14);
    }
    ctx.fillStyle = muted; ctx.font = '600 10.5px Inter, sans-serif';
    ctx.fillText(plot.xLabel || '', padL + cw / 2, H - 8);
    ctx.textAlign = 'left';

    // Zero axes highlight
    if (minX < 0 && maxX > 0) {
      ctx.strokeStyle = muted; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx(0), padT); ctx.lineTo(sx(0), padT + ch); ctx.stroke();
    }
    if (minY < 0 && maxY > 0) {
      ctx.strokeStyle = muted; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padL, sy(0)); ctx.lineTo(W - padR, sy(0)); ctx.stroke();
    }

    series.forEach((sr, i) => {
      ctx.strokeStyle = sr.color || accent;
      ctx.lineWidth = sr.name.includes('Load Line') ? 2.6 : 2;
      ctx.beginPath();
      sr.pts.forEach((pt, idx) => {
        const px = sx(pt.x), py = sy(pt.y);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      if (series.length > 1) {
        ctx.fillStyle = sr.color; ctx.fillRect(W - 118, padT + i * 15, 8, 8);
        ctx.fillStyle = ink; ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(sr.name, W - 106, padT + i * 15 + 8);
      }
    });

    if (plot.marker) {
      const mx = sx(plot.marker.x), my = sy(plot.marker.y);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.font = '700 10.5px ui-monospace, monospace';
      const tx = mx > W - 140 ? mx - 120 : mx + 8;
      ctx.fillText(plot.marker.label || '', tx, Math.max(padT + 14, my - 8));
    }
  };
})();
