#!/usr/bin/env node
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadBrowserScripts(files) {
  const ctx = { console, Math, Number, Array, Object, Map, Set, String, Boolean, Error, isFinite, NaN, Infinity };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of files) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

const { CHLab } = loadBrowserScripts(['core/chemistry.js', 'core/experiments.js']);
const Ch = CHLab.Chem;
const Exp = CHLab.Exp;

let passed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.error(`  FAIL  ${name}\n       `, err.message); process.exitCode = 1; }
}
const approx = (a, b, tol = 1e-3, msg = '') => assert(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

console.log('CH24102 Engineering Chemistry Lab — Unit Tests');

test('Strong acid vs strong base pH = 7.00 at exact equivalence point', () => {
  approx(Ch.strongAcidStrongBasePH(0, 25, 0.1, 0.1), 1.0, 1e-4, 'Initial pH=1');
  approx(Ch.strongAcidStrongBasePH(25, 25, 0.1, 0.1), 7.0, 1e-6, 'Equivalence pH=7');
  assert(Ch.strongAcidStrongBasePH(30, 25, 0.1, 0.1) > 11.5, 'Excess base alkaline');
});

test('Weak acid vs strong base Henderson-Hasselbalch half-equivalence pH = pKa & alkaline equivalence', () => {
  approx(Ch.weakAcidStrongBasePH(12.5, 25, 0.1, 0.1, 4.76), 4.76, 1e-4, 'Half-eq pH = pKa');
  const eqPH = Ch.weakAcidStrongBasePH(25, 25, 0.1, 0.1, 4.76);
  assert(eqPH > 8.2 && eqPH < 9.2, `Weak acid eq pH should be ~8.7, got ${eqPH}`);
});

test('pH derivative ΔpH/ΔV peaks at equivalence volume', () => {
  const pts = [];
  for (let v = 0; v <= 35; v += 0.5) pts.push({ x: v, y: Ch.strongAcidStrongBasePH(v, 25, 0.092, 0.1) });
  const deriv = Ch.derivativeCurve(pts);
  const peak = deriv.reduce((best, cur) => (cur.y > best.y ? cur : best), deriv[0]);
  approx(peak.x, 23.0, 0.5, 'Derivative peak at Veq=23 mL');
});

test('EDTA Complexometric Total Hardness ppm CaCO3', () => {
  approx(Ch.edtaHardnessPPM(13.0, 0.01, 50), 260, 1e-4);
  approx(Ch.edtaHardnessPPM(21.0, 0.01, 50), 420, 1e-4);
});

test('Water Alkalinity double-indicator P & M species classification', () => {
  const c1 = Ch.waterAlkalinity(7.0, 19.0, 0.02, 50); // P < M/2 -> CO3 + HCO3
  assert.strictEqual(c1.OH_ppm, 0);
  approx(c1.CO3_ppm + c1.HCO3_ppm, c1.M_ppm, 1e-4);

  const c2 = Ch.waterAlkalinity(14.0, 20.0, 0.02, 50); // P > M/2 -> OH + CO3
  assert.strictEqual(c2.HCO3_ppm, 0);
  approx(c2.OH_ppm + c2.CO3_ppm, c2.M_ppm, 1e-4);
});

test("Winkler's Dissolved Oxygen formula (mg/L)", () => {
  approx(Ch.winklerDO(4.1, 0.025, 100), 8.2, 1e-4);
});

test('Conductometric titration reaches minimum conductance at equivalence point', () => {
  const kBefore = Ch.conductanceStrongAcidBase(10, 25, 0.08, 0.1);
  const kEq = Ch.conductanceStrongAcidBase(20, 25, 0.08, 0.1);
  const kAfter = Ch.conductanceStrongAcidBase(30, 25, 0.08, 0.1);
  assert(kEq < kBefore && kEq < kAfter, 'Conductance V-minimum at Veq=20 mL');
});

test('Colorimetry Beer-Lambert Law A = ε·c·l and transmittance %T', () => {
  const r = Ch.beerLambert(1.0, 0.42, 1.0);
  approx(r.absorbance, 0.42, 1e-6);
  approx(r.transmittancePct, 100 * Math.pow(10, -0.42), 1e-4);
  approx(Ch.unknownConcFromAbsorbance(0.567, 0.42, 1.0), 1.35, 1e-4);
});

test('Concordance checker detects matching trials within ±0.1 mL', () => {
  const ok = Ch.checkConcordance([21.4, 22.0, 22.05], 0.1);
  assert.strictEqual(ok.concordant, true);
  approx(ok.value, 22.025, 1e-4);
  const no = Ch.checkConcordance([21.0, 21.6, 22.2], 0.1);
  assert.strictEqual(no.concordant, false);
});

test('All 7 CH24102 experiments evaluate cleanly', () => {
  assert.strictEqual(Exp.EXPERIMENTS.length, 7);
  for (const exp of Exp.EXPERIMENTS) {
    const def = Object.fromEntries(exp.controls.map((c) => [c.id, c.def]));
    const ev = exp.evaluate(def, 10.0);
    assert(ev.readouts.length >= 3, exp.key);
    assert(ev.makeRow(1).length === exp.columns.length, exp.key);
  }
});

if (!process.exitCode) console.log(`\nAll ${passed} CH24102 tests passed!`);
