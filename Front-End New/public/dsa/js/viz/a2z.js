/* ============================================================
 * viz/a2z.js — Interactive visualizers for A2Z Steps 1–8.
 * Every visualizer runs the real algorithm and records frames
 * via snap(note, marks) so both the SVG Stage and the
 * reduced-motion Stepped Execution Table reflect real state.
 * ============================================================ */
(function () {
  'use strict';
  const DSA = (window.DSA = window.DSA || {});
  const D = DSA.draw;
  const { rand } = DSA.UI;
  const VizError = DSA.VizError;

  const toBits8 = (n) => (n & 255).toString(2).padStart(8, '0').split('');

  /* ============================================================
   * STEP 1: Learn the Basics (Euclidean GCD, Frequency Hashing, Sieve)
   * ============================================================ */
  const BASICS_CODE = {
    gcd: [
      'while b != 0:',
      '  r = a % b',
      '  a = b;  b = r',
      'return a   // greatest common divisor',
    ],
    freq: [
      'map = empty hash table',
      'for each x in array:',
      '  map[x] = (map[x] or 0) + 1',
      'return map',
    ],
    sieve: [
      'mark all numbers 2..n as prime',
      'for p = 2 while p * p <= n:',
      '  if prime[p]: mark multiples p*p, p*p+p, ... composite',
      'collect all unmarked numbers >= 2',
    ],
  };

  DSA.viz.define('a2z-basics', {
    title: 'Basics: Maths & Hashing',
    blurb: 'Trace Euclidean GCD remainders, frequency hashing, or the Sieve of Eratosthenes step by step.',
    variants: [
      { id: 'gcd', label: 'Euclidean GCD' },
      { id: 'freq', label: 'Frequency Hash' },
      { id: 'sieve', label: 'Sieve of Eratosthenes' },
    ],
    args: {
      a: { label: 'a', type: 'int', def: 48, min: 1, max: 999 },
      b: { label: 'b', type: 'int', def: 18, min: 1, max: 999 },
      list: { label: 'Array', type: 'list', def: '4, 2, 7, 2, 4, 4, 9, 7', max: 10 },
      n: { label: 'Limit n', type: 'int', def: 20, min: 5, max: 25 },
    },
    ops: [
      { id: 'gcd', label: 'Compute GCD', uses: ['a', 'b'], only: ['gcd'], primary: true },
      { id: 'freq', label: 'Count frequencies', uses: ['list'], only: ['freq'], primary: true },
      { id: 'sieve', label: 'Find primes', uses: ['n'], only: ['sieve'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'gcd') return { a: rand(18, 160), b: rand(6, 90) };
      if (variant === 'freq') {
        const pool = [rand(1, 5), rand(6, 12), rand(13, 19), rand(20, 25)];
        const list = Array.from({ length: rand(6, 9) }, () => pool[rand(0, pool.length - 1)]);
        return { list };
      }
      return { n: rand(12, 24) };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-basics');
      def.code = { [variant]: BASICS_CODE[variant] };
      return { variant, steps: [], arr: [], freq: {}, keys: [], sieve: [], n: 20, result: null };
    },
    summarize(st) {
      if (st.variant === 'gcd') {
        const last = st.steps[st.steps.length - 1];
        return last ? `a=${last.a}, b=${last.b}${last.r != null ? ', r=' + last.r : ''}` : `gcd=${st.result}`;
      }
      if (st.variant === 'freq') {
        const pairs = st.keys.map((k) => `${k}:${st.freq[k]}`);
        return pairs.length ? `{ ${pairs.join(', ')} }` : '{ }';
      }
      const primes = [];
      for (let i = 2; i <= st.n; i++) if (st.sieve[i]) primes.push(i);
      return `primes(${primes.length}): [${primes.join(', ')}]`;
    },
    draw(st, m) {
      const nodes = [];
      if (st.variant === 'gcd') {
        const rows = st.steps;
        const maxVal = Math.max(1, ...rows.flatMap((r) => [r.a, r.b]));
        nodes.push(D.text('hdr', 'Euclidean Reduction: gcd(a, b) = gcd(b, a mod b)', 150, -34, 't-accent'));
        rows.forEach((row, idx) => {
          const y = idx * 46;
          const isCur = idx === rows.length - 1;
          nodes.push({ id: 'ga' + idx, shape: 'rect', x: 0, y, w: 72, h: 34, text: 'a=' + row.a, cls: isCur && row.b === 0 ? 'n-ok' : isCur ? 'n-hl' : '' });
          nodes.push({ id: 'gb' + idx, shape: 'rect', x: 86, y, w: 72, h: 34, text: 'b=' + row.b, cls: isCur && row.b === 0 ? 'n-dim' : isCur ? 'n-cmp' : '' });
          const barW = Math.max(16, Math.round((row.a / maxVal) * 160));
          nodes.push({ id: 'gbar' + idx, shape: 'rect', x: 140 + barW / 2, y, w: barW, h: 24, text: row.r != null ? `r=${row.r}` : 'done', rx: 6, cls: isCur && row.b === 0 ? 'n-ok' : 'n-alt' });
        });
        return { nodes };
      }
      if (st.variant === 'freq') {
        nodes.push(D.text('arrlbl', 'Input array', -70, 0, 't-muted', 'end'));
        st.arr.forEach((v, i) => {
          nodes.push({ id: 'fa' + i, shape: 'rect', x: i * 56, y: 0, w: 48, h: 42, text: v, sub: i, cls: m.idx === i ? 'n-hl' : (m.idx != null && i < m.idx ? 'n-dim' : '') });
        });
        if (m.idx != null && m.idx < st.arr.length) nodes.push(D.tag('cur', 'i=' + m.idx, m.idx * 56, -44, 'down', 'n-ptr'));
        nodes.push(D.text('maplbl', 'Frequency map', -70, 108, 't-accent', 'end'));
        st.keys.forEach((k, i) => {
          const hit = m.key === k;
          nodes.push({ id: 'fk' + k, shape: 'rect', x: i * 74, y: 108, w: 64, h: 46, text: `${k} → ${st.freq[k]}`, sub: 'key ' + k, cls: hit ? 'n-ok' : 'n-alt' });
        });
        return { nodes };
      }
      // Sieve grid (5 columns)
      const cols = 5;
      for (let num = 2; num <= st.n; num++) {
        const idx = num - 2;
        const r = Math.floor(idx / cols), c = idx % cols;
        let cls = st.sieve[num] ? 'n-ok' : 'n-dim';
        if (m.p === num) cls = 'n-hl';
        else if (m.mark === num) cls = 'n-bad';
        nodes.push({ id: 'sv' + num, shape: 'rect', x: c * 62, y: r * 50, w: 52, h: 40, text: num, cls });
      }
      nodes.push(D.text('svt', `Sieve up to ${st.n}`, 124, -36, 't-accent'));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-basics');
      def.code = { [op]: BASICS_CODE[op] };
      if (op === 'gcd') {
        let a = args.a, b = args.b;
        st.steps = [{ a, b, r: null }];
        snap(`Start Euclidean algorithm with \`a = ${a}\`, \`b = ${b}\`.`, { line: 0 });
        while (b !== 0) {
          const r = a % b;
          st.steps[st.steps.length - 1].r = r;
          snap(`Divide: \`${a} mod ${b} = ${r}\`. Since any common divisor of (${a}, ${b}) also divides ${r}, replace (a, b) with (${b}, ${r}).`, { line: 1 });
          a = b; b = r;
          st.steps.push({ a, b, r: null });
          snap(`Advance: \`a = ${a}\`, \`b = ${b}\`.`, { line: 2 }, { hold: 0.8 });
        }
        st.result = a;
        snap(`\`b == 0\`, so **GCD(${args.a}, ${args.b}) = ${a}** in ${st.steps.length - 1} division step(s) — O(log min(a, b)).`, { line: 3, tone: 'good' });
      } else if (op === 'freq') {
        st.arr = args.list.slice();
        st.freq = {};
        st.keys = [];
        snap(`Initialize empty frequency hash map for ${st.arr.length} elements.`, { line: 0 });
        for (let i = 0; i < st.arr.length; i++) {
          const x = st.arr[i];
          if (!(x in st.freq)) { st.freq[x] = 0; st.keys.push(x); }
          st.freq[x] += 1;
          snap(`Read \`a[${i}] = ${x}\` → increment \`map[${x}]\` to **${st.freq[x]}** (O(1) average lookup).`, { line: 2, idx: i, key: x }, { hold: 0.75 });
        }
        st.result = Object.assign({}, st.freq);
        const top = st.keys.reduce((best, k) => (st.freq[k] > st.freq[best] ? k : best), st.keys[0]);
        snap(`Done in one O(n) pass. ${st.keys.length} distinct keys; most frequent is **${top}** (${st.freq[top]}×).`, { line: 3, key: top, tone: 'good' });
      } else {
        st.n = args.n;
        st.sieve = Array(st.n + 1).fill(true);
        st.sieve[0] = st.sieve[1] = false;
        snap(`Mark all integers 2..${st.n} as candidate primes.`, { line: 0 });
        for (let p = 2; p * p <= st.n; p++) {
          if (!st.sieve[p]) continue;
          snap(`\`p = ${p}\` is prime. Cross off multiples starting at \`p² = ${p * p}\`.`, { line: 1, p });
          for (let mult = p * p; mult <= st.n; mult += p) {
            if (st.sieve[mult]) {
              st.sieve[mult] = false;
              snap(`Mark \`${mult} = ${p} × ${mult / p}\` as composite.`, { line: 2, p, mark: mult }, { hold: 0.55 });
            }
          }
        }
        st.result = [];
        for (let i = 2; i <= st.n; i++) if (st.sieve[i]) st.result.push(i);
        snap(`Completed in O(n log log n): found **${st.result.length} primes** ≤ ${st.n}: ${st.result.join(', ')}.`, { line: 3, tone: 'good' });
      }
    },
    code: {},
    demo: [['gcd', { a: 48, b: 18 }]],
    view: { minW: 540, minH: 260 },
  });

  /* ============================================================
   * STEP 3: Arrays (Kadane, Dutch National Flag, Two-Pointer, Prefix Sum)
   * ============================================================ */
  const ARRAYS_CODE = {
    kadane: [
      'curr = best = a[0];  start = bestL = bestR = 0',
      'for i = 1 to n - 1:',
      '  if curr + a[i] < a[i]: curr = a[i]; start = i',
      '  else: curr = curr + a[i]',
      '  if curr > best: best = curr; bestL = start; bestR = i',
      'return best',
    ],
    dnf: [
      'low = 0;  mid = 0;  high = n - 1',
      'while mid <= high:',
      '  if a[mid] == 0: swap(a[low], a[mid]); low++; mid++',
      '  else if a[mid] == 1: mid++',
      '  else: swap(a[mid], a[high]); high--',
    ],
    twoptr: [
      'left = 0;  right = n - 1   // array must be sorted',
      'while left < right:',
      '  sum = a[left] + a[right]',
      '  if sum == target: return (left, right)',
      '  else if sum < target: left++',
      '  else: right--',
      'return NOT FOUND',
    ],
    prefix: [
      'pref[0] = 0',
      'for i = 0 to n - 1: pref[i + 1] = pref[i] + a[i]',
      'rangeSum(L, R) = pref[R + 1] - pref[L]   // O(1) query',
    ],
  };

  DSA.viz.define('a2z-arrays', {
    title: 'Array Patterns',
    blurb: 'Trace Kadane’s algorithm, Dutch National Flag 3-way partitioning, Two-Pointer pair sum, and Prefix Sums.',
    variants: [
      { id: 'kadane', label: "Kadane's Max Sum" },
      { id: 'dnf', label: 'Dutch Flag (0/1/2)' },
      { id: 'twoptr', label: 'Two-Pointer Pair' },
      { id: 'prefix', label: 'Prefix Sum Query' },
    ],
    args: {
      list: { label: 'Array', type: 'list', def: '-2, 1, -3, 4, -1, 2, 1, -5, 4', max: 11 },
      dnfList: { label: '0/1/2 Array', type: 'list', def: '2, 0, 2, 1, 1, 0, 1, 0', max: 11 },
      sortedList: { label: 'Numbers', type: 'list', def: '2, 5, 8, 11, 14, 19, 23', max: 10 },
      target: { label: 'Target sum', type: 'int', def: 22, min: -99, max: 199 },
      prefList: { label: 'Array', type: 'list', def: '3, 1, 4, 2, 5, 2', max: 9 },
      l: { label: 'L', type: 'int', def: 1, min: 0, max: 8 },
      r: { label: 'R', type: 'int', def: 4, min: 0, max: 8 },
    },
    ops: [
      { id: 'kadane', label: 'Run Kadane', uses: ['list'], only: ['kadane'], primary: true },
      { id: 'dnf', label: 'Partition 0/1/2', uses: ['dnfList'], only: ['dnf'], primary: true },
      { id: 'twoptr', label: 'Find Pair', uses: ['sortedList', 'target'], only: ['twoptr'], primary: true },
      { id: 'prefix', label: 'Build & Query', uses: ['prefList', 'l', 'r'], only: ['prefix'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'kadane') {
        const list = Array.from({ length: rand(7, 9) }, () => rand(-7, 9));
        return { list };
      }
      if (variant === 'dnf') {
        const dnfList = Array.from({ length: rand(7, 10) }, () => rand(0, 2));
        return { dnfList };
      }
      if (variant === 'twoptr') {
        const sortedList = Array.from({ length: rand(6, 8) }, () => rand(1, 30)).sort((a, b) => a - b);
        const i = rand(0, sortedList.length - 2), j = rand(i + 1, sortedList.length - 1);
        const target = Math.random() < 0.75 ? sortedList[i] + sortedList[j] : sortedList[i] + sortedList[j] + 1;
        return { sortedList, target };
      }
      const n = rand(5, 7);
      const prefList = Array.from({ length: n }, () => rand(1, 12));
      const l = rand(0, n - 2), r = rand(l, n - 1);
      return { prefList, l, r };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-arrays');
      def.code = { [variant]: ARRAYS_CODE[variant] };
      return { variant, a: [], pref: [], curr: 0, best: 0, result: null };
    },
    summarize(st, m) {
      if (st.variant === 'kadane') return `curr=${st.curr}, best=${st.best} [${m.bestL != null ? m.bestL + '..' + m.bestR : ''}]`;
      if (st.variant === 'dnf') return `[${st.a.map((x) => x.v).join(', ')}] (lo=${m.lo ?? '-'}, mid=${m.mid ?? '-'}, hi=${m.hi ?? '-'})`;
      if (st.variant === 'twoptr') return `L=${m.l ?? '-'}, R=${m.r ?? '-'}, sum=${m.sum ?? '-'}`;
      return `pref=[${st.pref.join(', ')}]`;
    },
    draw(st, m) {
      const nodes = [];
      if (st.variant === 'kadane') {
        const marks = {};
        st.a.forEach((_, i) => {
          if (m.bestL != null && i >= m.bestL && i <= m.bestR) marks[i] = 'n-ok';
          if (m.start != null && m.i != null && i >= m.start && i <= m.i) marks[i] = 'n-alt';
          if (m.i === i) marks[i] = 'n-hl';
        });
        nodes.push(...D.cells(st.a, { id: 'k', cw: 50, marks }));
        if (m.i != null) nodes.push(D.tag('ki', 'i=' + m.i, m.i * 56, -48, 'down', 'n-ptr'));
        const cx = ((st.a.length - 1) * 56) / 2;
        nodes.push(D.text('kstat', `currSum = ${st.curr}   ·   bestSum = ${st.best}   (best window [${m.bestL ?? 0}..${m.bestR ?? 0}])`, cx, 78, 't-accent'));
        return { nodes };
      }
      if (st.variant === 'dnf') {
        const marks = {};
        st.a.forEach((it, i) => {
          marks[i] = it.v === 0 ? 'n-ok' : it.v === 1 ? 'n-cmp' : 'n-alt';
          if (m.swap && m.swap.includes(i)) marks[i] = 'n-hl';
        });
        nodes.push(...D.cells(st.a, { id: 'd', cw: 50, marks }));
        if (m.lo != null) nodes.push(D.tag('lo', 'low', m.lo * 56, -48, 'down', 'n-good'));
        if (m.mid != null && m.mid < st.a.length) nodes.push(D.tag('mid', 'mid', m.mid * 56, -48 - (m.mid === m.lo ? 28 : 0), 'down', 'n-ptr'));
        if (m.hi != null && m.hi >= 0) nodes.push(D.tag('hi', 'high', m.hi * 56, 74, 'up', 'n-ptr3'));
        return { nodes };
      }
      if (st.variant === 'twoptr') {
        const marks = {};
        if (m.l != null) marks[m.l] = m.tone === 'good' ? 'n-ok' : 'n-hl';
        if (m.r != null) marks[m.r] = m.tone === 'good' ? 'n-ok' : 'n-cmp';
        nodes.push(...D.cells(st.a, { id: 'tp', cw: 52, marks }));
        if (m.l != null) nodes.push(D.tag('tl', 'left', m.l * 58, -48, 'down', 'n-ptr'));
        if (m.r != null) nodes.push(D.tag('tr', 'right', m.r * 58, 74, 'up', 'n-ptr2'));
        const cx = ((st.a.length - 1) * 58) / 2;
        nodes.push(D.text('tsum', m.sum != null ? `a[${m.l}] + a[${m.r}] = ${m.sum}   (target = ${m.target})` : `target = ${m.target}`, cx, -86, 't-accent'));
        return { nodes };
      }
      // Prefix sum: two rows
      const aMarks = {}, pMarks = {};
      if (m.qL != null && m.qR != null) {
        for (let i = m.qL; i <= m.qR; i++) aMarks[i] = 'n-ok';
        pMarks[m.qL] = 'n-bad';
        pMarks[m.qR + 1] = 'n-hl';
      } else if (m.i != null) {
        aMarks[m.i] = 'n-cmp';
        pMarks[m.i + 1] = 'n-hl';
      }
      nodes.push(D.text('al', 'a[]', -52, 0, 't-muted', 'end'));
      nodes.push(...D.cells(st.a, { id: 'pa', x: 0, y: 0, cw: 52, marks: aMarks }));
      nodes.push(D.text('pl', 'pref[]', -52, 92, 't-accent', 'end'));
      nodes.push(...D.cells(st.pref, { id: 'pp', x: 0, y: 92, cw: 52, marks: pMarks }));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-arrays');
      def.code = { [op]: ARRAYS_CODE[op] };
      if (op === 'kadane') {
        st.a = args.list.map((v, k) => ({ v, k }));
        let curr = st.a[0].v, best = st.a[0].v, start = 0, bestL = 0, bestR = 0;
        st.curr = curr; st.best = best;
        snap(`Initialize \`curr = best = a[0] = ${curr}\`.`, { line: 0, i: 0, start, bestL, bestR });
        for (let i = 1; i < st.a.length; i++) {
          const x = st.a[i].v;
          if (curr + x < x) {
            curr = x; start = i; st.curr = curr;
            snap(`At \`i = ${i}\` (\`${x}\`): previous sum was negative, so restart subarray at index ${i} (\`curr = ${curr}\`).`, { line: 2, i, start, bestL, bestR });
          } else {
            curr += x; st.curr = curr;
            snap(`At \`i = ${i}\` (\`${x}\`): extend subarray [${start}..${i}] → \`curr = ${curr}\`.`, { line: 3, i, start, bestL, bestR }, { hold: 0.8 });
          }
          if (curr > best) {
            best = curr; bestL = start; bestR = i; st.best = best;
            snap(`New maximum subarray sum **${best}** on [${bestL}..${bestR}].`, { line: 4, i, start, bestL, bestR, tone: 'good' });
          }
        }
        st.result = { best, bestL, bestR };
        snap(`Kadane complete in O(n) time, O(1) space: max subarray sum is **${best}** (indices ${bestL}..${bestR}).`, { line: 5, bestL, bestR, tone: 'good' });
      } else if (op === 'dnf') {
        if (args.dnfList.some((x) => x !== 0 && x !== 1 && x !== 2)) throw new VizError('Dutch National Flag expects only values 0, 1, or 2.');
        st.a = args.dnfList.map((v, k) => ({ v, k }));
        let lo = 0, mid = 0, hi = st.a.length - 1;
        snap('Invariant: `[0..low-1]` = 0s, `[low..mid-1]` = 1s, `[mid..high]` = unknown, `[high+1..n-1]` = 2s.', { line: 0, lo, mid, hi });
        while (mid <= hi) {
          const val = st.a[mid].v;
          if (val === 0) {
            const tmp = st.a[lo]; st.a[lo] = st.a[mid]; st.a[mid] = tmp;
            snap(`\`a[${mid}] == 0\`: swap with \`a[${lo}]\` and advance \`low\` and \`mid\`.`, { line: 2, lo, mid, hi, swap: [lo, mid] }, { hold: 0.8 });
            lo++; mid++;
          } else if (val === 1) {
            snap(`\`a[${mid}] == 1\`: already in the middle region, advance \`mid\`.`, { line: 3, lo, mid, hi }, { hold: 0.65 });
            mid++;
          } else {
            const tmp = st.a[mid]; st.a[mid] = st.a[hi]; st.a[hi] = tmp;
            snap(`\`a[${mid}] == 2\`: swap with \`a[${hi}]\` and decrement \`high\` (re-check new \`a[${mid}]\`).`, { line: 4, lo, mid, hi, swap: [mid, hi] }, { hold: 0.8 });
            hi--;
          }
        }
        st.result = st.a.map((x) => x.v);
        snap(`Partitioned in one pass O(n): \`[${st.result.join(', ')}]\`.`, { lo, mid, hi, tone: 'good' });
      } else if (op === 'twoptr') {
        const sorted = args.sortedList.slice().sort((x, y) => x - y);
        const wasUnsorted = sorted.some((v, i) => v !== args.sortedList[i]);
        st.a = sorted.map((v, k) => ({ v, k }));
        let l = 0, r = st.a.length - 1;
        snap((wasUnsorted ? 'Sorted input first. ' : '') + `Start with \`left = 0\`, \`right = ${r}\`, looking for sum **${args.target}**.`, { line: 0, l, r, target: args.target });
        while (l < r) {
          const sum = st.a[l].v + st.a[r].v;
          if (sum === args.target) {
            st.result = { found: true, pair: [st.a[l].v, st.a[r].v], indices: [l, r] };
            snap(`\`${st.a[l].v} + ${st.a[r].v} = ${sum} == ${args.target}\`: **pair found** at (${l}, ${r})!`, { line: 3, l, r, sum, target: args.target, tone: 'good' });
            return;
          }
          if (sum < args.target) {
            snap(`\`${st.a[l].v} + ${st.a[r].v} = ${sum} < ${args.target}\`: need a larger sum, move \`left\` right.`, { line: 4, l, r, sum, target: args.target }, { hold: 0.75 });
            l++;
          } else {
            snap(`\`${st.a[l].v} + ${st.a[r].v} = ${sum} > ${args.target}\`: need a smaller sum, move \`right\` left.`, { line: 5, l, r, sum, target: args.target }, { hold: 0.75 });
            r--;
          }
        }
        st.result = { found: false, pair: null, indices: null };
        snap(`Pointers crossed: no pair sums to **${args.target}** (checked in O(n)).`, { line: 6, l, r, target: args.target, tone: 'bad' });
      } else {
        st.a = args.prefList.map((v, k) => ({ v, k }));
        const n = st.a.length;
        const L = Math.max(0, Math.min(args.l, n - 1));
        const R = Math.max(L, Math.min(args.r, n - 1));
        st.pref = [0];
        snap('Set `pref[0] = 0` (empty prefix has sum 0).', { line: 0 });
        for (let i = 0; i < n; i++) {
          st.pref.push(st.pref[i] + st.a[i].v);
          snap(`\`pref[${i + 1}] = pref[${i}] + a[${i}] = ${st.pref[i]} + ${st.a[i].v} = ${st.pref[i + 1]}\`.`, { line: 1, i }, { hold: 0.7 });
        }
        const ans = st.pref[R + 1] - st.pref[L];
        st.result = { pref: st.pref.slice(), L, R, sum: ans };
        snap(`O(1) range query \`sum(${L}..${R}) = pref[${R + 1}] − pref[${L}] = ${st.pref[R + 1]} − ${st.pref[L]} = **${ans}**\`.`, { line: 2, qL: L, qR: R, tone: 'good' });
      }
    },
    code: {},
    demo: [['kadane', { list: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }]],
    view: { minW: 600, minH: 250 },
  });

  /* ============================================================
   * STEP 4: Binary Search (Lower Bound, Search on Answer, 2D Matrix)
   * ============================================================ */
  const BS_CODE = {
    lower: [
      'lo = 0;  hi = n - 1;  ans = n',
      'while lo <= hi:',
      '  mid = lo + floor((hi - lo) / 2)',
      '  if a[mid] >= target: ans = mid; hi = mid - 1',
      '  else: lo = mid + 1',
      'return ans',
    ],
    answer: [
      'lo = 1;  hi = max(piles);  ans = hi',
      'while lo <= hi:',
      '  mid = floor((lo + hi) / 2)',
      '  hours = sum(ceil(p / mid) for p in piles)',
      '  if hours <= H: ans = mid; hi = mid - 1   // feasible, try slower',
      '  else: lo = mid + 1                      // too slow, speed up',
      'return ans',
    ],
    matrix: [
      'lo = 0;  hi = R * C - 1',
      'while lo <= hi:',
      '  mid = floor((lo + hi) / 2)',
      '  r = floor(mid / C);  c = mid % C',
      '  if mat[r][c] == target: return (r, c)',
      '  else if mat[r][c] < target: lo = mid + 1; else: hi = mid - 1',
      'return NOT FOUND',
    ],
  };

  DSA.viz.define('a2z-bsearch', {
    title: 'Binary Search (1D, On Answer, 2D)',
    blurb: 'Binary search works whenever a predicate flips monotonically from false to true — not just on sorted arrays.',
    variants: [
      { id: 'lower', label: '1D Lower Bound' },
      { id: 'answer', label: 'Search on Answer' },
      { id: 'matrix', label: '2D Matrix Search' },
    ],
    args: {
      list: { label: 'Sorted array', type: 'list', def: '2, 5, 8, 8, 12, 16, 23, 38', max: 11 },
      target: { label: 'Target', type: 'int', def: 10, min: -99, max: 999 },
      piles: { label: 'Piles', type: 'list', def: '3, 6, 7, 11', max: 7 },
      hours: { label: 'Max hours H', type: 'int', def: 8, min: 2, max: 200 },
      matTarget: { label: 'Target', type: 'int', def: 16, min: 0, max: 999 },
      matVals: { label: '12 sorted values (3×4)', type: 'list', def: '1, 3, 5, 7, 10, 11, 16, 20, 23, 30, 34, 60', max: 12 },
    },
    ops: [
      { id: 'lower', label: 'Find Lower Bound', uses: ['list', 'target'], only: ['lower'], primary: true },
      { id: 'answer', label: 'Find Min Speed', uses: ['piles', 'hours'], only: ['answer'], primary: true },
      { id: 'matrix', label: 'Search 2D Matrix', uses: ['matVals', 'matTarget'], only: ['matrix'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'lower') {
        const list = Array.from({ length: rand(7, 9) }, () => rand(2, 45)).sort((a, b) => a - b);
        const target = Math.random() < 0.5 ? list[rand(0, list.length - 1)] : rand(0, 48);
        return { list, target };
      }
      if (variant === 'answer') {
        const len = rand(4, 6);
        const piles = Array.from({ length: len }, () => rand(3, 18));
        const hours = len + rand(1, 7);
        return { piles, hours };
      }
      const vals = [];
      let cur = rand(1, 5);
      for (let i = 0; i < 12; i++) { cur += rand(1, 6); vals.push(cur); }
      const matTarget = Math.random() < 0.7 ? vals[rand(0, 11)] : vals[rand(0, 10)] + 1;
      return { matVals: vals, matTarget };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-bsearch');
      def.code = { [variant]: BS_CODE[variant] };
      return { variant, a: [], piles: [], mat: [], rows: 3, cols: 4, result: null };
    },
    summarize(st, m) {
      if (st.variant === 'lower') return `lo=${m.lo ?? '-'}, hi=${m.hi ?? '-'}, mid=${m.mid ?? '-'}, ans=${m.ans ?? '-'}`;
      if (st.variant === 'answer') return `speed [${m.lo ?? '-'}..${m.hi ?? '-'}], mid=${m.mid ?? '-'}, hrs=${m.hrs ?? '-'}, best=${m.ans ?? '-'}`;
      return `lo=${m.lo ?? '-'}, hi=${m.hi ?? '-'}, mid=${m.mid ?? '-'} -> (${m.r ?? '-'},${m.c ?? '-'})`;
    },
    draw(st, m) {
      const nodes = [];
      if (st.variant === 'lower') {
        const marks = {};
        if (m.lo != null && m.hi != null) for (let i = m.lo; i <= m.hi; i++) marks[i] = 'n-alt';
        if (m.mid != null) marks[m.mid] = m.ok ? 'n-ok' : 'n-cmp';
        if (m.done && m.ans != null && m.ans < st.a.length) marks[m.ans] = 'n-ok';
        nodes.push(...D.cells(st.a, { id: 'lb', cw: 50, marks }));
        if (m.lo != null && m.lo < st.a.length) nodes.push(D.tag('lo', 'lo', m.lo * 56, -48, 'down', 'n-ptr'));
        if (m.hi != null && m.hi >= 0) nodes.push(D.tag('hi', 'hi', m.hi * 56, 74, 'up', 'n-ptr2'));
        if (m.mid != null) nodes.push(D.tag('mid', 'mid', m.mid * 56, -48 - (m.mid === m.lo ? 28 : 0), 'down', 'n-good'));
        return { nodes };
      }
      if (st.variant === 'answer') {
        nodes.push(D.text('plbl', `Piles (H = ${m.H} hours)`, 120, -40, 't-muted'));
        st.piles.forEach((p, i) => {
          const hrs = m.mid ? Math.ceil(p / m.mid) : '';
          nodes.push({ id: 'ap' + i, shape: 'rect', x: i * 64, y: 0, w: 54, h: 42, text: p, sub: m.mid ? `${hrs}h` : 'pile ' + i, cls: m.feasible === true ? 'n-ok' : m.feasible === false ? 'n-bad' : '' });
        });
        const y2 = 108;
        nodes.push({ id: 'alo', shape: 'rect', x: 0, y: y2, w: 86, h: 38, text: 'lo=' + (m.lo ?? 1), cls: 'n-alt' });
        nodes.push({ id: 'amid', shape: 'rect', x: 102, y: y2, w: 94, h: 38, text: 'mid=' + (m.mid ?? '-'), cls: m.feasible === true ? 'n-ok' : m.feasible === false ? 'n-bad' : 'n-hl' });
        nodes.push({ id: 'ahi', shape: 'rect', x: 204, y: y2, w: 86, h: 38, text: 'hi=' + (m.hi ?? '-'), cls: 'n-alt' });
        nodes.push({ id: 'aans', shape: 'rect', x: 312, y: y2, w: 96, h: 38, text: 'best=' + (m.ans ?? '-'), cls: 'n-ok' });
        return { nodes };
      }
      // 2D matrix
      const R = st.rows, C = st.cols;
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const idx = r * C + c;
          let cls = '';
          if (m.lo != null && m.hi != null && idx >= m.lo && idx <= m.hi) cls = 'n-alt';
          if (m.mid === idx) cls = m.found ? 'n-ok' : 'n-hl';
          nodes.push({ id: `m_${r}_${c}`, shape: 'rect', x: c * 62, y: r * 54, w: 54, h: 44, text: st.mat[r][c], sub: `(${r},${c})`, cls });
        }
      }
      nodes.push(D.text('mt', `Virtual 1D range [${m.lo ?? 0}..${m.hi ?? R * C - 1}]`, ((C - 1) * 62) / 2, -38, 't-accent'));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-bsearch');
      def.code = { [op]: BS_CODE[op] };
      if (op === 'lower') {
        const sorted = args.list.slice().sort((x, y) => x - y);
        st.a = sorted.map((v, k) => ({ v, k }));
        const n = st.a.length;
        let lo = 0, hi = n - 1, ans = n;
        snap(`Find lower bound of **${args.target}** (first index \`i\` with \`a[i] >= ${args.target}\`). Default \`ans = ${n}\`.`, { line: 0, lo, hi, ans });
        while (lo <= hi) {
          const mid = lo + ((hi - lo) >> 1);
          const ge = st.a[mid].v >= args.target;
          if (ge) {
            ans = mid;
            snap(`\`mid = ${mid}\`, \`a[${mid}] = ${st.a[mid].v} >= ${args.target}\`: candidate \`ans = ${mid}\`, search left (\`hi = ${mid - 1}\`).`, { line: 3, lo, hi, mid, ans, ok: true });
            hi = mid - 1;
          } else {
            snap(`\`mid = ${mid}\`, \`a[${mid}] = ${st.a[mid].v} < ${args.target}\`: too small, search right (\`lo = ${mid + 1}\`).`, { line: 4, lo, hi, mid, ans, ok: false });
            lo = mid + 1;
          }
        }
        st.result = ans;
        snap(ans < n ? `Lower bound is index **${ans}** (\`a[${ans}] = ${st.a[ans].v}\`).` : `All elements are < ${args.target}, so lower bound is **n = ${n}**.`, { line: 5, ans, done: true, tone: 'good' });
      } else if (op === 'answer') {
        if (args.piles.some((p) => p <= 0)) throw new VizError('Every pile must be a positive whole number.');
        if (args.hours < args.piles.length) throw new VizError(`Max hours H must be at least the number of piles (${args.piles.length}).`);
        st.piles = args.piles.slice();
        let lo = 1, hi = Math.max(...st.piles), ans = hi;
        snap(`Search minimum speed \`k\` in \`[1..${hi}]\` to finish all ${st.piles.length} piles in ≤ **${args.hours}** hours.`, { line: 0, lo, hi, ans, H: args.hours });
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const hrs = st.piles.reduce((acc, p) => acc + Math.ceil(p / mid), 0);
          const feasible = hrs <= args.hours;
          if (feasible) {
            ans = mid;
            snap(`Try speed \`mid = ${mid}\`: needs **${hrs}h** ≤ ${args.hours}h (feasible!). Record \`best = ${mid}\` and try slower (\`hi = ${mid - 1}\`).`, { line: 4, lo, hi, mid, hrs, ans, H: args.hours, feasible: true });
            hi = mid - 1;
          } else {
            snap(`Try speed \`mid = ${mid}\`: needs **${hrs}h** > ${args.hours}h (too slow). Speed up (\`lo = ${mid + 1}\`).`, { line: 5, lo, hi, mid, hrs, ans, H: args.hours, feasible: false });
            lo = mid + 1;
          }
        }
        st.result = ans;
        snap(`Minimum feasible speed is **${ans}** units/hour — found in O(n log max(piles)).`, { line: 6, lo, hi, mid: ans, ans, H: args.hours, feasible: true, tone: 'good' });
      } else {
        const vals = args.matVals.slice().sort((a, b) => a - b);
        const C = vals.length >= 9 ? 4 : Math.max(2, Math.ceil(Math.sqrt(vals.length)));
        const R = Math.ceil(vals.length / C);
        while (vals.length < R * C) vals.push(vals[vals.length - 1] + 2);
        st.rows = R; st.cols = C; st.mat = [];
        for (let r = 0; r < R; r++) st.mat.push(vals.slice(r * C, (r + 1) * C));
        let lo = 0, hi = R * C - 1;
        snap(`Treat the ${R}×${C} sorted matrix as a 1D array \`[0..${hi}]\` to search for **${args.matTarget}**.`, { line: 0, lo, hi });
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const r = Math.floor(mid / C), c = mid % C;
          const v = st.mat[r][c];
          if (v === args.matTarget) {
            st.result = { found: true, r, c };
            snap(`\`mid = ${mid}\` → cell \`(${r}, ${c}) = ${v}\`. **Found** in O(log(R·C))!`, { line: 4, lo, hi, mid, r, c, found: true, tone: 'good' });
            return;
          }
          if (v < args.matTarget) {
            snap(`\`mid = ${mid}\` → \`mat[${r}][${c}] = ${v} < ${args.matTarget}\`: move right (\`lo = ${mid + 1}\`).`, { line: 5, lo, hi, mid, r, c });
            lo = mid + 1;
          } else {
            snap(`\`mid = ${mid}\` → \`mat[${r}][${c}] = ${v} > ${args.matTarget}\`: move left (\`hi = ${mid - 1}\`).`, { line: 5, lo, hi, mid, r, c });
            hi = mid - 1;
          }
        }
        st.result = { found: false, r: -1, c: -1 };
        snap(`\`lo > hi\`: **${args.matTarget}** is not in the matrix.`, { line: 6, lo, hi, tone: 'bad' });
      }
    },
    code: {},
    demo: [['lower', { list: [2, 5, 8, 8, 12, 16, 23, 38], target: 10 }]],
    view: { minW: 560, minH: 250 },
  });

  /* ============================================================
   * STEP 5: Strings (Palindrome, Anagram Balance, KMP LPS + Search)
   * ============================================================ */
  const STR_CODE = {
    palindrome: [
      'l = 0;  r = len(s) - 1',
      'while l < r:',
      '  if s[l] != s[r]: return false',
      '  l++;  r--',
      'return true',
    ],
    anagram: [
      'if len(s) != len(t): return false',
      'count = {}   // net frequency balance',
      'for i = 0 to len(s) - 1: count[s[i]]++; count[t[i]]--',
      'return all(v == 0 for v in count.values())',
    ],
    kmp: [
      'build lps[0..m-1]: length of longest proper prefix == suffix',
      'i = 0;  j = 0',
      'while i < len(text):',
      '  if text[i] == pat[j]: i++; j++   (match if j == m)',
      '  else if j > 0: j = lps[j - 1]   // reuse prefix, never backtrack i',
      '  else: i++',
    ],
  };

  DSA.viz.define('a2z-strings', {
    title: 'String Algorithms',
    blurb: 'Trace two-pointer palindrome checks, frequency-balance anagram checks, and KMP prefix fallback without backtracking.',
    variants: [
      { id: 'palindrome', label: 'Palindrome' },
      { id: 'anagram', label: 'Anagram Balance' },
      { id: 'kmp', label: 'KMP Pattern Match' },
    ],
    args: {
      word: { label: 'String', type: 'text', def: 'racecar', examples: ['racecar', 'level', 'bithub'] },
      s1: { label: 'String s', type: 'text', def: 'listen' },
      s2: { label: 'String t', type: 'text', def: 'silent' },
      text: { label: 'Text', type: 'text', def: 'ababcababd' },
      pat: { label: 'Pattern', type: 'text', def: 'ababd' },
    },
    ops: [
      { id: 'palindrome', label: 'Check Palindrome', uses: ['word'], only: ['palindrome'], primary: true },
      { id: 'anagram', label: 'Check Anagram', uses: ['s1', 's2'], only: ['anagram'], primary: true },
      { id: 'kmp', label: 'Run KMP', uses: ['text', 'pat'], only: ['kmp'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'palindrome') {
        const samples = ['radar', 'madam', 'deified', 'civic', 'algo', 'bithub', 'kayak', 'rotor'];
        return { word: samples[rand(0, samples.length - 1)] };
      }
      if (variant === 'anagram') {
        const pairs = [
          ['listen', 'silent'], ['anagram', 'nagaram'], ['heart', 'earth'],
          ['rat', 'car'], ['night', 'thing'], ['dusty', 'study'], ['code', 'cody'],
        ];
        const p = pairs[rand(0, pairs.length - 1)];
        return { s1: p[0], s2: p[1] };
      }
      const cases = [
        ['ababcababd', 'ababd'], ['aaabaabaaa', 'aabaa'], ['ababacabab', 'abac'],
        ['abcabdabce', 'abce'], ['aabaacaadaab', 'aada'], ['abxabcabcaby', 'abcaby'],
      ];
      const c = cases[rand(0, cases.length - 1)];
      return { text: c[0], pat: c[1] };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-strings');
      def.code = { [variant]: STR_CODE[variant] };
      return { variant, chars: [], s1: '', s2: '', bal: {}, keys: [], text: '', pat: '', lps: [], result: null };
    },
    summarize(st, m) {
      if (st.variant === 'palindrome') return `l=${m.l ?? '-'}, r=${m.r ?? '-'}, res=${st.result ?? '...'}`;
      if (st.variant === 'anagram') return `{ ${st.keys.map((k) => `${k}:${st.bal[k]}`).join(', ')} }`;
      return `lps=[${st.lps.join(',')}] i=${m.i ?? '-'} j=${m.j ?? '-'}`;
    },
    draw(st, m) {
      const nodes = [];
      if (st.variant === 'palindrome') {
        const marks = {};
        for (let i = 0; i < st.chars.length; i++) {
          if (m.matched && (i < m.l || i > m.r)) marks[i] = 'n-ok';
        }
        if (m.l != null) marks[m.l] = m.bad ? 'n-bad' : m.good ? 'n-ok' : 'n-hl';
        if (m.r != null) marks[m.r] = m.bad ? 'n-bad' : m.good ? 'n-ok' : 'n-hl';
        nodes.push(...D.cells(st.chars, { id: 'pal', cw: 48, marks }));
        if (m.l != null) nodes.push(D.tag('pl', 'L', m.l * 54, -46, 'down', 'n-ptr'));
        if (m.r != null) nodes.push(D.tag('pr', 'R', m.r * 54, 72, 'up', 'n-ptr2'));
        return { nodes };
      }
      if (st.variant === 'anagram') {
        const m1 = {}, m2 = {};
        if (m.idx != null) { m1[m.idx] = 'n-hl'; m2[m.idx] = 'n-cmp'; }
        nodes.push(D.text('ls1', 's', -38, 0, 't-accent', 'end'));
        nodes.push(...D.cells(st.s1.split(''), { id: 'a1', y: 0, cw: 42, marks: m1, index: false }));
        nodes.push(D.text('ls2', 't', -38, 56, 't-muted', 'end'));
        nodes.push(...D.cells(st.s2.split(''), { id: 'a2', y: 56, cw: 42, marks: m2, index: false }));
        nodes.push(D.text('lbal', 'balance', -38, 130, 't-accent', 'end'));
        st.keys.forEach((ch, idx) => {
          const v = st.bal[ch];
          nodes.push({ id: 'ab' + ch, shape: 'rect', x: idx * 54, y: 130, w: 46, h: 40, text: `${ch}:${v}`, cls: v === 0 ? 'n-ok' : 'n-cmp' });
        });
        return { nodes };
      }
      // KMP: text row, shifted pattern row, and LPS row
      const tMarks = {}, pMarks = {}, lMarks = {};
      if (m.matchStart != null) {
        for (let k = m.matchStart; k < m.matchStart + st.pat.length; k++) tMarks[k] = 'n-ok';
      } else if (m.i != null && m.i < st.text.length) {
        tMarks[m.i] = m.eq ? 'n-ok' : 'n-hl';
      }
      if (m.j != null && m.j < st.pat.length) pMarks[m.j] = m.eq ? 'n-ok' : 'n-cmp';
      if (m.lpsIdx != null) lMarks[m.lpsIdx] = 'n-hl';
      const shift = m.phase === 'match' && m.i != null && m.j != null ? Math.max(0, m.i - m.j) : 0;
      nodes.push(D.text('kt', 'text', -44, 0, 't-muted', 'end'));
      nodes.push(...D.cells(st.text.split(''), { id: 'ktc', x: 0, y: 0, cw: 40, gap: 4, marks: tMarks }));
      nodes.push(D.text('kp', 'pat', -44, 72, 't-accent', 'end'));
      nodes.push(...D.cells(st.pat.split(''), { id: 'kpc', x: shift * 44, y: 72, cw: 40, gap: 4, marks: pMarks, index: false }));
      nodes.push(D.text('kl', 'lps[]', -44, 136, 't-muted', 'end'));
      nodes.push(...D.cells(st.lps, { id: 'klc', x: 0, y: 136, cw: 40, gap: 4, marks: lMarks }));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-strings');
      def.code = { [op]: STR_CODE[op] };
      if (op === 'palindrome') {
        const s = String(args.word || '').trim().toLowerCase().slice(0, 12);
        if (!s.length) throw new VizError('Enter at least 1 character.');
        st.chars = s.split('');
        let l = 0, r = s.length - 1;
        snap(`Check whether \`"${s}"\` reads the same forwards and backwards using two pointers.`, { line: 0, l, r });
        while (l < r) {
          if (s[l] !== s[r]) {
            st.result = false;
            snap(`Mismatch: \`s[${l}] = '${s[l]}'\` ≠ \`s[${r}] = '${s[r]}'\` → **not a palindrome**.`, { line: 2, l, r, bad: true, tone: 'bad' });
            return;
          }
          snap(`Match: \`s[${l}] == s[${r}] == '${s[l]}'\`. Move inward.`, { line: 3, l, r, matched: true, good: true }, { hold: 0.75 });
          l++; r--;
        }
        st.result = true;
        snap(`Pointers met with all pairs equal: \`"${s}"\` **is a palindrome** (O(n) time, O(1) space).`, { line: 4, l, r, matched: true, good: true, tone: 'good' });
      } else if (op === 'anagram') {
        const s1 = String(args.s1 || '').trim().toLowerCase().slice(0, 10);
        const s2 = String(args.s2 || '').trim().toLowerCase().slice(0, 10);
        if (!s1 || !s2) throw new VizError('Enter both strings.');
        st.s1 = s1; st.s2 = s2; st.bal = {}; st.keys = [];
        if (s1.length !== s2.length) {
          st.result = false;
          snap(`Different lengths (${s1.length} vs ${s2.length}): cannot be anagrams.`, { line: 0, tone: 'bad' });
          return;
        }
        snap(`Scan \`s\` (+1) and \`t\` (−1) together into one character balance table.`, { line: 1 });
        for (let i = 0; i < s1.length; i++) {
          const a = s1[i], b = s2[i];
          if (!(a in st.bal)) { st.bal[a] = 0; st.keys.push(a); }
          if (!(b in st.bal)) { st.bal[b] = 0; st.keys.push(b); }
          st.bal[a] += 1;
          st.bal[b] -= 1;
          snap(`Index ${i}: \`+${a}\`, \`−${b}\` → balances updated.`, { line: 2, idx: i }, { hold: 0.7 });
        }
        const ok = st.keys.every((k) => st.bal[k] === 0);
        st.result = ok;
        snap(ok ? `Every character balance returned to **0**: \`"${s1}"\` and \`"${s2}"\` **are anagrams**!` : `Non-zero balances remain: **not anagrams**.`, { line: 3, tone: ok ? 'good' : 'bad' });
      } else {
        const text = String(args.text || '').trim().slice(0, 14);
        const pat = String(args.pat || '').trim().slice(0, 8);
        if (!text || !pat) throw new VizError('Enter both text and pattern.');
        st.text = text; st.pat = pat;
        const m = pat.length, n = text.length;
        st.lps = Array(m).fill(0);
        snap(`Phase 1: build the KMP \`lps[]\` (longest proper prefix-suffix) table for \`"${pat}"\`.`, { line: 0, phase: 'lps', lpsIdx: 0 });
        let len = 0, k = 1;
        while (k < m) {
          if (pat[k] === pat[len]) {
            len++; st.lps[k] = len;
            snap(`\`pat[${k}] == pat[${len - 1}] == '${pat[k]}'\` → \`lps[${k}] = ${len}\`.`, { line: 0, phase: 'lps', lpsIdx: k }, { hold: 0.65 });
            k++;
          } else if (len > 0) {
            len = st.lps[len - 1];
          } else {
            st.lps[k] = 0;
            snap(`No matching prefix for \`pat[${k}] = '${pat[k]}'\` → \`lps[${k}] = 0\`.`, { line: 0, phase: 'lps', lpsIdx: k }, { hold: 0.55 });
            k++;
          }
        }
        snap(`Phase 2: match \`"${pat}"\` against \`"${text}"\` using \`lps = [${st.lps.join(', ')}]\`.`, { line: 1, phase: 'match', i: 0, j: 0 });
        let i = 0, j = 0;
        while (i < n) {
          if (text[i] === pat[j]) {
            snap(`\`text[${i}] == pat[${j}] == '${text[i]}'\`: advance both pointers.`, { line: 3, phase: 'match', i, j, eq: true }, { hold: 0.6 });
            i++; j++;
            if (j === m) {
              const start = i - j;
              st.result = start;
              snap(`Full pattern **found at index ${start}** in O(n + m) time!`, { line: 3, phase: 'match', matchStart: start, tone: 'good' });
              return;
            }
          } else if (j > 0) {
            const nxt = st.lps[j - 1];
            snap(`Mismatch at \`text[${i}]='${text[i]}'\` vs \`pat[${j}]='${pat[j]}'\`: jump \`j\` from ${j} to \`lps[${j - 1}] = ${nxt}\` without moving \`i\` back!`, { line: 4, phase: 'match', i, j, eq: false });
            j = nxt;
          } else {
            snap(`Mismatch at \`j = 0\` (\`'${text[i]}' ≠ '${pat[0]}'\`): advance \`i\` to ${i + 1}.`, { line: 5, phase: 'match', i, j, eq: false }, { hold: 0.6 });
            i++;
          }
        }
        st.result = -1;
        snap(`Reached end of text: pattern \`"${pat}"\` **not found** (O(n + m)).`, { line: 5, phase: 'match', tone: 'bad' });
      }
    },
    code: {},
    demo: [['kmp', { text: 'ababcababd', pat: 'ababd' }]],
    view: { minW: 580, minH: 250 },
  });

  /* ============================================================
   * STEP 6: Linked List (Iterative Reversal, Fast/Slow Middle, Floyd Cycle)
   * ============================================================ */
  const LL_CODE = {
    reverse: [
      'prev = NULL;  cur = head',
      'while cur != NULL:',
      '  next = cur.next',
      '  cur.next = prev',
      '  prev = cur;  cur = next',
      'head = prev',
    ],
    fastslow: [
      'slow = head;  fast = head',
      'while fast != NULL and fast.next != NULL:',
      '  slow = slow.next          // +1 step',
      '  fast = fast.next.next     // +2 steps',
      'return slow   // middle node',
    ],
    cycle: [
      'slow = head;  fast = head',
      'while fast != NULL and fast.next != NULL:',
      '  slow = slow.next;  fast = fast.next.next',
      '  if slow == fast: return CYCLE DETECTED',
      'return NO CYCLE',
    ],
  };

  DSA.viz.define('a2z-linkedlist', {
    title: 'Linked List Pointer Patterns',
    blurb: 'Watch three-pointer in-place reversal, fast & slow middle finding, and Floyd’s cycle detection.',
    variants: [
      { id: 'reverse', label: 'Reverse List' },
      { id: 'fastslow', label: 'Middle (Fast & Slow)' },
      { id: 'cycle', label: "Floyd's Cycle" },
    ],
    args: {
      list: { label: 'Node values', type: 'list', def: '10, 20, 30, 40, 50', max: 7 },
      cycleAt: { label: 'Cycle back to index (-1 = none)', type: 'int', def: 1, min: -1, max: 6 },
    },
    ops: [
      { id: 'reverse', label: 'Reverse List', uses: ['list'], only: ['reverse'], primary: true },
      { id: 'fastslow', label: 'Find Middle', uses: ['list'], only: ['fastslow'], primary: true },
      { id: 'cycle', label: 'Detect Cycle', uses: ['list', 'cycleAt'], only: ['cycle'], primary: true },
    ],
    randomize(variant) {
      const len = rand(4, 6);
      const list = Array.from({ length: len }, () => rand(5, 89));
      if (variant === 'cycle') {
        const cycleAt = Math.random() < 0.7 ? rand(0, len - 2) : -1;
        return { list, cycleAt };
      }
      return { list };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-linkedlist');
      def.code = { [variant]: LL_CODE[variant] };
      return { variant, a: [], cycleAt: -1, result: null };
    },
    summarize(st, m) {
      const vals = st.a.map((x) => x.v).join(' -> ');
      if (st.variant === 'reverse') return `rev=${m.rev ?? 0}/${st.a.length} | ${vals}`;
      if (st.variant === 'fastslow') return `slow=${m.slow ?? '-'}, fast=${m.fast ?? '-'} | ${vals}`;
      return `slow=${m.slow ?? '-'}, fast=${m.fast ?? '-'}, cycleAt=${st.cycleAt}`;
    },
    draw(st, m) {
      const nodes = [], edges = [], gap = 112, n = st.a.length;
      const id = (it) => 'll' + it.k;
      const rev = m.rev == null ? -1 : m.rev;
      st.a.forEach((it, i) => {
        nodes.push(D.lnode(id(it), it.v, i * gap, 0, (m.hl && m.hl[i]) || ''));
        if (st.variant === 'reverse') {
          if (i < rev) {
            edges.push({ id: id(it) + '>n', from: id(it), to: i === 0 ? 'nullL' : id(st.a[i - 1]), fa: [-25, 0], cls: 'e-ok' });
          } else {
            edges.push(D.next(id(it), i < n - 1 ? id(st.a[i + 1]) : 'nullR', ''));
          }
        } else if (st.variant === 'cycle' && i === n - 1 && st.cycleAt >= 0 && st.cycleAt < n) {
          edges.push({ id: id(it) + '>cyc', from: id(it), to: id(st.a[st.cycleAt]), fa: [25, 10], ta: [0, 22], bend: -68, cls: 'e-alt' });
        } else {
          edges.push(D.next(id(it), i < n - 1 ? id(st.a[i + 1]) : 'nullR', ''));
        }
      });
      if (!(st.variant === 'cycle' && st.cycleAt >= 0 && st.cycleAt < n)) {
        nodes.push(D.text('nullR', 'NULL', n * gap - 10, 0, 't-null'));
      }
      if (rev >= 0) nodes.push(D.text('nullL', 'NULL', -gap + 28, 0, 't-null'));
      const headIdx = m.head == null ? 0 : m.head;
      if (n > 0) nodes.push(D.tag('head', 'head', headIdx * gap, -42, 'down', 'n-ptr'));
      if (m.prev != null) nodes.push(D.tag('pp', 'prev', m.prev < 0 ? -gap + 28 : m.prev * gap, 46, 'up', 'n-ptr3'));
      if (m.cur != null) nodes.push(D.tag('pc', 'cur', m.cur >= n ? n * gap - 10 : m.cur * gap, 46 + (m.cur === m.prev ? 26 : 0), 'up', 'n-ptr'));
      if (m.slow != null && m.slow < n) nodes.push(D.tag('ps', 'slow', m.slow * gap, 46, 'up', 'n-good'));
      if (m.fast != null) {
        const fx = m.fast >= n ? n * gap - 10 : m.fast * gap;
        nodes.push(D.tag('pf', 'fast', fx, 46 + (m.fast === m.slow ? 28 : 0), 'up', 'n-ptr2'));
      }
      return { nodes, edges };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-linkedlist');
      def.code = { [op]: LL_CODE[op] };
      if (args.list.length < 2) throw new VizError('Provide at least 2 node values.');
      st.a = args.list.map((v, k) => ({ v, k }));
      const n = st.a.length;
      if (op === 'reverse') {
        snap('Initialize `prev = NULL`, `cur = head`.', { line: 0, rev: 0, prev: -1, cur: 0 });
        for (let i = 0; i < n; i++) {
          snap(`Reverse link of node \`${st.a[i].v}\`: save \`next\`, then point \`cur.next = prev\`.`, { line: 3, rev: i + 1, prev: i - 1, cur: i, hl: { [i]: 'n-hl' } });
          snap(`Slide \`prev = ${st.a[i].v}\` and advance \`cur\`.`, { line: 4, rev: i + 1, prev: i, cur: i + 1 }, { hold: 0.7 });
        }
        st.a.reverse();
        st.result = st.a.map((x) => x.v);
        snap(`Reversed in O(n) time, O(1) space: \`${st.result.join(' → ')}\`.`, { line: 5, head: 0, tone: 'good' });
      } else if (op === 'fastslow') {
        let slow = 0, fast = 0;
        snap('Place both `slow` and `fast` at `head`. Each iteration `slow` moves +1 and `fast` moves +2.', { line: 0, slow, fast, hl: { 0: 'n-cmp' } });
        while (fast < n && fast + 1 < n) {
          slow += 1;
          fast += 2;
          snap(`Advance: \`slow\` → index ${slow} (${st.a[slow].v}), \`fast\` → ${fast < n ? 'index ' + fast + ' (' + st.a[fast].v + ')' : 'NULL'}.`, { line: 3, slow, fast, hl: { [slow]: 'n-hl', ...(fast < n ? { [fast]: 'n-cmp' } : {}) } });
        }
        st.result = { index: slow, value: st.a[slow].v };
        snap(`\`fast\` reached the end: **middle node is index ${slow} (value ${st.a[slow].v})** in one pass!`, { line: 4, slow, fast, hl: { [slow]: 'n-ok' }, tone: 'good' });
      } else {
        const cyc = args.cycleAt >= n ? n - 1 : args.cycleAt;
        st.cycleAt = cyc;
        const nextIdx = (idx) => {
          if (idx == null || idx >= n) return null;
          if (idx === n - 1) return cyc >= 0 ? cyc : null;
          return idx + 1;
        };
        let slow = 0, fast = 0, steps = 0;
        snap(cyc >= 0 ? `List tail links back to index ${cyc} (${st.a[cyc].v}). Start \`slow\` and \`fast\` at \`head\`.` : 'Tail points to `NULL` (no cycle). Start `slow` and `fast` at `head`.', { line: 0, slow, fast });
        while (fast != null && nextIdx(fast) != null && steps < n * 3 + 4) {
          slow = nextIdx(slow);
          fast = nextIdx(nextIdx(fast));
          steps++;
          if (fast != null && slow === fast) {
            st.result = { hasCycle: true, meet: slow };
            snap(`\`slow == fast\` at index ${slow} (value ${st.a[slow].v}) after ${steps} step(s): **cycle detected** in O(1) space!`, { line: 3, slow, fast, hl: { [slow]: 'n-ok' }, tone: 'good' });
            return;
          }
          snap(`Step ${steps}: \`slow\` → ${slow} (${st.a[slow].v}), \`fast\` → ${fast == null ? 'NULL' : fast + ' (' + st.a[fast].v + ')'}.`, { line: 2, slow, fast: fast == null ? n : fast, hl: { [slow]: 'n-hl', ...(fast != null ? { [fast]: 'n-cmp' } : {}) } }, { hold: 0.7 });
        }
        st.result = { hasCycle: false, meet: -1 };
        snap('`fast` reached `NULL`: **no cycle** in this linked list.', { line: 4, slow, fast: n, tone: 'bad' });
      }
    },
    code: {},
    demo: [['reverse', { list: [10, 20, 30, 40, 50] }]],
    view: { minW: 580, minH: 230 },
  });

  /* ============================================================
   * STEP 7: Recursion & Backtracking (Subsequences, Permutations, N-Queens)
   * ============================================================ */
  const REC_CODE = {
    subsets: [
      'dfs(idx, path):',
      '  if idx == n: record copy of path; return',
      '  path.push(a[idx]);  dfs(idx + 1, path)   // pick',
      '  path.pop();         dfs(idx + 1, path)   // skip',
    ],
    permute: [
      'bt(pos):',
      '  if pos == n: record copy of a; return',
      '  for i = pos to n - 1:',
      '    swap(a[pos], a[i]);  bt(pos + 1)',
      '    swap(a[pos], a[i])   // backtrack undo',
    ],
    nqueens: [
      'solve(row):',
      '  if row == N: return true   // all N queens placed',
      '  for col = 0 to N - 1:',
      '    if safe(row, col):',
      '      board[row] = col;  if solve(row + 1): return true',
      '      board[row] = -1    // backtrack',
    ],
  };

  DSA.viz.define('a2z-recursion', {
    title: 'Recursion & Backtracking',
    blurb: 'Watch choose → explore → undo in action across subsequences, permutations, and N-Queens.',
    variants: [
      { id: 'subsets', label: 'Subsequences (2ⁿ)' },
      { id: 'permute', label: 'Permutations (n!)' },
      { id: 'nqueens', label: 'N-Queens Board' },
    ],
    args: {
      subList: { label: 'Elements (2–4)', type: 'list', def: '1, 2, 3', max: 4 },
      permList: { label: 'Elements (2–3)', type: 'list', def: '1, 2, 3', max: 3 },
      boardN: { label: 'Board size N (4–5)', type: 'int', def: 4, min: 4, max: 5 },
    },
    ops: [
      { id: 'subsets', label: 'Generate Subsequences', uses: ['subList'], only: ['subsets'], primary: true },
      { id: 'permute', label: 'Generate Permutations', uses: ['permList'], only: ['permute'], primary: true },
      { id: 'nqueens', label: 'Solve N-Queens', uses: ['boardN'], only: ['nqueens'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'subsets') {
        const len = rand(2, 3);
        const s = new Set();
        while (s.size < len) s.add(rand(1, 9));
        return { subList: [...s] };
      }
      if (variant === 'permute') {
        const s = new Set();
        while (s.size < 3) s.add(rand(1, 9));
        return { permList: [...s] };
      }
      return { boardN: 4 };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-recursion');
      def.code = { [variant]: REC_CODE[variant] };
      return { variant, a: [], path: [], subsets: [], perms: [], boardN: 4, queens: [], result: null };
    },
    summarize(st, m) {
      if (st.variant === 'subsets') return `path=[${st.path.join(',')}] · collected=${st.subsets.length}`;
      if (st.variant === 'permute') return `arr=[${st.a.map((x) => x.v).join(',')}] · perms=${st.perms.length}`;
      return `queens=[${st.queens.map((c) => (c < 0 ? '.' : c)).join(',')}]`;
    },
    draw(st, m) {
      const nodes = [];
      if (st.variant === 'subsets') {
        nodes.push(D.text('sl', 'Input', -48, 0, 't-muted', 'end'));
        const marks = {};
        if (m.idx != null && m.idx < st.a.length) marks[m.idx] = 'n-hl';
        nodes.push(...D.cells(st.a, { id: 'sa', cw: 46, marks }));
        nodes.push(D.text('pl', 'Path', -48, 76, 't-accent', 'end'));
        if (st.path.length) nodes.push(...D.cells(st.path, { id: 'sp', y: 76, cw: 46, index: false, marks: Object.fromEntries(st.path.map((_, i) => [i, 'n-alt'])) }));
        else nodes.push({ id: 'sp-empty', shape: 'rect', x: 0, y: 76, w: 60, h: 38, text: '∅', cls: 'n-empty' });
        nodes.push(D.text('cl', `Collected (${st.subsets.length})`, -48, 146, 't-good', 'end'));
        const shown = st.subsets.slice(-8);
        shown.forEach((sub, i) => {
          nodes.push({ id: 'sc' + i, shape: 'rect', x: i * 68, y: 146, w: 62, h: 34, text: '[' + sub.join(',') + ']', cls: i === shown.length - 1 && m.added ? 'n-ok' : '' });
        });
        return { nodes };
      }
      if (st.variant === 'permute') {
        const marks = {};
        if (m.pos != null) for (let i = 0; i < m.pos; i++) marks[i] = 'n-ok';
        if (m.swap) m.swap.forEach((i) => { marks[i] = 'n-hl'; });
        nodes.push(...D.cells(st.a, { id: 'pm', cw: 52, marks }));
        if (m.pos != null && m.pos < st.a.length) nodes.push(D.tag('ppos', 'pos=' + m.pos, m.pos * 58, -46, 'down', 'n-ptr'));
        nodes.push(D.text('plbl', `Permutations (${st.perms.length})`, -48, 96, 't-accent', 'end'));
        st.perms.forEach((p, i) => {
          nodes.push({ id: 'pr' + i, shape: 'rect', x: i * 74, y: 96, w: 66, h: 36, text: '[' + p.join(',') + ']', cls: i === st.perms.length - 1 && m.added ? 'n-ok' : 'n-alt' });
        });
        return { nodes };
      }
      // N-Queens board
      const N = st.boardN, cs = 48;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const isQ = st.queens[r] === c;
          const isTry = m.tryR === r && m.tryC === c;
          let cls = (r + c) % 2 === 0 ? '' : 'n-empty';
          if (isQ) cls = 'n-ok';
          if (isTry) cls = m.conflict ? 'n-bad' : 'n-hl';
          nodes.push({ id: `q_${r}_${c}`, shape: 'rect', x: c * cs, y: r * cs, w: cs - 4, h: cs - 4, text: isQ ? '♛' : isTry ? (m.conflict ? '×' : '?') : '', rx: 6, cls });
        }
      }
      nodes.push(D.text('qt', `${N}-Queens Backtracking`, ((N - 1) * cs) / 2, -38, 't-accent'));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-recursion');
      def.code = { [op]: REC_CODE[op] };
      if (op === 'subsets') {
        const list = args.subList.slice(0, 4);
        if (!list.length) throw new VizError('Provide 1 to 4 elements.');
        st.a = list.map((v, k) => ({ v, k }));
        st.path = []; st.subsets = [];
        snap(`Generate all 2^${list.length} = **${1 << list.length}** subsequences by branching Pick / Skip at each index.`, { line: 0, idx: 0 });
        const dfs = (idx) => {
          if (idx === list.length) {
            st.subsets.push(st.path.slice());
            snap(`Base case \`idx == ${list.length}\`: record subsequence \`[${st.path.join(', ')}]\`.`, { line: 1, idx, added: true, tone: 'good' }, { hold: 0.7 });
            return;
          }
          st.path.push(list[idx]);
          snap(`**Pick** \`a[${idx}] = ${list[idx]}\` → path is \`[${st.path.join(', ')}]\`.`, { line: 2, idx }, { hold: 0.6 });
          dfs(idx + 1);
          st.path.pop();
          snap(`**Backtrack & skip** \`a[${idx}] = ${list[idx]}\` → path is \`[${st.path.join(', ')}]\`.`, { line: 3, idx }, { hold: 0.6 });
          dfs(idx + 1);
        };
        dfs(0);
        st.result = st.subsets.slice();
        snap(`Done: generated all **${st.subsets.length}** (= 2^${list.length}) subsequences.`, { line: 1, tone: 'good' });
      } else if (op === 'permute') {
        const list = args.permList.slice(0, 3);
        if (list.length < 2) throw new VizError('Provide 2 or 3 elements.');
        st.a = list.map((v, k) => ({ v, k }));
        st.perms = [];
        snap(`Fix one position at a time by swapping choices into \`pos\`, recursing, and undoing the swap.`, { line: 0, pos: 0 });
        const bt = (pos) => {
          if (pos === st.a.length) {
            const p = st.a.map((x) => x.v);
            st.perms.push(p);
            snap(`Base case: record permutation \`[${p.join(', ')}]\`.`, { line: 1, pos, added: true, tone: 'good' }, { hold: 0.75 });
            return;
          }
          for (let i = pos; i < st.a.length; i++) {
            const tmp = st.a[pos]; st.a[pos] = st.a[i]; st.a[i] = tmp;
            snap(`Choose \`${st.a[pos].v}\` for \`pos = ${pos}\` (swap indices ${pos} and ${i}).`, { line: 3, pos, swap: [pos, i] }, { hold: 0.6 });
            bt(pos + 1);
            const tmp2 = st.a[pos]; st.a[pos] = st.a[i]; st.a[i] = tmp2;
            if (i !== pos) snap(`Backtrack: restore indices ${pos} and ${i}.`, { line: 4, pos, swap: [pos, i] }, { hold: 0.5 });
          }
        };
        bt(0);
        st.result = st.perms.slice();
        snap(`Done: generated all **${st.perms.length}** (= ${list.length}!) permutations.`, { line: 1, tone: 'good' });
      } else {
        const N = args.boardN;
        st.boardN = N;
        st.queens = Array(N).fill(-1);
        const safe = (row, col) => {
          for (let r = 0; r < row; r++) {
            const c = st.queens[r];
            if (c === col || Math.abs(c - col) === Math.abs(r - row)) return false;
          }
          return true;
        };
        snap(`Place ${N} non-attacking queens on a ${N}×${N} board, one per row.`, { line: 0 });
        const solve = (row) => {
          if (row === N) return true;
          for (let col = 0; col < N; col++) {
            if (safe(row, col)) {
              st.queens[row] = col;
              snap(`Row ${row}, Col ${col} is safe — place queen ♛.`, { line: 4, tryR: row, tryC: col }, { hold: 0.65 });
              if (solve(row + 1)) return true;
              st.queens[row] = -1;
              snap(`Dead end below row ${row}: remove queen from (${row}, ${col}) and backtrack.`, { line: 5, tryR: row, tryC: col, conflict: true }, { hold: 0.6 });
            } else {
              snap(`Row ${row}, Col ${col} is attacked by an earlier queen — skip.`, { line: 3, tryR: row, tryC: col, conflict: true }, { hold: 0.45 });
            }
          }
          return false;
        };
        solve(0);
        st.result = st.queens.slice();
        snap(`Solution found! Queens at columns \`[${st.queens.join(', ')}]\` — zero row, column, or diagonal conflicts.`, { line: 1, tone: 'good' });
      }
    },
    code: {},
    demo: [['nqueens', { boardN: 4 }]],
    view: { minW: 540, minH: 260 },
  });

  /* ============================================================
   * STEP 8: Bit Manipulation (XOR Single Number, Power of 2, Count Set Bits)
   * ============================================================ */
  const BITS_CODE = {
    xor: [
      'acc = 0',
      'for each x in array:',
      '  acc = acc ^ x   // a ^ a == 0,  a ^ 0 == a',
      'return acc        // the single unpaired number',
    ],
    pow2: [
      'if n <= 0: return false',
      'clear lowest set bit: res = n & (n - 1)',
      'return res == 0   // power of 2 has exactly one 1-bit',
    ],
    countbits: [
      'count = 0;  cur = n',
      'while cur > 0:',
      '  cur = cur & (cur - 1)   // clears lowest set bit',
      '  count = count + 1',
      'return count',
    ],
  };

  DSA.viz.define('a2z-bits', {
    title: 'Bit Manipulation',
    blurb: 'Inspect 8-bit binary lanes directly: XOR cancellation, Power-of-2 check, and Brian Kernighan’s set-bit counter.',
    variants: [
      { id: 'xor', label: 'XOR Single Number' },
      { id: 'pow2', label: 'Power of 2 Check' },
      { id: 'countbits', label: 'Count Set Bits' },
    ],
    args: {
      xorList: { label: 'Paired array + 1 single (0–255)', type: 'list', def: '4, 1, 2, 1, 2', max: 9 },
      num: { label: 'Number n (0–255)', type: 'int', def: 16, min: 0, max: 255 },
      cnum: { label: 'Number n (0–255)', type: 'int', def: 29, min: 0, max: 255 },
    },
    ops: [
      { id: 'xor', label: 'Find Single via XOR', uses: ['xorList'], only: ['xor'], primary: true },
      { id: 'pow2', label: 'Check Power of 2', uses: ['num'], only: ['pow2'], primary: true },
      { id: 'countbits', label: 'Count Set Bits', uses: ['cnum'], only: ['countbits'], primary: true },
    ],
    randomize(variant) {
      if (variant === 'xor') {
        const pairs = rand(2, 3);
        const used = new Set();
        const arr = [];
        while (used.size < pairs) {
          const v = rand(1, 63);
          if (!used.has(v)) { used.add(v); arr.push(v, v); }
        }
        let single = rand(1, 63);
        while (used.has(single)) single = rand(1, 63);
        arr.push(single);
        for (let i = arr.length - 1; i > 0; i--) { const j = rand(0, i); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return { xorList: arr };
      }
      if (variant === 'pow2') {
        const powers = [1, 2, 4, 8, 16, 32, 64, 128];
        const num = Math.random() < 0.55 ? powers[rand(0, powers.length - 1)] : rand(3, 120);
        return { num };
      }
      return { cnum: rand(1, 250) };
    },
    create(variant) {
      const def = DSA.viz.get('a2z-bits');
      def.code = { [variant]: BITS_CODE[variant] };
      return { variant, arr: [], acc: 0, n: 0, cur: 0, count: 0, result: null };
    },
    summarize(st, m) {
      if (st.variant === 'xor') return `acc=${st.acc} (${toBits8(st.acc).join('')})`;
      if (st.variant === 'pow2') return `n=${st.n} (${toBits8(st.n).join('')}), res=${m.res ?? '-'}`;
      return `cur=${st.cur} (${toBits8(st.cur).join('')}), count=${st.count}`;
    },
    draw(st, m) {
      const nodes = [];
      const bitRow = (prefix, label, val, y, hlFn) => {
        nodes.push(D.text(prefix + 'l', `${label} = ${val}`, -58, y, 't-accent', 'end'));
        const bits = toBits8(val);
        bits.forEach((b, i) => {
          const cls = hlFn ? hlFn(b, i) : (b === '1' ? 'n-alt' : '');
          nodes.push({ id: prefix + i, shape: 'rect', x: i * 44, y, w: 38, h: 36, text: b, sub: y === 0 ? `2^${7 - i}` : undefined, cls });
        });
      };
      if (st.variant === 'xor') {
        st.arr.forEach((v, i) => {
          nodes.push({ id: 'xa' + i, shape: 'rect', x: i * 48, y: -66, w: 42, h: 34, text: v, cls: m.idx === i ? 'n-hl' : (m.idx != null && i < m.idx ? 'n-dim' : '') });
        });
        nodes.push(D.text('xal', 'array', -58, -66, 't-muted', 'end'));
        bitRow('xb1', 'acc', m.prevAcc != null ? m.prevAcc : st.acc, 0);
        if (m.val != null) bitRow('xb2', 'x', m.val, 56, (b) => (b === '1' ? 'n-cmp' : ''));
        bitRow('xb3', 'acc^x', st.acc, 118, (b) => (b === '1' ? 'n-ok' : ''));
        return { nodes };
      }
      if (st.variant === 'pow2') {
        bitRow('p1', 'n', st.n, 0, (b) => (b === '1' ? 'n-hl' : ''));
        if (m.showSub) bitRow('p2', 'n-1', Math.max(0, st.n - 1), 62, (b) => (b === '1' ? 'n-cmp' : ''));
        if (m.res != null) bitRow('p3', 'n&(n-1)', m.res, 124, (b) => (b === '1' ? 'n-bad' : 'n-ok'));
        return { nodes };
      }
      // countbits
      bitRow('c1', 'cur', m.before != null ? m.before : st.cur, 0, (b) => (b === '1' ? 'n-hl' : ''));
      if (m.before != null && m.before > 0) {
        bitRow('c2', 'cur-1', m.before - 1, 62, (b) => (b === '1' ? 'n-cmp' : ''));
        bitRow('c3', 'next', st.cur, 124, (b) => (b === '1' ? 'n-alt' : ''));
      }
      nodes.push(D.text('ccnt', `set bits counted so far = ${st.count}`, 154, 178, 't-good'));
      return { nodes };
    },
    run(st, op, args, snap) {
      const def = DSA.viz.get('a2z-bits');
      def.code = { [op]: BITS_CODE[op] };
      if (op === 'xor') {
        if (args.xorList.some((x) => x < 0 || x > 255)) throw new VizError('Use integers from 0 to 255.');
        st.arr = args.xorList.slice();
        st.acc = 0;
        snap('Start with `acc = 0`. Identical numbers cancel (`x ^ x = 0`), leaving only the unpaired value.', { line: 0, prevAcc: 0 });
        for (let i = 0; i < st.arr.length; i++) {
          const prev = st.acc;
          const x = st.arr[i];
          st.acc = prev ^ x;
          snap(`XOR with \`a[${i}] = ${x}\`: \`${prev} ^ ${x} = ${st.acc}\` (\`${toBits8(st.acc).join('')}\`).`, { line: 2, idx: i, prevAcc: prev, val: x }, { hold: 0.85 });
        }
        st.result = st.acc;
        snap(`All duplicates cancelled out! Remaining single number is **${st.acc}** (O(n) time, O(1) space).`, { line: 3, prevAcc: st.acc, tone: 'good' });
      } else if (op === 'pow2') {
        st.n = args.num;
        if (st.n <= 0) {
          st.result = false;
          snap(`\`n = ${st.n} <= 0\`: powers of 2 must be positive → **false**.`, { line: 0, tone: 'bad' });
          return;
        }
        snap(`Inspect \`n = ${st.n}\` in binary: \`${toBits8(st.n).join('')}\`. A power of 2 has **exactly one** \`1\`-bit.`, { line: 1 });
        snap(`Compute \`n - 1 = ${st.n - 1}\` (\`${toBits8(st.n - 1).join('')}\`): flips the lowest \`1\`-bit to \`0\` and all trailing \`0\`s to \`1\`.`, { line: 1, showSub: true });
        const res = st.n & (st.n - 1);
        const isPow = res === 0;
        st.result = isPow;
        snap(`\`${st.n} & ${st.n - 1} = ${res}\` → **${st.n} ${isPow ? 'IS' : 'is NOT'} a power of 2** (O(1) time).`, { line: 2, showSub: true, res, tone: isPow ? 'good' : 'bad' });
      } else {
        st.n = args.cnum;
        st.cur = args.cnum;
        st.count = 0;
        snap(`Count set bits in \`n = ${st.n}\` (\`${toBits8(st.n).join('')}\`) using Brian Kernighan's trick.`, { line: 0 });
        while (st.cur > 0) {
          const before = st.cur;
          st.cur = before & (before - 1);
          st.count += 1;
          snap(`Iteration ${st.count}: \`${before} & ${before - 1} = ${st.cur}\` clears the lowest set bit → \`count = ${st.count}\`.`, { line: 2, before }, { hold: 0.85 });
        }
        st.result = st.count;
        snap(`\`cur == 0\`: **${st.n}** has **${st.count}** set bit(s), found in exactly ${st.count} iteration(s)!`, { line: 4, tone: 'good' });
      }
    },
    code: {},
    demo: [['xor', { xorList: [4, 1, 2, 1, 2] }]],
    view: { minW: 540, minH: 260 },
  });
})();
