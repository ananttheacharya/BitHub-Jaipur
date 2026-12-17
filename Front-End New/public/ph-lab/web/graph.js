/* ============================================================
 * graph.js — Real-time Scatter + Least-Squares Linear
 * Regression Graph Plotter for PH24102 Physics Lab.
 * ============================================================ */
(function () {
  'use strict';
  const PH = window.PHLab, UI = PH.UI;

  UI.drawGraph = (canvas, exp, pts, analysis) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect.width || 540));
    const H = Math.max(210, Math.round(rect.height || 235));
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
    ctx.fillText(`${exp.yLabel} vs ${exp.xLabel}`, 14, 20);

    if (!pts.length) {
      ctx.fillStyle = muted; ctx.font = '500 12.5px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Record 2+ readings to plot points & least-squares fit', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    const padL = 54, padR = 18, padT = 34, padB = 36;
    const cw = W - padL - padR, ch = H - padT - padB;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    let minX = Math.min(...xs), maxX = Math.max(...xs);
    let minY = Math.min(...ys), maxY = Math.max(...ys);
    if (maxX <= minX) { minX -= 1; maxX += 1; }
    if (maxY <= minY) { minY -= 1; maxY += 1; }
    const mx = (maxX - minX) * 0.1, my = (maxY - minY) * 0.12;
    minX -= mx; maxX += mx; minY -= my; maxY += my;

    const sx = (x) => padL + ((x - minX) / (maxX - minX)) * cw;
    const sy = (y) => padT + ch - ((y - minY) / (maxY - minY)) * ch;

    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = padT + (ch * k) / 4;
      const v = maxY - ((maxY - minY) * k) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(Math.abs(v) >= 100 ? 0 : 2), padL - 6, y + 3);
    }
    ctx.textAlign = 'center';
    for (let k = 0; k <= 4; k++) {
      const x = padL + (cw * k) / 4;
      const v = minX + ((maxX - minX) * k) / 4;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ch); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(v.toFixed(Math.abs(v) >= 10 ? 1 : 2), x, padT + ch + 14);
    }
    ctx.fillStyle = muted; ctx.font = '600 10px Inter, sans-serif';
    ctx.fillText(exp.xLabel, padL + cw / 2, H - 6);
    ctx.textAlign = 'left';

    // Regression line (except bell-shaped Stewart-Gee where we connect sorted points)
    if (exp.key === 'exp7' && pts.length >= 2) {
      const sorted = [...pts].sort((a, b) => a.x - b.x);
      ctx.strokeStyle = '#2f6fdb'; ctx.lineWidth = 2;
      ctx.beginPath();
      sorted.forEach((p, idx) => { if (idx === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
      ctx.stroke();
    } else if (pts.length >= 2 && analysis && analysis.reg) {
      const { slope, intercept } = analysis.reg;
      ctx.strokeStyle = '#2f8a4a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx(minX), sy(slope * minX + intercept));
      ctx.lineTo(sx(maxX), sy(slope * maxX + intercept));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Data points
    pts.forEach((p) => {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 4.8, 0, Math.PI * 2); ctx.fill();
    });
  };
})();
