#!/usr/bin/env node
/* ============================================================
 * dsa-tools/test-a2z.js — Headless verification for M10 (A2Z):
 *  - Steps 1–8 are live with explanations, visualizers, valid links
 *  - Steps 9–17 are marked coming soon
 *  - Every visualizer & variant ends in a mathematically verified
 *    final state across >= 10 random inputs
 *  - Timeline engine & reduced-motion stepped table behave properly
 * usage: node dsa-tools/test-a2z.js
 * ============================================================ */
const path = require('path');
const root = process.argv[2] || path.join(__dirname, '..', 'Front-End New', 'public', 'dsa');

let reducedMotionMock = false;
global.window = {
  matchMedia: (q) => ({ matches: q.includes('prefers-reduced-motion') ? reducedMotionMock : false }),
};
global.document = {
  documentElement: { setAttribute() {} },
  createElement() { return {}; },
  querySelector() { return null; },
  referrer: '',
};
global.location = { search: '', pathname: '/dsa/', hostname: 'localhost' };
const memStore = new Map();
global.localStorage = {
  getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, String(v)),
  removeItem: (k) => memStore.delete(k),
};
global.sessionStorage = global.localStorage;

for (const f of ['util', 'stage', 'viz/core', 'viz/timeline', 'viz/m1', 'viz/m2', 'viz/m3', 'viz/m4', 'viz/m5', 'viz/a2z', 'data/a2z']) {
  require(path.join(root, 'js', f + '.js'));
}

const DSA = window.DSA;
let checks = 0;
let fails = 0;
const ok = (cond, msg) => {
  checks++;
  if (!cond) {
    fails++;
    console.log('FAIL:', msg);
  }
};

function validFrame(fr, label) {
  const ids = new Set();
  ok(typeof fr.note === 'string', label + ' missing note');
  ok(typeof fr.stateSummary === 'string' && fr.stateSummary.length > 0, label + ' missing stateSummary');
  for (const n of fr.nodes || []) {
    ok(n.id != null, label + ' node without id');
    ok(!ids.has(n.id), label + ' duplicate node id ' + n.id);
    ids.add(n.id);
    ok(Number.isFinite(n.x) && Number.isFinite(n.y), label + ' bad coords ' + n.id + ' ' + n.x + ',' + n.y);
  }
  for (const e of fr.edges || []) {
    for (const end of [e.from, e.to]) {
      if (typeof end === 'string') ok(ids.has(end), label + ' edge to missing node ' + end);
    }
  }
}

/* ============================================================
 * 1. Validate A2Z curriculum structure (Steps 1–8 live, 9–17 coming)
 * ============================================================ */
ok(Array.isArray(DSA.a2z) && DSA.a2z.length === 17, `expected 17 A2Z steps, got ${DSA.a2z && DSA.a2z.length}`);
ok(DSA.A2Z_META && /^https:\/\/takeuforward\.org\//.test(DSA.A2Z_META.tufUrl), 'missing TUF attribution URL');

const seenProbIds = new Set();
const VALID_DIFFS = new Set(['Easy', 'Medium', 'Hard']);
const LC_RE = /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/;
const TUF_RE = /^https:\/\/takeuforward\.org\/strivers-a2z-dsa-course\//;

for (let s = 1; s <= 17; s++) {
  const step = DSA.a2z.find((x) => x.step === s);
  ok(!!step, `missing step ${s}`);
  if (!step) continue;

  if (s <= 8) {
    ok(step.status === 'live', `step ${s} must be live`);
    ok(typeof step.explanation === 'string' && step.explanation.length >= 250, `step ${s} explanation too short`);
    ok(Array.isArray(step.subtopics) && step.subtopics.length >= 3, `step ${s} needs subtopics`);
    ok(step.viz && !!DSA.viz.get(step.viz.id), `step ${s} visualizer missing: ${step.viz && step.viz.id}`);
    ok(Array.isArray(step.problems) && step.problems.length >= 5, `step ${s} needs >= 5 curated problems`);
    for (const p of step.problems || []) {
      ok(p.id && !seenProbIds.has(p.id), `duplicate/empty problem id ${p.id}`);
      seenProbIds.add(p.id);
      ok(VALID_DIFFS.has(p.difficulty), `invalid difficulty on ${p.id}: ${p.difficulty}`);
      ok(typeof p.hint === 'string' && p.hint.length >= 20, `hint too short on ${p.id}`);
      ok(LC_RE.test(p.leetcode), `invalid LeetCode URL on ${p.id}: ${p.leetcode}`);
      ok(TUF_RE.test(p.tuf), `invalid TUF URL on ${p.id}: ${p.tuf}`);
    }
  } else {
    ok(step.status === 'coming', `step ${s} must be marked coming`);
    ok(typeof step.title === 'string' && step.title.length > 0, `step ${s} missing title`);
  }
}

/* ============================================================
 * 2. Reference ground-truth helpers
 * ============================================================ */
const refGcd = (a, b) => (b === 0 ? a : refGcd(b, a % b));
const isPrime = (x) => {
  if (x < 2) return false;
  for (let d = 2; d * d <= x; d++) if (x % d === 0) return false;
  return true;
};
const refKadane = (arr) => {
  let best = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    let sum = 0;
    for (let j = i; j < arr.length; j++) { sum += arr[j]; if (sum > best) best = sum; }
  }
  return best;
};
const refTwoSum = (arr, target) => {
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) if (arr[i] + arr[j] === target) return true;
  }
  return false;
};
const refMinSpeed = (piles, H) => {
  const maxP = Math.max(...piles);
  for (let k = 1; k <= maxP; k++) {
    const hrs = piles.reduce((acc, p) => acc + Math.ceil(p / k), 0);
    if (hrs <= H) return k;
  }
  return maxP;
};
const refLps = (pat) => {
  const out = [];
  for (let i = 0; i < pat.length; i++) {
    const sub = pat.slice(0, i + 1);
    let best = 0;
    for (let len = 1; len < sub.length; len++) {
      if (sub.slice(0, len) === sub.slice(sub.length - len)) best = len;
    }
    out.push(best);
  }
  return out;
};
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const validQueens = (q, N) => {
  if (!Array.isArray(q) || q.length !== N) return false;
  for (let r = 0; r < N; r++) {
    if (q[r] < 0 || q[r] >= N) return false;
    for (let r2 = r + 1; r2 < N; r2++) {
      if (q[r] === q[r2] || Math.abs(q[r] - q[r2]) === Math.abs(r - r2)) return false;
    }
  }
  return true;
};
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/* ============================================================
 * 3. Mathematical verification of every Step 1–8 visualizer
 *    across 10 random inputs per variant
 * ============================================================ */
const TRIALS = 10;

function runAndCheck(vizId, variant, op, args) {
  const rec = DSA.recordViz(vizId, variant, op, args);
  ok(rec.frames.length >= 1, `${vizId}/${variant}/${op}: produced no frames`);
  rec.frames.forEach((fr, idx) => validFrame(fr, `${vizId}/${variant}/${op}#${idx}`));
  return rec;
}

// Step 1: a2z-basics (gcd, freq, sieve)
for (let t = 0; t < TRIALS; t++) {
  const a = ri(1, 300), b = ri(1, 300);
  const r1 = runAndCheck('a2z-basics', 'gcd', 'gcd', { a, b });
  ok(r1.st.result === refGcd(a, b), `gcd(${a},${b}) got ${r1.st.result}`);

  const list = Array.from({ length: ri(4, 10) }, () => ri(1, 7));
  const r2 = runAndCheck('a2z-basics', 'freq', 'freq', { list });
  const expFreq = {}; list.forEach((x) => { expFreq[x] = (expFreq[x] || 0) + 1; });
  ok(JSON.stringify(Object.entries(r2.st.result).sort()) === JSON.stringify(Object.entries(expFreq).sort()), `freq ${list}`);

  const n = ri(5, 25);
  const r3 = runAndCheck('a2z-basics', 'sieve', 'sieve', { n });
  const expPrimes = []; for (let i = 2; i <= n; i++) if (isPrime(i)) expPrimes.push(i);
  ok(JSON.stringify(r3.st.result) === JSON.stringify(expPrimes), `sieve(${n}) got ${r3.st.result}`);
}

// Step 2: sort (selection, bubble, insertion, merge, quick)
for (const v of ['selection', 'bubble', 'insertion', 'merge', 'quick']) {
  for (let t = 0; t < TRIALS; t++) {
    const list = Array.from({ length: ri(2, 10) }, () => ri(0, 200));
    const rec = runAndCheck('sort', v, 'sort', { list });
    const got = rec.st.a.map((x) => x.v);
    const want = list.slice().sort((a, b) => a - b);
    ok(JSON.stringify(got) === JSON.stringify(want), `sort/${v} ${list} -> ${got}`);
  }
}

// Step 3: a2z-arrays (kadane, dnf, twoptr, prefix)
for (let t = 0; t < TRIALS; t++) {
  const list = Array.from({ length: ri(3, 10) }, () => (t === 0 ? ri(-15, -1) : ri(-9, 10)));
  const r1 = runAndCheck('a2z-arrays', 'kadane', 'kadane', { list });
  const wantBest = refKadane(list);
  const sliceSum = list.slice(r1.st.result.bestL, r1.st.result.bestR + 1).reduce((a, b) => a + b, 0);
  ok(r1.st.result.best === wantBest && sliceSum === wantBest, `kadane ${list}: got ${JSON.stringify(r1.st.result)} want ${wantBest}`);

  const dnfList = Array.from({ length: ri(3, 10) }, () => ri(0, 2));
  const r2 = runAndCheck('a2z-arrays', 'dnf', 'dnf', { dnfList });
  ok(JSON.stringify(r2.st.result) === JSON.stringify(dnfList.slice().sort((a, b) => a - b)), `dnf ${dnfList}`);

  const sortedList = Array.from({ length: ri(4, 9) }, () => ri(1, 35)).sort((a, b) => a - b);
  const target = t % 2 === 0 ? sortedList[0] + sortedList[sortedList.length - 1] : ri(2, 70);
  const r3 = runAndCheck('a2z-arrays', 'twoptr', 'twoptr', { sortedList, target });
  const wantFound = refTwoSum(sortedList, target);
  ok(r3.st.result.found === wantFound, `twoptr ${sortedList} target=${target}`);
  if (r3.st.result.found) ok(r3.st.result.pair[0] + r3.st.result.pair[1] === target, `twoptr pair sum mismatch`);

  const n = ri(4, 8);
  const prefList = Array.from({ length: n }, () => ri(-5, 15));
  const l = ri(0, n - 1), r = ri(l, n - 1);
  const r4 = runAndCheck('a2z-arrays', 'prefix', 'prefix', { prefList, l, r });
  const wantSum = prefList.slice(l, r + 1).reduce((a, b) => a + b, 0);
  ok(r4.st.result.sum === wantSum, `prefix ${prefList} [${l}..${r}] got ${r4.st.result.sum} want ${wantSum}`);
}

// Step 4: a2z-bsearch (lower, answer, matrix)
for (let t = 0; t < TRIALS; t++) {
  const list = Array.from({ length: ri(4, 10) }, () => ri(1, 50)).sort((a, b) => a - b);
  const target = ri(0, 55);
  const r1 = runAndCheck('a2z-bsearch', 'lower', 'lower', { list, target });
  const expLb = list.findIndex((x) => x >= target);
  ok(r1.st.result === (expLb === -1 ? list.length : expLb), `lower ${list} t=${target} got ${r1.st.result}`);

  const pLen = ri(3, 6);
  const piles = Array.from({ length: pLen }, () => ri(2, 22));
  const hours = pLen + ri(0, 10);
  const r2 = runAndCheck('a2z-bsearch', 'answer', 'answer', { piles, hours });
  ok(r2.st.result === refMinSpeed(piles, hours), `bsearch/answer ${piles} H=${hours} got ${r2.st.result}`);

  const matVals = [];
  let cur = ri(1, 5);
  for (let i = 0; i < 12; i++) { cur += ri(1, 5); matVals.push(cur); }
  const matTarget = t % 2 === 0 ? matVals[ri(0, 11)] : matVals[0] + 1;
  const r3 = runAndCheck('a2z-bsearch', 'matrix', 'matrix', { matVals, matTarget });
  ok(r3.st.result.found === matVals.includes(matTarget), `bsearch/matrix target=${matTarget}`);
  if (r3.st.result.found) ok(r3.st.mat[r3.st.result.r][r3.st.result.c] === matTarget, `bsearch/matrix coord mismatch`);
}

// Step 5: a2z-strings (palindrome, anagram, kmp)
const alpha = 'abcde';
const randStr = (len) => Array.from({ length: len }, () => alpha[ri(0, alpha.length - 1)]).join('');
for (let t = 0; t < TRIALS; t++) {
  const half = randStr(ri(2, 4));
  const word = t % 2 === 0 ? half + half.split('').reverse().join('') : randStr(ri(4, 8));
  const r1 = runAndCheck('a2z-strings', 'palindrome', 'palindrome', { word });
  ok(r1.st.result === (word === word.split('').reverse().join('')), `palindrome "${word}"`);

  const s1 = randStr(ri(4, 7));
  const s2 = t % 2 === 0 ? s1.split('').sort(() => Math.random() - 0.5).join('') : randStr(ri(4, 7));
  const r2 = runAndCheck('a2z-strings', 'anagram', 'anagram', { s1, s2 });
  ok(r2.st.result === (s1.split('').sort().join('') === s2.split('').sort().join('')), `anagram "${s1}" vs "${s2}"`);

  const text = randStr(ri(8, 13));
  const pat = t % 2 === 0 ? text.slice(ri(1, 4), ri(5, 8)) : randStr(ri(2, 4));
  const r3 = runAndCheck('a2z-strings', 'kmp', 'kmp', { text, pat });
  ok(r3.st.result === text.indexOf(pat), `kmp "${pat}" in "${text}": got ${r3.st.result} want ${text.indexOf(pat)}`);
  ok(JSON.stringify(r3.st.lps) === JSON.stringify(refLps(pat)), `kmp lps for "${pat}": got ${r3.st.lps}`);
}

// Step 6: a2z-linkedlist (reverse, fastslow, cycle)
for (let t = 0; t < TRIALS; t++) {
  const list = Array.from({ length: ri(3, 7) }, () => ri(1, 99));
  const r1 = runAndCheck('a2z-linkedlist', 'reverse', 'reverse', { list });
  ok(JSON.stringify(r1.st.result) === JSON.stringify(list.slice().reverse()), `ll reverse ${list}`);

  const r2 = runAndCheck('a2z-linkedlist', 'fastslow', 'fastslow', { list });
  const expMid = Math.floor(list.length / 2);
  ok(r2.st.result.index === expMid && r2.st.result.value === list[expMid], `ll fastslow ${list}`);

  const cycleAt = t % 2 === 0 ? ri(0, list.length - 1) : -1;
  const r3 = runAndCheck('a2z-linkedlist', 'cycle', 'cycle', { list, cycleAt });
  ok(r3.st.result.hasCycle === (cycleAt >= 0), `ll cycle ${list} cycleAt=${cycleAt}`);
}

// Step 7: a2z-recursion (subsets, permute, nqueens)
for (let t = 0; t < TRIALS; t++) {
  const subSet = new Set(); while (subSet.size < ri(2, 4)) subSet.add(ri(1, 20));
  const subList = [...subSet];
  const r1 = runAndCheck('a2z-recursion', 'subsets', 'subsets', { subList });
  const uniqSubs = new Set(r1.st.result.map((x) => JSON.stringify(x)));
  ok(r1.st.result.length === (1 << subList.length) && uniqSubs.size === (1 << subList.length), `subsets ${subList}`);

  const permSet = new Set(); while (permSet.size < (t % 2 === 0 ? 3 : 2)) permSet.add(ri(1, 20));
  const permList = [...permSet];
  const r2 = runAndCheck('a2z-recursion', 'permute', 'permute', { permList });
  const uniqPerms = new Set(r2.st.result.map((x) => JSON.stringify(x)));
  ok(r2.st.result.length === fact(permList.length) && uniqPerms.size === fact(permList.length), `permute ${permList}`);

  const boardN = t % 2 === 0 ? 4 : 5;
  const r3 = runAndCheck('a2z-recursion', 'nqueens', 'nqueens', { boardN });
  ok(validQueens(r3.st.result, boardN), `nqueens N=${boardN}: ${r3.st.result}`);
}

// Step 8: a2z-bits (xor, pow2, countbits)
for (let t = 0; t < TRIALS; t++) {
  const pairs = ri(2, 4);
  const used = new Set();
  const xorList = [];
  while (used.size < pairs) { const v = ri(1, 200); if (!used.has(v)) { used.add(v); xorList.push(v, v); } }
  let single = ri(1, 200); while (used.has(single)) single = ri(1, 200);
  xorList.push(single);
  xorList.sort(() => Math.random() - 0.5);
  const r1 = runAndCheck('a2z-bits', 'xor', 'xor', { xorList });
  ok(r1.st.result === single, `bits/xor ${xorList} got ${r1.st.result} want ${single}`);

  const num = t % 2 === 0 ? (1 << ri(0, 7)) : ri(0, 255);
  const r2 = runAndCheck('a2z-bits', 'pow2', 'pow2', { num });
  const expPow2 = num > 0 && Number.isInteger(Math.log2(num));
  ok(r2.st.result === expPow2, `bits/pow2 ${num} got ${r2.st.result}`);

  const cnum = ri(0, 255);
  const r3 = runAndCheck('a2z-bits', 'countbits', 'countbits', { cnum });
  const expBits = cnum.toString(2).split('').filter((c) => c === '1').length;
  ok(r3.st.result === expBits, `bits/countbits ${cnum} got ${r3.st.result} want ${expBits}`);
}

/* ============================================================
 * 4. Verify Timeline Engine & prefers-reduced-motion Stepped Table
 * ============================================================ */
{
  reducedMotionMock = true;
  ok(DSA.prefersReducedMotion() === true, 'prefersReducedMotion should detect true');
  const rec = DSA.recordViz('a2z-basics', 'gcd', 'gcd', { a: 48, b: 18 });
  const rows = DSA.buildSteppedRows(rec.frames);
  ok(rows.length === rec.frames.length && rows[0].step === 1 && rows[rows.length - 1].step === rec.frames.length, 'stepped table row count mismatch');

  let lastIdx = -1;
  const tl = new DSA.Timeline({ onFrame(_fr, idx) { lastIdx = idx; } });
  ok(tl.tableMode === true, 'Timeline must default to tableMode when prefers-reduced-motion is set');
  tl.load(rec.frames, { autoplay: true });
  ok(tl.playing === false, 'Timeline must NOT autoplay in reduced-motion tableMode');
  tl.play();
  ok(tl.playing === false, 'play() must stay paused in reduced-motion tableMode');
  tl.step(1);
  ok(lastIdx === 1, 'step(1) should advance index in tableMode');
  tl.seek(rec.frames.length - 1);
  ok(lastIdx === rec.frames.length - 1, 'seek() should jump to target frame');
  tl.setSpeed(2);
  ok(tl.speed === 2, 'setSpeed(2) should update speed');
  tl.destroy();
  reducedMotionMock = false;
}

/* ============================================================
 * 5. Verify dsa.v2.* storage isolation
 * ============================================================ */
{
  DSA.UI.storeV2.set('done.a2z-1-palindrome-number', true);
  ok(memStore.has('dsa.v2.done.a2z-1-palindrome-number'), 'storeV2 must persist under dsa.v2.* prefix');
  ok(DSA.UI.storeV2.get('done.a2z-1-palindrome-number', false) === true, 'storeV2 get must read back boolean');
  ok(DSA.UI.store.get('done.a2z-1-palindrome-number', false) === false, 'dsa.v1.* must remain isolated from dsa.v2.*');
}

/* ============================================================
 * 6. Headless DOM smoke test of mountTimeline + app.js routes
 * ============================================================ */
{
  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag || 'DIV').toUpperCase();
      this.attrs = {};
      this.style = {};
      this.children = [];
      this.listeners = {};
      this.className = '';
      this.textContent = '';
      this.innerHTML = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.parentNode = null;
      this.classList = {
        add: (...cs) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.add(c)); this.className = [...s].join(' '); },
        remove: (...cs) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.delete(c)); this.className = [...s].join(' '); },
        toggle: (c, force) => {
          const s = new Set(this.className.split(/\s+/).filter(Boolean));
          const on = force === undefined ? !s.has(c) : !!force;
          if (on) s.add(c); else s.delete(c);
          this.className = [...s].join(' ');
          return on;
        },
        contains: (c) => this.className.split(/\s+/).includes(c),
      };
    }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); if (k === 'value') this.value = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    removeEventListener(ev, fn) { if (this.listeners[ev]) this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn); }
    appendChild(ch) { if (ch && typeof ch === 'object') ch.parentNode = this; this.children.push(ch); return ch; }
    append(...kids) { kids.forEach((k) => this.appendChild(k)); }
    replaceChildren(...kids) { this.children = []; kids.forEach((k) => this.appendChild(k)); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this); }
    get firstChild() { return this.children[0] || null; }
    get lastChild() { return this.children[this.children.length - 1] || null; }
    findAll(pred, acc = []) {
      if (pred(this)) acc.push(this);
      for (const c of this.children) if (c && typeof c.findAll === 'function') c.findAll(pred, acc);
      return acc;
    }
  }

  const appRoot = new FakeEl('div');
  const hashListeners = [];
  global.window.addEventListener = (ev, fn) => { if (ev === 'hashchange') hashListeners.push(fn); };
  global.window.scrollTo = () => {};
  global.window.scrollY = 0;
  global.requestAnimationFrame = () => 1;
  global.cancelAnimationFrame = () => {};
  global.history = { replaceState() {} };
  global.performance = { now: () => Date.now() };
  global.document.createElement = (t) => new FakeEl(t);
  global.document.createElementNS = (_ns, t) => new FakeEl(t);
  global.document.createTextNode = (t) => ({ nodeType: 3, textContent: String(t) });
  global.document.getElementById = (id) => (id === 'app' ? appRoot : null);
  global.document.addEventListener = () => {};
  global.document.removeEventListener = () => {};
  global.document.body = new FakeEl('body');
  global.location.hash = '#/';

  // Load Exam Mode data + compiler + app.js
  global.DSA = window.DSA;
  for (const f of ['data/modules', 'data/slides', 'data/slides2', 'data/slides3', 'data/slides4', 'data/lib1', 'data/lib2', 'data/lib3', 'data/lib4', 'data/lib5', 'data/lib6', 'data/lib7', 'data/questions', 'data/questions2', 'data/quiz', 'data/problems', 'data/notes', 'data/studynotes1', 'data/studynotes2', 'data/studynotes3', 'data/studynotes4', 'compiler', 'app']) {
    require(path.join(root, 'js', f + '.js'));
  }

  const navTo = (h) => { global.location.hash = h; hashListeners.forEach((fn) => fn()); };

  // Home (#/) renders 8 live A2Z cards + 9 coming cards + mode switcher
  ok(appRoot.findAll((el) => el.classList.contains('a2z-card')).length === 8, 'DOM #/ expected 8 live .a2z-card');
  ok(appRoot.findAll((el) => el.classList.contains('a2z-coming-card')).length === 9, 'DOM #/ expected 9 .a2z-coming-card');
  ok(appRoot.findAll((el) => el.classList.contains('mode-btn')).length === 2, 'DOM #/ expected 2 mode switcher buttons');

  // Every live A2Z step 1..8 renders timeline + stepped table toggle + problem rows + hints
  for (let s = 1; s <= 8; s++) {
    navTo('#/a2z/' + s);
    ok(appRoot.findAll((el) => el.classList.contains('tl-root')).length === 1, `DOM #/a2z/${s} missing .tl-root`);
    ok(appRoot.findAll((el) => el.classList.contains('stage-svg')).length === 1, `DOM #/a2z/${s} missing .stage-svg`);
    ok(appRoot.findAll((el) => el.classList.contains('stepped-row')).length >= 2, `DOM #/a2z/${s} missing stepped table rows`);
    ok(appRoot.findAll((el) => el.classList.contains('a2z-prob-row')).length >= 5, `DOM #/a2z/${s} missing problem rows`);
    ok(appRoot.findAll((el) => el.classList.contains('a2z-hint-box')).length >= 5, `DOM #/a2z/${s} missing hint boxes`);
  }

  // Coming soon step 9 renders coming banner cleanly
  navTo('#/a2z/9');
  ok(appRoot.findAll((el) => el.classList.contains('a2z-coming-banner')).length === 1, 'DOM #/a2z/9 missing coming banner');

  // Reduced-motion mode mounts Timeline in Stepped Table mode automatically
  reducedMotionMock = true;
  navTo('#/a2z/3');
  ok(appRoot.findAll((el) => el.classList.contains('tl-root') && el.classList.contains('is-table')).length === 1, 'DOM reduced-motion must activate .tl-root.is-table');
  reducedMotionMock = false;

  // Exam Mode (#/exam and legacy routes) still render cleanly
  navTo('#/exam');
  ok(appRoot.findAll((el) => el.classList.contains('module-card')).length === 5, 'DOM #/exam expected 5 .module-card');
  ok(appRoot.findAll((el) => el.classList.contains('exam-subnav')).length === 1, 'DOM #/exam expected .exam-subnav');
  navTo('#/m/1/slides');
  ok(appRoot.findAll((el) => el.classList.contains('deck')).length === 1, 'DOM #/m/1/slides expected .deck');
  navTo('#/m/3/visualize/queue');
  ok(appRoot.findAll((el) => el.classList.contains('viz-stage')).length === 1, 'DOM #/m/3/visualize/queue expected .viz-stage');
  navTo('#/pyq');
  ok(appRoot.findAll((el) => el.classList.contains('q')).length >= 20, 'DOM #/pyq expected >= 20 PYQ items');
  navTo('#/notes');
  ok(appRoot.findAll((el) => el.classList.contains('row-btn')).length >= 10, 'DOM #/notes expected >= 10 note rows');
  navTo('#/practice');
  ok(appRoot.findAll((el) => el.classList.contains('prob')).length >= 10, 'DOM #/practice expected >= 10 coding problems');
}

console.log(`${checks} checks, ${fails} failures (A2Z Steps 1–8 live, Steps 9–17 coming, ${seenProbIds.size} problems, ${TRIALS} random trials/variant)`);
process.exit(fails ? 1 : 0);
