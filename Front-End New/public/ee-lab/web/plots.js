/* ============================================================
 * plots.js — Theme-aware Canvas renderer for XY frequency /
 * power curves, AC phasor diagrams, and bar charts (EE24102).
 * ============================================================ */
(function () {
  'use strict';
  const EE = window.EELab, UI = EE.UI;

  UI.drawPlot = (canvas, plot, power) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, Math.round((rect.width || 520)));
    const H = Math.max(210, Math.round((rect.height || 240)));
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--dash-text-color').trim() || '#4A0E0E';
    const muted = cs.getPropertyValue('--dash-text-muted').trim() || '#8b5c43';
    const grid = cs.getPropertyValue('--grid-line').trim() || 'rgba(0,0,0,0.08)';
    const accent = cs.getPropertyValue('--accent').trim() || '#c65575';

    ctx.clearRect(0, 0, W, H);
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText(plot.title || 'Response Plot', 14, 20);

    if (!power) {
      ctx.fillStyle = muted;
      ctx.font = '500 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Switch Power ON to energize circuit & plot response', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    if (plot.kind === 'bars') {
      const items = plot.items || [];
      const padL = 42, padR = 16, padT = 38, padB = 34;
      const cw = W - padL - padR, ch = H - padT - padB;
      const maxV = Math.max(1e-6, ...items.map((i) => Math.abs(i.val))) * 1.15;
      const bw = Math.min(54, (cw / Math.max(1, items.length)) * 0.6);
      const step = cw / Math.max(1, items.length);

      ctx.strokeStyle = grid; ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) {
        const y = padT + (ch * k) / 4;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      }
      items.forEach((it, idx) => {
        const cx = padL + step * (idx + 0.5);
        const bh = (Math.abs(it.val) / maxV) * ch;
        const y = padT + ch - bh;
        ctx.fillStyle = it.color || accent;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, y, bw, Math.max(2, bh), [6, 6, 0, 0]);
        ctx.fill();
        ctx.fillStyle = ink; ctx.font = '700 10.5px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText(`${it.val.toFixed(1)}`, cx, y - 5);
        ctx.fillStyle = muted; ctx.font = '600 10.5px Inter, sans-serif';
        ctx.fillText(it.label, cx, H - 12);
      });
      ctx.textAlign = 'left';
      return;
    }

    if (plot.kind === 'phasor') {
      const phasors = plot.phasors || [];
      const cx = W * 0.42, cy = H * 0.56;
      const R = Math.min(W * 0.32, H * 0.36);
      const maxM = Math.max(1e-6, ...phasors.map((p) => p.mag));

      ctx.strokeStyle = grid; ctx.lineWidth = 1;
      [0.33, 0.66, 1].forEach((r) => {
        ctx.beginPath(); ctx.arc(cx, cy, R * r, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.beginPath(); ctx.moveTo(cx - R - 12, cy); ctx.lineTo(cx + R + 12, cy);
      ctx.moveTo(cx, cy - R - 12); ctx.lineTo(cx, cy + R + 12); ctx.stroke();

      phasors.forEach((ph, i) => {
        const rad = (ph.deg * Math.PI) / 180;
        const len = (ph.mag / maxM) * R;
        const ex = cx + len * Math.cos(rad);
        const ey = cy - len * Math.sin(rad);
        ctx.strokeStyle = ph.color || accent; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
        // arrowhead
        const a = Math.atan2(ey - cy, ex - cx);
        ctx.fillStyle = ph.color || accent;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 9 * Math.cos(a - 0.35), ey - 9 * Math.sin(a - 0.35));
        ctx.lineTo(ex - 9 * Math.cos(a + 0.35), ey - 9 * Math.sin(a + 0.35));
        ctx.closePath(); ctx.fill();
        // legend on right
        const ly = 52 + i * 24;
        ctx.fillStyle = ph.color || accent;
        ctx.fillRect(W - 165, ly - 9, 10, 10);
        ctx.fillStyle = ink; ctx.font = '600 11px ui-monospace, monospace';
        ctx.fillText(`${ph.label}: ${ph.mag.toFixed(2)} ∠${ph.deg.toFixed(1)}°`, W - 148, ly);
      });
      return;
    }

    // Default: XY curve
    const series = plot.series || [];
    const allPts = series.flatMap((s) => s.pts);
    if (!allPts.length) return;
    const padL = 52, padR = 18, padT = 36, padB = 38;
    const cw = W - padL - padR, ch = H - padT - padB;
    const minX = Math.min(...allPts.map((p) => p.x));
    const maxX = Math.max(...allPts.map((p) => p.x));
    let minY = Math.min(...allPts.map((p) => p.y));
    let maxY = Math.max(...allPts.map((p) => p.y));
    if (minY > 0) minY = 0;
    if (maxY <= minY) maxY = minY + 1;
    const sx = (x) => padL + ((x - minX) / Math.max(1e-9, maxX - minX)) * cw;
    const sy = (y) => padT + ch - ((y - minY) / Math.max(1e-9, maxY - minY)) * ch;

    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = padT + (ch * k) / 4;
      const val = maxY - ((maxY - minY) * k) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(Math.abs(val) >= 100 ? 0 : 1), padL - 6, y + 3);
    }
    ctx.textAlign = 'center';
    for (let k = 0; k <= 4; k++) {
      const x = padL + (cw * k) / 4;
      const val = minX + ((maxX - minX) * k) / 4;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ch); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(val.toFixed(Math.abs(val) >= 10 ? 0 : 2), x, padT + ch + 14);
    }
    ctx.fillStyle = muted; ctx.font = '600 10.5px Inter, sans-serif';
    ctx.fillText(plot.xLabel || '', padL + cw / 2, H - 6);
    ctx.textAlign = 'left';

    series.forEach((sr) => {
      ctx.strokeStyle = sr.color || accent; ctx.lineWidth = 2.4;
      ctx.beginPath();
      sr.pts.forEach((pt, idx) => {
        const px = sx(pt.x), py = sy(pt.y);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });

    if (plot.marker) {
      const mx = sx(plot.marker.x), my = sy(plot.marker.y);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.font = '700 10.5px ui-monospace, monospace';
      const tx = mx > W - 120 ? mx - 92 : mx + 8;
      ctx.fillText(plot.marker.label || '', tx, Math.max(padT + 14, my - 8));
    }
  };
})();
