/* ============================================================
 * experiments.js — All 8 BIT Jaipur PH24102 Engineering
 * Physics Lab guided virtual experiments with viva notes &
 * automatic least-squares regression analysis.
 * ============================================================ */
(function (root) {
  'use strict';

  const P = (typeof module !== 'undefined' && module.exports)
    ? require('./physics.js')
    : root.PHLab.Physics;

  const fmt = (v, d = 3) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—');

  const EXPERIMENTS = [
    /* -------- EXP 1: Newton's Rings -------- */
    {
      no: 1, key: 'exp1', short: "Newton's Rings",
      title: "Wavelength of Sodium Light by Newton's Rings",
      aim: 'Measure the diameters D_n of dark Newton’s rings with a traveling microscope and determine the wavelength λ of sodium D-line light from the slope of D_n² vs ring order n.',
      tag: 'Wave Optics', standardLabel: '589.3 nm (Na D-line)', standardVal: 589.3, unit: 'nm',
      controls: [
        { id: 'n', label: 'Dark Ring Order n', unit: '', min: 1, max: 14, step: 1, def: 6 },
        { id: 'Rcm', label: 'Lens Radius of Curvature R', unit: 'cm', min: 50, max: 150, step: 10, def: 100 },
      ],
      procedure: [
        'Focus the traveling microscope on the center of the concentric dark and bright circular fringes.',
        'Select dark ring orders n = 2, 4, 6, 8, 10, 12 and record the left/right microscope vernier diameter D_n.',
        'The graph auto-plots D_n² (cm²) vs order n and fits a least-squares line with slope m = 4λR.',
        'Verify λ = m / (4R) against the standard sodium D-line value 589.3 nm.',
      ],
      viva: [
        'Q: Why is the central spot dark in reflected light? A: Because reflection at the optically denser glass plate introduces a phase change of π (path difference λ/2).',
        'Q: Why are the rings circular? A: The locus of equal air-film thickness around the point of contact of a sphere on a flat plate is a circle.',
      ],
      columns: ['Order n', 'Left (cm)', 'Right (cm)', 'D_n (cm)', 'D_n² (cm²)'],
      xLabel: 'Ring Order n', yLabel: 'D_n² (cm²)',
      measure(p, noise) {
        const res = P.newtonsRings(p.n, p.Rcm, 589.3);
        const Dn = P.applyNoise(res.Dn, 0.008, p.n * 17 + p.Rcm, noise);
        const left = 5.0 - Dn / 2, right = 5.0 + Dn / 2;
        const Dn2 = Dn * Dn;
        return {
          point: { x: p.n, y: Dn2 },
          row: [String(p.n), fmt(left, 3), fmt(right, 3), fmt(Dn, 3), fmt(Dn2, 4)],
          readouts: [
            { label: 'Ring Diameter D_n', value: `${fmt(Dn, 3)} cm` },
            { label: 'D_n²', value: `${fmt(Dn2, 4)} cm²` },
            { label: 'Vernier Left / Right', value: `${fmt(left, 3)} / ${fmt(right, 3)} cm` },
          ],
          visual: { Dn, n: p.n, Rcm: p.Rcm },
        };
      },
      analyze(pts, p) {
        const reg = P.linearRegression(pts);
        const val = pts.length >= 2 ? P.newtonsRingsLambdaNm(reg.slope, p.Rcm) : NaN;
        return { reg, measured: val, errPct: P.percentError(val, 589.3), summary: Number.isFinite(val) ? `λ = ${fmt(val, 1)} nm` : 'Record ≥ 2 rings' };
      },
    },

    /* -------- EXP 2: Plane Diffraction Grating -------- */
    {
      no: 2, key: 'exp2', short: 'Diffraction Grating',
      title: 'Wavelength of Spectral Lines using Plane Diffraction Grating',
      aim: 'Measure first- and second-order diffraction angles θ on a spectrometer for a plane transmission grating and compute wavelength λ using d sin θ = n λ.',
      tag: 'Spectroscopy', standardLabel: '546.1 nm (Hg Green)', standardVal: 546.1, unit: 'nm',
      controls: [
        { id: 'order', label: 'Diffraction Order n', unit: '', min: 1, max: 2, step: 1, def: 1 },
        { id: 'lpmm', label: 'Grating Ruling N', unit: 'lines/mm', min: 300, max: 600, step: 100, def: 600 },
        { id: 'line', label: 'Mercury Spectral Line', type: 'select', options: [
          { value: '546.1', label: 'Mercury Green (546.1 nm)' },
          { value: '577.0', label: 'Mercury Yellow (577.0 nm)' },
          { value: '435.8', label: 'Mercury Violet (435.8 nm)' },
        ], def: '546.1' },
      ],
      procedure: [
        'Align spectrometer for parallel rays (Schuster method) and set grating normal to incident beam.',
        'Measure left and right spectrometer vernier angles for order n = 1 and n = 2.',
        'Compute sin θ vs n and determine λ = d · slope where grating element d = 1 / N.',
      ],
      viva: [
        'Q: What is the grating element d? A: The distance between centers of two consecutive rulings, d = (a + b) = 1/N.',
        'Q: Why is the central maximum white? A: At θ = 0, path difference is zero for all wavelengths simultaneously.',
      ],
      columns: ['Order n', 'λ_src (nm)', 'θ (°)', 'sin θ', 'λ_calc (nm)'],
      xLabel: 'Order n', yLabel: 'sin θ',
      measure(p, noise) {
        const lam = Number(p.line);
        const res = P.gratingDiffraction(p.order, lam, p.lpmm);
        const theta = P.applyNoise(res.thetaDeg, 0.006, p.order * 31 + p.lpmm, noise);
        const sinT = Math.sin((theta * Math.PI) / 180);
        const lamCalc = P.gratingLambdaNm(p.order, theta, p.lpmm);
        return {
          point: { x: p.order, y: sinT },
          row: [String(p.order), fmt(lam, 1), fmt(theta, 2), fmt(sinT, 4), fmt(lamCalc, 1)],
          readouts: [
            { label: 'Diffraction Angle θ', value: `${fmt(theta, 2)}°` },
            { label: 'sin θ', value: fmt(sinT, 4) },
            { label: 'Calculated λ', value: `${fmt(lamCalc, 1)} nm` },
          ],
          visual: { theta, order: p.order, lam },
        };
      },
      analyze(pts, p) {
        const std = Number(p.line);
        const dNm = (1 / p.lpmm) * 1e6;
        // Include origin (0,0) for physical d sin(theta) = n lambda fit
        const reg = P.linearRegression([{ x: 0, y: 0 }, ...pts]);
        const val = pts.length >= 1 ? reg.slope * dNm : NaN;
        return { reg, measured: val, errPct: P.percentError(val, std), summary: Number.isFinite(val) ? `λ = ${fmt(val, 1)} nm` : 'Record ≥ 1 order' };
      },
    },

    /* -------- EXP 3: Optical Fiber Numerical Aperture -------- */
    {
      no: 3, key: 'exp3', short: 'Optical Fiber NA',
      title: 'Numerical Aperture and Acceptance Angle of an Optical Fiber',
      aim: 'Measure the diameter D of the emerging light cone from a step-index optical fiber at multiple screen distances L and determine NA = sin θ_a.',
      tag: 'Photonics', standardLabel: 'NA = 0.22 (θ_a = 12.7°)', standardVal: 0.22, unit: '',
      controls: [
        { id: 'L', label: 'Fiber-to-Screen Distance L', unit: 'mm', min: 10, max: 60, step: 5, def: 25 },
        { id: 'trueNA', label: 'Fiber Core Type', type: 'select', options: [
          { value: '0.22', label: 'Silica Step-Index (NA = 0.22)' },
          { value: '0.48', label: 'Polymer PMMA Fiber (NA = 0.48)' },
        ], def: '0.22' },
      ],
      procedure: [
        'Couple the 650 nm LED source into the fiber launch end.',
        'Place the concentric-circle target screen at L = 15, 25, 35, 45, 55 mm and read spot diameter D.',
        'From the slope m = D / (2L) = tan θ_a, compute θ_a = arctan(m) and NA = sin θ_a.',
      ],
      viva: [
        'Q: What does Numerical Aperture signify? A: It measures the light-gathering capacity of an optical fiber: NA = √(n₁² − n₂²) = sin θ_a.',
        'Q: What happens if a ray enters beyond θ_a? A: It fails total internal reflection at the core-cladding boundary and leaks out.',
      ],
      columns: ['L (mm)', 'Spot D (mm)', 'D/(2L)', 'NA', 'θ_a (°)'],
      xLabel: 'Distance 2L (mm)', yLabel: 'Spot Diameter D (mm)',
      measure(p, noise) {
        const naTrue = Number(p.trueNA);
        const sp = P.fiberSpot(p.L, naTrue);
        const D = P.applyNoise(sp.D_mm, 0.015, p.L * 13, noise);
        const calc = P.fiberNA(p.L, D);
        return {
          point: { x: 2 * p.L, y: D },
          row: [fmt(p.L, 0), fmt(D, 2), fmt(D / (2 * p.L), 4), fmt(calc.NA, 4), fmt(calc.thetaDeg, 2)],
          readouts: [
            { label: 'Spot Diameter D', value: `${fmt(D, 2)} mm` },
            { label: 'Numerical Aperture NA', value: fmt(calc.NA, 4) },
            { label: 'Acceptance Angle θ_a', value: `${fmt(calc.thetaDeg, 2)}°` },
          ],
          visual: { L: p.L, D, thetaDeg: calc.thetaDeg },
        };
      },
      analyze(pts, p) {
        const std = Number(p.trueNA);
        const reg = P.linearRegression([{ x: 0, y: 0 }, ...pts]);
        const theta = Math.atan(reg.slope);
        const val = pts.length >= 1 ? Math.sin(theta) : NaN;
        return { reg, measured: val, errPct: P.percentError(val, std), summary: Number.isFinite(val) ? `NA = ${fmt(val, 4)} (${fmt((theta * 180) / Math.PI, 1)}°)` : 'Record ≥ 2 distances' };
      },
    },

    /* -------- EXP 4: He-Ne Laser Wavelength by Diffraction -------- */
    {
      no: 4, key: 'exp4', short: 'He-Ne Laser Diffraction',
      title: 'Wavelength of He-Ne Laser using Single-Slit / Grating Diffraction',
      aim: 'Measure fringe displacement x_m on a distant screen for diffraction orders m = 1..5 and determine the He-Ne laser wavelength λ (632.8 nm).',
      tag: 'Laser Optics', standardLabel: '632.8 nm (He-Ne)', standardVal: 632.8, unit: 'nm',
      controls: [
        { id: 'order', label: 'Fringe Order m', unit: '', min: 1, max: 5, step: 1, def: 2 },
        { id: 'Dcm', label: 'Screen Distance D', unit: 'cm', min: 50, max: 200, step: 10, def: 100 },
        { id: 'dum', label: 'Grating Pitch d', unit: 'μm', min: 20, max: 100, step: 10, def: 50 },
      ],
      procedure: [
        'Align the He-Ne laser beam perpendicular to the diffraction grating at screen distance D = 100 cm.',
        'Measure distance x_m from the central bright spot to orders m = 1, 2, 3, 4, 5.',
        'Plot x_m vs order m; slope gives λ D / d ⇒ λ = slope · d / D.',
      ],
      viva: [
        'Q: Why is a He-Ne laser ideal for diffraction? A: Its high temporal/spatial coherence and narrow spectral linewidth (632.8 nm) produce sharp high-contrast fringes.',
      ],
      columns: ['Order m', 'D (cm)', 'x_m (cm)', 'θ (°)', 'λ (nm)'],
      xLabel: 'Order m', yLabel: 'Fringe Distance x_m (cm)',
      measure(p, noise) {
        const res = P.laserDiffraction(p.order, p.Dcm, p.dum, 632.8);
        const xm = P.applyNoise(res.x_cm, 0.01, p.order * 19 + p.Dcm, noise);
        const lam = P.laserLambdaNm(p.order, xm, p.Dcm, p.dum);
        return {
          point: { x: p.order, y: xm },
          row: [String(p.order), fmt(p.Dcm, 0), fmt(xm, 2), fmt((Math.atan(xm / p.Dcm) * 180) / Math.PI, 2), fmt(lam, 1)],
          readouts: [
            { label: 'Fringe Offset x_m', value: `${fmt(xm, 2)} cm` },
            { label: 'Calculated λ', value: `${fmt(lam, 1)} nm` },
          ],
          visual: { order: p.order, xm, Dcm: p.Dcm, dum: p.dum },
        };
      },
      analyze(pts, p) {
        const reg = P.linearRegression([{ x: 0, y: 0 }, ...pts]);
        // slope = x_m / m ≈ D * lambda / d => lambda_nm = slope * (d_um / D_cm) * 1000
        const val = pts.length >= 1 ? (reg.slope * p.dum / p.Dcm) * 1000 : NaN;
        return { reg, measured: val, errPct: P.percentError(val, 632.8), summary: Number.isFinite(val) ? `λ = ${fmt(val, 1)} nm` : 'Record ≥ 2 orders' };
      },
    },

    /* -------- EXP 5: Hall Effect -------- */
    {
      no: 5, key: 'exp5', short: 'Hall Effect',
      title: 'Hall Coefficient and Carrier Concentration of a Semiconductor',
      aim: 'Measure transverse Hall voltage V_H across a Ge crystal versus magnetic field B and probe current I to determine Hall coefficient R_H and majority carrier density n.',
      tag: 'Solid State', standardLabel: 'R_H = 380 cm³/C (p-Ge)', standardVal: 380, unit: 'cm³/C',
      controls: [
        { id: 'I', label: 'Sample Current I', unit: 'mA', min: 1, max: 10, step: 1, def: 5 },
        { id: 'B', label: 'Magnetic Field B', unit: 'mT', min: 50, max: 500, step: 50, def: 250 },
        { id: 't', label: 'Wafer Thickness t', unit: 'mm', min: 0.3, max: 1.0, step: 0.1, def: 0.5 },
      ],
      procedure: [
        'Keep sample current I fixed (e.g. 5 mA) and step magnetic field B from 50 mT to 500 mT.',
        'Record Hall voltage V_H (mV) for each B.',
        'From the linear slope dV_H/dB, compute R_H = (slope · t) / I and carrier concentration n = 1 / (|R_H| · e).',
      ],
      viva: [
        'Q: What determines the sign of the Hall voltage? A: The sign of majority charge carriers (positive V_H for holes in p-type, negative for electrons in n-type).',
      ],
      columns: ['I (mA)', 'B (mT)', 'V_H (mV)', 'R_H (cm³/C)', 'n (cm⁻³)'],
      xLabel: 'Magnetic Field B (mT)', yLabel: 'Hall Voltage V_H (mV)',
      measure(p, noise) {
        const res = P.hallEffect(p.I, p.B, 380, p.t);
        const vh = P.applyNoise(res.VH_mV, 0.012, p.B * 7 + p.I, noise);
        const calc = P.hallCoeffFromReading(vh, p.t, p.I, p.B);
        return {
          point: { x: p.B, y: vh },
          row: [fmt(p.I, 0), fmt(p.B, 0), fmt(vh, 2), fmt(calc.RH_cm3C, 1), calc.carrier_cm3.toExponential(2)],
          readouts: [
            { label: 'Hall Voltage V_H', value: `${fmt(vh, 2)} mV` },
            { label: 'Hall Coefficient R_H', value: `${fmt(calc.RH_cm3C, 1)} cm³/C` },
            { label: 'Carrier Density n', value: `${calc.carrier_cm3.toExponential(2)} cm⁻³` },
          ],
          visual: { I: p.I, B: p.B, vh },
        };
      },
      analyze(pts, p) {
        const reg = P.linearRegression([{ x: 0, y: 0 }, ...pts]);
        // slope = d(VH_mV)/d(B_mT) = dV/dB = RH_m3C * I / t => RH_cm3C = slope * t_mm * 1e-3 / (I_mA * 1e-3) * 1e6
        const val = pts.length >= 1 ? (reg.slope * p.t / p.I) * 1e6 : NaN;
        return { reg, measured: val, errPct: P.percentError(val, 380), summary: Number.isFinite(val) ? `R_H = ${fmt(val, 1)} cm³/C` : 'Record ≥ 2 fields' };
      },
    },

    /* -------- EXP 6: Band Gap of Semiconductor (Four-Probe) -------- */
    {
      no: 6, key: 'exp6', short: 'Semiconductor Band Gap',
      title: 'Energy Band Gap of a Semiconductor by Four-Probe Method',
      aim: 'Measure semiconductor resistivity ρ as temperature T rises in an oven, plot ln(ρ) vs 1000/T, and extract the energy band gap E_g = 2000 k_B · slope.',
      tag: 'Solid State', standardLabel: '0.67 eV (Germanium)', standardVal: 0.67, unit: 'eV',
      controls: [
        { id: 'T', label: 'Oven Temperature T', unit: '°C', min: 30, max: 130, step: 10, def: 60 },
        { id: 'mat', label: 'Semiconductor Wafer', type: 'select', options: [
          { value: '0.67', label: 'Germanium (E_g = 0.67 eV)' },
          { value: '1.12', label: 'Silicon (E_g = 1.12 eV)' },
        ], def: '0.67' },
      ],
      procedure: [
        'Heat the four-probe sample from 30 °C to 120 °C in steps of 15 °C.',
        'Record resistivity ρ (Ω·cm) and ln(ρ) versus 1000/T (K⁻¹).',
        'Observe the negative temperature coefficient of resistivity and verify E_g from the Arrhenius slope.',
      ],
      viva: [
        'Q: Why are four probes used instead of two? A: Outer probes carry constant current while inner high-impedance probes measure voltage without contact-resistance drop.',
      ],
      columns: ['T (°C)', '1000/T (K⁻¹)', 'ρ (Ω·cm)', 'ln(ρ)'],
      xLabel: '1000 / T (K⁻¹)', yLabel: 'ln(ρ)',
      measure(p, noise) {
        const egTrue = Number(p.mat);
        const res = P.bandGapResistivity(p.T, egTrue, 45);
        const rho = P.applyNoise(res.rho, 0.015, p.T * 11, noise);
        const lnRho = Math.log(rho);
        return {
          point: { x: res.invT1000, y: lnRho },
          row: [fmt(p.T, 0), fmt(res.invT1000, 3), fmt(rho, 2), fmt(lnRho, 3)],
          readouts: [
            { label: '1000 / T', value: `${fmt(res.invT1000, 3)} K⁻¹` },
            { label: 'Resistivity ρ', value: `${fmt(rho, 2)} Ω·cm` },
            { label: 'ln(ρ)', value: fmt(lnRho, 3) },
          ],
          visual: { T: p.T, rho, egTrue },
        };
      },
      analyze(pts, p) {
        const std = Number(p.mat);
        const reg = P.linearRegression(pts);
        const val = pts.length >= 2 ? P.bandGapFromSlope(reg.slope) : NaN;
        return { reg, measured: val, errPct: P.percentError(val, std), summary: Number.isFinite(val) ? `E_g = ${fmt(val, 3)} eV` : 'Record ≥ 2 temps' };
      },
    },

    /* -------- EXP 7: Stewart & Gee Tangent Galvanometer -------- */
    {
      no: 7, key: 'exp7', short: 'Stewart & Gee Coil',
      title: 'Magnetic Field along the Axis of a Circular Coil (Stewart & Gee)',
      aim: 'Measure compass deflection θ along the axis of a current-carrying circular coil and verify the Biot–Savart profile B(x) = μ₀ N I a² / (2 (a² + x²)^(3/2)).',
      tag: 'Electromagnetism', standardLabel: 'B(0) = 94.2 μT at I=0.3A', standardVal: 94.25, unit: 'μT',
      controls: [
        { id: 'x', label: 'Axial Distance x', unit: 'cm', min: -20, max: 20, step: 2, def: 0 },
        { id: 'I', label: 'Coil Current I', unit: 'A', min: 0.1, max: 0.6, step: 0.05, def: 0.3 },
        { id: 'a', label: 'Coil Radius a', unit: 'cm', min: 8, max: 14, step: 1, def: 10 },
      ],
      procedure: [
        'Align the coil plane along the magnetic meridian so B_coil ⊥ B_H.',
        'Slide the magnetometer box from x = −16 cm through 0 cm to +16 cm and record deflection θ.',
        'Verify B(x) = B_H tan θ peaks at x = 0 and has inflection points at x = ±a/2.',
      ],
      viva: [
        'Q: Where is the magnetic field most uniform near a pair of coils? A: At the Helmholtz spacing d = a, where d²B/dx² = 0 at the midpoint.',
      ],
      columns: ['x (cm)', 'θ (°)', 'tan θ', 'B_meas (μT)', 'B_th (μT)'],
      xLabel: 'Axial Position x (cm)', yLabel: 'Magnetic Field B (μT)',
      measure(p, noise) {
        const res = P.stewartGee(p.x, p.a, 50, p.I, 36);
        const theta = P.applyNoise(res.thetaDeg, 0.01, (p.x + 30) * 13, noise);
        const tanT = Math.tan((theta * Math.PI) / 180);
        const Bmeas = 36 * tanT;
        return {
          point: { x: p.x, y: Bmeas },
          row: [fmt(p.x, 0), fmt(theta, 1), fmt(tanT, 3), fmt(Bmeas, 1), fmt(res.B_uT, 1)],
          readouts: [
            { label: 'Compass Deflection θ', value: `${fmt(theta, 1)}°` },
            { label: 'tan θ', value: fmt(tanT, 3) },
            { label: 'Axial Field B(x)', value: `${fmt(Bmeas, 1)} μT` },
          ],
          visual: { x: p.x, a: p.a, theta, Bmeas },
        };
      },
      analyze(pts, p) {
        const b0 = P.stewartGee(0, p.a, 50, p.I, 36).B_uT;
        const peak = pts.length ? Math.max(...pts.map((pt) => pt.y)) : NaN;
        return { reg: { slope: 0, intercept: 0, r2: 1, n: pts.length }, measured: peak, errPct: P.percentError(peak, b0), summary: Number.isFinite(peak) ? `B_max = ${fmt(peak, 1)} μT (th: ${fmt(b0, 1)} μT)` : 'Record positions' };
      },
    },

    /* -------- EXP 8: Carey Foster Bridge -------- */
    {
      no: 8, key: 'exp8', short: 'Carey Foster Bridge',
      title: 'Specific Resistance of a Wire using Carey Foster Bridge',
      aim: 'Determine resistance per unit length ρ_w of the bridge wire and measure a low unknown resistance X by observing the null-point shift (l₁ − l₂) when interchanging X and R.',
      tag: 'Electricity', standardLabel: 'X = 2.40 Ω', standardVal: 2.40, unit: 'Ω',
      controls: [
        { id: 'R', label: 'Known Fractional Box R', unit: 'Ω', min: 1.5, max: 3.3, step: 0.2, def: 2.1 },
        { id: 'rhoW', label: 'Bridge Wire ρ_w', unit: 'Ω/cm', min: 0.015, max: 0.04, step: 0.005, def: 0.025 },
      ],
      procedure: [
        'Balance the bridge with R in the left gap and unknown low resistance X in the right gap to read l₁.',
        'Interchange R and X and locate the new galvanometer null point l₂.',
        'Verify X = R + ρ_w (l₁ − l₂) across 3+ values of R and check % error against 2.40 Ω.',
      ],
      viva: [
        'Q: Why does Carey Foster Bridge eliminate end-correction errors? A: Interchanging X and R cancels end resistances α and β identically when subtracting the two balance equations.',
      ],
      columns: ['R (Ω)', 'l₁ (cm)', 'l₂ (cm)', 'l₁−l₂ (cm)', 'X_calc (Ω)'],
      xLabel: 'Standard Box R (Ω)', yLabel: 'Null Shift l₁ − l₂ (cm)',
      measure(p, noise) {
        const res = P.careyFoster(p.R, 2.40, p.rhoW);
        const shift = P.applyNoise(res.shift, 0.012, p.R * 23, noise);
        const l1 = 50 + shift / 2, l2 = 50 - shift / 2;
        const Xc = P.careyFosterUnknown(p.R, l1, l2, p.rhoW);
        return {
          point: { x: p.R, y: shift },
          row: [fmt(p.R, 2), fmt(l1, 2), fmt(l2, 2), fmt(shift, 2), fmt(Xc, 3)],
          readouts: [
            { label: 'Null l₁ / l₂', value: `${fmt(l1, 2)} / ${fmt(l2, 2)} cm` },
            { label: 'Shift (l₁ − l₂)', value: `${fmt(shift, 2)} cm` },
            { label: 'Calculated X', value: `${fmt(Xc, 3)} Ω` },
          ],
          visual: { l1, l2, shift, Xc },
        };
      },
      analyze(pts, p) {
        const reg = P.linearRegression(pts);
        // shift = (X - R)/rhoW => x-intercept (shift=0) equals X = -intercept / slope
        const val = pts.length >= 2 && Math.abs(reg.slope) > 1e-6 ? -reg.intercept / reg.slope : NaN;
        return { reg, measured: val, errPct: P.percentError(val, 2.40), summary: Number.isFinite(val) ? `X = ${fmt(val, 3)} Ω` : 'Record ≥ 2 values of R' };
      },
    },
  ];

  const api = { EXPERIMENTS, byKey: (k) => EXPERIMENTS.find((e) => e.key === k) || EXPERIMENTS[0] };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PHLab = root.PHLab || {};
    root.PHLab.Exp = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
