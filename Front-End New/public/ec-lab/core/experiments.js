/* ============================================================
 * experiments.js — All 8 BIT Jaipur EC24102 Basic Electronics
 * Lab experiments wired to core/models.js.
 * ============================================================ */
(function (root) {
  'use strict';

  const M = (typeof module !== 'undefined' && module.exports)
    ? require('./models.js')
    : root.ECLab.Models;

  const fmt = (v, d = 2) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—');

  function genWave(kind, amp, freq, phaseDeg, dcOffset, samples = 360) {
    const T = 1 / Math.max(1, freq);
    const dt = (2 * T) / samples;
    const t = new Array(samples), y = new Array(samples);
    const ph = (phaseDeg * Math.PI) / 180;
    for (let k = 0; k < samples; k++) {
      const tk = k * dt;
      const th = 2 * Math.PI * freq * tk + ph;
      let w = Math.sin(th);
      if (kind === 'square') w = Math.sin(th) >= 0 ? 1 : -1;
      else if (kind === 'triangle') w = (2 / Math.PI) * Math.asin(Math.sin(th));
      t[k] = tk;
      y[k] = dcOffset + amp * w;
    }
    return { t, y };
  }

  const EXPERIMENTS = [
    /* -------- EXP 1: CRO & Signal Generator Familiarization -------- */
    {
      no: 1, key: 'exp1', short: 'CRO & Signal Generator',
      title: 'CRO & Signal Generator Familiarization (Voltage, Frequency & Lissajous Phase)',
      aim: 'Measure V_pp, V_rms, time period T, and frequency f of sine, square, and triangular waveforms on a dual-channel CRO, and observe Lissajous phase difference.',
      tag: 'Instruments', viewMode: 'scope',
      controls: [
        { id: 'wave', label: 'CH1 Waveform', type: 'select', options: [
          { value: 'sine', label: 'Sine Wave' },
          { value: 'square', label: 'Square Wave' },
          { value: 'triangle', label: 'Triangular Wave' },
        ], def: 'sine' },
        { id: 'Vp', label: 'CH1 Peak Amplitude V_p', unit: 'V', min: 0.5, max: 10, step: 0.5, def: 4 },
        { id: 'freq', label: 'Signal Frequency f', unit: 'Hz', min: 100, max: 5000, step: 100, def: 1000 },
        { id: 'dc', label: 'CH1 DC Offset', unit: 'V', min: -4, max: 4, step: 0.5, def: 0 },
        { id: 'phase', label: 'CH2 Phase Shift Δφ', unit: '°', min: 0, max: 180, step: 15, def: 45 },
      ],
      procedure: [
        'Switch Power ON and select Sine, Square, or Triangular waveform from the Signal Generator.',
        'Adjust CRO Timebase (ms/div) and V/div knobs to fit 2 clear cycles on screen.',
        'Toggle AC/DC coupling when DC offset is nonzero to observe blocking of the DC component.',
        'Toggle X-Y Lissajous mode to observe the phase ellipse for Δφ = 0°, 45°, 90°, 180°.',
      ],
      theory: 'For a sine wave, V_pp = 2 V_p, V_rms = V_p / √2, and f = 1 / T. In X-Y Lissajous mode with equal frequencies, phase angle φ = arcsin(y₀ / y_max), giving a straight line at 0°/180° and a circle at 90°.',
      columns: ['Wave', 'V_pp (V)', 'V_rms (V)', 'f (Hz)', 'T (ms)', 'Δφ (°)'],
      compute(p) {
        const ch1 = genWave(p.wave, p.Vp, p.freq, 0, p.dc);
        const ch2 = genWave('sine', p.Vp, p.freq, p.phase, 0);
        const rmsFactor = p.wave === 'square' ? 1 : (p.wave === 'triangle' ? 1 / Math.sqrt(3) : 1 / Math.SQRT2);
        const vrms = Math.hypot(p.dc, p.Vp * rmsFactor);
        const Tms = 1000 / p.freq;
        return {
          scope: { t: ch1.t, ch1: ch1.y, ch2: ch2.y, freq: p.freq, ch1Label: 'CH1 Signal', ch2Label: 'CH2 Ref (φ)' },
          readouts: [
            { label: 'Peak-to-Peak V_pp', value: `${fmt(2 * p.Vp, 2)} V` },
            { label: 'RMS Voltage V_rms', value: `${fmt(vrms, 2)} V` },
            { label: 'Period T', value: `${fmt(Tms, 3)} ms` },
            { label: 'Frequency f', value: `${p.freq} Hz` },
            { label: 'Phase Shift Δφ', value: `${p.phase}°` },
          ],
          row: [p.wave, fmt(2 * p.Vp, 2), fmt(vrms, 2), String(p.freq), fmt(Tms, 3), String(p.phase)],
          metrics: { vpp: 2 * p.Vp, vrms, Tms },
        };
      },
    },

    /* -------- EXP 2: PN Junction Diode V-I Characteristics -------- */
    {
      no: 2, key: 'exp2', short: 'PN Junction Diode V-I',
      title: 'Forward and Reverse Bias V-I Characteristics of a PN Junction Diode',
      aim: 'Plot the V-I curve of Silicon (0.7 V) and Germanium (0.3 V) PN junction diodes using Shockley and piecewise-linear models and determine knee voltage and dynamic resistance.',
      tag: 'Semiconductors', viewMode: 'plot',
      controls: [
        { id: 'material', label: 'Diode Material', type: 'select', options: [
          { value: 'Si', label: 'Silicon (1N4007 · V_γ ≈ 0.7 V)' },
          { value: 'Ge', label: 'Germanium (OA79 · V_γ ≈ 0.3 V)' },
        ], def: 'Si' },
        { id: 'model', label: 'Solver Model', type: 'select', options: [
          { value: 'shockley', label: 'Shockley Exponential (Newton-Raphson)' },
          { value: 'pwl', label: 'Piecewise-Linear (PWL)' },
        ], def: 'shockley' },
        { id: 'Vs', label: 'Supply Voltage V_s', unit: 'V', min: -5, max: 5, step: 0.1, def: 2.0 },
        { id: 'R', label: 'Series Limiting Resistor R', unit: 'Ω', min: 50, max: 1000, step: 10, def: 100 },
      ],
      procedure: [
        'Select Silicon (Si) and Shockley model, turn Power ON.',
        'Sweep V_s from 0 V to 5 V and observe the exponential rise in diode current I_D past knee voltage V_γ ≈ 0.65–0.7 V.',
        'Switch V_s negative to verify negligible reverse saturation current.',
        'Compare Shockley vs Piecewise-Linear curves and record 4+ points.',
      ],
      theory: 'Shockley diode equation: I_D = I_S (e^(V_D / (n V_T)) − 1), with V_T ≈ 25.85 mV at 300 K. Dynamic resistance r_d = dV_D/dI_D ≈ n V_T / I_D.',
      columns: ['Mat', 'V_s (V)', 'V_D (V)', 'I_D (mA)', 'r_d (Ω)', 'Region'],
      compute(p) {
        const sol = M.solveDiodeSeries(p.Vs, p.R, { material: p.material, mode: p.model });
        const pts = [];
        for (let v = -2; v <= 5; v += 0.1) {
          const s = M.solveDiodeSeries(v, p.R, { material: p.material, mode: p.model });
          pts.push({ x: s.Vd, y: s.Id * 1000 });
        }
        return {
          plot: {
            title: `${p.material} Diode V-I Characteristic (${p.model})`,
            xLabel: 'Diode Voltage V_D (V)',
            yLabel: 'Diode Current I_D (mA)',
            series: [{ name: 'I_D(V_D)', color: '#c65575', pts }],
            marker: { x: sol.Vd, y: sol.Id * 1000, label: `(${fmt(sol.Vd, 2)}V, ${fmt(sol.Id * 1000, 1)}mA)` },
          },
          readouts: [
            { label: 'Diode Voltage V_D', value: `${fmt(sol.Vd, 3)} V` },
            { label: 'Diode Current I_D', value: `${fmt(sol.Id * 1000, 2)} mA`, state: sol.Id > 0.001 ? 'good' : '' },
            { label: 'Resistor Drop V_R', value: `${fmt(sol.Vr, 2)} V` },
            { label: 'Dynamic Resistance r_d', value: sol.rd > 1e5 ? '∞ (Cutoff)' : `${fmt(sol.rd, 1)} Ω` },
            { label: 'Operating Region', value: sol.region },
          ],
          row: [p.material, fmt(p.Vs, 1), fmt(sol.Vd, 3), fmt(sol.Id * 1000, 2), sol.rd > 1e5 ? '∞' : fmt(sol.rd, 1), sol.region],
          metrics: sol,
        };
      },
    },

    /* -------- EXP 3: Zener Diode Voltage Regulator -------- */
    {
      no: 3, key: 'exp3', short: 'Zener Voltage Regulator',
      title: 'Zener Diode Breakdown Characteristics and Voltage Regulation',
      aim: 'Study line regulation (varying V_in) and load regulation (varying R_L) of a Zener diode shunt regulator.',
      tag: 'Regulation', viewMode: 'plot',
      controls: [
        { id: 'Vin', label: 'Unregulated Input V_in', unit: 'V', min: 2, max: 20, step: 0.5, def: 12 },
        { id: 'Vz', label: 'Zener Breakdown V_z', unit: 'V', min: 3.3, max: 12, step: 0.1, def: 5.1 },
        { id: 'Rs', label: 'Series Resistor R_s', unit: 'Ω', min: 50, max: 500, step: 10, def: 150 },
        { id: 'RL', label: 'Load Resistor R_L', unit: 'Ω', min: 100, max: 2000, step: 50, def: 500 },
      ],
      procedure: [
        'Set V_z = 5.1 V, R_s = 150 Ω, R_L = 500 Ω.',
        'Sweep V_in from 2 V to 20 V (Line Regulation) and observe V_out clamping tightly near 5.1 V once V_in > V_z(1 + R_s/R_L).',
        'Hold V_in = 12 V and vary R_L from 100 Ω to 2000 Ω (Load Regulation) to observe Zener current I_Z absorbing excess current.',
      ],
      theory: 'When reverse-biased above V_z, the Zener diode maintains nearly constant V_out ≈ V_z + I_Z r_z. Excess current I_Z = I_total − I_L flows through the Zener; regulation fails if R_L is too small so V_th < V_z.',
      columns: ['V_in (V)', 'R_L (Ω)', 'V_out (V)', 'I_L (mA)', 'I_Z (mA)', 'P_Z (mW)', 'State'],
      compute(p) {
        const sol = M.solveZenerRegulator(p.Vin, p.Rs, p.RL, p.Vz, 5);
        const pts = [];
        for (let vi = 0; vi <= 20; vi += 0.5) {
          pts.push({ x: vi, y: M.solveZenerRegulator(vi, p.Rs, p.RL, p.Vz, 5).Vout });
        }
        return {
          plot: {
            title: `Line Regulation Curve: V_out vs V_in (V_z = ${p.Vz} V)`,
            xLabel: 'Input Voltage V_in (V)',
            yLabel: 'Output Voltage V_out (V)',
            series: [{ name: 'V_out', color: '#2f8a4a', pts }],
            marker: { x: p.Vin, y: sol.Vout, label: `V_out=${fmt(sol.Vout, 2)}V` },
          },
          readouts: [
            { label: 'Regulated V_out', value: `${fmt(sol.Vout, 3)} V`, state: sol.regulated ? 'good' : 'warn' },
            { label: 'Load Current I_L', value: `${fmt(sol.IL * 1000, 2)} mA` },
            { label: 'Zener Current I_Z', value: `${fmt(sol.Iz * 1000, 2)} mA` },
            { label: 'Zener Power P_Z', value: `${fmt(sol.Pz * 1000, 1)} mW`, state: sol.Pz > 0.5 ? 'bad' : '' },
            { label: 'Status', value: sol.status },
          ],
          row: [fmt(p.Vin, 1), String(p.RL), fmt(sol.Vout, 2), fmt(sol.IL * 1000, 1), fmt(sol.Iz * 1000, 1), fmt(sol.Pz * 1000, 1), sol.regulated ? 'Regulated' : 'Cutoff'],
          metrics: sol,
        };
      },
    },

    /* -------- EXP 4: Half-Wave & Full-Wave Bridge Rectifier -------- */
    {
      no: 4, key: 'exp4', short: 'Rectifier & C-Filter',
      title: 'Half-Wave and Full-Wave Bridge Rectifier with Capacitor Filter',
      aim: 'Measure DC output voltage V_dc, ripple voltage, ripple factor γ, and rectification efficiency η with and without a shunt capacitor filter.',
      tag: 'Power Supply', viewMode: 'scope',
      controls: [
        { id: 'type', label: 'Rectifier Topology', type: 'select', options: [
          { value: 'half', label: 'Half-Wave Rectifier (1 diode)' },
          { value: 'full', label: 'Full-Wave Bridge Rectifier (4 diodes)' },
        ], def: 'full' },
        { id: 'Vpeak', label: 'Transformer Secondary V_peak', unit: 'V', min: 4, max: 20, step: 0.5, def: 12 },
        { id: 'RL', label: 'Load Resistance R_L', unit: 'Ω', min: 100, max: 5000, step: 100, def: 1000 },
        { id: 'CuF', label: 'Filter Capacitor C', unit: 'μF', min: 0, max: 470, step: 10, def: 0 },
      ],
      procedure: [
        'Start with C = 0 μF and compare Half-Wave (γ ≈ 1.21, η ≈ 40.6%) vs Full-Wave Bridge (γ ≈ 0.48, η ≈ 81.2%).',
        'Increase filter capacitor C (e.g., 40 μF, 100 μF, 220 μF) and observe the sawtooth ripple flatten on the CRO!',
        'Verify V_dc approaches V_peak − V_drops and ripple factor γ drops sharply with larger R_L·C.',
      ],
      theory: 'Without filter: Half-Wave gives V_dc = V_m/π, γ = 1.21; Full-Wave gives V_dc = 2V_m/π, γ = 0.482. With capacitor filter C, γ ≈ 1 / (2√3 f R_L C) for full-wave and 1 / (√3 f R_L C) for half-wave.',
      columns: ['Type', 'C (μF)', 'V_dc (V)', 'V_rip,pp (V)', 'Ripple γ', 'Eff η (%)'],
      compute(p) {
        const r = M.simulateRectifier({ type: p.type, Vpeak: p.Vpeak, freq: 50, RL: p.RL, CuF: p.CuF });
        return {
          scope: { t: r.t, ch1: r.vin, ch2: r.vout, freq: 50, ch1Label: 'CH1 Secondary V_in', ch2Label: 'CH2 Rectified V_out' },
          readouts: [
            { label: 'DC Average V_dc', value: `${fmt(r.Vdc, 2)} V` },
            { label: 'RMS Voltage V_rms', value: `${fmt(r.Vrms, 2)} V` },
            { label: 'Peak-to-Peak Ripple', value: `${fmt(r.VripplePP, 2)} V` },
            { label: 'Ripple Factor γ', value: fmt(r.rippleFactor, 3), state: r.rippleFactor < 0.15 ? 'good' : '' },
            { label: 'Efficiency η', value: `${fmt(r.efficiency, 1)} %` },
          ],
          row: [p.type === 'full' ? 'Bridge' : 'Half', String(p.CuF), fmt(r.Vdc, 2), fmt(r.VripplePP, 2), fmt(r.rippleFactor, 3), fmt(r.efficiency, 1)],
          metrics: r,
        };
      },
    },

    /* -------- EXP 5: Clipper & Clamper Circuits -------- */
    {
      no: 5, key: 'exp5', short: 'Clippers & Clampers',
      title: 'Diode Clipper and Clamper Wave-Shaping Circuits',
      aim: 'Observe positive, negative, and biased clipping as well as positive/negative DC clamping on a dual-channel oscilloscope.',
      tag: 'Wave Shaping', viewMode: 'scope',
      controls: [
        { id: 'mode', label: 'Circuit Configuration', type: 'select', options: [
          { value: 'pos_clip', label: 'Biased Positive Clipper' },
          { value: 'neg_clip', label: 'Biased Negative Clipper' },
          { value: 'dual_clip', label: 'Dual-Level Slicer / Limiter' },
          { value: 'pos_clamp', label: 'Positive DC Clamper' },
          { value: 'neg_clamp', label: 'Negative DC Clamper' },
        ], def: 'pos_clip' },
        { id: 'Vpeak', label: 'Input Sine V_peak', unit: 'V', min: 2, max: 12, step: 0.5, def: 8 },
        { id: 'Vbias', label: 'Reference Bias V_bias', unit: 'V', min: 0, max: 8, step: 0.5, def: 3 },
        { id: 'freq', label: 'Frequency f', unit: 'Hz', min: 200, max: 5000, step: 200, def: 1000 },
      ],
      procedure: [
        'Select Biased Positive Clipper and observe CH2 flat-topping at V_bias + 0.7 V.',
        'Switch to Dual-Level Slicer to see symmetric positive and negative clipping.',
        'Switch to Positive Clamper (use DC coupling on CRO) to verify the entire waveform shifts upward by +(V_p − 0.7 V) with V_pp preserved!',
      ],
      theory: 'Clippers remove portions of an AC waveform above/below V_bias ± 0.7 V without shifting the rest. Clampers use a series capacitor and shunt diode to shift the DC reference level while preserving V_pp.',
      columns: ['Mode', 'V_in,pp (V)', 'V_out,max (V)', 'V_out,min (V)', 'V_out,avg (V)', 'V_out,pp (V)'],
      compute(p) {
        const r = M.simulateClipperClamper({ mode: p.mode, Vpeak: p.Vpeak, freq: p.freq, Vbias: p.Vbias });
        return {
          scope: { t: r.t, ch1: r.vin, ch2: r.vout, freq: p.freq, ch1Label: 'CH1 Input V_in', ch2Label: 'CH2 Shaped V_out' },
          readouts: [
            { label: 'V_out Max', value: `${fmt(r.vMax, 2)} V` },
            { label: 'V_out Min', value: `${fmt(r.vMin, 2)} V` },
            { label: 'DC Shift / Average', value: `${fmt(r.vAvg, 2)} V` },
            { label: 'Output V_pp', value: `${fmt(r.vpp, 2)} V` },
          ],
          row: [p.mode, fmt(2 * p.Vpeak, 1), fmt(r.vMax, 2), fmt(r.vMin, 2), fmt(r.vAvg, 2), fmt(r.vpp, 2)],
          metrics: r,
        };
      },
    },

    /* -------- EXP 6: BJT Common-Emitter Characteristics -------- */
    {
      no: 6, key: 'exp6', short: 'BJT CE Characteristics',
      title: 'Common-Emitter (CE) BJT Input/Output Characteristics, DC Load Line & Q-Point',
      aim: 'Plot the CE output characteristic curves (I_C vs V_CE for stepped I_B), superimpose the DC load line, and locate the Q-point across Cutoff, Active, and Saturation regions.',
      tag: 'Transistors', viewMode: 'plot',
      controls: [
        { id: 'Vbb', label: 'Base Supply V_BB', unit: 'V', min: 0, max: 6, step: 0.1, def: 2.6 },
        { id: 'RbK', label: 'Base Resistor R_B', unit: 'kΩ', min: 10, max: 200, step: 5, def: 47 },
        { id: 'Vcc', label: 'Collector Supply V_CC', unit: 'V', min: 5, max: 20, step: 1, def: 12 },
        { id: 'Rc', label: 'Collector Resistor R_C', unit: 'Ω', min: 220, max: 2200, step: 50, def: 1000 },
        { id: 'beta', label: 'Current Gain β (h_FE)', unit: '', min: 40, max: 250, step: 10, def: 120 },
      ],
      procedure: [
        'Set V_CC = 12 V, R_C = 1000 Ω, β = 120, and adjust V_BB to move the Q-point along the DC load line.',
        'Verify I_C = β·I_B in the Active region (centered near V_CE ≈ V_CC/2 for maximum swing).',
        'Increase V_BB until V_CE drops to ~0.2 V (Saturation) and verify I_C clips at I_C,sat = (V_CC − 0.2)/R_C.',
      ],
      theory: 'In CE configuration: I_B = (V_BB − 0.7)/R_B, I_C = β I_B (active), V_CE = V_CC − I_C R_C (DC load line connecting (V_CC, 0) to (0, V_CC/R_C)). Saturation occurs when β I_B ≥ (V_CC − V_CE,sat)/R_C.',
      columns: ['V_BB (V)', 'I_B (μA)', 'I_C (mA)', 'V_CE (V)', 'β_eff', 'Region'],
      compute(p) {
        const q = M.solveBJT_CE({ Vbb: p.Vbb, Rb: p.RbK * 1000, Vcc: p.Vcc, Rc: p.Rc, beta: p.beta });
        const loadLine = [{ x: 0, y: (p.Vcc / p.Rc) * 1000 }, { x: p.Vcc, y: 0 }];
        const ibSteps = [20e-6, 40e-6, 60e-6, 80e-6, 100e-6];
        const series = ibSteps.map((ib, idx) => ({
          name: `I_B=${Math.round(ib * 1e6)}μA`,
          color: ['#2f6fdb', '#2f8a4a', '#b7791f', '#8e44ad', '#0ea5e9'][idx],
          pts: M.bjtOutputCurve(ib, p.beta, p.Vcc),
        }));
        series.push({ name: 'DC Load Line', color: '#c65575', pts: loadLine });
        return {
          plot: {
            title: `BJT CE Output Curves & DC Load Line (Q-Point: ${q.region})`,
            xLabel: 'Collector-Emitter Voltage V_CE (V)',
            yLabel: 'Collector Current I_C (mA)',
            series,
            marker: { x: q.Vce, y: q.Ic * 1000, label: `Q(${fmt(q.Vce, 1)}V, ${fmt(q.Ic * 1000, 1)}mA)` },
          },
          readouts: [
            { label: 'Base Current I_B', value: `${fmt(q.Ib * 1e6, 1)} μA` },
            { label: 'Collector Current I_C', value: `${fmt(q.Ic * 1000, 2)} mA` },
            { label: 'Collector Voltage V_CE', value: `${fmt(q.Vce, 2)} V` },
            { label: 'Saturation I_C,sat', value: `${fmt(q.IcSat * 1000, 2)} mA` },
            { label: 'Operating Region', value: q.region, state: q.region === 'Active' ? 'good' : 'warn' },
          ],
          row: [fmt(p.Vbb, 1), fmt(q.Ib * 1e6, 1), fmt(q.Ic * 1000, 2), fmt(q.Vce, 2), fmt(q.betaEff, 1), q.region],
          metrics: q,
        };
      },
    },

    /* -------- EXP 7: Op-Amp Inverting & Non-Inverting Amplifier -------- */
    {
      no: 7, key: 'exp7', short: 'Op-Amp IC-741 Amp',
      title: 'Inverting and Non-Inverting Amplifier using IC-741 Op-Amp',
      aim: 'Measure closed-loop voltage gain A_v, phase relationship (180° vs 0°), rail saturation clipping (±13.5 V), and −3 dB bandwidth of an IC-741 amplifier.',
      tag: 'Op-Amp', viewMode: 'scope',
      controls: [
        { id: 'config', label: 'Amplifier Topology', type: 'select', options: [
          { value: 'inverting', label: 'Inverting Amplifier (A_v = −R_f/R₁)' },
          { value: 'non_inverting', label: 'Non-Inverting Amplifier (A_v = 1 + R_f/R₁)' },
        ], def: 'inverting' },
        { id: 'VinP', label: 'Input Sine V_in (peak)', unit: 'V', min: 0.2, max: 5, step: 0.2, def: 1.0 },
        { id: 'R1k', label: 'Input Resistor R₁', unit: 'kΩ', min: 1, max: 50, step: 1, def: 10 },
        { id: 'Rfk', label: 'Feedback Resistor R_f', unit: 'kΩ', min: 1, max: 100, step: 1, def: 47 },
        { id: 'freq', label: 'Signal Frequency f', unit: 'Hz', min: 100, max: 200000, step: 100, def: 1000 },
      ],
      procedure: [
        'Set Inverting mode with R₁ = 10 kΩ, R_f = 47 kΩ and verify A_v = −4.7 and 180° phase inversion on CH2 vs CH1.',
        'Switch to Non-Inverting mode and verify A_v = 1 + R_f/R₁ = +5.7 with 0° phase shift.',
        'Increase V_in until output saturates at ±13.5 V rails; increase frequency f toward f_3dB = GBP / |A_v| to observe gain rolloff.',
      ],
      theory: 'By virtual short (V₊ = V₋), Inverting gain A_v = −R_f / R₁ and Non-Inverting gain A_v = 1 + R_f / R₁. IC-741 has GBP ≈ 1 MHz and output rail saturation around ±13.5 V for ±15 V supply.',
      columns: ['Config', 'R_f/R₁', 'A_v,ideal', 'V_out,pk (V)', 'f_3dB (kHz)', 'Clipped?'],
      compute(p) {
        const res = M.solveOpAmp({ config: p.config, Vin: p.VinP, R1: p.R1k * 1000, Rf: p.Rfk * 1000, freq: p.freq });
        const samples = 360, T = 1 / p.freq, dt = (2 * T) / samples;
        const t = [], ch1 = [], ch2 = [];
        for (let k = 0; k < samples; k++) {
          const tk = k * dt;
          const vi = p.VinP * Math.sin(2 * Math.PI * p.freq * tk);
          const vo = Math.max(-13.5, Math.min(13.5, vi * res.AvActual));
          t.push(tk); ch1.push(vi); ch2.push(vo);
        }
        return {
          scope: { t, ch1, ch2, freq: p.freq, ch1Label: 'CH1 V_in', ch2Label: 'CH2 V_out (741)' },
          readouts: [
            { label: 'Ideal Gain A_v', value: fmt(res.AvIdeal, 2) },
            { label: 'Gain at f', value: fmt(res.AvActual, 2) },
            { label: 'Output Peak V_out', value: `${fmt(Math.abs(res.Vout), 2)} V`, state: res.clipped ? 'warn' : 'good' },
            { label: 'Bandwidth f_3dB', value: `${fmt(res.f3dB / 1000, 1)} kHz` },
            { label: 'Rail Status', value: res.clipped ? 'Saturated (±13.5V)' : 'Linear' },
          ],
          row: [p.config, fmt(p.Rfk / p.R1k, 2), fmt(res.AvIdeal, 2), fmt(Math.abs(res.Vout), 2), fmt(res.f3dB / 1000, 1), res.clipped ? 'Yes' : 'No'],
          metrics: res,
        };
      },
    },

    /* -------- EXP 8: Op-Amp Adder & Subtractor -------- */
    {
      no: 8, key: 'exp8', short: 'Op-Amp Adder & Subtractor',
      title: 'Op-Amp Summing Amplifier (Adder) and Differential Amplifier (Subtractor)',
      aim: 'Verify linear weighted summation V_out = −R_f(V₁/R₁ + V₂/R₂) and differential subtraction V_out = (R_f/R₁)(V₂ − V₁) using IC-741.',
      tag: 'Op-Amp', viewMode: 'plot',
      controls: [
        { id: 'config', label: 'Circuit Mode', type: 'select', options: [
          { value: 'adder', label: 'Inverting Adder: −R_f(V₁/R₁ + V₂/R₂)' },
          { value: 'subtractor', label: 'Differential Subtractor: (R_f/R₁)(V₂ − V₁)' },
        ], def: 'adder' },
        { id: 'V1', label: 'DC Input V₁', unit: 'V', min: -5, max: 5, step: 0.2, def: 1.5 },
        { id: 'V2', label: 'DC Input V₂', unit: 'V', min: -5, max: 5, step: 0.2, def: 2.5 },
        { id: 'R1k', label: 'Resistor R₁', unit: 'kΩ', min: 1, max: 50, step: 1, def: 10 },
        { id: 'R2k', label: 'Resistor R₂ (Adder)', unit: 'kΩ', min: 1, max: 50, step: 1, def: 10 },
        { id: 'Rfk', label: 'Feedback Resistor R_f', unit: 'kΩ', min: 1, max: 50, step: 1, def: 10 },
      ],
      procedure: [
        'Select Inverting Adder with R₁ = R₂ = R_f = 10 kΩ and verify V_out = −(V₁ + V₂).',
        'Change R_f to 20 kΩ to verify weighted scaling by factor 2.',
        'Switch to Differential Subtractor and verify V_out = (R_f/R₁)(V₂ − V₁) = 0 when V₁ = V₂ (common-mode rejection).',
      ],
      theory: 'In an inverting summer, current at the virtual ground node gives V_out = −R_f(V₁/R₁ + V₂/R₂). In a balanced differential amplifier (R₃/R₁ = R_f/R₁), V_out = (R_f/R₁)(V₂ − V₁).',
      columns: ['Mode', 'V₁ (V)', 'V₂ (V)', 'V_out,th (V)', 'V_out,meas (V)', 'Status'],
      compute(p) {
        const res = M.solveOpAmp({ config: p.config, Vin: p.V1, V2: p.V2, R1: p.R1k * 1000, R2: p.R2k * 1000, Rf: p.Rfk * 1000, freq: 0 });
        const pts = [];
        for (let v1 = -5; v1 <= 5; v1 += 0.25) {
          const r = M.solveOpAmp({ config: p.config, Vin: v1, V2: p.V2, R1: p.R1k * 1000, R2: p.R2k * 1000, Rf: p.Rfk * 1000, freq: 0 });
          pts.push({ x: v1, y: r.Vout });
        }
        return {
          plot: {
            title: `Transfer Curve: V_out vs V₁ (at fixed V₂ = ${p.V2} V)`,
            xLabel: 'Input Voltage V₁ (V)',
            yLabel: 'Output Voltage V_out (V)',
            series: [{ name: 'V_out(V₁)', color: '#c65575', pts }],
            marker: { x: p.V1, y: res.Vout, label: `V_out=${fmt(res.Vout, 2)}V` },
          },
          readouts: [
            { label: 'Theoretical V_out', value: `${fmt(res.VoutIdeal, 3)} V` },
            { label: 'Actual V_out (741)', value: `${fmt(res.Vout, 3)} V`, state: res.clipped ? 'warn' : 'good' },
            { label: 'Gain Factor R_f/R₁', value: fmt(p.Rfk / p.R1k, 2) },
            { label: 'Saturation Status', value: res.clipped ? 'Rail Clipped (±13.5V)' : 'Linear' },
          ],
          row: [p.config, fmt(p.V1, 1), fmt(p.V2, 1), fmt(res.VoutIdeal, 2), fmt(res.Vout, 2), res.clipped ? 'Clipped' : 'Linear'],
          metrics: res,
        };
      },
    },
  ];

  const api = { EXPERIMENTS, byKey: (k) => EXPERIMENTS.find((e) => e.key === k) || EXPERIMENTS[0] };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ECLab = root.ECLab || {};
    root.ECLab.Exp = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
