/* ============================================================
 * apparatus.js — Live interactive Canvas visual apparatus for
 * all 8 PH24102 Engineering Physics experiments.
 * ============================================================ */
(function () {
  'use strict';
  const PH = window.PHLab, UI = PH.UI;

  UI.drawApparatus = (canvas, exp, params, reading, power) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect.width || 540));
    const H = Math.max(210, Math.round(rect.height || 245));
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#0b1016';
    ctx.fillRect(0, 0, W, H);

    if (!power) {
      ctx.fillStyle = '#9ca3af'; ctx.font = '500 13px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Switch Apparatus ON to illuminate optical bench / energize setup', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    const v = reading.visual || {};
    const cx = W / 2, cy = H / 2;

    if (exp.key === 'exp1') {
      // Newton's Rings microscope eyepiece view (sodium yellow 589.3 nm)
      const Rview = Math.min(W, H) * 0.42;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, Rview, 0, Math.PI * 2); ctx.clip();
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Rview);
      grad.addColorStop(0, '#1a1202');
      grad.addColorStop(1, '#4a3505');
      ctx.fillStyle = grad; ctx.fillRect(cx - Rview, cy - Rview, Rview * 2, Rview * 2);
      for (let k = 1; k <= 14; k++) {
        const rk = Rview * Math.sqrt(k / 14);
        ctx.strokeStyle = k === v.n ? '#fe69b2' : 'rgba(255, 208, 40, 0.78)';
        ctx.lineWidth = k === v.n ? 2.6 : Math.max(1.2, 3.2 - k * 0.14);
        ctx.beginPath(); ctx.arc(cx, cy, rk, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      // Eyepiece bezel & crosshair
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, Rview, 0, Math.PI * 2); ctx.stroke();
      const rSel = Rview * Math.sqrt(v.n / 14);
      ctx.strokeStyle = 'rgba(254, 105, 178, 0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - rSel, cy - Rview); ctx.lineTo(cx - rSel, cy + Rview);
      ctx.moveTo(cx + rSel, cy - Rview); ctx.lineTo(cx + rSel, cy + Rview);
      ctx.moveTo(cx - Rview, cy); ctx.lineTo(cx + Rview, cy);
      ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`Na Lamp (589.3 nm) · Ring n=${v.n} · D=${v.Dn.toFixed(3)} cm`, 14, 20);
    } else if (exp.key === 'exp2') {
      // Plane Diffraction Grating Spectrometer
      const color = v.lam < 480 ? '#a855f7' : (v.lam < 560 ? '#4ade80' : '#facc15');
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy + 20, 88, Math.PI, 0); ctx.stroke();
      // Collimator beam
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, H - 15); ctx.lineTo(cx, cy + 20); ctx.stroke();
      // Grating plate
      ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 32, cy + 20); ctx.lineTo(cx + 32, cy + 20); ctx.stroke();
      // Central & diffracted beams (+/- theta)
      const rad = (v.theta * Math.PI) / 180;
      [-1, 0, 1].forEach((s) => {
        ctx.strokeStyle = s === 0 ? '#ffffff' : color;
        ctx.lineWidth = s === 0 ? 2 : 2.8;
        ctx.beginPath(); ctx.moveTo(cx, cy + 20);
        ctx.lineTo(cx + Math.sin(s * rad) * 110, cy + 20 - Math.cos(s * rad) * 110);
        ctx.stroke();
      });
      ctx.fillStyle = color; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`Order n=${v.order} · λ=${v.lam} nm · θ=±${v.theta.toFixed(2)}°`, 14, 20);
    } else if (exp.key === 'exp3') {
      // Optical Fiber Acceptance Cone
      const fx = 70, sy = cy;
      const sx = Math.min(W - 95, fx + (v.L / 60) * (W - 210) + 60);
      const rSpot = Math.min(82, (v.D / 45) * 65 + 10);
      // Cone fill
      const g = ctx.createLinearGradient(fx, sy, sx, sy);
      g.addColorStop(0, 'rgba(239, 68, 68, 0.72)');
      g.addColorStop(1, 'rgba(239, 68, 68, 0.14)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx, sy); ctx.lineTo(sx, sy - rSpot); ctx.lineTo(sx, sy + rSpot); ctx.closePath(); ctx.fill();
      // Fiber jacket
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(15, sy); ctx.lineTo(fx, sy); ctx.stroke();
      // Screen & illuminated circle
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, 26); ctx.lineTo(sx, H - 26); ctx.stroke();
      ctx.fillStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.beginPath(); ctx.ellipse(sx + 28, sy, rSpot * 0.45, rSpot, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#fca5a5'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`L=${v.L} mm · Spot D=${v.D.toFixed(2)} mm · θ_a=${v.thetaDeg.toFixed(1)}°`, 14, 20);
    } else if (exp.key === 'exp4') {
      // He-Ne Laser Diffraction Fringes
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(24, cy - 10, 56, 20);
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(80, cy); ctx.lineTo(180, cy); ctx.stroke();
      ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(180, cy - 35); ctx.lineTo(180, cy + 35); ctx.stroke();
      const screenX = W - 75;
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(screenX, 24); ctx.lineTo(screenX, H - 24); ctx.stroke();
      for (let m = -5; m <= 5; m++) {
        const y = cy - m * 17;
        const sel = Math.abs(m) === v.order;
        ctx.strokeStyle = sel ? 'rgba(254, 105, 178, 0.8)' : 'rgba(239, 68, 68, 0.25)';
        ctx.lineWidth = sel ? 1.8 : 1;
        ctx.beginPath(); ctx.moveTo(180, cy); ctx.lineTo(screenX, y); ctx.stroke();
        ctx.fillStyle = m === 0 ? '#ffffff' : (sel ? '#fe69b2' : '#ef4444');
        ctx.beginPath(); ctx.arc(screenX, y, m === 0 ? 5.5 : (sel ? 4.5 : 3), 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fca5a5'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`He-Ne 632.8 nm · Order m=${v.order} · x_m=${v.xm.toFixed(2)} cm`, 14, 20);
    } else if (exp.key === 'exp5') {
      // Hall Effect semiconductor slab + B-field + Hall voltage probes
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.fillRect(cx - 110, cy - 34, 220, 68); ctx.strokeRect(cx - 110, cy - 34, 220, 68);
      // B field dots
      ctx.fillStyle = '#60a5fa';
      for (let bx = cx - 80; bx <= cx + 80; bx += 40) {
        ctx.beginPath(); ctx.arc(bx, cy, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fbbf24'; ctx.font = '700 12px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(`I = ${v.I} mA →`, cx, cy + 54);
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`+ V_H = ${v.vh.toFixed(2)} mV`, cx, cy - 46);
      ctx.fillStyle = '#93c5fd'; ctx.textAlign = 'left';
      ctx.fillText(`B = ${v.B} mT (out of page) · p-Ge Wafer`, 14, 20);
    } else if (exp.key === 'exp6') {
      // Four-Probe heated wafer
      const heatFrac = (v.T - 30) / 100;
      const r = Math.round(60 + heatFrac * 185), b = Math.round(130 - heatFrac * 100);
      ctx.fillStyle = `rgb(${r}, 45, ${b})`;
      ctx.fillRect(cx - 130, cy + 10, 260, 44);
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2;
      [-75, -25, 25, 75].forEach((dx, i) => {
        ctx.beginPath(); ctx.moveTo(cx + dx, cy - 55); ctx.lineTo(cx + dx, cy + 10); ctx.stroke();
        ctx.fillStyle = i === 0 || i === 3 ? '#f59e0b' : '#4ade80';
        ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText(i === 0 || i === 3 ? 'I' : 'V', cx + dx, cy - 62);
      });
      ctx.textAlign = 'left'; ctx.fillStyle = '#fde68a';
      ctx.fillText(`Oven T = ${v.T} °C · ρ = ${v.rho.toFixed(2)} Ω·cm`, 14, 20);
    } else if (exp.key === 'exp7') {
      // Stewart & Gee Coil + Magnetometer Compass
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(cx, cy, 16, 76, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(40, cy); ctx.lineTo(W - 40, cy); ctx.stroke();
      const boxX = cx + (v.x / 20) * (W * 0.36);
      ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#fe69b2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(boxX, cy, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const rad = (v.theta * Math.PI) / 180;
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(boxX - Math.sin(rad) * 18, cy + Math.cos(rad) * 18);
      ctx.lineTo(boxX + Math.sin(rad) * 18, cy - Math.cos(rad) * 18); ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`x=${v.x} cm · θ=${v.theta.toFixed(1)}° · B=${v.Bmeas.toFixed(1)} μT`, 14, 20);
    } else if (exp.key === 'exp8') {
      // Carey Foster 100 cm bridge wire + Jockey
      const x0 = 50, x1 = W - 50, yw = cy + 28;
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, yw); ctx.lineTo(x1, yw); ctx.stroke();
      const jx1 = x0 + (v.l1 / 100) * (x1 - x0);
      const jx2 = x0 + (v.l2 / 100) * (x1 - x0);
      ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(jx1, yw, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fe69b2'; ctx.beginPath(); ctx.arc(jx2, yw, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e5e7eb'; ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`l₁ = ${v.l1.toFixed(2)} cm (green) · l₂ = ${v.l2.toFixed(2)} cm (pink) · Δl = ${v.shift.toFixed(2)} cm`, 14, 20);
      ctx.fillStyle = '#9ca3af'; ctx.fillText('0 cm', x0 - 10, yw + 22); ctx.fillText('100 cm', x1 - 24, yw + 22);
    }
  };
})();
