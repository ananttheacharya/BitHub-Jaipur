/* ============================================================
 * models.js — Semiconductor & Analog Circuit Models for
 * EC24102 Basic Electronics Lab.
 *
 * Includes:
 *   - Shockley + Piecewise-Linear (PWL) PN Junction Diode solver
 *   - Zener Breakdown Voltage Regulator model
 *   - Half-Wave & Full-Wave Bridge Rectifier with RC Filter
 *   - Diode Clipper & Clamper waveform engines
 *   - BJT Common-Emitter (CE) characteristics & Q-point solver
 *   - IC-741 Op-Amp (Inverting, Non-Inverting, Adder, Subtractor,
 *     Integrator) with ±Vsat rail clipping & 1 MHz GBP rolloff
 * ============================================================ */
(function (root) {
  'use strict';

  const VT = 0.02585; // Thermal voltage at 300 K (V)

  /* ---------- 1. PN Junction Diode (Shockley Newton-Raphson + PWL) ---------- */
  function solveDiodeSeries(Vs, R, opts = {}) {
    const material = opts.material || 'Si';
    const mode = opts.mode || 'shockley'; // 'shockley' | 'pwl'
    const Von = material === 'Ge' ? 0.3 : 0.7;
    const Rf = opts.Rf != null ? opts.Rf : 10;
    const n = material === 'Ge' ? 1.1 : 1.4;
    const Is = material === 'Ge' ? 2e-6 : 1e-10; // A (OA79 Ge / 1N4007 Si realistic)
    const Vbr = opts.Vbr || -50;

    if (mode === 'pwl') {
      if (Vs <= Von && Vs >= Vbr) {
        return { Vd: Vs, Id: 0, Vr: 0, region: Vs < 0 ? 'Reverse Cutoff' : 'Forward Cutoff', rd: Infinity };
      }
      if (Vs < Vbr) {
        const Id = (Vs - Vbr) / (R + 5);
        return { Vd: Vbr + Id * 5, Id, Vr: Id * R, region: 'Reverse Breakdown', rd: 5 };
      }
      const Id = (Vs - Von) / (R + Rf);
      const Vd = Von + Id * Rf;
      return { Vd, Id, Vr: Id * R, region: 'Forward Conducting', rd: Rf };
    }

    // Shockley model: f(Vd) = Vd + R * Is * (exp(Vd / (n*VT)) - 1) - Vs = 0
    if (Vs < 0) {
      // Reverse bias with gentle leakage & avalanche breakdown below Vbr
      if (Vs < Vbr) {
        const Id = (Vs - Vbr) / (R + 5);
        return { Vd: Vbr + Id * 5, Id, Vr: Id * R, region: 'Reverse Breakdown', rd: 5 };
      }
      const Id = -Is * (1 - Math.exp(Math.max(-40, Vs / (n * VT))));
      return { Vd: Vs - Id * R, Id, Vr: Id * R, region: 'Reverse Bias', rd: 1e9 };
    }

    const nVt = n * VT;
    // Initial guess clamped safely
    let Vd = Math.min(Vs, Von);
    for (let iter = 0; iter < 60; iter++) {
      const arg = Math.min(45, Vd / nVt);
      const e = Math.exp(arg);
      const Id = Is * (e - 1);
      const f = Vd + R * Id - Vs;
      const df = 1 + (R * Is * e) / nVt;
      const step = f / df;
      Vd -= step;
      if (Vd < 0) Vd = 0;
      if (Vd > Vs) Vd = Vs;
      if (Math.abs(step) < 1e-9) break;
    }
    const Id = Math.max(0, (Vs - Vd) / R);
    const rd = Id > 1e-9 ? (nVt / (Id + Is)) : 1e9;
    return {
      Vd,
      Id,
      Vr: Id * R,
      region: Vd > Von * 0.75 ? 'Forward Conducting' : 'Sub-threshold',
      rd,
    };
  }

  /* ---------- 2. Zener Diode Voltage Regulator ---------- */
  function solveZenerRegulator(Vin, Rs, RL, Vz = 5.1, rz = 5) {
    // Open-circuit Thevenin voltage across Zener
    const Vth = Vin * (RL / (Rs + RL));
    const Rth = (Rs * RL) / (Rs + RL);
    if (Vth <= Vz) {
      // Zener OFF (unregulated)
      const IL = Vin / (Rs + RL);
      const Vout = IL * RL;
      return {
        Vout, Itotal: IL, IL, Iz: 0, Pz: 0,
        regulated: false,
        status: 'Unregulated (V_th < V_z)',
      };
    }
    // Zener in reverse breakdown: Vout = Vz + Iz * rz
    // KCL: (Vin - Vout)/Rs = Vout/RL + (Vout - Vz)/rz
    const gSum = 1 / Rs + 1 / RL + 1 / rz;
    const Vout = (Vin / Rs + Vz / rz) / gSum;
    const Itotal = (Vin - Vout) / Rs;
    const IL = Vout / RL;
    const Iz = Math.max(0, Itotal - IL);
    return {
      Vout, Itotal, IL, Iz, Pz: Vout * Iz,
      regulated: true,
      status: 'Regulating (Breakdown)',
    };
  }

  /* ---------- 3. Half-Wave & Full-Wave Bridge Rectifier with RC Filter ---------- */
  function simulateRectifier({ type = 'full', Vpeak = 12, freq = 50, RL = 1000, CuF = 0, diodeDrop = 0.7, samples = 360 }) {
    const isFull = type === 'full';
    const drops = isFull ? 2 * diodeDrop : diodeDrop;
    const Vm = Math.max(0, Vpeak - drops);
    const T = 1 / freq;
    const C = CuF * 1e-6;
    const tau = RL * C;

    const vin = new Array(samples);
    const vout = new Array(samples);
    const tArr = new Array(samples);
    const cycles = 2;
    const dt = (cycles * T) / samples;

    let vCap = 0;
    // Warm up capacitor for 2 cycles if C > 0 so steady-state ripple is accurate
    const warmup = C > 0 ? samples * 2 : 0;
    for (let k = -warmup; k < samples; k++) {
      const t = (k + warmup) * dt;
      const vs = Vpeak * Math.sin(2 * Math.PI * freq * t);
      const rect = isFull ? Math.max(0, Math.abs(vs) - drops) : Math.max(0, vs - drops);
      let vo;
      if (C <= 0) {
        vo = rect;
      } else {
        const decayed = vCap * Math.exp(-dt / Math.max(1e-9, tau));
        vCap = Math.max(rect, decayed);
        vo = vCap;
      }
      if (k >= 0) {
        tArr[k] = k * dt;
        vin[k] = vs;
        vout[k] = vo;
      }
    }

    // Measure steady-state Vdc, Vrms, Vpp ripple over last cycle
    const half = Math.floor(samples / 2);
    let sum = 0, sumSq = 0, vMax = -Infinity, vMin = Infinity;
    for (let k = half; k < samples; k++) {
      const v = vout[k];
      sum += v; sumSq += v * v;
      if (v > vMax) vMax = v;
      if (v < vMin) vMin = v;
    }
    const count = samples - half;
    const Vdc = sum / count;
    const Vrms = Math.sqrt(sumSq / count);
    const VripplePP = Math.max(0, vMax - vMin);
    const VacRms = Math.sqrt(Math.max(0, Vrms * Vrms - Vdc * Vdc));
    const rippleFactor = Vdc > 1e-6 ? VacRms / Vdc : 0;
    const efficiency = Vrms > 1e-6 ? ((Vdc * Vdc) / (Vrms * Vrms)) * 100 : 0;

    return {
      t: tArr, vin, vout,
      Vm, Vdc, Vrms, VripplePP, VacRms, rippleFactor, efficiency,
    };
  }

  /* ---------- 4. Clipper & Clamper Circuits ---------- */
  function simulateClipperClamper({ mode = 'pos_clip', Vpeak = 8, freq = 1000, Vbias = 2.5, diodeDrop = 0.7, samples = 360 }) {
    const T = 1 / freq;
    const tArr = new Array(samples), vin = new Array(samples), vout = new Array(samples);
    const cycles = 2;
    const dt = (cycles * T) / samples;
    for (let k = 0; k < samples; k++) {
      const t = k * dt;
      const vs = Vpeak * Math.sin(2 * Math.PI * freq * t);
      let vo = vs;
      if (mode === 'pos_clip') vo = Math.min(vs, Vbias + diodeDrop);
      else if (mode === 'neg_clip') vo = Math.max(vs, -(Vbias + diodeDrop));
      else if (mode === 'dual_clip') vo = Math.max(-(Vbias + diodeDrop), Math.min(vs, Vbias + diodeDrop));
      else if (mode === 'pos_clamp') vo = vs + Math.max(0, Vpeak - diodeDrop);
      else if (mode === 'neg_clamp') vo = vs - Math.max(0, Vpeak - diodeDrop);
      tArr[k] = t; vin[k] = vs; vout[k] = vo;
    }
    const vMax = Math.max(...vout), vMin = Math.min(...vout);
    const vAvg = vout.reduce((a, b) => a + b, 0) / samples;
    return { t: tArr, vin, vout, vMax, vMin, vAvg, vpp: vMax - vMin };
  }

  /* ---------- 5. BJT Common-Emitter (CE) Characteristics & Q-Point ---------- */
  function solveBJT_CE({ Vbb = 2.0, Rb = 47000, Vcc = 12, Rc = 1000, beta = 100, VbeOn = 0.7, VceSat = 0.2, Va = 100 }) {
    let Ib = 0, Vbe = Vbb;
    if (Vbb > VbeOn) {
      Vbe = VbeOn;
      Ib = (Vbb - VbeOn) / Rb;
    }
    const IcSat = Math.max(0, (Vcc - VceSat) / Rc);
    const IcActive = beta * Ib;
    let Ic, Vce, region;
    if (Ib <= 1e-12) {
      Ic = 0; Vce = Vcc; region = 'Cutoff';
    } else if (IcActive >= IcSat) {
      Ic = IcSat; Vce = VceSat; region = 'Saturation';
    } else {
      // Include slight Early effect in active region: Ic = beta * Ib * (1 + Vce/Va)
      // Solve Ic = beta*Ib*(1 + (Vcc - Ic*Rc)/Va)
      Ic = (beta * Ib * (1 + Vcc / Va)) / (1 + (beta * Ib * Rc) / Va);
      if (Ic >= IcSat) { Ic = IcSat; Vce = VceSat; region = 'Saturation'; }
      else { Vce = Vcc - Ic * Rc; region = 'Active'; }
    }
    return { Vbe, Ib, Ic, Vce, IcSat, region, betaEff: Ib > 1e-12 ? Ic / Ib : 0 };
  }

  function bjtOutputCurve(Ib, beta = 100, VceMax = 12, VceSat = 0.2, Va = 100) {
    const pts = [];
    for (let vce = 0; vce <= VceMax; vce += 0.25) {
      const knee = 1 - Math.exp(-vce / Math.max(0.05, VceSat * 0.45));
      const ic = beta * Ib * knee * (1 + vce / Va);
      pts.push({ x: vce, y: ic * 1000 }); // mA
    }
    return pts;
  }

  /* ---------- 6. Op-Amp IC-741 Transfer Models ---------- */
  function solveOpAmp({ config = 'inverting', Vin = 1.0, V2 = 0.5, R1 = 10000, R2 = 10000, Rf = 47000, freq = 1000, Vsat = 13.5, GBP = 1e6 }) {
    let AvIdeal = 1;
    let VoutIdeal = 0;
    if (config === 'inverting') {
      AvIdeal = -Rf / R1;
      VoutIdeal = AvIdeal * Vin;
    } else if (config === 'non_inverting') {
      AvIdeal = 1 + Rf / R1;
      VoutIdeal = AvIdeal * Vin;
    } else if (config === 'adder') {
      AvIdeal = -Rf / R1;
      VoutIdeal = -Rf * (Vin / R1 + V2 / R2);
    } else if (config === 'subtractor') {
      AvIdeal = Rf / R1;
      // Differential amp with balanced ratios Rf/R1
      VoutIdeal = (Rf / R1) * (V2 - Vin);
    } else if (config === 'integrator') {
      // Ideal integrator at frequency f with C = R2 (in nF via 1e-9): |Av| = 1 / (2π f R1 C)
      const C = Math.max(1e-12, R2 * 1e-9);
      const gainMag = 1 / Math.max(1e-6, 2 * Math.PI * freq * R1 * C);
      AvIdeal = -gainMag;
      VoutIdeal = AvIdeal * Vin;
    }

    // Closed-loop -3dB bandwidth from IC-741 GBP
    const closedLoopGainMag = Math.max(1, Math.abs(AvIdeal));
    const f3dB = GBP / closedLoopGainMag;
    const rolloff = 1 / Math.hypot(1, freq / f3dB);
    const VoutLinear = VoutIdeal * rolloff;
    const clipped = Math.abs(VoutLinear) > Vsat;
    const Vout = Math.max(-Vsat, Math.min(Vsat, VoutLinear));

    return {
      AvIdeal,
      AvActual: AvIdeal * rolloff,
      f3dB,
      VoutIdeal,
      Vout,
      clipped,
    };
  }

  const Models = {
    VT,
    solveDiodeSeries,
    solveZenerRegulator,
    simulateRectifier,
    simulateClipperClamper,
    solveBJT_CE,
    bjtOutputCurve,
    solveOpAmp,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Models;
  } else {
    root.ECLab = root.ECLab || {};
    root.ECLab.Models = Models;
  }
})(typeof window !== 'undefined' ? window : globalThis);
