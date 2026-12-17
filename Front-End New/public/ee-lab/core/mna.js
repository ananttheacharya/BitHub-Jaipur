/* ============================================================
 * mna.js — Complex Phasor Modified Nodal Analysis (MNA) solver
 * for EE24102 Electrical Engineering Lab.
 *
 * Supports:
 *   - Complex arithmetic (C)
 *   - DC (freq = 0) and AC steady-state phasor analysis (freq > 0)
 *   - Elements:
 *       R: resistor { type: 'R', id, n1, n2, value } (ohms)
 *       L: inductor { type: 'L', id, n1, n2, value, rSeries? } (henries)
 *       C: capacitor { type: 'C', id, n1, n2, value } (farads)
 *       Z: arbitrary complex impedance { type: 'Z', id, n1, n2, r, x }
 *       V: independent voltage source { type: 'V', id, n1, n2, mag, phaseDeg? }
 *          (mag is RMS for AC or signed DC value; n1 is +, n2 is -)
 *       I: independent current source { type: 'I', id, n1, n2, mag, phaseDeg? }
 *          (current flows from n1 to n2 inside source, i.e., enters n2, leaves n1)
 *   - Node '0' or 'GND' is reference ground (0 V).
 *   - Returns node voltages (complex), branch currents (complex),
 *     branch powers (P, Q, S, pf), input impedance, Thevenin/Norton
 *     equivalents, and frequency sweeps.
 * ============================================================ */
(function (root) {
  'use strict';

  const TWO_PI = 2 * Math.PI;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  /* ---------- Complex number helpers ---------- */
  const C = {
    of(re, im = 0) { return { re, im }; },
    polar(mag, deg = 0) {
      const r = deg * DEG2RAD;
      return { re: mag * Math.cos(r), im: mag * Math.sin(r) };
    },
    add(a, b) { return { re: a.re + b.re, im: a.im + b.im }; },
    sub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; },
    mul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; },
    div(a, b) {
      const d = b.re * b.re + b.im * b.im;
      if (d < 1e-30) return { re: 0, im: 0 };
      return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
    },
    neg(a) { return { re: -a.re, im: -a.im }; },
    conj(a) { return { re: a.re, im: -a.im }; },
    abs(a) { return Math.hypot(a.re, a.im); },
    argDeg(a) { return Math.atan2(a.im, a.re) * RAD2DEG; },
    scale(a, k) { return { re: a.re * k, im: a.im * k }; },
    inv(a) { return C.div({ re: 1, im: 0 }, a); },
  };

  /* ---------- Complex Gaussian elimination with partial pivoting ---------- */
  function solveLinearComplex(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.map((v) => ({ re: v.re, im: v.im })).concat([{ re: b[i].re, im: b[i].im }]));

    for (let col = 0; col < n; col++) {
      let piv = col;
      let maxMag = C.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const m = C.abs(M[r][col]);
        if (m > maxMag) { maxMag = m; piv = r; }
      }
      if (maxMag < 1e-18) {
        throw new Error('Singular circuit matrix (check ground reference or floating node)');
      }
      if (piv !== col) {
        const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
      }
      const diag = M[col][col];
      for (let r = col + 1; r < n; r++) {
        const f = C.div(M[r][col], diag);
        if (f.re === 0 && f.im === 0) continue;
        M[r][col] = C.of(0, 0);
        for (let c = col + 1; c <= n; c++) {
          M[r][c] = C.sub(M[r][c], C.mul(f, M[col][c]));
        }
      }
    }

    const x = new Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let sum = M[r][n];
      for (let c = r + 1; c < n; c++) {
        sum = C.sub(sum, C.mul(M[r][c], x[c]));
      }
      x[r] = C.div(sum, M[r][r]);
    }
    return x;
  }

  function isGround(n) {
    return n === '0' || n === 0 || n === 'GND' || n === 'gnd';
  }

  /* ---------- Compute complex impedance of passive element ---------- */
  function elementImpedance(el, freqHz) {
    const w = TWO_PI * (freqHz || 0);
    if (el.type === 'R') return C.of(Math.max(1e-9, Number(el.value)), 0);
    if (el.type === 'Z') return C.of(Number(el.r || 0), Number(el.x || 0));
    if (el.type === 'L') {
      const rSer = Number(el.rSeries || 0);
      if (w === 0) return C.of(Math.max(1e-6, rSer), 0); // DC steady-state short (tiny R)
      return C.of(rSer, w * Number(el.value));
    }
    if (el.type === 'C') {
      if (w === 0) return C.of(1e12, 0); // DC steady-state open
      const xc = -1 / (w * Math.max(1e-18, Number(el.value)));
      return C.of(0, xc);
    }
    return null;
  }

  /* ---------- Core MNA solver ---------- */
  function solve(netlist, options = {}) {
    const freqHz = Number(options.freqHz != null ? options.freqHz : (netlist.freqHz || 0));
    const elements = netlist.elements || [];

    // Collect non-ground nodes
    const nodeIndex = new Map();
    const nodes = [];
    const regNode = (n) => {
      const key = String(n);
      if (isGround(key)) return -1;
      if (!nodeIndex.has(key)) {
        nodeIndex.set(key, nodes.length);
        nodes.push(key);
      }
      return nodeIndex.get(key);
    };

    const vSources = [];
    for (const el of elements) {
      regNode(el.n1);
      regNode(el.n2);
      if (el.type === 'V') vSources.push(el);
    }

    const N = nodes.length;
    const Mv = vSources.length;
    const dim = N + Mv;
    if (dim === 0) {
      return { freqHz, nodes: { '0': C.of(0, 0) }, branches: {}, sources: {}, totalPower: { P: 0, Q: 0, S: 0, pf: 1 } };
    }

    const G = Array.from({ length: dim }, () => Array.from({ length: dim }, () => C.of(0, 0)));
    const rhs = Array.from({ length: dim }, () => C.of(0, 0));

    const addG = (r, c, val) => {
      if (r < 0 || c < 0) return;
      G[r][c] = C.add(G[r][c], val);
    };

    // Stamp passive elements & current sources
    for (const el of elements) {
      const i1 = regNode(el.n1);
      const i2 = regNode(el.n2);

      if (el.type === 'R' || el.type === 'L' || el.type === 'C' || el.type === 'Z') {
        const Z = elementImpedance(el, freqHz);
        const Y = C.inv(Z);
        addG(i1, i1, Y);
        addG(i2, i2, Y);
        addG(i1, i2, C.neg(Y));
        addG(i2, i1, C.neg(Y));
      } else if (el.type === 'I') {
        // Current flows from n1 -> n2: leaves n1 (-I), enters n2 (+I)
        const val = C.polar(Number(el.mag || 0), Number(el.phaseDeg || 0));
        if (i1 >= 0) rhs[i1] = C.sub(rhs[i1], val);
        if (i2 >= 0) rhs[i2] = C.add(rhs[i2], val);
      }
    }

    // Stamp voltage sources
    vSources.forEach((vs, k) => {
      const row = N + k;
      const i1 = regNode(vs.n1);
      const i2 = regNode(vs.n2);
      const one = C.of(1, 0);
      const negOne = C.of(-1, 0);
      if (i1 >= 0) { addG(i1, row, one); addG(row, i1, one); }
      if (i2 >= 0) { addG(i2, row, negOne); addG(row, i2, negOne); }
      const val = C.polar(Number(vs.mag || 0), Number(vs.phaseDeg || 0));
      rhs[row] = val;
    });

    const sol = solveLinearComplex(G, rhs);

    const nodeVoltages = { '0': C.of(0, 0), GND: C.of(0, 0) };
    nodes.forEach((name, idx) => { nodeVoltages[name] = sol[idx]; });
    const vOf = (n) => (isGround(String(n)) ? C.of(0, 0) : nodeVoltages[String(n)]);

    const branches = {};
    const sources = {};
    let totalP = 0, totalQ = 0;

    vSources.forEach((vs, k) => {
      // MNA current variable for V source is current entering n1 from source (+ to - inside),
      // so current delivered OUT of + terminal (n1) is -sol[N + k].
      const iThrough = sol[N + k]; // current from n1 to n2 inside V-source
      const iDelivered = C.neg(iThrough);
      const vDrop = C.sub(vOf(vs.n1), vOf(vs.n2));
      const sDelivered = C.mul(vDrop, C.conj(iDelivered));
      sources[vs.id] = {
        id: vs.id,
        type: 'V',
        V: vDrop,
        Vmag: C.abs(vDrop),
        Vdeg: C.argDeg(vDrop),
        I: iDelivered,
        Imag: C.abs(iDelivered),
        Ideg: C.argDeg(iDelivered),
        P: sDelivered.re,
        Q: sDelivered.im,
        S: C.abs(sDelivered),
        pf: C.abs(sDelivered) > 1e-12 ? sDelivered.re / C.abs(sDelivered) : 1,
      };
      branches[vs.id] = sources[vs.id];
      totalP += sDelivered.re;
      totalQ += sDelivered.im;
    });

    for (const el of elements) {
      if (el.type === 'V') continue;
      const v1 = vOf(el.n1), v2 = vOf(el.n2);
      const vDrop = C.sub(v1, v2);
      if (el.type === 'I') {
        const iVal = C.polar(Number(el.mag || 0), Number(el.phaseDeg || 0));
        const sDel = C.mul(C.sub(v2, v1), C.conj(iVal));
        const rec = {
          id: el.id, type: 'I', V: vDrop, Vmag: C.abs(vDrop), Vdeg: C.argDeg(vDrop),
          I: iVal, Imag: C.abs(iVal), Ideg: C.argDeg(iVal),
          P: sDel.re, Q: sDel.im, S: C.abs(sDel),
          pf: C.abs(sDel) > 1e-12 ? sDel.re / C.abs(sDel) : 1,
        };
        sources[el.id] = rec;
        branches[el.id] = rec;
        totalP += sDel.re;
        totalQ += sDel.im;
      } else {
        const Z = elementImpedance(el, freqHz);
        const I = C.div(vDrop, Z); // current from n1 -> n2
        const Scomp = C.mul(vDrop, C.conj(I));
        const Smag = C.abs(Scomp);
        branches[el.id] = {
          id: el.id,
          type: el.type,
          n1: String(el.n1),
          n2: String(el.n2),
          Z,
          Zmag: C.abs(Z),
          Zdeg: C.argDeg(Z),
          V: vDrop,
          Vmag: C.abs(vDrop),
          Vdeg: C.argDeg(vDrop),
          I,
          Imag: C.abs(I),
          Ideg: C.argDeg(I),
          // Signed real values useful for DC
          Vdc: vDrop.re,
          Idc: I.re,
          P: Scomp.re,
          Q: Scomp.im,
          S: Smag,
          pf: Smag > 1e-12 ? Scomp.re / Smag : 1,
        };
      }
    }

    const totalS = Math.hypot(totalP, totalQ);
    const totalPF = totalS > 1e-12 ? totalP / totalS : 1;

    return {
      freqHz,
      nodes: nodeVoltages,
      branches,
      sources,
      totalPower: {
        P: totalP,
        Q: totalQ,
        S: totalS,
        pf: totalPF,
        phaseDeg: Math.atan2(totalQ, totalP) * RAD2DEG,
      },
    };
  }

  /* ---------- Extract Thevenin & Norton equivalent across port (nodeA, nodeB) ---------- */
  function thevenin(netlist, nodeA, nodeB = '0', options = {}) {
    const freqHz = Number(options.freqHz != null ? options.freqHz : (netlist.freqHz || 0));
    // 1. Open-circuit voltage Vth = V(nodeA) - V(nodeB)
    const oc = solve(netlist, { freqHz });
    const vA = oc.nodes[String(nodeA)] || C.of(0, 0);
    const vB = oc.nodes[String(nodeB)] || C.of(0, 0);
    const Vth = C.sub(vA, vB);

    // 2. Kill all independent sources (V -> 0V short, I -> 0A open) and apply 1A test current from nodeB -> nodeA
    const passiveEls = (netlist.elements || []).map((el) => {
      if (el.type === 'V') return { ...el, mag: 0, phaseDeg: 0 };
      if (el.type === 'I') return { ...el, mag: 0, phaseDeg: 0 };
      return el;
    });
    passiveEls.push({ type: 'I', id: '__ITEST__', n1: String(nodeB), n2: String(nodeA), mag: 1, phaseDeg: 0 });
    const zRes = solve({ elements: passiveEls, freqHz }, { freqHz });
    const Zth = C.sub(zRes.nodes[String(nodeA)] || C.of(0, 0), zRes.nodes[String(nodeB)] || C.of(0, 0));
    const In = C.div(Vth, Zth);

    return {
      Vth, VthMag: C.abs(Vth), VthDeg: C.argDeg(Vth), VthDc: Vth.re,
      Zth, ZthMag: C.abs(Zth), ZthDeg: C.argDeg(Zth), Rth: Zth.re, Xth: Zth.im,
      In, InMag: C.abs(In), InDeg: C.argDeg(In), InDc: In.re,
    };
  }

  /* ---------- Frequency sweep ---------- */
  function sweepFrequency(netlist, freqsHz, probeBranchId) {
    return freqsHz.map((f) => {
      const res = solve(netlist, { freqHz: f });
      const b = probeBranchId ? res.branches[probeBranchId] : null;
      return {
        f,
        res,
        Imag: b ? b.Imag : 0,
        Ideg: b ? b.Ideg : 0,
        Vmag: b ? b.Vmag : 0,
        Vdeg: b ? b.Vdeg : 0,
        P: res.totalPower.P,
        Q: res.totalPower.Q,
        S: res.totalPower.S,
        pf: res.totalPower.pf,
      };
    });
  }

  const MNA = { C, solve, thevenin, sweepFrequency, elementImpedance };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MNA;
  } else {
    root.EELab = root.EELab || {};
    root.EELab.MNA = MNA;
  }
})(typeof window !== 'undefined' ? window : globalThis);
