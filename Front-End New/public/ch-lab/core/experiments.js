/* ============================================================
 * experiments.js — All 7 BIT Jaipur CH24102 Engineering
 * Chemistry Lab virtual titration & colorimetry experiments.
 * ============================================================ */
(function (root) {
  'use strict';

  const Ch = (typeof module !== 'undefined' && module.exports)
    ? require('./chemistry.js')
    : root.CHLab.Chem;

  const fmt = (v, d = 2) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—');

  const EXPERIMENTS = [
    /* -------- EXP 1: Acid-Base Titration -------- */
    {
      no: 1, key: 'exp1', short: 'Acid-Base Titration',
      title: 'Standardization of NaOH against HCl / Oxalic Acid (Acid-Base Titration)',
      aim: 'Determine the unknown molarity of an acid sample by titrating with standard 0.10 M NaOH using phenolphthalein or methyl orange indicator until a concordant endpoint is reached.',
      tag: 'Volumetric', mode: 'titration',
      buretteLabel: '0.10 M NaOH', flaskLabel: '25.0 mL Acid Sample',
      controls: [
        { id: 'acidType', label: 'Analyte Acid', type: 'select', options: [
          { value: 'hcl', label: 'Strong Acid: HCl (Unknown ~0.088 M)' },
          { value: 'oxalic', label: 'Weak Acid: Oxalic/CH₃COOH (~0.084 M)' },
        ], def: 'hcl' },
        { id: 'indicator', label: 'Indicator', type: 'select', options: [
          { value: 'phenolphthalein', label: 'Phenolphthalein (pH 8.2–10.0)' },
          { value: 'methyl_orange', label: 'Methyl Orange (pH 3.1–4.4)' },
        ], def: 'phenolphthalein' },
      ],
      procedure: [
        'Start the Magnetic Stirrer / Bench ON and add NaOH from the burette using Fast, Slow, or Dropwise (+0.05 mL) controls.',
        'Watch the conical flask color closely near 20–23 mL; switch to Dropwise as pH climbs steeply.',
        'Stop immediately at faint permanent pink (phenolphthalein) or orange (methyl orange) and click "Record Trial".',
        'Refill burette and repeat to obtain two concordant readings within ±0.10 mL to calculate acid normality N₁ = N₂V₂/V₁.',
      ],
      viva: [
        'Q: Why is phenolphthalein preferred for weak acid vs strong base? A: Its transition range (8.2–10.0) matches the alkaline equivalence point (pH ~8.7) of weak-acid salt hydrolysis.',
        'Q: What is a concordant reading? A: Two or more successive titration volumes agreeing within ±0.1 mL (or exact match).',
      ],
      columns: ['Trial #', 'Initial (mL)', 'Final (mL)', 'Vol Used (mL)', 'pH', 'Calc M_acid'],
      evaluate(p, V) {
        const Va = 25, Cb = 0.10;
        const Ca = p.acidType === 'hcl' ? 0.088 : 0.084;
        const Veq = (Ca * Va) / Cb; // 22.0 mL or 21.0 mL
        const pH = p.acidType === 'hcl'
          ? Ch.strongAcidStrongBasePH(V, Va, Ca, Cb)
          : Ch.weakAcidStrongBasePH(V, Va, Ca, Cb, 4.76);
        const col = Ch.indicatorColor(p.indicator, pH);
        const calcM = (Cb * V) / Va;
        const curve = [];
        for (let v = 0; v <= 35; v += 0.5) {
          const phv = p.acidType === 'hcl' ? Ch.strongAcidStrongBasePH(v, Va, Ca, Cb) : Ch.weakAcidStrongBasePH(v, Va, Ca, Cb, 4.76);
          curve.push({ x: v, y: phv });
        }
        return {
          Veq, meterLabel: 'pH', meterVal: fmt(pH, 2), color: col,
          atEndpoint: Math.abs(V - Veq) <= 0.15,
          readouts: [
            { label: 'Burette Volume V', value: `${fmt(V, 2)} mL` },
            { label: 'Flask pH', value: fmt(pH, 2) },
            { label: 'Indicator State', value: col.name, state: Math.abs(V - Veq) <= 0.15 ? 'good' : '' },
            { label: 'Computed Molarity', value: `${fmt(calcM, 4)} M` },
          ],
          makeRow: (idx) => [String(idx), '0.00', fmt(V, 2), fmt(V, 2), fmt(pH, 2), `${fmt(calcM, 4)} M`],
          curve: { title: 'Acid-Base Titration Curve (pH vs V_NaOH)', xLabel: 'Volume NaOH (mL)', yLabel: 'pH', series: [{ name: 'pH', color: '#c65575', pts: curve }], marker: { x: V, y: pH } },
        };
      },
    },

    /* -------- EXP 2: Total Hardness of Water by EDTA -------- */
    {
      no: 2, key: 'exp2', short: 'EDTA Water Hardness',
      title: 'Determination of Total Hardness of Water by Complexometric EDTA Titration',
      aim: 'Estimate Ca²⁺ and Mg²⁺ total hardness (ppm CaCO₃) of a 50 mL water sample buffered at pH 10 using 0.01 M Na₂-EDTA and Eriochrome Black-T (EBT) indicator.',
      tag: 'Water Analysis', mode: 'titration',
      buretteLabel: '0.01 M Na₂-EDTA', flaskLabel: '50 mL Water + pH 10 Buffer + EBT',
      controls: [
        { id: 'sample', label: 'Water Sample', type: 'select', options: [
          { value: 'tap', label: 'Campus Tap Water (~260 ppm CaCO₃)' },
          { value: 'bore', label: 'Hard Borewell Water (~420 ppm CaCO₃)' },
        ], def: 'tap' },
      ],
      procedure: [
        'Pipette 50 mL water sample into the conical flask with 2 mL NH₄Cl–NH₄OH buffer (pH 10) and 3 drops EBT indicator (wine-red).',
        'Titrate with 0.01 M EDTA until the wine-red Ca/Mg–EBT complex turns sharply to steel-blue free EBT.',
        'Record two concordant readings and compute Total Hardness (ppm CaCO₃) = (V_EDTA × M_EDTA × 100 × 1000) / V_sample.',
      ],
      viva: [
        'Q: Why is pH 10 buffer essential in EDTA titration? A: At pH 10, EBT exists as HIn²⁻ (steel-blue) while forming a less stable wine-red M-EBT complex that EDTA displaces quantitatively.',
        'Q: Why is hardness expressed in ppm of CaCO₃? A: Because CaCO₃ has molecular weight 100 (equivalent weight 50), simplifying conversion across all hardness-causing salts.',
      ],
      columns: ['Trial #', 'V_EDTA (mL)', 'Flask Color', 'Hardness (ppm CaCO₃)'],
      evaluate(p, V) {
        const targetPPM = p.sample === 'tap' ? 260 : 420;
        const Veq = (targetPPM * 50) / (0.01 * 100 * 1000); // 13.0 mL or 21.0 mL
        const frac = V / Veq;
        const col = Ch.indicatorColor('ebt', frac);
        const ppm = Ch.edtaHardnessPPM(V, 0.01, 50);
        // pM curve (-log[Ca2+]) rises sharply at Veq
        const curve = [];
        for (let v = 0; v <= 30; v += 0.5) {
          const pM = 3.2 + 5.6 / (1 + Math.exp(-(v - Veq) * 1.9));
          curve.push({ x: v, y: pM });
        }
        const pMNow = 3.2 + 5.6 / (1 + Math.exp(-(V - Veq) * 1.9));
        return {
          Veq, meterLabel: 'pM (−log[M²⁺])', meterVal: fmt(pMNow, 2), color: col,
          atEndpoint: Math.abs(V - Veq) <= 0.15,
          readouts: [
            { label: 'EDTA Volume V', value: `${fmt(V, 2)} mL` },
            { label: 'Flask Indicator', value: col.name, state: Math.abs(V - Veq) <= 0.15 ? 'good' : '' },
            { label: 'Hardness (CaCO₃)', value: `${fmt(ppm, 1)} ppm` },
          ],
          makeRow: (idx) => [String(idx), fmt(V, 2), col.name, fmt(ppm, 1)],
          curve: { title: 'Complexometric pM vs V_EDTA Curve', xLabel: 'Volume EDTA (mL)', yLabel: 'pM (−log[Ca²⁺])', series: [{ name: 'pM', color: '#2563eb', pts: curve }], marker: { x: V, y: pMNow } },
        };
      },
    },

    /* -------- EXP 3: Alkalinity of Water (Double Indicator) -------- */
    {
      no: 3, key: 'exp3', short: 'Water Alkalinity (P & M)',
      title: 'Determination of Alkalinity of Water by Double Indicator Method (P & M)',
      aim: 'Titrate a 50 mL alkaline water sample against 0.02 N H₂SO₄ using phenolphthalein (endpoint P) followed by methyl orange (endpoint M) to quantify OH⁻, CO₃²⁻, and HCO₃⁻.',
      tag: 'Water Analysis', mode: 'titration',
      buretteLabel: '0.02 N H₂SO₄', flaskLabel: '50 mL Water + Indicators',
      controls: [
        { id: 'waterType', label: 'Alkaline Sample Type', type: 'select', options: [
          { value: 'co3_hco3', label: 'Carbonate + Bicarbonate (P = 7.0 mL, M = 19.0 mL)' },
          { value: 'oh_co3', label: 'Hydroxide + Carbonate (P = 14.0 mL, M = 20.0 mL)' },
        ], def: 'co3_hco3' },
        { id: 'stage', label: 'Active Indicator Stage', type: 'select', options: [
          { value: 'phenolphthalein', label: 'Stage 1: Phenolphthalein (find P)' },
          { value: 'methyl_orange', label: 'Stage 2: Methyl Orange (find M)' },
        ], def: 'phenolphthalein' },
      ],
      procedure: [
        'Select Stage 1 (Phenolphthalein) and add 0.02 N H₂SO₄ until pink turns colorless (pH ≈ 8.3) — this volume is P.',
        'Switch to Stage 2 (Methyl Orange) and continue titrating until yellow turns orange-red (pH ≈ 4.3) — total volume is M.',
        'Compare P vs M/2 to identify the exact alkaline species (OH⁻, CO₃²⁻, HCO₃⁻) in ppm CaCO₃.',
      ],
      viva: [
        'Q: Why cannot OH⁻ and HCO₃⁻ coexist in appreciable amounts? A: They react immediately: OH⁻ + HCO₃⁻ → CO₃²⁻ + H₂O.',
        'Q: What does P < M/2 indicate? A: Presence of CO₃²⁻ (= 2P) and HCO₃⁻ (= M − 2P).',
      ],
      columns: ['Trial #', 'Stage', 'V (mL)', 'pH', 'Alk (ppm CaCO₃)'],
      evaluate(p, V) {
        const P_true = p.waterType === 'co3_hco3' ? 7.0 : 14.0;
        const M_true = p.waterType === 'co3_hco3' ? 19.0 : 20.0;
        const Veq = p.stage === 'phenolphthalein' ? P_true : M_true;
        // Two-step titration pH curve (pH ~11.2 -> drop at P -> buffer ~6.4 -> drop at M -> ~2.6)
        const phFn = (v) => {
          const drop1 = 3.4 / (1 + Math.exp((v - P_true) * 1.4));
          const drop2 = 4.6 / (1 + Math.exp((v - M_true) * 1.4));
          return 2.8 + drop1 + drop2;
        };
        const pH = phFn(V);
        const col = Ch.indicatorColor(p.stage, pH);
        const alk = Ch.waterAlkalinity(P_true, M_true, 0.02, 50);
        const curPPM = (V * 0.02 * 50 * 1000) / 50;
        const curve = [];
        for (let v = 0; v <= 28; v += 0.5) curve.push({ x: v, y: phFn(v) });
        return {
          Veq, meterLabel: 'pH', meterVal: fmt(pH, 2), color: col,
          atEndpoint: Math.abs(V - Veq) <= 0.15,
          readouts: [
            { label: 'Volume Acid V', value: `${fmt(V, 2)} mL` },
            { label: 'Sample pH', value: fmt(pH, 2) },
            { label: 'Indicator', value: col.name, state: Math.abs(V - Veq) <= 0.15 ? 'good' : '' },
            { label: 'Species (P vs M/2)', value: alk.ions },
            { label: 'Current Alk', value: `${fmt(curPPM, 1)} ppm` },
          ],
          makeRow: (idx) => [String(idx), p.stage === 'phenolphthalein' ? 'P' : 'M', fmt(V, 2), fmt(pH, 2), fmt(curPPM, 1)],
          curve: { title: 'Double-Indicator Alkalinity Curve (pH vs V_acid)', xLabel: 'Volume H₂SO₄ (mL)', yLabel: 'pH', series: [{ name: 'pH', color: '#c65575', pts: curve }], marker: { x: V, y: pH } },
        };
      },
    },

    /* -------- EXP 4: Dissolved Oxygen by Winkler's Method -------- */
    {
      no: 4, key: 'exp4', short: "Winkler's Dissolved O₂",
      title: "Determination of Dissolved Oxygen (DO) in Water by Winkler's Method",
      aim: 'Fix dissolved O₂ using MnSO₄ and alkaline KI, liberate equivalent I₂ on acidification, and titrate against 0.025 N Na₂S₂O₃ using starch indicator to compute DO (mg/L).',
      tag: 'Environmental', mode: 'titration',
      buretteLabel: '0.025 N Na₂S₂O₃', flaskLabel: '100 mL Fixed Sample + Starch',
      controls: [
        { id: 'source', label: 'Water Source', type: 'select', options: [
          { value: 'fresh', label: 'Aerated Fresh Water (DO ≈ 8.2 mg/L)' },
          { value: 'pond', label: 'Stagnant Pond Water (DO ≈ 4.6 mg/L)' },
        ], def: 'fresh' },
      ],
      procedure: [
        'Fix the 100 mL BOD bottle sample with MnSO₄ and alkaline KI, then acidify with conc. H₂SO₄ to liberate yellow I₂.',
        'Titrate with 0.025 N sodium thiosulphate (Na₂S₂O₃) using starch indicator (deep blue-black).',
        'Stop at the exact drop where blue-black turns colorless and calculate DO (mg/L) = (V × 0.025 × 8 × 1000) / 100 = 2 × V.',
      ],
      viva: [
        'Q: Why is starch added near the endpoint rather than at the start? A: High iodine concentration forms an insoluble starch–iodine complex that releases I₂ sluggishly, causing a diffused endpoint.',
        'Q: What is the healthy DO range for potable/aquatic water? A: Typically 6–9 mg/L at room temperature.',
      ],
      columns: ['Trial #', 'V_thio (mL)', 'Flask State', 'DO (mg/L)'],
      evaluate(p, V) {
        const targetDO = p.source === 'fresh' ? 8.2 : 4.6;
        const Veq = (targetDO * 100) / (0.025 * 8 * 1000); // 4.1 mL or 2.3 mL
        const col = Ch.indicatorColor('starch', V / Veq);
        const doVal = Ch.winklerDO(V, 0.025, 100);
        const curve = [];
        for (let v = 0; v <= 8; v += 0.2) {
          const eMv = 620 - 340 / (1 + Math.exp(-(v - Veq) * 4.5));
          curve.push({ x: v, y: eMv });
        }
        const eNow = 620 - 340 / (1 + Math.exp(-(V - Veq) * 4.5));
        return {
          Veq, meterLabel: 'Redox E (mV)', meterVal: fmt(eNow, 0), color: col,
          atEndpoint: Math.abs(V - Veq) <= 0.1,
          readouts: [
            { label: 'Na₂S₂O₃ Volume V', value: `${fmt(V, 2)} mL` },
            { label: 'Starch Indicator', value: col.name, state: Math.abs(V - Veq) <= 0.1 ? 'good' : '' },
            { label: 'Dissolved Oxygen', value: `${fmt(doVal, 2)} mg/L` },
          ],
          makeRow: (idx) => [String(idx), fmt(V, 2), col.name, fmt(doVal, 2)],
          curve: { title: 'Redox Potential vs V_Na₂S₂O₃', xLabel: 'Volume Na₂S₂O₃ (mL)', yLabel: 'Potential E (mV)', series: [{ name: 'E (mV)', color: '#6366f1', pts: curve }], marker: { x: V, y: eNow } },
        };
      },
    },

    /* -------- EXP 5: pH-metric Titration -------- */
    {
      no: 5, key: 'exp5', short: 'pH-metric Titration',
      title: 'pH-metric Titration of Strong Acid vs Strong Base (ΔpH/ΔV Derivative)',
      aim: 'Plot pH and first-derivative ΔpH/ΔV against volume of 0.10 M NaOH added to 25 mL HCl to pinpoint the equivalence point without visual indicators.',
      tag: 'Instrumental', mode: 'titration',
      buretteLabel: '0.10 M NaOH', flaskLabel: '25 mL HCl + Glass pH Electrode',
      controls: [
        { id: 'cAcid', label: 'Unknown HCl Strength', type: 'select', options: [
          { value: '0.092', label: 'Sample A (0.092 M · V_eq = 23.0 mL)' },
          { value: '0.076', label: 'Sample B (0.076 M · V_eq = 19.0 mL)' },
        ], def: '0.092' },
      ],
      procedure: [
        'Immerse the calibrated glass pH electrode in 25 mL HCl and turn on the magnetic stirrer.',
        'Add NaOH in 1 mL steps initially, then 0.2 mL steps near the steep pH jump (pH 3 → 11).',
        'Observe the sharp peak in the ΔpH/ΔV derivative curve — its maximum directly gives V_eq!',
      ],
      viva: [
        'Q: Advantage of pH-metric titration over visual indicators? A: Works accurately even for turbid, colored, or very dilute solutions and eliminates visual color-judgment subjectivity.',
      ],
      columns: ['Trial #', 'V_NaOH (mL)', 'pH', 'Calc M_HCl'],
      evaluate(p, V) {
        const Ca = Number(p.cAcid), Va = 25, Cb = 0.10;
        const Veq = (Ca * Va) / Cb;
        const pH = Ch.strongAcidStrongBasePH(V, Va, Ca, Cb);
        const phPts = [];
        for (let v = 0; v <= 34; v += 0.5) phPts.push({ x: v, y: Ch.strongAcidStrongBasePH(v, Va, Ca, Cb) });
        const dPts = Ch.derivativeCurve(phPts).map((pt) => ({ x: pt.x, y: Math.min(14, pt.y) }));
        const calcM = (Cb * V) / Va;
        return {
          Veq, meterLabel: 'pH Meter', meterVal: fmt(pH, 2), color: Ch.indicatorColor('clear', pH),
          atEndpoint: Math.abs(V - Veq) <= 0.15,
          readouts: [
            { label: 'Volume NaOH V', value: `${fmt(V, 2)} mL` },
            { label: 'Glass Electrode pH', value: fmt(pH, 2), state: Math.abs(V - Veq) <= 0.15 ? 'good' : '' },
            { label: 'Equivalence Peak V_eq', value: `${fmt(Veq, 2)} mL` },
            { label: 'Calculated M_HCl', value: `${fmt(calcM, 4)} M` },
          ],
          makeRow: (idx) => [String(idx), fmt(V, 2), fmt(pH, 2), `${fmt(calcM, 4)} M`],
          curve: {
            title: 'pH & ΔpH/ΔV Derivative Curve vs V_NaOH',
            xLabel: 'Volume NaOH (mL)', yLabel: 'pH / ΔpH/ΔV',
            series: [
              { name: 'pH', color: '#c65575', pts: phPts },
              { name: 'ΔpH/ΔV (scaled)', color: '#2f6fdb', pts: dPts },
            ],
            marker: { x: V, y: pH },
          },
        };
      },
    },

    /* -------- EXP 6: Conductometric Titration -------- */
    {
      no: 6, key: 'exp6', short: 'Conductometric Titration',
      title: 'Conductometric Titration of Strong Acid (HCl) with Strong Base (NaOH)',
      aim: 'Measure specific conductance κ (mS/cm) while adding NaOH to HCl and determine the equivalence point from the sharp V-curve intersection.',
      tag: 'Instrumental', mode: 'titration',
      buretteLabel: '0.10 M NaOH', flaskLabel: '25 mL HCl + Conductivity Cell',
      controls: [
        { id: 'cAcid', label: 'HCl Sample', type: 'select', options: [
          { value: '0.080', label: 'Sample 1 (0.080 M · V_eq = 20.0 mL)' },
          { value: '0.104', label: 'Sample 2 (0.104 M · V_eq = 26.0 mL)' },
        ], def: '0.080' },
      ],
      procedure: [
        'Dip the conductivity cell (cell constant K = 1.0 cm⁻¹) into 25 mL HCl.',
        'Add NaOH gradually and observe conductance falling as fast H⁺ ions (λ°=350) are replaced by slower Na⁺ ions (λ°=50).',
        'Past equivalence, conductance rises steeply due to excess fast OH⁻ ions (λ°=198), forming a sharp V-minimum at V_eq.',
      ],
      viva: [
        'Q: Why does conductance first decrease and then increase? A: Before equivalence, highly mobile H⁺ ions are neutralized into water; after equivalence, excess highly mobile OH⁻ ions accumulate.',
      ],
      columns: ['Trial #', 'V_NaOH (mL)', 'κ (mS/cm)', 'Calc M_HCl'],
      evaluate(p, V) {
        const Ca = Number(p.cAcid), Va = 25, Cb = 0.10;
        const Veq = (Ca * Va) / Cb;
        const k = Ch.conductanceStrongAcidBase(V, Va, Ca, Cb);
        const pts = [];
        for (let v = 0; v <= 36; v += 0.5) pts.push({ x: v, y: Ch.conductanceStrongAcidBase(v, Va, Ca, Cb) });
        return {
          Veq, meterLabel: 'κ (mS/cm)', meterVal: fmt(k, 2), color: Ch.indicatorColor('clear', 0),
          atEndpoint: Math.abs(V - Veq) <= 0.15,
          readouts: [
            { label: 'Volume NaOH V', value: `${fmt(V, 2)} mL` },
            { label: 'Conductance κ', value: `${fmt(k, 2)} mS/cm`, state: Math.abs(V - Veq) <= 0.15 ? 'good' : '' },
            { label: 'V-Minimum V_eq', value: `${fmt(Veq, 2)} mL` },
          ],
          makeRow: (idx) => [String(idx), fmt(V, 2), fmt(k, 2), `${fmt((Cb * V) / Va, 4)} M`],
          curve: { title: 'Conductometric V-Curve (κ vs V_NaOH)', xLabel: 'Volume NaOH (mL)', yLabel: 'Conductance κ (mS/cm)', series: [{ name: 'κ (mS/cm)', color: '#2f8a4a', pts }], marker: { x: V, y: k } },
        };
      },
    },

    /* -------- EXP 7: Colorimetry (Beer-Lambert Law) -------- */
    {
      no: 7, key: 'exp7', short: 'Colorimetry (Beer-Lambert)',
      title: 'Verification of Beer–Lambert Law and Estimation of Unknown Fe³⁺ Concentration',
      aim: 'Measure absorbance A at λ_max = 480 nm for standard Fe³⁺–SCN⁻ solutions (0.2–2.0 mM), verify linearity A = ε c l, and determine an unknown Fe³⁺ sample concentration.',
      tag: 'Spectrophotometry', mode: 'colorimetry',
      buretteLabel: 'Cuvette (l = 1.0 cm)', flaskLabel: 'Fe³⁺–SCN⁻ Complex (480 nm)',
      controls: [
        { id: 'conc', label: 'Standard Fe³⁺ Concentration c', unit: 'mM', min: 0.2, max: 2.4, step: 0.2, def: 1.0 },
        { id: 'eps', label: 'Molar Absorptivity ε (480 nm)', unit: 'mM⁻¹cm⁻¹', min: 0.30, max: 0.60, step: 0.02, def: 0.42 },
      ],
      procedure: [
        'Zero the colorimeter with a blank cuvette at λ_max = 480 nm (blue-green filter).',
        'Step through standard concentrations c = 0.4, 0.8, 1.2, 1.6, 2.0 mM and record Absorbance A and % Transmittance.',
        'Use the linear calibration line A = ε c l to read the unknown sample concentration (A_unk = 0.567 ⇒ c_unk = 1.35 mM at ε=0.42).',
      ],
      viva: [
        'Q: State Beer–Lambert Law. A: Absorbance A = log₁₀(I₀/I) = ε · c · l, directly proportional to concentration c and optical path length l.',
        'Q: Why choose λ_max for colorimetric measurements? A: Sensitivity (dA/dc) is highest and slight wavelength shifts cause minimal absorbance error.',
      ],
      columns: ['Reading #', 'Conc c (mM)', 'Absorbance A', 'Transmittance %T', 'A/c (ε·l)'],
      evaluate(p) {
        const bl = Ch.beerLambert(p.conc, p.eps, 1.0);
        const col = Ch.indicatorColor('fe3_thiocyanate', bl.absorbance);
        const unkA = 0.567;
        const unkC = Ch.unknownConcFromAbsorbance(unkA, p.eps, 1.0);
        const pts = [];
        for (let c = 0; c <= 2.4; c += 0.2) pts.push({ x: c, y: Ch.beerLambert(c, p.eps, 1.0).absorbance });
        return {
          Veq: 0, meterLabel: 'Absorbance A', meterVal: fmt(bl.absorbance, 3), color: col,
          atEndpoint: false,
          readouts: [
            { label: 'Absorbance A (480 nm)', value: fmt(bl.absorbance, 3), state: 'good' },
            { label: 'Transmittance %T', value: `${fmt(bl.transmittancePct, 1)} %` },
            { label: 'Unknown (A=0.567)', value: `${fmt(unkC, 3)} mM` },
          ],
          makeRow: (idx) => [String(idx), fmt(p.conc, 2), fmt(bl.absorbance, 3), `${fmt(bl.transmittancePct, 1)}%`, fmt(bl.absorbance / p.conc, 3)],
          curve: { title: 'Beer–Lambert Calibration Curve (A vs Concentration)', xLabel: 'Concentration c (mM)', yLabel: 'Absorbance A', series: [{ name: 'A = εcl', color: '#dc2626', pts }], marker: { x: p.conc, y: bl.absorbance } },
        };
      },
    },
  ];

  const api = { EXPERIMENTS, byKey: (k) => EXPERIMENTS.find((e) => e.key === k) || EXPERIMENTS[0] };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.CHLab = root.CHLab || {};
    root.CHLab.Exp = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
