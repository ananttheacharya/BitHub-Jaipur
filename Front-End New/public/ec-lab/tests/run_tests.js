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

const { ECLab } = loadBrowserScripts(['core/models.js', 'core/experiments.js']);
const M = ECLab.Models;
const Exp = ECLab.Exp;

let passed = 0;
function test(name, fn) {
  try { fn(); console.log(`  PASS  ${name}`); passed++; }
  catch (err) { console.error(`  FAIL  ${name}\n       `, err.message); process.exitCode = 1; }
}
const approx = (a, b, tol = 1e-3, msg = '') => assert(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

console.log('EC24102 Basic Electronics Lab — Unit Tests');

test('PN Diode Shockley forward drop (Si ~0.6-0.8V, Ge ~0.25-0.4V) and reverse cutoff', () => {
  const si = M.solveDiodeSeries(3.0, 100, { material: 'Si', mode: 'shockley' });
  assert(si.Vd > 0.55 && si.Vd < 0.85, `Si Vd=${si.Vd}`);
  approx(si.Vd + si.Vr, 3.0, 1e-6, 'KVL');
  const ge = M.solveDiodeSeries(3.0, 100, { material: 'Ge', mode: 'shockley' });
  assert(ge.Vd < si.Vd, 'Ge forward drop < Si forward drop');
  const rev = M.solveDiodeSeries(-3.0, 100, { material: 'Si', mode: 'shockley' });
  assert(Math.abs(rev.Id) < 1e-6, 'Reverse leakage tiny');
});

test('PN Diode PWL model conducts above Von and blocks below', () => {
  const on = M.solveDiodeSeries(5.0, 90, { material: 'Si', mode: 'pwl', Rf: 10 });
  approx(on.Id, 4.3 / 100, 1e-6);
  const off = M.solveDiodeSeries(0.4, 90, { material: 'Si', mode: 'pwl' });
  approx(off.Id, 0, 1e-9);
});

test('Zener regulator holds Vout near Vz under line/load variation & drops out below Vz', () => {
  const r1 = M.solveZenerRegulator(12, 150, 500, 5.1, 5);
  const r2 = M.solveZenerRegulator(16, 150, 500, 5.1, 5);
  assert(r1.regulated && r2.regulated);
  assert(Math.abs(r1.Vout - 5.1) < 0.35);
  assert(Math.abs(r2.Vout - r1.Vout) < 0.2, 'Tight line regulation');
  const low = M.solveZenerRegulator(4, 150, 500, 5.1, 5);
  assert.strictEqual(low.regulated, false);
  approx(low.Iz, 0, 1e-9);
});

test('Half-wave & Full-wave Bridge rectifier Vdc, ripple factor & C-filter smoothing', () => {
  const hw = M.simulateRectifier({ type: 'half', Vpeak: 12, freq: 50, RL: 1000, CuF: 0, diodeDrop: 0 });
  approx(hw.Vdc, 12 / Math.PI, 0.15, 'HW Vdc = Vm/pi');
  approx(hw.rippleFactor, 1.211, 0.05, 'HW ripple ~ 1.21');

  const fw = M.simulateRectifier({ type: 'full', Vpeak: 12, freq: 50, RL: 1000, CuF: 0, diodeDrop: 0 });
  approx(fw.Vdc, (2 * 12) / Math.PI, 0.15, 'FW Vdc = 2Vm/pi');
  approx(fw.rippleFactor, 0.483, 0.04, 'FW ripple ~ 0.483');

  const filt = M.simulateRectifier({ type: 'full', Vpeak: 12, freq: 50, RL: 1000, CuF: 220, diodeDrop: 0.7 });
  assert(filt.rippleFactor < 0.08, `Filtered ripple should be small, got ${filt.rippleFactor}`);
  assert(filt.Vdc > 9.5, `Filtered Vdc should be high, got ${filt.Vdc}`);
});

test('Clipper limits positive peak & Clamper shifts DC while preserving Vpp', () => {
  const clip = M.simulateClipperClamper({ mode: 'pos_clip', Vpeak: 8, Vbias: 3, diodeDrop: 0.7 });
  approx(clip.vMax, 3.7, 0.05);
  const clamp = M.simulateClipperClamper({ mode: 'pos_clamp', Vpeak: 8, diodeDrop: 0.7 });
  approx(clamp.vpp, 16, 0.1, 'Clamper preserves Vpp');
  assert(clamp.vAvg > 6.5, 'Positive clamper shifts average up');
});

test('BJT CE active region Ic ≈ βIb and saturation clipping at VceSat', () => {
  const active = M.solveBJT_CE({ Vbb: 2.0, Rb: 50000, Vcc: 12, Rc: 1000, beta: 100, Va: 1e9 });
  assert.strictEqual(active.region, 'Active');
  approx(active.Ib, (2.0 - 0.7) / 50000, 1e-8);
  approx(active.Ic, 100 * active.Ib, 1e-6);
  approx(active.Vce, 12 - active.Ic * 1000, 1e-4);

  const sat = M.solveBJT_CE({ Vbb: 6.0, Rb: 10000, Vcc: 12, Rc: 1000, beta: 100 });
  assert.strictEqual(sat.region, 'Saturation');
  approx(sat.Vce, 0.2, 1e-6);
  approx(sat.Ic, 11.8 / 1000, 1e-6);
});

test('Op-Amp IC-741 inverting, non-inverting, adder, subtractor & rail saturation', () => {
  const inv = M.solveOpAmp({ config: 'inverting', Vin: 1, R1: 10000, Rf: 47000, freq: 100 });
  approx(inv.AvIdeal, -4.7, 1e-6);
  approx(inv.Vout, -4.7, 0.02);

  const nonInv = M.solveOpAmp({ config: 'non_inverting', Vin: 1, R1: 10000, Rf: 47000, freq: 100 });
  approx(nonInv.AvIdeal, 5.7, 1e-6);

  const add = M.solveOpAmp({ config: 'adder', Vin: 1.5, V2: 2.5, R1: 10000, R2: 10000, Rf: 10000, freq: 0 });
  approx(add.Vout, -4.0, 1e-6);

  const sub = M.solveOpAmp({ config: 'subtractor', Vin: 1.5, V2: 3.5, R1: 10000, Rf: 20000, freq: 0 });
  approx(sub.Vout, 4.0, 1e-6);

  const sat = M.solveOpAmp({ config: 'inverting', Vin: 5, R1: 10000, Rf: 100000, freq: 100 });
  assert.strictEqual(sat.clipped, true);
  approx(sat.Vout, -13.5, 1e-6);
});

test('All 8 EC24102 experiments compute cleanly with default params', () => {
  assert.strictEqual(Exp.EXPERIMENTS.length, 8);
  for (const exp of Exp.EXPERIMENTS) {
    const def = Object.fromEntries(exp.controls.map((c) => [c.id, c.def]));
    const r = exp.compute(def);
    assert(r.readouts.length >= 3, exp.key);
    assert.strictEqual(r.row.length, exp.columns.length, exp.key);
  }
});

if (!process.exitCode) console.log(`\nAll ${passed} EC24102 tests passed!`);
