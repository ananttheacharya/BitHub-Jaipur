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
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of files) {
    const code = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

const { EELab } = loadBrowserScripts(['core/mna.js', 'core/experiments.js']);
const MNA = EELab.MNA;
const Exp = EELab.Exp;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error('       ', err.message);
    process.exitCode = 1;
  }
}

const approx = (a, b, tol = 1e-4, msg = '') => {
  assert(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);
};

console.log('EE24102 Electrical Engineering Lab — Unit Tests');

test('Complex arithmetic basic identities', () => {
  const { C } = MNA;
  const a = C.of(3, 4);
  approx(C.abs(a), 5, 1e-9);
  approx(C.argDeg(a), 53.1301, 1e-3);
  const prod = C.mul(a, C.inv(a));
  approx(prod.re, 1, 1e-9);
  approx(prod.im, 0, 1e-9);
});

test('EXP 1: KVL & KCL exact satisfaction via MNA', () => {
  const e = Exp.byKey('exp1');
  const out = e.compute({ Vs: 12, R1: 100, R2: 200, R3: 300 });
  approx(out.metrics.I1, (12 / 220) * 1000, 1e-4, 'I1');
  approx(out.metrics.kclErr, 0, 1e-8, 'KCL');
  approx(out.metrics.kvlErr, 0, 1e-8, 'KVL');
  assert.strictEqual(out.ok, true);
});

test('EXP 2: Superposition theorem I = I1 + I2', () => {
  const e = Exp.byKey('exp2');
  const out = e.compute({ mode: 'both', V1: 12, V2: 8, R1: 100, R2: 200, R3: 150 });
  approx(out.metrics.I1 + out.metrics.I2, out.metrics.Iboth, 1e-8, 'Superposition');
  assert.strictEqual(out.ok, true);
});

test('EXP 3: Thevenin & Norton equivalent matches original circuit', () => {
  const e = Exp.byKey('exp3');
  const out = e.compute({ Vs: 15, R1: 100, R2: 200, R3: 50, RL: 150 });
  approx(out.metrics.Vth, 10, 1e-6, 'Vth');
  approx(out.metrics.Rth, 50 + 200 / 3, 1e-4, 'Rth');
  approx(out.metrics.IL_orig, out.metrics.IL_th, 1e-6, 'IL_th');
  approx(out.metrics.IL_orig, out.metrics.IL_norton, 1e-6, 'IL_norton');
  assert.strictEqual(out.ok, true);
});

test('EXP 4: Maximum Power Transfer peaks at RL = Rth with 50% efficiency', () => {
  const e = Exp.byKey('exp4');
  const atPeak = e.compute({ Vs: 12, Rs: 100, RL: 100 });
  const below = e.compute({ Vs: 12, Rs: 100, RL: 50 });
  const above = e.compute({ Vs: 12, Rs: 100, RL: 200 });
  approx(atPeak.metrics.PL, 360, 1e-4, 'Pmax = 360 mW');
  approx(atPeak.metrics.eta, 50, 1e-6, 'eta=50%');
  assert(atPeak.metrics.PL > below.metrics.PL && atPeak.metrics.PL > above.metrics.PL);
});

test('EXP 5: Series RLC resonance f0 = 1/(2π√LC) has zero phase & Z = R', () => {
  const e = Exp.byKey('exp5');
  const f0 = 1 / (2 * Math.PI * Math.sqrt(0.1 * 1e-6));
  const out = e.compute({ Vs: 10, f: f0, R: 100, LmH: 100, CuF: 1.0 });
  approx(out.metrics.f0, f0, 1e-4);
  approx(out.metrics.Zmag, 100, 1e-3, '|Z|=R at resonance');
  approx(out.metrics.phi, 0, 1e-3, 'phase=0 at resonance');
  approx(out.metrics.I, 100, 1e-3, 'I = 100mA');
});

test('EXP 6: Parallel RLC power triangle S^2 = P^2 + Q^2 and unity PF at resonance', () => {
  const e = Exp.byKey('exp6');
  const out = e.compute({ Vs: 100, f: 50, R: 100, LmH: 300, CuF: 20 });
  approx(Math.hypot(out.metrics.P, out.metrics.Q), out.metrics.S, 1e-5, 'S=hypot(P,Q)');
  approx(out.metrics.P, 100, 1e-4, 'P = 100W');
  const w = 2 * Math.PI * 50;
  const CuF_res = (1 / (w * w * 0.3)) * 1e6;
  const resOut = e.compute({ Vs: 100, f: 50, R: 100, LmH: 300, CuF: CuF_res });
  approx(resOut.metrics.pf, 1, 1e-4, 'Unity PF');
  approx(resOut.metrics.Q, 0, 1e-3, 'Q=0');
});

test('EXP 7: Two-Wattmeter 3-phase power & W2=0 at phi=60 deg', () => {
  const e = Exp.byKey('exp7');
  const out60 = e.compute({ VL: 400, Zph: 50, phiDeg: 60, conn: 'star' });
  approx(out60.metrics.W2, 0, 1e-6, 'W2=0 at 60 deg');
  approx(out60.metrics.pfCalc, 0.5, 1e-6, 'cos 60 = 0.5');
  const out75 = e.compute({ VL: 400, Zph: 50, phiDeg: 75, conn: 'star' });
  assert(out75.metrics.W2 < 0, 'W2 must be negative for phi > 60 deg');
  approx(out75.metrics.pfCalc, Math.cos(75 * Math.PI / 180), 1e-6);
});

test('EXP 8: Transformer OC & SC test parameters and efficiency', () => {
  const e = Exp.byKey('exp8');
  const out = e.compute({ test: 'oc', kVA: 2, V1: 230, loadFrac: 1.0, pf: 0.8 });
  assert(out.metrics.W0 > 10 && out.metrics.Wsc > 10);
  assert(out.metrics.eta > 85 && out.metrics.eta < 100);
  assert(out.metrics.reg > 0 && out.metrics.reg < 15);
});

test('EXP 9: Fluorescent lamp choke PF improves with shunt capacitor', () => {
  const e = Exp.byKey('exp9');
  const uncomp = e.compute({ Vs: 230, Rtube: 280, Rchoke: 40, Lchoke: 1.2, Ccomp: 0 });
  const comp = e.compute({ Vs: 230, Rtube: 280, Rchoke: 40, Lchoke: 1.2, Ccomp: 4.5 });
  assert(uncomp.metrics.pf < 0.75, 'Uncompensated PF should be low');
  assert(comp.metrics.pf > uncomp.metrics.pf, 'Capacitor should improve PF');
  assert(comp.metrics.Imains < uncomp.metrics.Imains, 'Mains current should decrease');
});

test('EXP 10: DC Shunt Motor armature vs field speed control', () => {
  const e = Exp.byKey('exp10');
  const base = e.compute({ V: 220, Rext: 0, RfExt: 0, Ia: 5 });
  const arm = e.compute({ V: 220, Rext: 10, RfExt: 0, Ia: 5 });
  const fld = e.compute({ V: 220, Rext: 0, RfExt: 110, Ia: 5 });
  assert(arm.metrics.N < base.metrics.N, 'Armature resistance decreases speed');
  assert(fld.metrics.N > base.metrics.N, 'Field weakening increases speed');
  approx(fld.metrics.N / base.metrics.N, 1.5, 1e-3, 'Field weakening ratio');
});

test('All 10 experiments exist and compute cleanly', () => {
  assert.strictEqual(Exp.EXPERIMENTS.length, 10);
  for (const exp of Exp.EXPERIMENTS) {
    const defParams = Object.fromEntries(exp.controls.map((c) => [c.id, c.def]));
    const r = exp.compute(defParams);
    assert(Array.isArray(r.readouts) && r.readouts.length >= 3, `${exp.key} readouts`);
    assert(Array.isArray(r.row) && r.row.length === exp.columns.length, `${exp.key} row length`);
  }
});

if (!process.exitCode) {
  console.log(`\nAll ${passed} EE24102 tests passed!`);
}
