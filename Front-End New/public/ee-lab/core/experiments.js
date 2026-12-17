/* ============================================================
 * experiments.js — All 10 BIT Jaipur EE24102 Electrical
 * Engineering Lab experiments backed by core/mna.js and
 * analytical machine/3-phase models.
 * ============================================================ */
(function (root) {
  'use strict';

  const MNA = (typeof module !== 'undefined' && module.exports)
    ? require('./mna.js')
    : root.EELab.MNA;
  const { C } = MNA;

  const fmt = (v, d = 3) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—');

  const EXPERIMENTS = [
    /* -------- EXP 1: Verification of KVL & KCL -------- */
    {
      no: 1,
      key: 'exp1',
      short: 'KVL & KCL Verification',
      title: 'Verification of Kirchhoff’s Voltage Law (KVL) and Kirchhoff’s Current Law (KCL)',
      aim: 'Verify that the algebraic sum of currents at a node is zero (KCL) and the algebraic sum of voltages around any closed mesh is zero (KVL) in a multi-loop DC network.',
      tag: 'DC Network',
      controls: [
        { id: 'Vs', label: 'Supply Voltage V_s', unit: 'V', min: 2, max: 30, step: 0.5, def: 12 },
        { id: 'R1', label: 'Series Resistor R₁', unit: 'Ω', min: 10, max: 500, step: 5, def: 100 },
        { id: 'R2', label: 'Branch Resistor R₂', unit: 'Ω', min: 10, max: 500, step: 5, def: 200 },
        { id: 'R3', label: 'Branch Resistor R₃', unit: 'Ω', min: 10, max: 500, step: 5, def: 300 },
      ],
      procedure: [
        'Turn on the DC power supply and set V_s to 12 V.',
        'Read total source current I₁ entering node A and branch currents I₂, I₃ leaving node A.',
        'Check KCL at node A: I₁ − (I₂ + I₃) = 0.',
        'Check KVL in Loop 1 (V_s − V_R1 − V_R2 = 0) and Loop 2 (V_R2 − V_R3 = 0).',
        'Vary V_s or resistors and click "Record Reading" at least 3 times to complete the observation table.',
      ],
      theory: 'KCL states ΣI_in = ΣI_out at any junction (conservation of charge). KVL states ΣV_rise = ΣV_drop around any closed path (conservation of energy). In this parallel-series network, R_eq = R₁ + (R₂ ∥ R₃).',
      columns: ['V_s (V)', 'I₁ (mA)', 'I₂ (mA)', 'I₃ (mA)', 'I₂+I₃ (mA)', 'V_R1+V_R2 (V)', 'Status'],
      compute(p) {
        const net = {
          freqHz: 0,
          elements: [
            { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs },
            { type: 'R', id: 'R1', n1: 'N1', n2: 'A', value: p.R1 },
            { type: 'R', id: 'R2', n1: 'A', n2: '0', value: p.R2 },
            { type: 'R', id: 'R3', n1: 'A', n2: '0', value: p.R3 },
          ],
        };
        const res = MNA.solve(net);
        const I1 = res.branches.R1.Idc * 1000;
        const I2 = res.branches.R2.Idc * 1000;
        const I3 = res.branches.R3.Idc * 1000;
        const VR1 = res.branches.R1.Vdc;
        const VR2 = res.branches.R2.Vdc;
        const VR3 = res.branches.R3.Vdc;
        const kclErr = Math.abs(I1 - (I2 + I3));
        const kvlErr = Math.abs(p.Vs - (VR1 + VR2));
        const ok = kclErr < 1e-6 && kvlErr < 1e-6;
        return {
          net, res, ok,
          readouts: [
            { label: 'Node A Voltage (V_A)', value: `${fmt(res.nodes.A.re, 3)} V` },
            { label: 'I₁ (Total)', value: `${fmt(I1, 2)} mA` },
            { label: 'I₂ + I₃', value: `${fmt(I2 + I3, 2)} mA` },
            { label: 'KCL Residual', value: `${kclErr.toExponential(1)} mA`, state: ok ? 'good' : 'bad' },
            { label: 'V_R1 + V_R2', value: `${fmt(VR1 + VR2, 3)} V` },
            { label: 'KVL Residual', value: `${kvlErr.toExponential(1)} V`, state: ok ? 'good' : 'bad' },
          ],
          row: [fmt(p.Vs, 1), fmt(I1, 2), fmt(I2, 2), fmt(I3, 2), fmt(I2 + I3, 2), fmt(VR1 + VR2, 2), ok ? 'Verified' : 'Error'],
          plot: {
            kind: 'bars',
            title: 'KCL Branch Currents (mA) & KVL Drops (V)',
            items: [
              { label: 'I₁ (in)', val: I1, unit: 'mA', color: '#c65575' },
              { label: 'I₂ (out)', val: I2, unit: 'mA', color: '#2f6fdb' },
              { label: 'I₃ (out)', val: I3, unit: 'mA', color: '#2f8a4a' },
              { label: 'V_R1', val: VR1, unit: 'V', color: '#b7791f' },
              { label: 'V_R2=V_R3', val: VR2, unit: 'V', color: '#8e44ad' },
            ],
          },
          metrics: { I1, I2, I3, VR1, VR2, VR3, kclErr, kvlErr },
        };
      },
    },

    /* -------- EXP 2: Superposition Theorem -------- */
    {
      no: 2,
      key: 'exp2',
      short: 'Superposition Theorem',
      title: 'Verification of Superposition Theorem',
      aim: 'Verify that the current through the central load branch R₃ in a linear bilateral two-source network equals the algebraic sum of currents due to each independent source acting alone.',
      tag: 'Network Theorem',
      controls: [
        { id: 'mode', label: 'Active Sources', type: 'select', options: [
          { value: 'both', label: 'Both V₁ & V₂ active (I)' },
          { value: 'v1', label: 'Only V₁ active, V₂ shorted (I′)' },
          { value: 'v2', label: 'Only V₂ active, V₁ shorted (I″)' },
        ], def: 'both' },
        { id: 'V1', label: 'Source V₁', unit: 'V', min: 1, max: 24, step: 0.5, def: 12 },
        { id: 'V2', label: 'Source V₂', unit: 'V', min: 1, max: 24, step: 0.5, def: 8 },
        { id: 'R1', label: 'Resistor R₁', unit: 'Ω', min: 10, max: 500, step: 10, def: 100 },
        { id: 'R2', label: 'Resistor R₂', unit: 'Ω', min: 10, max: 500, step: 10, def: 200 },
        { id: 'R3', label: 'Central Branch R₃', unit: 'Ω', min: 10, max: 500, step: 10, def: 150 },
      ],
      procedure: [
        'Select "Both V₁ & V₂ active" and switch Power ON to measure combined branch current I through R₃.',
        'Switch mode to "Only V₁ active" (V₂ replaced by short circuit) and record I′.',
        'Switch mode to "Only V₂ active" (V₁ replaced by short circuit) and record I″.',
        'Verify that I = I′ + I″ within numerical tolerance.',
      ],
      theory: 'In any linear bilateral network containing multiple independent sources, the response in any branch equals the algebraic sum of responses caused by each source acting independently while all other voltage sources are shorted and current sources are opened.',
      columns: ['V₁ (V)', 'V₂ (V)', 'I′ (mA)', 'I″ (mA)', 'I′+I″ (mA)', 'I_both (mA)', 'Status'],
      compute(p) {
        const makeNet = (v1, v2) => ({
          freqHz: 0,
          elements: [
            { type: 'V', id: 'V1', n1: 'N1', n2: '0', mag: v1 },
            { type: 'V', id: 'V2', n1: 'N2', n2: '0', mag: v2 },
            { type: 'R', id: 'R1', n1: 'N1', n2: 'A', value: p.R1 },
            { type: 'R', id: 'R2', n1: 'N2', n2: 'A', value: p.R2 },
            { type: 'R', id: 'R3', n1: 'A', n2: '0', value: p.R3 },
          ],
        });
        const resBoth = MNA.solve(makeNet(p.V1, p.V2));
        const res1 = MNA.solve(makeNet(p.V1, 0));
        const res2 = MNA.solve(makeNet(0, p.V2));
        const activeRes = p.mode === 'v1' ? res1 : p.mode === 'v2' ? res2 : resBoth;

        const Iboth = resBoth.branches.R3.Idc * 1000;
        const I1 = res1.branches.R3.Idc * 1000;
        const I2 = res2.branches.R3.Idc * 1000;
        const err = Math.abs(Iboth - (I1 + I2));
        const ok = err < 1e-6;
        return {
          res: activeRes, ok,
          readouts: [
            { label: 'Active Current I_R3', value: `${fmt(activeRes.branches.R3.Idc * 1000, 3)} mA` },
            { label: 'I′ (V₁ alone)', value: `${fmt(I1, 3)} mA` },
            { label: 'I″ (V₂ alone)', value: `${fmt(I2, 3)} mA` },
            { label: 'I′ + I″', value: `${fmt(I1 + I2, 3)} mA` },
            { label: 'I_both', value: `${fmt(Iboth, 3)} mA`, state: ok ? 'good' : 'bad' },
          ],
          row: [fmt(p.V1, 1), fmt(p.V2, 1), fmt(I1, 2), fmt(I2, 2), fmt(I1 + I2, 2), fmt(Iboth, 2), ok ? 'Verified' : 'Error'],
          plot: {
            kind: 'bars',
            title: 'Superposition Currents in R₃ (mA)',
            items: [
              { label: 'I′ (V₁)', val: I1, unit: 'mA', color: '#2f6fdb' },
              { label: 'I″ (V₂)', val: I2, unit: 'mA', color: '#2f8a4a' },
              { label: 'I′ + I″', val: I1 + I2, unit: 'mA', color: '#b7791f' },
              { label: 'I_both', val: Iboth, unit: 'mA', color: '#c65575' },
            ],
          },
          metrics: { I1, I2, Iboth, err },
        };
      },
    },

    /* -------- EXP 3: Thevenin's & Norton's Theorem -------- */
    {
      no: 3,
      key: 'exp3',
      short: 'Thevenin & Norton Theorem',
      title: 'Verification of Thevenin’s and Norton’s Theorems',
      aim: 'Determine V_th, R_th, and I_N of a linear resistive network and verify that the load current I_L in the original circuit matches both equivalent circuits across load values R_L.',
      tag: 'Network Theorem',
      controls: [
        { id: 'Vs', label: 'Source Voltage V_s', unit: 'V', min: 2, max: 30, step: 0.5, def: 15 },
        { id: 'R1', label: 'Series R₁', unit: 'Ω', min: 10, max: 500, step: 10, def: 100 },
        { id: 'R2', label: 'Shunt R₂', unit: 'Ω', min: 10, max: 500, step: 10, def: 200 },
        { id: 'R3', label: 'Output R₃', unit: 'Ω', min: 10, max: 500, step: 10, def: 50 },
        { id: 'RL', label: 'Load Resistor R_L', unit: 'Ω', min: 10, max: 600, step: 10, def: 150 },
      ],
      procedure: [
        'Remove load R_L conceptually to read open-circuit voltage V_th and short-circuit Norton current I_N.',
        'Read equivalent resistance R_th = V_th / I_N = R₃ + (R₁ ∥ R₂).',
        'Connect load R_L and compare I_L (original MNA circuit) vs I_th = V_th / (R_th + R_L) and I_Norton = I_N · R_th / (R_th + R_L).',
        'Record readings for 3 different values of R_L.',
      ],
      theory: 'Any linear two-terminal network can be replaced by a voltage source V_th in series with R_th (Thevenin) or a current source I_N = V_th/R_th in parallel with R_N = R_th (Norton).',
      columns: ['R_L (Ω)', 'V_th (V)', 'R_th (Ω)', 'I_N (mA)', 'I_L Orig (mA)', 'I_L Eq (mA)', 'Status'],
      compute(p) {
        const baseNet = {
          freqHz: 0,
          elements: [
            { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs },
            { type: 'R', id: 'R1', n1: 'N1', n2: 'A', value: p.R1 },
            { type: 'R', id: 'R2', n1: 'A', n2: '0', value: p.R2 },
            { type: 'R', id: 'R3', n1: 'A', n2: 'B', value: p.R3 },
          ],
        };
        const th = MNA.thevenin(baseNet, 'B', '0');
        const fullNet = {
          freqHz: 0,
          elements: baseNet.elements.concat([{ type: 'R', id: 'RL', n1: 'B', n2: '0', value: p.RL }]),
        };
        const res = MNA.solve(fullNet);
        const IL_orig = res.branches.RL.Idc * 1000;
        const IL_th = (th.VthDc / (th.Rth + p.RL)) * 1000;
        const IL_norton = (th.InDc * (th.Rth / (th.Rth + p.RL))) * 1000;
        const ok = Math.abs(IL_orig - IL_th) < 1e-6 && Math.abs(IL_orig - IL_norton) < 1e-6;
        // Sweep RL for V_L vs I_L load line
        const pts = [];
        for (let r = 20; r <= 600; r += 20) {
          const i = (th.VthDc / (th.Rth + r)) * 1000;
          const v = (i / 1000) * r;
          pts.push({ x: i, y: v });
        }
        return {
          res, ok,
          readouts: [
            { label: 'V_th (Open-Circuit)', value: `${fmt(th.VthDc, 3)} V` },
            { label: 'R_th = R_N', value: `${fmt(th.Rth, 2)} Ω` },
            { label: 'I_N (Short-Circuit)', value: `${fmt(th.InDc * 1000, 2)} mA` },
            { label: 'I_L (Original)', value: `${fmt(IL_orig, 3)} mA` },
            { label: 'I_L (Thevenin / Norton)', value: `${fmt(IL_th, 3)} mA`, state: ok ? 'good' : 'bad' },
          ],
          row: [fmt(p.RL, 0), fmt(th.VthDc, 2), fmt(th.Rth, 1), fmt(th.InDc * 1000, 2), fmt(IL_orig, 2), fmt(IL_th, 2), ok ? 'Match' : 'Mismatch'],
          plot: {
            kind: 'xy',
            title: 'Terminal V_L vs I_L Characteristic (Slope = −R_th)',
            xLabel: 'Load Current I_L (mA)',
            yLabel: 'Load Voltage V_L (V)',
            series: [{ name: 'Thevenin Line', color: '#c65575', pts }],
            marker: { x: IL_orig, y: res.branches.RL.Vdc, label: `R_L=${p.RL}Ω` },
          },
          metrics: { Vth: th.VthDc, Rth: th.Rth, In: th.InDc * 1000, IL_orig, IL_th, IL_norton },
        };
      },
    },

    /* -------- EXP 4: Maximum Power Transfer Theorem -------- */
    {
      no: 4,
      key: 'exp4',
      short: 'Max Power Transfer',
      title: 'Verification of Maximum Power Transfer Theorem',
      aim: 'Plot power delivered to a variable load R_L and verify that maximum power P_max = V_th² / (4 R_th) occurs when R_L = R_th at 50% efficiency.',
      tag: 'Network Theorem',
      controls: [
        { id: 'Vs', label: 'Source Voltage V_s', unit: 'V', min: 2, max: 30, step: 1, def: 12 },
        { id: 'Rs', label: 'Source Resistance R_th', unit: 'Ω', min: 20, max: 300, step: 10, def: 100 },
        { id: 'RL', label: 'Variable Load R_L', unit: 'Ω', min: 10, max: 400, step: 5, def: 100 },
      ],
      procedure: [
        'Set V_s = 12 V and internal/source resistance R_th = 100 Ω.',
        'Sweep load resistor R_L from 20 Ω to 300 Ω in steps.',
        'Observe load power P_L = I²·R_L and efficiency η = R_L / (R_th + R_L).',
        'Verify P_L peaks precisely at R_L = R_th where η = 50%.',
      ],
      theory: 'For a DC source (V_th, R_th) feeding R_L, P_L = V_th²·R_L / (R_th + R_L)². Setting dP_L/dR_L = 0 yields R_L = R_th and P_max = V_th² / (4 R_th).',
      columns: ['R_L (Ω)', 'I_L (mA)', 'V_L (V)', 'P_L (mW)', 'P_max (mW)', 'η (%)', 'At Peak?'],
      compute(p) {
        const net = {
          freqHz: 0,
          elements: [
            { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs },
            { type: 'R', id: 'Rs', n1: 'N1', n2: 'A', value: p.Rs },
            { type: 'R', id: 'RL', n1: 'A', n2: '0', value: p.RL },
          ],
        };
        const res = MNA.solve(net);
        const IL = res.branches.RL.Idc * 1000;
        const VL = res.branches.RL.Vdc;
        const PL = res.branches.RL.P * 1000;
        const Pmax = (p.Vs * p.Vs) / (4 * p.Rs) * 1000;
        const eta = (p.RL / (p.Rs + p.RL)) * 100;
        const atPeak = Math.abs(p.RL - p.Rs) <= 5;
        const pts = [];
        for (let r = 10; r <= 400; r += 5) {
          const pl = (p.Vs * p.Vs * r) / ((p.Rs + r) * (p.Rs + r)) * 1000;
          pts.push({ x: r, y: pl });
        }
        return {
          res, ok: true,
          readouts: [
            { label: 'Load Current I_L', value: `${fmt(IL, 2)} mA` },
            { label: 'Load Power P_L', value: `${fmt(PL, 2)} mW`, state: atPeak ? 'good' : '' },
            { label: 'Theoretical P_max', value: `${fmt(Pmax, 2)} mW` },
            { label: 'Efficiency η', value: `${fmt(eta, 1)} %` },
            { label: 'Match Ratio R_L/R_th', value: fmt(p.RL / p.Rs, 2) },
          ],
          row: [fmt(p.RL, 0), fmt(IL, 2), fmt(VL, 2), fmt(PL, 1), fmt(Pmax, 1), fmt(eta, 1), atPeak ? 'Peak (R_L=R_th)' : 'Off-peak'],
          plot: {
            kind: 'xy',
            title: 'Load Power P_L vs Load Resistance R_L',
            xLabel: 'Load Resistance R_L (Ω)',
            yLabel: 'Power P_L (mW)',
            series: [{ name: 'P_L(R_L)', color: '#c65575', pts }],
            marker: { x: p.RL, y: PL, label: `(${p.RL}Ω, ${fmt(PL, 0)}mW)` },
          },
          metrics: { IL, VL, PL, Pmax, eta },
        };
      },
    },

    /* -------- EXP 5: Series RLC Resonance & Frequency Response -------- */
    {
      no: 5,
      key: 'exp5',
      short: 'Series RLC Resonance',
      title: 'Series RLC Circuit Resonance and Frequency Response',
      aim: 'Study impedance, current magnitude, phase angle, quality factor Q, and bandwidth of a series RLC circuit across frequency and verify f₀ = 1 / (2π√LC).',
      tag: 'AC Resonance',
      controls: [
        { id: 'Vs', label: 'AC Source V_rms', unit: 'V', min: 1, max: 24, step: 0.5, def: 10 },
        { id: 'f', label: 'Frequency f', unit: 'Hz', min: 20, max: 2000, step: 5, def: 503 },
        { id: 'R', label: 'Resistance R', unit: 'Ω', min: 10, max: 500, step: 5, def: 100 },
        { id: 'LmH', label: 'Inductance L', unit: 'mH', min: 10, max: 500, step: 5, def: 100 },
        { id: 'CuF', label: 'Capacitance C', unit: 'μF', min: 0.1, max: 20, step: 0.1, def: 1.0 },
      ],
      procedure: [
        'Calculate theoretical resonant frequency f₀ = 1 / (2π√LC) (for 100 mH & 1 μF, f₀ ≈ 503.3 Hz).',
        'Sweep frequency f below, at, and above f₀.',
        'At f = f₀, verify X_L = X_C, Z = R (minimum), current I is maximum, and phase angle φ = 0°.',
        'Measure half-power frequencies f₁, f₂ (where I = I_max / √2) to verify BW = R / (2πL) and Q = f₀ / BW.',
      ],
      theory: 'In a series RLC circuit, Z = R + j(ωL − 1/ωC). Resonance occurs when ω₀L = 1/(ω₀C) ⇒ f₀ = 1/(2π√LC). At resonance, V_L and V_C cancel (180° out of phase) and can each exceed V_s by a factor of Q.',
      columns: ['f (Hz)', 'X_L (Ω)', 'X_C (Ω)', '|Z| (Ω)', 'I (mA)', 'φ (°)', 'State'],
      compute(p) {
        const L = p.LmH * 1e-3;
        const Cval = p.CuF * 1e-6;
        const net = {
          freqHz: p.f,
          elements: [
            { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs, phaseDeg: 0 },
            { type: 'R', id: 'R', n1: 'N1', n2: 'N2', value: p.R },
            { type: 'L', id: 'L', n1: 'N2', n2: 'N3', value: L },
            { type: 'C', id: 'C', n1: 'N3', n2: '0', value: Cval },
          ],
        };
        const res = MNA.solve(net, { freqHz: p.f });
        const f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cval));
        const XL = 2 * Math.PI * p.f * L;
        const XC = 1 / (2 * Math.PI * p.f * Cval);
        const Zmag = Math.hypot(p.R, XL - XC);
        const I = res.branches.R.Imag * 1000;
        const phi = Math.atan2(XL - XC, p.R) * 180 / Math.PI;
        const Q = (1 / p.R) * Math.sqrt(L / Cval);
        const BW = f0 / Q;
        const atRes = Math.abs(p.f - f0) / f0 < 0.03;
        const stateStr = atRes ? 'Resonant' : (XL > XC ? 'Inductive' : 'Capacitive');

        // Frequency sweep curve around f0
        const fMin = Math.max(20, f0 * 0.2);
        const fMax = Math.max(2000, f0 * 2.2);
        const freqs = [];
        for (let k = 0; k <= 80; k++) freqs.push(fMin + (fMax - fMin) * (k / 80));
        const sw = MNA.sweepFrequency(net, freqs, 'R');
        const pts = sw.map((s) => ({ x: s.f, y: s.Imag * 1000 }));

        return {
          res, ok: true,
          readouts: [
            { label: 'Resonant f₀', value: `${fmt(f0, 1)} Hz` },
            { label: 'Impedance |Z|', value: `${fmt(Zmag, 1)} Ω` },
            { label: 'Current I_rms', value: `${fmt(I, 2)} mA`, state: atRes ? 'good' : '' },
            { label: 'Phase φ (V vs I)', value: `${fmt(phi, 1)}°` },
            { label: 'Quality Factor Q', value: fmt(Q, 2) },
            { label: 'Bandwidth BW', value: `${fmt(BW, 1)} Hz` },
          ],
          row: [fmt(p.f, 0), fmt(XL, 1), fmt(XC, 1), fmt(Zmag, 1), fmt(I, 2), fmt(phi, 1), stateStr],
          plot: {
            kind: 'xy',
            title: `Frequency Response |I(f)| (f₀ = ${fmt(f0, 1)} Hz)`,
            xLabel: 'Frequency f (Hz)',
            yLabel: 'Current |I| (mA)',
            series: [{ name: '|I(f)|', color: '#c65575', pts }],
            marker: { x: p.f, y: I, label: `f=${p.f}Hz` },
            phasors: [
              { label: 'V_R', mag: res.branches.R.Vmag, deg: res.branches.R.Vdeg, color: '#2f8a4a' },
              { label: 'V_L', mag: res.branches.L.Vmag, deg: res.branches.L.Vdeg, color: '#2f6fdb' },
              { label: 'V_C', mag: res.branches.C.Vmag, deg: res.branches.C.Vdeg, color: '#b7791f' },
              { label: 'V_s', mag: p.Vs, deg: 0, color: '#c65575' },
            ],
          },
          metrics: { f0, XL, XC, Zmag, I, phi, Q, BW },
        };
      },
    },

    /* -------- EXP 6: Parallel RLC Circuit & Power Factor -------- */
    {
      no: 6,
      key: 'exp6',
      short: 'Parallel RLC & PF',
      title: 'Parallel RLC Circuit, Phasor Currents and Power Factor',
      aim: 'Measure branch currents I_R, I_L, I_C, total supply current I_T, active/reactive/apparent power (P, Q, S) and power factor cos φ in a parallel RLC AC circuit.',
      tag: 'AC Power',
      controls: [
        { id: 'Vs', label: 'AC Supply V_rms', unit: 'V', min: 10, max: 230, step: 5, def: 100 },
        { id: 'f', label: 'Frequency f', unit: 'Hz', min: 25, max: 200, step: 5, def: 50 },
        { id: 'R', label: 'Resistor R', unit: 'Ω', min: 20, max: 500, step: 10, def: 100 },
        { id: 'LmH', label: 'Inductor L', unit: 'mH', min: 50, max: 1000, step: 10, def: 300 },
        { id: 'CuF', label: 'Capacitor C', unit: 'μF', min: 1, max: 100, step: 1, def: 20 },
      ],
      procedure: [
        'Energise the AC source at 50 Hz and note branch currents I_R, I_L, and I_C.',
        'Observe that I_T = √(I_R² + (I_C − I_L)²) is smaller than the arithmetic sum I_R + I_L + I_C.',
        'Adjust capacitor C until I_C ≈ I_L to achieve unity power factor (cos φ = 1.00, reactive power Q ≈ 0 VAR).',
      ],
      theory: 'In a parallel RLC circuit, Y = 1/R + j(ωC − 1/ωL). Active power P = V²/R (W), reactive power Q = V²(1/X_L − 1/X_C) (VAR), apparent power S = √(P² + Q²) (VA), and power factor PF = P/S = cos φ.',
      columns: ['C (μF)', 'I_R (A)', 'I_L (A)', 'I_C (A)', 'I_T (A)', 'P (W)', 'PF (cos φ)'],
      compute(p) {
        const L = p.LmH * 1e-3, Cval = p.CuF * 1e-6;
        const net = {
          freqHz: p.f,
          elements: [
            { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs, phaseDeg: 0 },
            { type: 'R', id: 'R', n1: 'N1', n2: '0', value: p.R },
            { type: 'L', id: 'L', n1: 'N1', n2: '0', value: L },
            { type: 'C', id: 'C', n1: 'N1', n2: '0', value: Cval },
          ],
        };
        const res = MNA.solve(net, { freqHz: p.f });
        const IR = res.branches.R.Imag;
        const IL = res.branches.L.Imag;
        const IC = res.branches.C.Imag;
        const IT = res.sources.Vs.Imag;
        const { P, Q, S, pf } = res.totalPower;
        const nature = Math.abs(Q) < 1 ? 'Unity' : (Q > 0 ? 'Lagging' : 'Leading');
        return {
          res, ok: true,
          readouts: [
            { label: 'Supply Current I_T', value: `${fmt(IT, 3)} A` },
            { label: 'Active Power P', value: `${fmt(P, 2)} W` },
            { label: 'Reactive Power Q', value: `${fmt(Q, 2)} VAR` },
            { label: 'Apparent Power S', value: `${fmt(S, 2)} VA` },
            { label: 'Power Factor', value: `${fmt(pf, 3)} (${nature})`, state: pf > 0.95 ? 'good' : '' },
          ],
          row: [fmt(p.CuF, 0), fmt(IR, 3), fmt(IL, 3), fmt(IC, 3), fmt(IT, 3), fmt(P, 1), `${fmt(pf, 3)} ${nature}`],
          plot: {
            kind: 'phasor',
            title: 'Current Phasor Diagram (Reference: V_s ∠ 0°)',
            phasors: [
              { label: 'I_R', mag: IR, deg: res.branches.R.Ideg, color: '#2f8a4a' },
              { label: 'I_L', mag: IL, deg: res.branches.L.Ideg, color: '#2f6fdb' },
              { label: 'I_C', mag: IC, deg: res.branches.C.Ideg, color: '#b7791f' },
              { label: 'I_T', mag: IT, deg: res.sources.Vs.Ideg, color: '#c65575' },
            ],
          },
          metrics: { IR, IL, IC, IT, P, Q, S, pf, nature },
        };
      },
    },

    /* -------- EXP 7: Two-Wattmeter Method for 3-Phase Power -------- */
    {
      no: 7,
      key: 'exp7',
      short: 'Two-Wattmeter 3-Phase',
      title: 'Measurement of 3-Phase Power and Power Factor by Two-Wattmeter Method',
      aim: 'Measure three-phase balanced load power using two wattmeters W₁ and W₂ and verify total active power P = W₁ + W₂ and load power factor angle tan φ = √3(W₁ − W₂)/(W₁ + W₂).',
      tag: '3-Phase AC',
      controls: [
        { id: 'VL', label: 'Line Voltage V_L', unit: 'V', min: 100, max: 440, step: 5, def: 400 },
        { id: 'Zph', label: 'Per-Phase Impedance |Z|', unit: 'Ω', min: 10, max: 200, step: 5, def: 50 },
        { id: 'phiDeg', label: 'Load Phase Angle φ', unit: '°', min: 0, max: 85, step: 1, def: 30 },
        { id: 'conn', label: 'Load Connection', type: 'select', options: [
          { value: 'star', label: 'Star (Y) Connected' },
          { value: 'delta', label: 'Delta (Δ) Connected' },
        ], def: 'star' },
      ],
      procedure: [
        'Set V_L = 400 V and select Star or Delta balanced load.',
        'Record W₁ = V_L·I_L·cos(30° − φ) and W₂ = V_L·I_L·cos(30° + φ).',
        'Increase φ past 60° and observe W₂ becoming negative (pressure coil reversal required on physical bench).',
        'Verify P = W₁ + W₂ = √3·V_L·I_L·cos φ and calculated PF matches cos φ.',
      ],
      theory: 'For any balanced 3-phase 3-wire system: W₁ = V_L I_L cos(30° − φ), W₂ = V_L I_L cos(30° + φ). Thus W₁ + W₂ = √3 V_L I_L cos φ = P, and √3(W₁ − W₂) = √3 V_L I_L sin φ = Q, giving tan φ = √3(W₁ − W₂)/(W₁ + W₂).',
      columns: ['φ (°)', 'I_L (A)', 'W₁ (W)', 'W₂ (W)', 'P=W₁+W₂ (W)', 'PF_calc', 'W₂ Sign'],
      compute(p) {
        const sqrt3 = Math.sqrt(3);
        const Vph = p.conn === 'star' ? p.VL / sqrt3 : p.VL;
        const Iph = Vph / p.Zph;
        const IL = p.conn === 'star' ? Iph : Iph * sqrt3;
        const rad = p.phiDeg * Math.PI / 180;
        const W1 = p.VL * IL * Math.cos(Math.PI / 6 - rad);
        const W2 = p.VL * IL * Math.cos(Math.PI / 6 + rad);
        const P = W1 + W2;
        const Q = sqrt3 * (W1 - W2);
        const S = sqrt3 * p.VL * IL;
        const phiCalc = Math.atan2(Q, P) * 180 / Math.PI;
        const pfCalc = Math.cos(phiCalc * Math.PI / 180);
        const pfTrue = Math.cos(rad);
        const ok = Math.abs(pfCalc - pfTrue) < 1e-6;

        const pts1 = [], pts2 = [];
        for (let a = 0; a <= 85; a += 5) {
          const r = a * Math.PI / 180;
          pts1.push({ x: a, y: p.VL * IL * Math.cos(Math.PI / 6 - r) });
          pts2.push({ x: a, y: p.VL * IL * Math.cos(Math.PI / 6 + r) });
        }
        return {
          ok,
          readouts: [
            { label: 'Line Current I_L', value: `${fmt(IL, 2)} A` },
            { label: 'Wattmeter W₁', value: `${fmt(W1, 1)} W` },
            { label: 'Wattmeter W₂', value: `${fmt(W2, 1)} W`, state: W2 < 0 ? 'warn' : '' },
            { label: 'Total Power P = W₁+W₂', value: `${fmt(P, 1)} W` },
            { label: 'Reactive Power Q', value: `${fmt(Q, 1)} VAR` },
            { label: 'Computed cos φ', value: fmt(pfCalc, 3), state: ok ? 'good' : 'bad' },
          ],
          row: [fmt(p.phiDeg, 0), fmt(IL, 2), fmt(W1, 1), fmt(W2, 1), fmt(P, 1), fmt(pfCalc, 3), W2 < 0 ? 'Negative (>60°)' : (Math.abs(W2) < 1 ? 'Zero (60°)' : 'Positive')],
          plot: {
            kind: 'xy',
            title: 'Wattmeter Readings W₁ & W₂ vs Load Angle φ',
            xLabel: 'Phase Angle φ (deg)',
            yLabel: 'Wattmeter Reading (W)',
            series: [
              { name: 'W₁', color: '#c65575', pts: pts1 },
              { name: 'W₂', color: '#2f6fdb', pts: pts2 },
            ],
            marker: { x: p.phiDeg, y: W2, label: `W₂=${fmt(W2, 0)}W` },
          },
          metrics: { IL, W1, W2, P, Q, S, pfCalc, phiCalc },
        };
      },
    },

    /* -------- EXP 8: Single-Phase Transformer OC & SC Tests -------- */
    {
      no: 8,
      key: 'exp8',
      short: 'Transformer OC & SC',
      title: 'Open-Circuit (OC) and Short-Circuit (SC) Tests on a Single-Phase Transformer',
      aim: 'Determine equivalent circuit parameters (R₀, X₀, R₀₁, X₀₁), core & copper losses, efficiency, and voltage regulation of a 1-phase transformer.',
      tag: 'Machines',
      controls: [
        { id: 'test', label: 'Test Mode', type: 'select', options: [
          { value: 'oc', label: 'Open-Circuit (OC) Test (LV side)' },
          { value: 'sc', label: 'Short-Circuit (SC) Test (HV side)' },
        ], def: 'oc' },
        { id: 'kVA', label: 'Transformer Rating', unit: 'kVA', min: 1, max: 10, step: 0.5, def: 2 },
        { id: 'V1', label: 'Rated Primary V₁', unit: 'V', min: 110, max: 240, step: 10, def: 230 },
        { id: 'loadFrac', label: 'Load Fraction (x)', unit: 'pu', min: 0.1, max: 1.2, step: 0.1, def: 1.0 },
        { id: 'pf', label: 'Load Power Factor (lag)', unit: '', min: 0.5, max: 1.0, step: 0.05, def: 0.8 },
      ],
      procedure: [
        'Select Open-Circuit (OC) Test at rated voltage V₁ to measure no-load current I₀ and core loss W₀.',
        'Compute core resistance R₀ = V₁² / W₀ and magnetising reactance X₀ = V₁ / I_m.',
        'Switch to Short-Circuit (SC) Test at rated current I_sc to measure reduced voltage V_sc and full-load copper loss W_sc.',
        'Compute equivalent impedance Z₀₁ = V_sc / I_sc, R₀₁ = W_sc / I_sc², X₀₁ = √(Z₀₁² − R₀₁²), and efficiency vs load curve.',
      ],
      theory: 'OC test (at rated voltage, open secondary) isolates core loss W_i = W₀ and shunt branch (R₀, X₀). SC test (at rated current, shorted secondary) isolates full-load copper loss W_cu = W_sc and series branch (R₀₁, X₀₁). Efficiency η = (x·S·cos φ) / (x·S·cos φ + W_i + x²·W_cu).',
      columns: ['Test', 'x (pu)', 'W_i (W)', 'W_cu (W)', 'R₀₁ (Ω)', 'η (%)', 'Reg (%)'],
      compute(p) {
        const S = p.kVA * 1000;
        const I_rated = S / p.V1;
        // Realistic BIT lab 2kVA 230/115V transformer parameters scaled smoothly with kVA
        const R0 = (p.V1 * p.V1) / (28 * (p.kVA / 2));
        const X0 = R0 * 0.42;
        const R01 = (0.025 * p.V1) / I_rated;
        const X01 = (0.045 * p.V1) / I_rated;

        // Solve OC test via MNA (shunt R0 || jX0)
        const netOC = {
          freqHz: 50,
          elements: [
            { type: 'V', id: 'V1', n1: 'N1', n2: '0', mag: p.V1, phaseDeg: 0 },
            { type: 'R', id: 'R0', n1: 'N1', n2: '0', value: R0 },
            { type: 'Z', id: 'X0', n1: 'N1', n2: '0', r: 0, x: X0 },
          ],
        };
        const resOC = MNA.solve(netOC, { freqHz: 50 });
        const I0 = resOC.sources.V1.Imag;
        const W0 = resOC.totalPower.P;

        // Solve SC test via MNA (series R01 + jX01 excited so I = I_rated)
        const Z01 = Math.hypot(R01, X01);
        const Vsc = I_rated * Z01;
        const netSC = {
          freqHz: 50,
          elements: [
            { type: 'V', id: 'Vsc', n1: 'N1', n2: '0', mag: Vsc, phaseDeg: 0 },
            { type: 'Z', id: 'Z01', n1: 'N1', n2: '0', r: R01, x: X01 },
          ],
        };
        const resSC = MNA.solve(netSC, { freqHz: 50 });
        const Isc = resSC.sources.Vsc.Imag;
        const Wsc = resSC.totalPower.P;

        // Efficiency & Regulation at load fraction x and lagging pf
        const x = p.loadFrac;
        const sinPhi = Math.sqrt(Math.max(0, 1 - p.pf * p.pf));
        const Pout = x * S * p.pf;
        const Pin = Pout + W0 + x * x * Wsc;
        const eta = (Pout / Pin) * 100;
        const reg = (x * I_rated * (R01 * p.pf + X01 * sinPhi) / p.V1) * 100;

        const pts = [];
        for (let lf = 0.1; lf <= 1.25; lf += 0.05) {
          const po = lf * S * p.pf;
          pts.push({ x: lf, y: (po / (po + W0 + lf * lf * Wsc)) * 100 });
        }
        return {
          res: p.test === 'oc' ? resOC : resSC, ok: true,
          readouts: [
            { label: 'OC Core Loss W₀', value: `${fmt(W0, 1)} W (I₀ = ${fmt(I0, 2)} A)` },
            { label: 'Shunt R₀ / X₀', value: `${fmt(R0, 0)} Ω / ${fmt(X0, 0)} Ω` },
            { label: 'SC Copper Loss W_sc', value: `${fmt(Wsc, 1)} W (V_sc = ${fmt(Vsc, 1)} V)` },
            { label: 'Series R₀₁ / X₀₁', value: `${fmt(R01, 2)} Ω / ${fmt(X01, 2)} Ω` },
            { label: `Efficiency η (x=${x})`, value: `${fmt(eta, 2)} %`, state: eta > 92 ? 'good' : '' },
            { label: 'Voltage Regulation', value: `${fmt(reg, 2)} %` },
          ],
          row: [p.test.toUpperCase(), fmt(x, 1), fmt(W0, 1), fmt(Wsc, 1), fmt(R01, 2), fmt(eta, 2), fmt(reg, 2)],
          plot: {
            kind: 'xy',
            title: `Transformer Efficiency η vs Load Fraction (PF = ${p.pf})`,
            xLabel: 'Load Fraction x (pu)',
            yLabel: 'Efficiency η (%)',
            series: [{ name: 'η(x)', color: '#2f8a4a', pts }],
            marker: { x, y: eta, label: `η=${fmt(eta, 1)}%` },
          },
          metrics: { I0, W0, R0, X0, Vsc, Isc, Wsc, R01, X01, eta, reg },
        };
      },
    },

    /* -------- EXP 9: Fluorescent Lamp / Choke Power Factor -------- */
    {
      no: 9,
      key: 'exp9',
      short: 'Fluorescent Lamp & Choke',
      title: 'Measurement of Power, Power Factor and Choke Parameters of a Fluorescent Tube Light',
      aim: 'Measure V_supply, V_choke, V_tube, current I, and power P of a fluorescent tube light circuit using the three-voltmeter method, and improve power factor using a shunt capacitor.',
      tag: 'AC Lighting',
      controls: [
        { id: 'Vs', label: 'AC Mains V_s', unit: 'V', min: 180, max: 240, step: 5, def: 230 },
        { id: 'Rtube', label: 'Tube Resistance R_t', unit: 'Ω', min: 150, max: 450, step: 10, def: 280 },
        { id: 'Rchoke', label: 'Choke Winding R_c', unit: 'Ω', min: 10, max: 100, step: 5, def: 40 },
        { id: 'Lchoke', label: 'Choke Inductance L_c', unit: 'H', min: 0.4, max: 2.0, step: 0.05, def: 1.2 },
        { id: 'Ccomp', label: 'Shunt PF Capacitor C', unit: 'μF', min: 0, max: 10, step: 0.5, def: 0 },
      ],
      procedure: [
        'Start with shunt capacitor C = 0 μF and read V_s, V_tube, V_choke, current I, and wattmeter P.',
        'Notice V_tube + V_choke > V_s because V_choke leads V_tube due to choke inductance.',
        'Compute choke internal power factor and overall uncompensated PF (typically ~0.5 lagging).',
        'Increase shunt capacitor C (around 3.5–4.5 μF) to observe PF rise toward unity and mains current drop!',
      ],
      theory: 'A fluorescent lamp operates in series with an inductive ballast choke (R_c + jωL_c) to limit arc current. Because X_L ≫ R_t, the uncompensated PF ≈ 0.5 lag. Connecting a capacitor C in parallel supplies leading reactive current I_C to cancel the lagging inductive component.',
      columns: ['C (μF)', 'I_mains (A)', 'V_tube (V)', 'V_choke (V)', 'P (W)', 'PF (cos φ)', 'Mode'],
      compute(p) {
        const f = 50;
        const els = [
          { type: 'V', id: 'Vs', n1: 'N1', n2: '0', mag: p.Vs, phaseDeg: 0 },
          { type: 'R', id: 'Rtube', n1: 'N1', n2: 'N2', value: p.Rtube },
          { type: 'L', id: 'Choke', n1: 'N2', n2: '0', value: p.Lchoke, rSeries: p.Rchoke },
        ];
        if (p.Ccomp > 0) {
          els.push({ type: 'C', id: 'Ccomp', n1: 'N1', n2: '0', value: p.Ccomp * 1e-6 });
        }
        const res = MNA.solve({ freqHz: f, elements: els }, { freqHz: f });
        const Imains = res.sources.Vs.Imag;
        const Itube = res.branches.Rtube.Imag;
        const Vtube = res.branches.Rtube.Vmag;
        const Vchoke = res.branches.Choke.Vmag;
        const { P, Q, S, pf } = res.totalPower;
        const mode = Math.abs(Q) < 2 ? 'Unity PF' : (Q > 0 ? 'Lagging' : 'Leading');
        return {
          res, ok: true,
          readouts: [
            { label: 'Mains Current I', value: `${fmt(Imains, 3)} A` },
            { label: 'Tube Voltage V_t', value: `${fmt(Vtube, 1)} V` },
            { label: 'Choke Voltage V_c', value: `${fmt(Vchoke, 1)} V` },
            { label: 'Active Power P', value: `${fmt(P, 1)} W` },
            { label: 'Power Factor', value: `${fmt(pf, 3)} (${mode})`, state: pf > 0.9 ? 'good' : 'warn' },
          ],
          row: [fmt(p.Ccomp, 1), fmt(Imains, 3), fmt(Vtube, 1), fmt(Vchoke, 1), fmt(P, 1), fmt(pf, 3), mode],
          plot: {
            kind: 'phasor',
            title: 'Lamp & Choke Voltage Phasors (Triangle Law)',
            phasors: [
              { label: 'V_s', mag: p.Vs, deg: 0, color: '#c65575' },
              { label: 'V_tube', mag: Vtube, deg: res.branches.Rtube.Vdeg, color: '#2f8a4a' },
              { label: 'V_choke', mag: Vchoke, deg: res.branches.Choke.Vdeg, color: '#2f6fdb' },
            ],
          },
          metrics: { Imains, Itube, Vtube, Vchoke, P, Q, S, pf },
        };
      },
    },

    /* -------- EXP 10: DC Shunt Motor Speed Control -------- */
    {
      no: 10,
      key: 'exp10',
      short: 'DC Shunt Motor Speed',
      title: 'Speed Control of a DC Shunt Motor (Armature & Field Flux Control)',
      aim: 'Obtain speed control characteristics of a DC shunt motor below rated speed via armature rheostat control and above rated speed via field flux weakening.',
      tag: 'DC Machines',
      controls: [
        { id: 'V', label: 'DC Supply Voltage V', unit: 'V', min: 110, max: 240, step: 10, def: 220 },
        { id: 'Rext', label: 'Armature Rheostat R_ext', unit: 'Ω', min: 0, max: 20, step: 0.5, def: 0 },
        { id: 'RfExt', label: 'Field Regulator R_f,ext', unit: 'Ω', min: 0, max: 250, step: 10, def: 0 },
        { id: 'Ia', label: 'Armature Load Current I_a', unit: 'A', min: 1, max: 12, step: 0.5, def: 5 },
      ],
      procedure: [
        'Set V = 220 V, R_ext = 0 Ω, R_f,ext = 0 Ω to record rated base speed (~1500 RPM).',
        'Increase armature series resistance R_ext (keep R_f,ext = 0) to reduce back EMF E_b and observe speed drop below rated speed.',
        'Reset R_ext = 0 and increase field regulator R_f,ext to weaken field current I_f (flux Φ) and observe speed rise above rated speed.',
      ],
      theory: 'Back EMF E_b = V − I_a(R_a + R_ext) and speed N = E_b / (k_e · Φ) where Φ ∝ I_f = V / (R_f + R_f,ext). Armature resistance reduces E_b (below base speed); field weakening reduces Φ (above base speed).',
      columns: ['R_ext (Ω)', 'R_f,ext (Ω)', 'I_f (A)', 'E_b (V)', 'Speed N (RPM)', 'Torque (N·m)', 'Region'],
      compute(p) {
        const Ra = 1.5;   // Armature winding resistance (Ω)
        const Rf0 = 220;  // Shunt field winding resistance (Ω)
        const ke = 0.1417; // V / (RPM · A_field) => at 220V, Ia=5A, If=1A, Eb=212.5V => N=1500 RPM
        const If = p.V / (Rf0 + p.RfExt);
        const Eb = Math.max(0, p.V - p.Ia * (Ra + p.Rext));
        const N = If > 0.05 ? Eb / (ke * If) : 0;
        const omega = (2 * Math.PI * N) / 60;
        const Pmech = Eb * p.Ia;
        const torque = omega > 1e-6 ? Pmech / omega : 0;
        const region = p.RfExt > 0 ? 'Field Weakening (>Base)' : (p.Rext > 0 ? 'Armature Control (<Base)' : 'Rated Base Speed');

        // Curve: Speed vs Field Current If (at current Rext) or vs Rext
        const pts = [];
        for (let rfe = 0; rfe <= 250; rfe += 10) {
          const ifv = p.V / (Rf0 + rfe);
          pts.push({ x: ifv, y: Eb / (ke * ifv) });
        }
        pts.reverse();
        return {
          ok: true,
          readouts: [
            { label: 'Field Current I_f', value: `${fmt(If, 3)} A` },
            { label: 'Back EMF E_b', value: `${fmt(Eb, 1)} V` },
            { label: 'Motor Speed N', value: `${fmt(N, 0)} RPM`, state: N > 2200 ? 'warn' : 'good' },
            { label: 'Mechanical Power', value: `${fmt(Pmech, 1)} W` },
            { label: 'Electromagnetic Torque', value: `${fmt(torque, 2)} N·m` },
          ],
          row: [fmt(p.Rext, 1), fmt(p.RfExt, 0), fmt(If, 3), fmt(Eb, 1), fmt(N, 0), fmt(torque, 2), region],
          plot: {
            kind: 'xy',
            title: 'DC Shunt Motor Speed N vs Field Current I_f',
            xLabel: 'Field Current I_f (A)',
            yLabel: 'Speed N (RPM)',
            series: [{ name: 'N(I_f)', color: '#c65575', pts }],
            marker: { x: If, y: N, label: `${fmt(N, 0)} RPM` },
          },
          metrics: { If, Eb, N, Pmech, torque },
        };
      },
    },
  ];

  const api = { EXPERIMENTS, byKey: (k) => EXPERIMENTS.find((e) => e.key === k) || EXPERIMENTS[0] };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.EELab = root.EELab || {};
    root.EELab.Exp = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
