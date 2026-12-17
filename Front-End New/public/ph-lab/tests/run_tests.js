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

const { PHLab } = loadBrowserScripts(['core/physics.js', 'core/experiments.js']);
const P = PHLab.Physics;
const Exp = PHLab.Exp;

let passed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.error(`  FAIL  ${name}\n       `, err.message); process.exitCode = 1; }
}
const approx = (a, b, tol = 1e-3, msg = '') => assert(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

console.log('PH24102 Engineering Physics Lab — Unit Tests');

test('Least-squares linear regression & percentage error', () => {
  const reg = P.linearRegression([{ x: 1, y: 5 }, { x: 2, y: 8 }, { x: 3, y: 11 }, { x: 4, y: 14 }]);
  approx(reg.slope, 3, 1e-9);
  approx(reg.intercept, 2, 1e-9);
  approx(reg.r2, 1, 1e-9);
  approx(P.percentError(580, 589.3), (9.3 / 589.3) * 100, 1e-4);
});

test("EXP 1: Newton's Rings slope recovers 589.3 nm sodium wavelength", () => {
  const pts = [2, 4, 6, 8, 10].map((n) => ({ x: n, y: P.newtonsRings(n, 100, 589.3).Dn2 }));
  const reg = P.linearRegression(pts);
  approx(P.newtonsRingsLambdaNm(reg.slope, 100), 589.3, 1e-4);
});

test('EXP 2: Plane Diffraction Grating d sin(θ) = n λ', () => {
  const g = P.gratingDiffraction(1, 546.1, 600);
  assert(g.valid);
  approx(P.gratingLambdaNm(1, g.thetaDeg, 600), 546.1, 1e-4);
});

test('EXP 3: Optical Fiber NA = D / sqrt(4L^2 + D^2)', () => {
  const sp = P.fiberSpot(30, 0.22);
  const res = P.fiberNA(30, sp.D_mm);
  approx(res.NA, 0.22, 1e-6);
  approx(res.thetaDeg, (Math.asin(0.22) * 180) / Math.PI, 1e-4);
});

test('EXP 4: He-Ne Laser Diffraction recovers 632.8 nm', () => {
  const d = P.laserDiffraction(2, 100, 50, 632.8);
  assert(d.valid);
  approx(P.laserLambdaNm(2, d.x_cm, 100, 50), 632.8, 1e-4);
});

test('EXP 5: Hall Effect RH & carrier concentration consistency', () => {
  const h = P.hallEffect(5, 250, 380, 0.5);
  const back = P.hallCoeffFromReading(h.VH_mV, 0.5, 5, 250);
  approx(back.RH_cm3C, 380, 1e-5);
  assert(back.carrier_cm3 > 1e15 && back.carrier_cm3 < 1e17);
});

test('EXP 6: Semiconductor Band Gap Arrhenius slope recovers 0.67 eV (Ge)', () => {
  const pts = [30, 50, 70, 90, 110].map((T) => {
    const r = P.bandGapResistivity(T, 0.67, 45);
    return { x: r.invT1000, y: r.lnRho };
  });
  const reg = P.linearRegression(pts);
  approx(P.bandGapFromSlope(reg.slope), 0.67, 1e-4);
});

test('EXP 7: Stewart & Gee coil field peaks at x = 0 and decays symmetrically', () => {
  const c = P.stewartGee(0, 10, 50, 0.3);
  const pos = P.stewartGee(10, 10, 50, 0.3);
  const neg = P.stewartGee(-10, 10, 50, 0.3);
  approx(pos.B_uT, neg.B_uT, 1e-9, 'Symmetric B(x)');
  approx(pos.B_uT / c.B_uT, Math.pow(2, -1.5), 1e-6, 'B(a)/B(0) = 2^(-3/2)');
});

test('EXP 8: Carey Foster Bridge null shift recovers unknown X = 2.40 Ω', () => {
  const cf = P.careyFoster(2.1, 2.4, 0.025);
  approx(P.careyFosterUnknown(2.1, cf.l1, cf.l2, 0.025), 2.4, 1e-6);
});

test('All 8 PH24102 experiments measure & analyze cleanly', () => {
  assert.strictEqual(Exp.EXPERIMENTS.length, 8);
  for (const exp of Exp.EXPERIMENTS) {
    const def = Object.fromEntries(exp.controls.map((c) => [c.id, c.def]));
    const m = exp.measure(def, false);
    assert(m.row.length === exp.columns.length, exp.key);
    assert(exp.viva.length >= 1, exp.key);
  }
});

if (!process.exitCode) console.log(`\nAll ${passed} PH24102 tests passed!`);
