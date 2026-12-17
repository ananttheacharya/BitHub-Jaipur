/* ============================================================
 * circuit.js — Interactive SVG Circuit Schematics with live
 * node voltages, branch currents and meter badges for EE24102.
 * ============================================================ */
(function () {
  'use strict';
  const EE = window.EELab, UI = EE.UI, { s } = UI;

  function wire(x1, y1, x2, y2, live) {
    return s('line', {
      x1, y1, x2, y2,
      stroke: live ? 'var(--wire-live)' : 'var(--wire-idle)',
      'stroke-width': live ? 2.6 : 2,
      'stroke-linecap': 'round',
    });
  }

  function resistorH(x, y, label, val) {
    const d = `M${x - 32} ${y} l6 0 l4 -8 l8 16 l8 -16 l8 16 l8 -16 l4 8 l6 0`;
    return s('g', {},
      s('path', { d, fill: 'none', stroke: 'var(--dash-text-color)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }),
      s('text', { x, y: y - 14, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, label),
      val ? s('text', { x, y: y + 20, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, val) : null);
  }

  function resistorV(x, y, label, val) {
    const d = `M${x} ${y - 32} l0 6 l8 4 l-16 8 l16 8 l-16 8 l16 8 l-8 4 l0 6`;
    return s('g', {},
      s('path', { d, fill: 'none', stroke: 'var(--dash-text-color)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }),
      s('text', { x: x + 16, y: y - 2, fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, label),
      val ? s('text', { x: x + 16, y: y + 13, fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, val) : null);
  }

  function inductorH(x, y, label, val) {
    const d = `M${x - 32} ${y} h6 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 h6`;
    return s('g', {},
      s('path', { d, fill: 'none', stroke: 'var(--dash-text-color)', 'stroke-width': 2.2 }),
      s('text', { x, y: y - 14, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, label),
      val ? s('text', { x, y: y + 20, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, val) : null);
  }

  function capV(x, y, label, val) {
    return s('g', {},
      s('line', { x1: x, y1: y - 30, x2: x, y2: y - 6, stroke: 'var(--dash-text-color)', 'stroke-width': 2.2 }),
      s('line', { x1: x - 14, y1: y - 6, x2: x + 14, y2: y - 6, stroke: 'var(--dash-text-color)', 'stroke-width': 2.6 }),
      s('line', { x1: x - 14, y1: y + 6, x2: x + 14, y2: y + 6, stroke: 'var(--dash-text-color)', 'stroke-width': 2.6 }),
      s('line', { x1: x, y1: y + 6, x2: x, y2: y + 30, stroke: 'var(--dash-text-color)', 'stroke-width': 2.2 }),
      s('text', { x: x + 18, y: y - 2, fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, label),
      val ? s('text', { x: x + 18, y: y + 13, fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, val) : null);
  }

  function sourceV(x, y, label, ac, live) {
    return s('g', {},
      s('circle', { cx: x, cy: y, r: 22, fill: 'var(--dash-panel-bg)', stroke: live ? 'var(--accent)' : 'var(--dash-text-color)', 'stroke-width': 2.4 }),
      ac
        ? s('path', { d: `M${x - 10} ${y} q5 -10 10 0 t10 0`, fill: 'none', stroke: live ? 'var(--accent)' : 'var(--dash-text-color)', 'stroke-width': 2 })
        : s('g', {},
            s('text', { x, y: y - 4, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 13, 'font-weight': 800 }, '+'),
            s('text', { x, y: y + 13, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 13, 'font-weight': 800 }, '−')),
      s('text', { x: x - 30, y: y + 4, 'text-anchor': 'end', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, label));
  }

  function badge(x, y, text, active) {
    const w = Math.max(66, text.length * 7.2 + 14);
    return s('g', {},
      s('rect', { x: x - w / 2, y: y - 11, width: w, height: 22, rx: 11, fill: active ? 'var(--accent-soft)' : 'var(--dash-sidebar-bg)', stroke: active ? 'var(--accent)' : 'var(--dash-panel-border)', 'stroke-width': 1.2 }),
      s('text', { x, y: y + 4, 'text-anchor': 'middle', fill: active ? 'var(--accent)' : 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, text));
  }

  function gnd(x, y) {
    return s('g', { stroke: 'var(--dash-text-muted)', 'stroke-width': 2 },
      s('line', { x1: x, y1: y, x2: x, y2: y + 12 }),
      s('line', { x1: x - 12, y1: y + 12, x2: x + 12, y2: y + 12 }),
      s('line', { x1: x - 7, y1: y + 17, x2: x + 7, y2: y + 17 }),
      s('line', { x1: x - 3, y1: y + 22, x2: x + 3, y2: y + 22 }));
  }

  function dot(x, y, label) {
    return s('g', {},
      s('circle', { cx: x, cy: y, r: 4.5, fill: 'var(--accent)' }),
      label ? s('text', { x, y: y - 10, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-size': 11, 'font-weight': 700 }, label) : null);
  }

  UI.renderCircuit = (exp, params, out, power) => {
    const f = (n, d = 1) => (power && Number.isFinite(n) ? Number(n).toFixed(d) : '0.0');
    const children = [];

    if (exp.key === 'exp1') {
      children.push(
        wire(110, 128, 110, 60, power), wire(110, 60, 198, 60, power), wire(262, 60, 490, 60, power),
        wire(350, 60, 350, 118, power), wire(350, 182, 350, 240, power),
        wire(490, 60, 490, 118, power), wire(490, 182, 490, 240, power),
        wire(110, 172, 110, 240, power), wire(110, 240, 490, 240, power),
        sourceV(110, 150, `Vs=${params.Vs}V`, false, power),
        resistorH(230, 60, 'R₁', `${params.R1}Ω`),
        resistorV(350, 150, 'R₂', `${params.R2}Ω`),
        resistorV(490, 150, 'R₃', `${params.R3}Ω`),
        dot(350, 60, 'Node A'), gnd(350, 240),
        badge(230, 102, `I₁ ${f(out.metrics.I1, 1)}mA`, power),
        badge(350, 212, `I₂ ${f(out.metrics.I2, 1)}mA`, power),
        badge(490, 212, `I₃ ${f(out.metrics.I3, 1)}mA`, power),
        badge(420, 36, `V_A = ${f(out.res.nodes.A.re, 2)}V`, power)
      );
    } else if (exp.key === 'exp2') {
      const v1On = power && params.mode !== 'v2';
      const v2On = power && params.mode !== 'v1';
      children.push(
        wire(100, 128, 100, 60, v1On), wire(100, 60, 168, 60, v1On), wire(232, 60, 368, 60, power),
        wire(432, 60, 500, 60, v2On), wire(500, 60, 500, 128, v2On),
        wire(300, 60, 300, 118, power), wire(300, 182, 300, 240, power),
        wire(100, 172, 100, 240, power), wire(500, 172, 500, 240, power), wire(100, 240, 500, 240, power),
        sourceV(100, 150, params.mode === 'v2' ? 'SHORT' : `V₁=${params.V1}V`, false, v1On),
        sourceV(500, 150, params.mode === 'v1' ? 'SHORT' : `V₂=${params.V2}V`, false, v2On),
        resistorH(200, 60, 'R₁', `${params.R1}Ω`),
        resistorH(400, 60, 'R₂', `${params.R2}Ω`),
        resistorV(300, 150, 'R₃', `${params.R3}Ω`),
        dot(300, 60, 'Node A'), gnd(300, 240),
        badge(300, 212, `I_R3 = ${f(out.res.branches.R3.Idc * 1000, 2)}mA`, power)
      );
    } else if (exp.key === 'exp3') {
      children.push(
        wire(95, 128, 95, 60, power), wire(95, 60, 153, 60, power), wire(217, 60, 318, 60, power),
        wire(382, 60, 495, 60, power), wire(270, 60, 270, 118, power), wire(270, 182, 270, 240, power),
        wire(495, 60, 495, 118, power), wire(495, 182, 495, 240, power),
        wire(95, 172, 95, 240, power), wire(95, 240, 495, 240, power),
        sourceV(95, 150, `Vs=${params.Vs}V`, false, power),
        resistorH(185, 60, 'R₁', `${params.R1}Ω`),
        resistorV(270, 150, 'R₂', `${params.R2}Ω`),
        resistorH(350, 60, 'R₃', `${params.R3}Ω`),
        resistorV(495, 150, 'R_L', `${params.RL}Ω`),
        dot(445, 60, 'Port B'), gnd(270, 240),
        badge(350, 112, `Vth=${f(out.metrics.Vth, 2)}V · Rth=${f(out.metrics.Rth, 1)}Ω`, power),
        badge(495, 215, `I_L=${f(out.metrics.IL_orig, 2)}mA`, power)
      );
    } else if (exp.key === 'exp4') {
      children.push(
        wire(120, 128, 120, 60, power), wire(120, 60, 228, 60, power), wire(292, 60, 460, 60, power),
        wire(460, 60, 460, 118, power), wire(460, 182, 460, 240, power),
        wire(120, 172, 120, 240, power), wire(120, 240, 460, 240, power),
        sourceV(120, 150, `Vs=${params.Vs}V`, false, power),
        resistorH(260, 60, 'R_th', `${params.Rs}Ω`),
        resistorV(460, 150, 'R_L (var)', `${params.RL}Ω`),
        gnd(290, 240),
        badge(290, 130, `P_L = ${f(out.metrics.PL, 1)} mW`, power),
        badge(290, 165, `η = ${f(out.metrics.eta, 1)}%`, power)
      );
    } else if (exp.key === 'exp5') {
      children.push(
        wire(95, 128, 95, 60, power), wire(95, 60, 163, 60, power), wire(227, 60, 308, 60, power),
        wire(372, 60, 490, 60, power), wire(490, 60, 490, 120, power), wire(490, 180, 490, 240, power),
        wire(95, 172, 95, 240, power), wire(95, 240, 490, 240, power),
        sourceV(95, 150, `${params.Vs}V@${params.f}Hz`, true, power),
        resistorH(195, 60, 'R', `${params.R}Ω`),
        inductorH(340, 60, 'L', `${params.LmH}mH`),
        capV(490, 150, 'C', `${params.CuF}μF`),
        gnd(290, 240),
        badge(195, 118, `V_R=${f(out.res.branches.R.Vmag, 2)}V`, power),
        badge(340, 118, `V_L=${f(out.res.branches.L.Vmag, 2)}V`, power),
        badge(340, 158, `|I|=${f(out.metrics.I, 2)}mA ∠${f(-out.metrics.phi, 1)}°`, power),
        badge(490, 214, `V_C=${f(out.res.branches.C.Vmag, 2)}V`, power)
      );
    } else if (exp.key === 'exp6') {
      children.push(
        wire(95, 128, 95, 60, power), wire(95, 60, 490, 60, power),
        wire(230, 60, 230, 118, power), wire(230, 182, 230, 240, power),
        wire(360, 60, 360, 118, power), wire(360, 182, 360, 240, power),
        wire(490, 60, 490, 120, power), wire(490, 180, 490, 240, power),
        wire(95, 172, 95, 240, power), wire(95, 240, 490, 240, power),
        sourceV(95, 150, `${params.Vs}V AC`, true, power),
        resistorV(230, 150, 'R', `${params.R}Ω`),
        resistorV(360, 150, 'L', `${params.LmH}mH`),
        capV(490, 150, 'C', `${params.CuF}μF`),
        gnd(95, 240),
        badge(230, 214, `I_R=${f(out.metrics.IR, 2)}A`, power),
        badge(360, 214, `I_L=${f(out.metrics.IL, 2)}A`, power),
        badge(490, 214, `I_C=${f(out.metrics.IC, 2)}A`, power),
        badge(295, 34, `I_T=${f(out.metrics.IT, 2)}A · PF=${f(out.metrics.pf, 2)}`, power)
      );
    } else if (exp.key === 'exp7') {
      children.push(
        wire(80, 60, 420, 60, power), wire(80, 145, 420, 145, power), wire(80, 230, 420, 230, power),
        s('text', { x: 52, y: 64, fill: 'var(--bad)', 'font-weight': 800, 'font-size': 13 }, 'R'),
        s('text', { x: 52, y: 149, fill: 'var(--warn)', 'font-weight': 800, 'font-size': 13 }, 'Y'),
        s('text', { x: 52, y: 234, fill: '#2f6fdb', 'font-weight': 800, 'font-size': 13 }, 'B'),
        s('rect', { x: 185, y: 40, width: 92, height: 40, rx: 10, fill: 'var(--dash-panel-bg)', stroke: 'var(--accent)', 'stroke-width': 2 }),
        s('text', { x: 231, y: 64, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, `W₁: ${f(out.metrics.W1, 0)}W`),
        s('rect', { x: 185, y: 210, width: 92, height: 40, rx: 10, fill: 'var(--dash-panel-bg)', stroke: '#2f6fdb', 'stroke-width': 2 }),
        s('text', { x: 231, y: 234, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, `W₂: ${f(out.metrics.W2, 0)}W`),
        s('line', { x1: 231, y1: 80, x2: 231, y2: 145, stroke: 'var(--dash-text-muted)', 'stroke-dasharray': '4 3', 'stroke-width': 1.5 }),
        s('line', { x1: 231, y1: 210, x2: 231, y2: 145, stroke: 'var(--dash-text-muted)', 'stroke-dasharray': '4 3', 'stroke-width': 1.5 }),
        s('rect', { x: 420, y: 45, width: 135, height: 200, rx: 16, fill: 'var(--dash-sidebar-bg)', stroke: 'var(--dash-panel-border)', 'stroke-width': 2 }),
        s('text', { x: 487, y: 128, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 13, 'font-weight': 700 }, params.conn === 'star' ? 'Balanced Y Load' : 'Balanced Δ Load'),
        s('text', { x: 487, y: 150, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-size': 12, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, `|Z|=${params.Zph}Ω ∠${params.phiDeg}°`),
        s('text', { x: 487, y: 175, 'text-anchor': 'middle', fill: 'var(--dash-text-muted)', 'font-size': 11, 'font-family': 'var(--font-mono)' }, `P = ${f(out.metrics.P, 0)} W`)
      );
    } else if (exp.key === 'exp8') {
      const isOC = params.test === 'oc';
      children.push(
        wire(95, 128, 95, 65, power), wire(95, 65, 250, 65, power),
        wire(95, 172, 95, 225, power), wire(95, 225, 250, 225, power),
        sourceV(95, 150, isOC ? `${params.V1}V` : `Vsc=${f(out.metrics.Vsc, 1)}V`, true, power),
        s('rect', { x: 250, y: 55, width: 140, height: 180, rx: 14, fill: 'var(--dash-sidebar-bg)', stroke: 'var(--dash-panel-border)', 'stroke-width': 2 }),
        s('line', { x1: 315, y1: 72, x2: 315, y2: 218, stroke: 'var(--dash-text-muted)', 'stroke-width': 3 }),
        s('line', { x1: 325, y1: 72, x2: 325, y2: 218, stroke: 'var(--dash-text-muted)', 'stroke-width': 3 }),
        s('text', { x: 282, y: 150, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, 'Pri'),
        s('text', { x: 358, y: 150, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 12, 'font-weight': 700 }, 'Sec'),
        wire(390, 65, 500, 65, power), wire(390, 225, 500, 225, power),
        isOC
          ? s('text', { x: 500, y: 150, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-size': 13, 'font-weight': 700 }, 'OPEN (No Load)')
          : s('g', {}, wire(500, 65, 500, 225, power), s('text', { x: 512, y: 150, fill: 'var(--warn)', 'font-size': 12, 'font-weight': 700 }, 'SHORTED')),
        badge(175, 42, isOC ? `W₀=${f(out.metrics.W0, 1)}W` : `Wsc=${f(out.metrics.Wsc, 1)}W`, power),
        badge(320, 255, `η=${f(out.metrics.eta, 2)}% · Reg=${f(out.metrics.reg, 2)}%`, power)
      );
    } else if (exp.key === 'exp9') {
      children.push(
        wire(90, 128, 90, 60, power), wire(90, 60, 228, 60, power), wire(292, 60, 398, 60, power),
        wire(462, 60, 520, 60, power), wire(520, 60, 520, 235, power),
        wire(90, 172, 90, 235, power), wire(90, 235, 520, 235, power),
        sourceV(90, 150, `${params.Vs}V 50Hz`, true, power),
        resistorH(260, 60, 'Tube', `${params.Rtube}Ω`),
        inductorH(430, 60, 'Choke', `${params.Lchoke}H`),
        params.Ccomp > 0 ? s('g', {}, wire(165, 60, 165, 120, power), wire(165, 180, 165, 235, power), capV(165, 150, 'C_pf', `${params.Ccomp}μF`)) : null,
        badge(260, 118, `V_t=${f(out.metrics.Vtube, 0)}V`, power),
        badge(430, 118, `V_c=${f(out.metrics.Vchoke, 0)}V`, power),
        badge(340, 180, `I=${f(out.metrics.Imains, 3)}A · PF=${f(out.metrics.pf, 3)}`, power)
      );
    } else if (exp.key === 'exp10') {
      children.push(
        wire(90, 128, 90, 55, power), wire(90, 55, 450, 55, power),
        wire(90, 172, 90, 240, power), wire(90, 240, 450, 240, power),
        wire(270, 55, 270, 115, power), wire(270, 185, 270, 240, power),
        wire(450, 55, 450, 115, power), wire(450, 185, 450, 240, power),
        sourceV(90, 150, `${params.V}V DC`, false, power),
        resistorH(185, 55, 'R_ext', `${params.Rext}Ω`),
        s('circle', { cx: 270, cy: 150, r: 34, fill: 'var(--dash-panel-bg)', stroke: power ? 'var(--accent)' : 'var(--dash-text-color)', 'stroke-width': 2.5 }),
        s('text', { x: 270, y: 146, 'text-anchor': 'middle', fill: 'var(--dash-text-color)', 'font-size': 14, 'font-weight': 800 }, 'M'),
        s('text', { x: 270, y: 164, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-size': 11, 'font-family': 'var(--font-mono)', 'font-weight': 700 }, `${f(out.metrics.N, 0)} RPM`),
        resistorV(450, 150, 'Field', `Rf+${params.RfExt}Ω`),
        badge(270, 212, `Eb=${f(out.metrics.Eb, 1)}V · Ia=${params.Ia}A`, power),
        badge(450, 212, `If=${f(out.metrics.If, 2)}A`, power)
      );
    }

    return s('svg', { class: 'circuit-svg', viewBox: '0 0 600 280', role: 'img', 'aria-label': `Circuit schematic for ${exp.short}` },
      s('rect', { x: 0, y: 0, width: 600, height: 280, rx: 12, fill: 'transparent' }),
      ...children);
  };
})();
