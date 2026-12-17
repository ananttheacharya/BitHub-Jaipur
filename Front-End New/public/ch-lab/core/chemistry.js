/* ============================================================
 * chemistry.js — Analytical Chemistry, Titration Equilibria,
 * Indicator Color Transitions, Concordance Checker &
 * Beer-Lambert Models for CH24102 Engineering Chemistry Lab.
 * ============================================================ */
(function (root) {
  'use strict';

  const KW = 1e-14;
  const CACO3_MW = 100.0; // standard CaCO3 equivalent weight 50, MW 100 g/mol

  /* ---------- 1. Acid-Base pH Solvers ---------- */
  // Strong Acid (HCl) titrated with Strong Base (NaOH)
  function strongAcidStrongBasePH(Vb, Va = 25, Ca = 0.1, Cb = 0.1) {
    const Vtot = Math.max(1e-6, Va + Vb);
    const excessH = (Ca * Va - Cb * Vb) / Vtot;
    // Exact charge balance: [H+]^2 - excessH*[H+] - Kw = 0
    const H = 0.5 * (excessH + Math.sqrt(excessH * excessH + 4 * KW));
    return Math.max(0, Math.min(14, -Math.log10(Math.max(1e-15, H))));
  }

  // Weak Acid (e.g. Oxalic / Acetic acid, monoprotic effective pKa) titrated with Strong Base
  function weakAcidStrongBasePH(Vb, Va = 25, Ca = 0.1, Cb = 0.1, pKa = 4.76) {
    const Ka = Math.pow(10, -pKa);
    const Vtot = Math.max(1e-6, Va + Vb);
    const nA = Ca * Va;
    const nB = Cb * Vb;
    if (Vb <= 1e-6) {
      // [H+]^2 + Ka*[H+] - Ka*Ca = 0
      const H = 0.5 * (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * Ca));
      return -Math.log10(Math.max(1e-15, H));
    }
    if (Math.abs(nB - nA) < 1e-6) {
      // Equivalence point: hydrolysis of A- with concentration Csalt = nA / Vtot
      const Cs = nA / Vtot;
      const Kb = KW / Ka;
      const OH = 0.5 * (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * Cs));
      return 14 + Math.log10(Math.max(1e-15, OH));
    }
    if (nB < nA) {
      // Exact buffer quadratic (handles near-zero and near-equivalence smoothly)
      const ratio = nB / (nA - nB);
      if (ratio > 0.02 && ratio < 50) {
        return pKa + Math.log10(ratio);
      }
      const cAcid = (nA - nB) / Vtot;
      const cSalt = nB / Vtot;
      // Solve [H+]^2 + (Ka + cSalt)*[H+] - Ka*cAcid = 0
      const b = Ka + cSalt;
      const H = 0.5 * (-b + Math.sqrt(b * b + 4 * Ka * cAcid));
      return -Math.log10(Math.max(1e-15, H));
    }
    // Excess strong base
    const excessOH = (nB - nA) / Vtot;
    const OH = 0.5 * (excessOH + Math.sqrt(excessOH * excessOH + 4 * KW));
    return Math.min(14, 14 + Math.log10(Math.max(1e-15, OH)));
  }

  function derivativeCurve(pts) {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const dv = pts[i].x - pts[i - 1].x;
      if (Math.abs(dv) < 1e-9) continue;
      out.push({ x: 0.5 * (pts[i].x + pts[i - 1].x), y: (pts[i].y - pts[i - 1].y) / dv });
    }
    return out;
  }

  /* ---------- 2. Indicator Color Engine ---------- */
  function lerpRGB(c1, c2, t) {
    const u = Math.max(0, Math.min(1, t));
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * u);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * u);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * u);
    const a = c1[3] + (c2[3] - c1[3]) * u;
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function indicatorColor(indicator, val) {
    if (indicator === 'phenolphthalein') {
      // val = pH
      if (val < 8.0) return { css: 'rgba(210, 232, 248, 0.38)', name: 'Colorless' };
      if (val < 9.8) {
        const t = (val - 8.0) / 1.8;
        return { css: lerpRGB([248, 200, 224, 0.45], [219, 39, 119, 0.85], t), name: t < 0.35 ? 'Faint Pink (Endpoint!)' : 'Pink' };
      }
      return { css: 'rgba(219, 39, 119, 0.88)', name: 'Deep Magenta' };
    }
    if (indicator === 'methyl_orange') {
      // val = pH
      if (val <= 3.1) return { css: 'rgba(220, 38, 38, 0.82)', name: 'Red (Acidic)' };
      if (val < 4.4) {
        const t = (val - 3.1) / 1.3;
        return { css: lerpRGB([220, 38, 38, 0.82], [250, 204, 21, 0.82], t), name: 'Orange (Endpoint!)' };
      }
      return { css: 'rgba(250, 204, 21, 0.82)', name: 'Yellow (Basic)' };
    }
    if (indicator === 'ebt') {
      // val = V_edta / V_eq
      if (val < 0.94) return { css: 'rgba(159, 18, 57, 0.86)', name: 'Wine Red (M-EBT)' };
      if (val < 1.0) {
        const t = (val - 0.94) / 0.06;
        return { css: lerpRGB([159, 18, 57, 0.86], [37, 99, 235, 0.86], t), name: 'Purple Transition' };
      }
      return { css: 'rgba(37, 99, 235, 0.86)', name: 'Steel Blue (Endpoint!)' };
    }
    if (indicator === 'starch') {
      // val = V_thio / V_eq
      if (val < 0.85) return { css: 'rgba(30, 27, 75, 0.88)', name: 'Blue-Black (I₂-Starch)' };
      if (val < 1.0) {
        const t = (val - 0.85) / 0.15;
        return { css: lerpRGB([30, 27, 75, 0.88], [219, 234, 254, 0.38], t), name: 'Fading Blue' };
      }
      return { css: 'rgba(219, 234, 254, 0.36)', name: 'Colorless (Endpoint!)' };
    }
    if (indicator === 'fe3_thiocyanate') {
      // val = absorbance A (0 .. 1.8)
      const t = Math.max(0, Math.min(1, val / 1.6));
      return { css: lerpRGB([254, 226, 226, 0.4], [153, 27, 27, 0.92], t), name: `Red-Amber (A=${val.toFixed(2)})` };
    }
    return { css: 'rgba(210, 232, 248, 0.42)', name: 'Clear Solution' };
  }

  /* ---------- 3. EDTA Total Hardness (ppm CaCO3) ---------- */
  function edtaHardnessPPM(V_edta_mL, M_edta = 0.01, V_sample_mL = 50) {
    return (V_edta_mL * M_edta * CACO3_MW * 1000) / Math.max(1e-6, V_sample_mL);
  }

  /* ---------- 4. Water Alkalinity (Double Indicator P & M) ---------- */
  function waterAlkalinity(P_mL, M_mL, N_acid = 0.02, V_sample_mL = 50) {
    const factor = (N_acid * 50 * 1000) / Math.max(1e-6, V_sample_mL); // ppm CaCO3 per mL acid
    const P = P_mL * factor;
    const M = M_mL * factor;
    let OH = 0, CO3 = 0, HCO3 = 0, ions = '';
    if (P_mL <= 1e-6) {
      HCO3 = M; ions = 'HCO₃⁻ only';
    } else if (Math.abs(P_mL - M_mL) < 0.05) {
      OH = M; ions = 'OH⁻ only';
    } else if (Math.abs(2 * P_mL - M_mL) < 0.05) {
      CO3 = M; ions = 'CO₃²⁻ only';
    } else if (P_mL > M_mL / 2) {
      OH = 2 * P - M; CO3 = 2 * (M - P); ions = 'OH⁻ and CO₃²⁻';
    } else {
      CO3 = 2 * P; HCO3 = M - 2 * P; ions = 'CO₃²⁻ and HCO₃⁻';
    }
    return { P_ppm: P, M_ppm: M, OH_ppm: Math.max(0, OH), CO3_ppm: Math.max(0, CO3), HCO3_ppm: Math.max(0, HCO3), ions };
  }

  /* ---------- 5. Winkler's Dissolved Oxygen (mg/L) ---------- */
  function winklerDO(V_thio_mL, N_thio = 0.025, V_sample_mL = 100) {
    return (V_thio_mL * N_thio * 8 * 1000) / Math.max(1e-6, V_sample_mL);
  }

  /* ---------- 6. Conductometric Titration (mS/cm) ---------- */
  // Limiting molar conductivities (S·cm²/mol): H+=349.8, Cl-=76.3, Na+=50.1, OH-=198.3
  function conductanceStrongAcidBase(Vb, Va = 25, Ca = 0.1, Cb = 0.1) {
    const Vtot = Math.max(1e-6, Va + Vb);
    const nH_init = Ca * Va;
    const nOH_add = Cb * Vb;
    const cCl = nH_init / Vtot;
    const cNa = nOH_add / Vtot;
    const cH = Math.max(0, nH_init - nOH_add) / Vtot;
    const cOH = Math.max(0, nOH_add - nH_init) / Vtot;
    // kappa (mS/cm) = sum(lambda_i * c_i(mol/L))
    const kappa = 349.8 * cH + 76.3 * cCl + 50.1 * cNa + 198.3 * cOH;
    return kappa; // mS/cm
  }

  /* ---------- 7. Colorimetry (Beer-Lambert Law) ---------- */
  function beerLambert(conc_mM, epsilon = 0.42, pathLenCm = 1.0) {
    const A = Math.max(0, epsilon * conc_mM * pathLenCm);
    const T_pct = 100 * Math.pow(10, -A);
    return { absorbance: A, transmittancePct: T_pct };
  }
  function unknownConcFromAbsorbance(A, epsilon = 0.42, pathLenCm = 1.0) {
    return A / Math.max(1e-9, epsilon * pathLenCm);
  }

  /* ---------- 8. Concordance Checker ---------- */
  function checkConcordance(volumes, tol = 0.1) {
    if (!volumes || volumes.length < 2) return { concordant: false, value: null, count: 0 };
    for (let i = volumes.length - 1; i >= 1; i--) {
      for (let j = i - 1; j >= 0; j--) {
        if (Math.abs(volumes[i] - volumes[j]) <= tol + 1e-9) {
          const avg = 0.5 * (volumes[i] + volumes[j]);
          return { concordant: true, value: avg, pair: [volumes[j], volumes[i]], count: 2 };
        }
      }
    }
    return { concordant: false, value: null, count: 0 };
  }

  const Chem = {
    KW, CACO3_MW,
    strongAcidStrongBasePH,
    weakAcidStrongBasePH,
    derivativeCurve,
    indicatorColor,
    edtaHardnessPPM,
    waterAlkalinity,
    winklerDO,
    conductanceStrongAcidBase,
    beerLambert,
    unknownConcFromAbsorbance,
    checkConcordance,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Chem;
  } else {
    root.CHLab = root.CHLab || {};
    root.CHLab.Chem = Chem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
