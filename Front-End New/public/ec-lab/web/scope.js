/* ============================================================
 * scope.js — Interactive Dual-Channel Oscilloscope (CRO)
 * for EC24102 Basic Electronics Lab.
 * Controls: Timebase (ms/div), CH1 V/div, CH2 V/div,
 * AC/DC Coupling, Trigger Level, X-Y Lissajous mode.
 * ============================================================ */
(function () {
  'use strict';
  const EC = window.ECLab, UI = EC.UI, { h } = UI;

  const VDIVS = [0.5, 1, 2, 5, 10];
  const TB_MULT = [0.25, 0.5, 1, 2, 4];

  UI.createScope = () => {
    const cfg = { ch1VIdx: 2, ch2VIdx: 2, tbIdx: 2, coupling: 'DC', xy: false, trig: 0 };
    let lastData = null, lastPower = false;

    const canvas = h('canvas', { class: 'cro-canvas', 'aria-label': 'Dual-channel oscilloscope display' });
    const readout = h('div', { class: 'cro-readout' });
    const ctrlBar = h('div', { class: 'cro-controls' });
    const root = h('div', { class: 'cro-bezel' }, canvas, ctrlBar, readout);

    function renderControls() {
      const tbBase = lastData ? (2 / Math.max(1, lastData.freq)) / 10 : 0.0002;
      const tDiv = tbBase * TB_MULT[cfg.tbIdx];
      const tbStr = tDiv >= 1e-3 ? `${(tDiv * 1000).toFixed(2)} ms/div` : `${(tDiv * 1e6).toFixed(0)} μs/div`;
      UI.fill(ctrlBar,
        h('div', { class: 'cro-knob-group' },
          h('b', { class: 'ch1' }, 'CH1'),
          h('button', { class: 'cro-btn', onclick: () => { cfg.ch1VIdx = Math.max(0, cfg.ch1VIdx - 1); draw(); } }, '−'),
          h('span', { class: 'mono' }, `${VDIVS[cfg.ch1VIdx]}V/d`),
          h('button', { class: 'cro-btn', onclick: () => { cfg.ch1VIdx = Math.min(VDIVS.length - 1, cfg.ch1VIdx + 1); draw(); } }, '+')),
        h('div', { class: 'cro-knob-group' },
          h('b', { class: 'ch2' }, 'CH2'),
          h('button', { class: 'cro-btn', onclick: () => { cfg.ch2VIdx = Math.max(0, cfg.ch2VIdx - 1); draw(); } }, '−'),
          h('span', { class: 'mono' }, `${VDIVS[cfg.ch2VIdx]}V/d`),
          h('button', { class: 'cro-btn', onclick: () => { cfg.ch2VIdx = Math.min(VDIVS.length - 1, cfg.ch2VIdx + 1); draw(); } }, '+')),
        h('div', { class: 'cro-knob-group' },
          h('span', {}, 'TIME'),
          h('button', { class: 'cro-btn', onclick: () => { cfg.tbIdx = Math.max(0, cfg.tbIdx - 1); draw(); } }, '−'),
          h('span', { class: 'mono' }, tbStr),
          h('button', { class: 'cro-btn', onclick: () => { cfg.tbIdx = Math.min(TB_MULT.length - 1, cfg.tbIdx + 1); draw(); } }, '+')),
        h('button', { class: 'cro-btn ' + (cfg.coupling === 'AC' ? 'on' : ''), onclick: () => { cfg.coupling = cfg.coupling === 'DC' ? 'AC' : 'DC'; draw(); } }, `Couple: ${cfg.coupling}`),
        h('button', { class: 'cro-btn ' + (cfg.xy ? 'on' : ''), onclick: () => { cfg.xy = !cfg.xy; draw(); } }, cfg.xy ? 'X-Y Lissajous' : 'Y-T Sweep'));
    }

    function applyCoupling(arr) {
      if (cfg.coupling === 'DC') return arr;
      const mean = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
      return arr.map((v) => v - mean);
    }

    function draw() {
      renderControls();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(300, Math.round(rect.width || 540));
      const H = Math.max(240, Math.round(rect.height || 290));
      canvas.width = W * dpr; canvas.height = H * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      // CRT graticule
      ctx.fillStyle = '#07130e';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(110, 210, 160, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 10; i++) { const x = (i * W) / 10; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let j = 0; j <= 8; j++) { const y = (j * H) / 8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(110, 210, 160, 0.36)';
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();

      if (!lastPower || !lastData) {
        ctx.fillStyle = 'rgba(150, 230, 185, 0.7)';
        ctx.font = '13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CRO STANDBY — Switch Power ON to trigger waveforms', W / 2, H / 2 - 6);
        ctx.textAlign = 'left';
        readout.textContent = 'CH1: —   CH2: —   TRIG: STANDBY';
        return;
      }

      const v1d = VDIVS[cfg.ch1VIdx], v2d = VDIVS[cfg.ch2VIdx];
      const c1 = applyCoupling(lastData.ch1);
      const c2 = applyCoupling(lastData.ch2);

      if (cfg.xy) {
        ctx.strokeStyle = '#6bff94'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < c1.length; k++) {
          const x = W / 2 + (c1[k] / v1d) * (W / 10);
          const y = H / 2 - (c2[k] / v2d) * (H / 8);
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#9cf5b7'; ctx.font = '11px ui-monospace, monospace';
        ctx.fillText('X-Y LISSAJOUS MODE (X=CH1, Y=CH2)', 10, 18);
      } else {
        const mult = TB_MULT[cfg.tbIdx];
        const drawTrace = (arr, vdiv, color) => {
          ctx.strokeStyle = color; ctx.lineWidth = 2.2;
          ctx.beginPath();
          const N = arr.length;
          for (let px = 0; px < W; px++) {
            const frac = (px / W) * mult;
            const idx = Math.floor((frac % 1) * N);
            const y = H / 2 - (arr[idx] / vdiv) * (H / 8);
            if (px === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
          }
          ctx.stroke();
        };
        drawTrace(c1, v1d, '#f5d142');
        drawTrace(c2, v2d, '#4fd1e8');
        ctx.fillStyle = '#f5d142'; ctx.font = '11px ui-monospace, monospace';
        ctx.fillText(`1▸ ${lastData.ch1Label || 'CH1'}`, 10, 18);
        ctx.fillStyle = '#4fd1e8';
        ctx.fillText(`2▸ ${lastData.ch2Label || 'CH2'}`, 160, 18);
        ctx.fillStyle = '#9cf5b7';
        ctx.fillText(`TRIG ↑ ${cfg.coupling}`, W - 105, 18);
      }

      const stats = (arr) => {
        const mx = Math.max(...arr), mn = Math.min(...arr);
        const rms = Math.sqrt(arr.reduce((s, v) => s + v * v, 0) / arr.length);
        return { vpp: mx - mn, rms };
      };
      const s1 = stats(c1), s2 = stats(c2);
      readout.textContent = `CH1 Vpp=${s1.vpp.toFixed(2)}V (Vrms=${s1.rms.toFixed(2)}V)  |  CH2 Vpp=${s2.vpp.toFixed(2)}V (Vrms=${s2.rms.toFixed(2)}V)  |  f=${lastData.freq} Hz`;
    }

    return {
      root,
      update(data, power) { lastData = data; lastPower = power; draw(); },
      redraw() { draw(); },
    };
  };
})();
