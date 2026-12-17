/* ============================================================
 * physics.js — Accurate Physical Equations, Least-Squares
 * Linear Regression, Noise Model & Error Analysis for
 * PH24102 Engineering Physics Lab (BIT Jaipur).
 * ============================================================ */
(function (root) {
  'use strict';

  const MU0 = 4 * Math.PI * 1e-7; // T·m/A
  const E_CHARGE = 1.602176634e-19; // C
  const KB_EV = 8.617333262e-5; // eV/K
  const BH_EARTH = 3.6e-5; // Horizontal geomagnetic field in Jaipur (~36 μT)

  /* ---------- Least-squares linear regression ---------- */
  function linearRegression(pts) {
    const n = pts.length;
    if (n < 2) return { slope: 0, intercept: 0, r2: 0, n };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of pts) {
      sx += p.x; sy += p.y;
      sxx += p.x * p.x; sxy += p.x * p.y;
    }
    const denom = n * sxx - sx * sx;
    if (Math.abs(denom) < 1e-18) return { slope: 0, intercept: sy / n, r2: 0, n };
    const slope = (n * sxy - sx * sy) / denom;
    const intercept = (sy - slope * sx) / n;
    const meanY = sy / n;
    let ssTot = 0, ssRes = 0;
    for (const p of pts) {
      const pred = slope * p.x + intercept;
      ssTot += (p.y - meanY) ** 2;
      ssRes += (p.y - pred) ** 2;
    }
    const r2 = ssTot > 1e-18 ? Math.max(0, 1 - ssRes / ssTot) : 1;
    return { slope, intercept, r2, n };
  }

  function percentError(measured, standard) {
    if (!Number.isFinite(measured) || !Number.isFinite(standard) || Math.abs(standard) < 1e-18) return 0;
    return (Math.abs(measured - standard) / Math.abs(standard)) * 100;
  }

  // Deterministic tiny realistic measurement jitter (controlled by seed & noiseOn)
  function applyNoise(val, relSigma, seed, noiseOn) {
    if (!noiseOn) return val;
    const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    const u = (s - Math.floor(s)) * 2 - 1; // [-1, 1]
    return val * (1 + u * relSigma);
  }

  /* ---------- 1. Newton's Rings ---------- */
  // D_n^2 = 4 * n * lambda * R  (all in cm -> lambda_cm = slope / (4 * R_cm))
  function newtonsRings(n, R_cm = 100, lambdaNm = 589.3) {
    const lambdaCm = lambdaNm * 1e-7;
    const Dn2 = 4 * n * lambdaCm * R_cm; // cm^2
    const Dn = Math.sqrt(Math.max(0, Dn2)); // cm
    return { Dn, Dn2, rMm: (Dn * 10) / 2 };
  }
  function newtonsRingsLambdaNm(slopeCm2, R_cm = 100) {
    return (slopeCm2 / (4 * R_cm)) * 1e7;
  }

  /* ---------- 2. Plane Diffraction Grating ---------- */
  // d * sin(theta) = n * lambda
  function gratingDiffraction(order, lambdaNm = 589.3, linesPerMm = 600) {
    const dMm = 1 / linesPerMm; // mm
    const dNm = dMm * 1e6;
    const sinT = (order * lambdaNm) / dNm;
    if (sinT >= 1) return { valid: false, thetaDeg: NaN, dNm };
    return { valid: true, thetaDeg: (Math.asin(sinT) * 180) / Math.PI, sinT, dNm };
  }
  function gratingLambdaNm(order, thetaDeg, linesPerMm = 600) {
    const dNm = (1 / linesPerMm) * 1e6;
    return (dNm * Math.sin((thetaDeg * Math.PI) / 180)) / order;
  }

  /* ---------- 3. Optical Fiber Numerical Aperture ---------- */
  // NA = D / sqrt(4 L^2 + D^2) = sin(theta_a)
  function fiberSpot(L_mm, NA = 0.22) {
    const clampedNA = Math.min(0.95, Math.max(0.05, NA));
    const thetaRad = Math.asin(clampedNA);
    const D_mm = 2 * L_mm * Math.tan(thetaRad);
    return { D_mm, thetaDeg: (thetaRad * 180) / Math.PI };
  }
  function fiberNA(L_mm, D_mm) {
    const NA = D_mm / Math.hypot(2 * L_mm, D_mm);
    return { NA, thetaDeg: (Math.asin(Math.min(1, NA)) * 180) / Math.PI };
  }

  /* ---------- 4. He-Ne Laser Diffraction ---------- */
  function laserDiffraction(order, D_cm = 100, d_um = 100, lambdaNm = 632.8) {
    const sinT = (order * lambdaNm * 1e-3) / d_um; // um / um
    if (sinT >= 1) return { valid: false, x_cm: NaN };
    const theta = Math.asin(sinT);
    return { valid: true, x_cm: D_cm * Math.tan(theta), thetaDeg: (theta * 180) / Math.PI };
  }
  function laserLambdaNm(order, x_cm, D_cm = 100, d_um = 100) {
    const theta = Math.atan(x_cm / D_cm);
    return ((d_um * Math.sin(theta)) / order) * 1000;
  }

  /* ---------- 5. Hall Effect ---------- */
  // V_H = R_H * I * B / t
  // RH in cm^3/C -> m^3/C = RH * 1e-6
  function hallEffect(I_mA, B_mT, RH_cm3C = 380, t_mm = 0.5) {
    const I = I_mA * 1e-3;
    const B = B_mT * 1e-3;
    const RH = RH_cm3C * 1e-6;
    const t = t_mm * 1e-3;
    const VH_V = (RH * I * B) / t;
    const carrier_cm3 = 1 / (Math.abs(RH_cm3C) * E_CHARGE);
    return { VH_mV: VH_V * 1000, carrier_cm3, type: RH_cm3C >= 0 ? 'p-type' : 'n-type' };
  }
  function hallCoeffFromReading(VH_mV, t_mm, I_mA, B_mT) {
    const RH_m3C = ((VH_mV * 1e-3) * (t_mm * 1e-3)) / ((I_mA * 1e-3) * (B_mT * 1e-3));
    const RH_cm3C = RH_m3C * 1e6;
    return { RH_cm3C, carrier_cm3: 1 / (Math.abs(RH_cm3C) * E_CHARGE) };
  }

  /* ---------- 6. Band Gap of Semiconductor (Four-Probe) ---------- */
  // rho(T) = rho_ref * exp((Eg / (2 kB)) * (1/T - 1/T_ref))
  // Slope of ln(rho) vs (1000/T) is m = Eg / (2000 * kB) => Eg = 2000 * kB * m
  function bandGapResistivity(T_C, Eg_eV = 0.67, rho300 = 45) {
    const T = T_C + 273.15;
    const Tref = 300;
    const rho = rho300 * Math.exp((Eg_eV / (2 * KB_EV)) * (1 / T - 1 / Tref));
    return { T_K: T, invT1000: 1000 / T, rho, lnRho: Math.log(rho) };
  }
  function bandGapFromSlope(slopeLnRhoVs1000T) {
    return 2000 * KB_EV * slopeLnRhoVs1000T;
  }

  /* ---------- 7. Stewart & Gee Tangent Galvanometer ---------- */
  // B(x) = mu0 * N * I * a^2 / (2 * (a^2 + x^2)^(3/2))
  function stewartGee(x_cm, a_cm = 10, N = 50, I_A = 0.3, Bh_uT = 36) {
    const a = a_cm * 1e-2, x = x_cm * 1e-2;
    const B_T = (MU0 * N * I_A * a * a) / (2 * Math.pow(a * a + x * x, 1.5));
    const B_uT = B_T * 1e6;
    const tanTheta = B_uT / Bh_uT;
    const thetaDeg = (Math.atan(tanTheta) * 180) / Math.PI;
    return { B_uT, tanTheta, thetaDeg };
  }

  /* ---------- 8. Carey Foster Bridge ---------- */
  // X - R = rho_w * (l1 - l2)   where l1 + l2 ~ 100 cm
  function careyFoster(R_ohm, X_ohm = 2.4, rhoWire_ohmPerCm = 0.025) {
    const diff = (X_ohm - R_ohm) / rhoWire_ohmPerCm; // l1 - l2 in cm
    const l1 = Math.max(5, Math.min(95, 50 + diff / 2));
    const l2 = Math.max(5, Math.min(95, 50 - diff / 2));
    return { l1, l2, shift: l1 - l2 };
  }
  function careyFosterUnknown(R_ohm, l1, l2, rhoWire_ohmPerCm = 0.025) {
    return R_ohm + rhoWire_ohmPerCm * (l1 - l2);
  }

  const Physics = {
    MU0, E_CHARGE, KB_EV, BH_EARTH,
    linearRegression, percentError, applyNoise,
    newtonsRings, newtonsRingsLambdaNm,
    gratingDiffraction, gratingLambdaNm,
    fiberSpot, fiberNA,
    laserDiffraction, laserLambdaNm,
    hallEffect, hallCoeffFromReading,
    bandGapResistivity, bandGapFromSlope,
    stewartGee,
    careyFoster, careyFosterUnknown,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Physics;
  } else {
    root.PHLab = root.PHLab || {};
    root.PHLab.Physics = Physics;
  }
})(typeof window !== 'undefined' ? window : globalThis);
