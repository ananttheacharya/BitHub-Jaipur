/* ============================================================
 * viz/timeline.js — Reusable frame-recording timeline engine
 * with Play/Pause, Step Forward/Back, Scrub slider, Speed
 * (0.5x / 1x / 2x), Reset/Randomize, Captioned operation,
 * and automatic/manual Stepped Execution Table for
 * prefers-reduced-motion.
 * ============================================================ */
(function () {
  'use strict';
  const DSA = (window.DSA = window.DSA || {});
  const { h, icon, fill } = DSA.UI;

  /** Check system reduced-motion preference safely (works in Node tests too). */
  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }
  DSA.prefersReducedMotion = prefersReducedMotion;

  /** Fallback concise state summary extracted from a drawn frame when def.summarize is absent. */
  function fallbackSummary(st, frame) {
    if (st && Array.isArray(st.a) && st.a.length && st.a.every((x) => x != null)) {
      const vals = st.a.map((x) => (typeof x === 'object' && 'v' in x ? x.v : x));
      return '[' + vals.join(', ') + ']';
    }
    const items = (frame && frame.nodes || [])
      .filter((n) => (n.shape === 'bar' || n.shape === 'rect' || n.shape === 'circle') && n.text != null && n.text !== '')
      .slice(0, 14)
      .map((n) => String(n.text));
    return items.length ? items.join(' · ') : '—';
  }

  /**
   * Record every frame emitted by a real algorithm run of `vizId`.
   * Returns { st, frames, def, variant, op, args }.
   */
  function recordViz(vizId, variant, op, args, existingState) {
    const def = DSA.viz.get(vizId);
    if (!def) throw new Error('Visualizer not found: ' + vizId);
    const v = variant != null ? variant : (def.variants ? def.variants[0].id : null);
    const st = existingState || def.create(v);
    const frames = [];
    const snap = (noteText, marks, extra) => {
      marks = marks || {};
      const drawn = def.draw(st, marks);
      const summary = typeof def.summarize === 'function'
        ? def.summarize(st, marks, drawn)
        : (marks.summary != null ? marks.summary : fallbackSummary(st, drawn));
      frames.push(Object.assign(
        { note: noteText || '', line: marks.line, op, tone: marks.tone || '', stateSummary: String(summary) },
        drawn,
        extra
      ));
    };
    def.run(st, op, args || {}, snap);
    if (!frames.length) snap('');
    return { st, frames, def, variant: v, op, args: args || {} };
  }
  DSA.recordViz = recordViz;

  /** Build plain-data rows for the stepped execution table (testable headlessly). */
  function buildSteppedRows(frames) {
    return (frames || []).map((fr, idx) => ({
      step: idx + 1,
      note: fr.note || '',
      state: fr.stateSummary || '—',
      tone: fr.tone || '',
    }));
  }
  DSA.buildSteppedRows = buildSteppedRows;

  /**
   * Headless-friendly Timeline state controller.
   * Manages frame list, cursor, speed, play/pause, and table-mode flag.
   */
  class Timeline {
    constructor(opts) {
      this.opts = Object.assign({
        speed: 1,
        tableMode: prefersReducedMotion(),
        onFrame() {},
        onState() {},
        onMode() {},
      }, opts);
      this.frames = [];
      this.index = 0;
      this.speed = this.opts.speed;
      this.tableMode = !!this.opts.tableMode;
      this.playing = false;
      this._timer = 0;
    }
    load(frames, o) {
      o = o || {};
      this.pause();
      this.frames = frames || [];
      this.index = 0;
      this.emitFrame(true);
      const shouldAutoplay = o.autoplay === true && !this.tableMode && !prefersReducedMotion() && this.frames.length > 1;
      if (shouldAutoplay) this.play();
    }
    setTableMode(on) {
      this.tableMode = !!on;
      if (this.tableMode) this.pause();
      this.opts.onMode(this.tableMode);
      this.emitFrame(true);
    }
    setSpeed(v) {
      const n = Number(v);
      if (n > 0) this.speed = n;
      if (this.playing) this._queue();
    }
    seek(i) {
      this.pause();
      if (!this.frames.length) return;
      this.index = Math.max(0, Math.min(this.frames.length - 1, i));
      this.emitFrame(false);
    }
    step(delta) {
      this.seek(this.index + delta);
    }
    play() {
      if (this.tableMode || prefersReducedMotion() || this.frames.length <= 1) return;
      if (this.index >= this.frames.length - 1) {
        this.index = 0;
        this.emitFrame(true);
      }
      this.playing = true;
      this.opts.onState(true);
      this._queue();
    }
    pause() {
      clearTimeout(this._timer);
      if (this.playing) {
        this.playing = false;
        this.opts.onState(false);
      }
    }
    toggle() {
      if (this.playing) this.pause();
      else this.play();
    }
    _queue() {
      clearTimeout(this._timer);
      const fr = this.frames[this.index] || {};
      const delay = (1050 * (fr.hold || 1)) / this.speed;
      this._timer = setTimeout(() => {
        if (!this.playing) return;
        if (this.index >= this.frames.length - 1) {
          this.playing = false;
          this.opts.onState(false);
          return;
        }
        this.index += 1;
        this.emitFrame(false);
        this._queue();
      }, delay);
    }
    emitFrame(instant) {
      const fr = this.frames[this.index];
      if (!fr) return;
      this.opts.onFrame(fr, this.index, this.frames.length, instant);
    }
    destroy() {
      this.pause();
    }
  }
  DSA.Timeline = Timeline;

  /**
   * Mount a full interactive Timeline visualizer panel into `host`.
   * opts:
   *   variant       initial variant id
   *   variants      optional subset of variant ids to show
   *   autoplay      boolean (default false in reduced motion, true otherwise when autorun is set)
   *   autorun       boolean (default true: immediately runs default op so user sees live frames)
   * Returns { destroy(), timeline, setTableMode(bool), randomize() }.
   */
  DSA.mountTimeline = function (host, vizId, opts) {
    const def = DSA.viz.get(vizId);
    opts = Object.assign({ autorun: true }, opts);
    if (!def) {
      host.appendChild(h('p', { class: 'muted' }, 'Visualizer not found: ' + vizId));
      return { destroy() {} };
    }

    const allowedVariants = def.variants
      ? (opts.variants ? def.variants.filter((v) => opts.variants.includes(v.id)) : def.variants)
      : null;
    let variant = opts.variant || (allowedVariants && allowedVariants[0] ? allowedVariants[0].id : null);
    let state = null;
    let view = null;
    let codeLines = [];
    let codeOp = null;
    let rowEls = [];

    const controls = h('div', { class: 'viz-controls tl-controls' });
    const stageBox = h('div', { class: 'viz-stage tl-stage' });
    const tableBox = h('div', { class: 'tl-table-wrap', role: 'region', 'aria-label': 'Stepped execution table' });
    const note = h('div', { class: 'viz-note', 'aria-live': 'polite' });
    const bar = h('div', { class: 'viz-bar tl-bar' });
    const codeBox = h('div', { class: 'viz-code' });

    const root = h('div', { class: 'viz viz-full tl-root' },
      controls,
      h('div', { class: 'viz-body' },
        h('div', { class: 'viz-main' }, stageBox, tableBox, note, bar),
        codeBox));
    host.appendChild(root);

    const stage = new DSA.Stage(stageBox);
    const fitView = (frames) => {
      const cfg = Object.assign({ minW: 600, minH: 260, pad: 26 }, def.view || {});
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const fr of frames) {
        const b = DSA.bbox(fr);
        x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]);
        x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
      }
      if (x0 === Infinity) return [-300, -130, cfg.minW, cfg.minH];
      const w = Math.max(x1 - x0 + cfg.pad * 2, cfg.minW);
      const hh = Math.max(y1 - y0 + cfg.pad * 2, cfg.minH);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      return [cx - w / 2, cy - hh / 2, w, hh];
    };

    const btnPrev = h('button', { class: 'viz-tbtn', type: 'button', title: 'Step back', 'aria-label': 'Step back', onclick: () => tl.step(-1) }, icon('stepb'));
    const btnPlay = h('button', { class: 'viz-tbtn primary', type: 'button', title: 'Play', 'aria-label': 'Play or pause', onclick: () => tl.toggle() }, icon('play'));
    const btnNext = h('button', { class: 'viz-tbtn', type: 'button', title: 'Step forward', 'aria-label': 'Step forward', onclick: () => tl.step(1) }, icon('stepf'));
    const prog = h('input', {
      class: 'viz-prog', type: 'range', min: 0, max: 1, value: 0,
      'aria-label': 'Scrub timeline',
      oninput: () => tl.seek(+prog.value),
    });
    const count = h('span', { class: 'viz-count' });
    const speedSel = h('select', {
      class: 'viz-speed', title: 'Playback speed', 'aria-label': 'Playback speed',
      onchange: () => tl.setSpeed(+speedSel.value),
    }, [
      ['0.5', '0.5×'],
      ['1', '1×'],
      ['2', '2×'],
    ].map(([v, l]) => h('option', { value: v, selected: v === '1' }, l)));

    const tableToggle = h('button', {
      class: 'btn small ghost tl-table-toggle',
      type: 'button',
      'aria-pressed': 'false',
      title: 'Switch between animated stage and stepped execution table',
      onclick: () => tl.setTableMode(!tl.tableMode),
    }, icon('table'), h('span', {}, 'Stepped Table'));

    bar.append(btnPrev, btnPlay, btnNext, prog, count, speedSel, tableToggle);

    function showCode(op, line) {
      if (op !== codeOp) {
        codeOp = op;
        const lines = (def.code && def.code[op]) || null;
        codeLines = [];
        if (!lines || !lines.length) {
          fill(codeBox, h('div', { class: 'viz-code-empty' }, def.blurb || 'Run an operation to trace its steps.'));
          return;
        }
        const pre = h('ol', { class: 'viz-code-list' });
        lines.forEach((l) => {
          const li = h('li', {}, h('span', { style: { paddingLeft: (l.length - l.trimStart().length) * 0.55 + 'em' } }, l.trim()));
          codeLines.push(li);
          pre.appendChild(li);
        });
        fill(codeBox, h('div', { class: 'viz-code-title' }, (def.codeTitle && def.codeTitle[op]) || 'Algorithm Trace'), pre);
      }
      codeLines.forEach((li, i) => li.classList.toggle('on', Array.isArray(line) ? line.includes(i) : i === line));
    }

    function renderSteppedTable(frames) {
      const rows = buildSteppedRows(frames);
      rowEls = [];
      const tbody = h('tbody');
      rows.forEach((r, idx) => {
        const tr = h('tr', {
          class: 'stepped-row' + (r.tone ? ' tone-' + r.tone : ''),
          tabindex: '0',
          onclick: () => tl.seek(idx),
          onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tl.seek(idx); } },
        },
          h('td', { class: 'step-num' }, String(r.step)),
          h('td', { class: 'step-op', html: DSA.fmt(r.note) }),
          h('td', { class: 'step-state' }, h('code', {}, r.state)));
        rowEls.push(tr);
        tbody.appendChild(tr);
      });
      const reducedNotice = prefersReducedMotion()
        ? h('div', { class: 'tl-reduced-note' }, 'Reduced motion is enabled — displaying stepped execution table. Click any row or use Step/Scrub controls to inspect.')
        : null;
      fill(tableBox,
        reducedNotice,
        h('div', { class: 'tbl-wrap stepped-scroll' },
          h('table', { class: 'tbl stepped-tbl' },
            h('thead', {}, h('tr', {}, h('th', {}, 'Step'), h('th', {}, 'Operation'), h('th', {}, 'State'))),
            tbody)));
    }

    function syncModeUI(isTable) {
      root.classList.toggle('is-table', isTable);
      stageBox.style.display = isTable ? 'none' : '';
      tableBox.style.display = isTable ? '' : 'none';
      tableToggle.setAttribute('aria-pressed', String(isTable));
      tableToggle.classList.toggle('active', isTable);
      btnPlay.disabled = isTable || prefersReducedMotion();
      btnPlay.title = isTable ? 'Disabled in Stepped Table mode' : (tl.playing ? 'Pause' : 'Play');
    }

    const tl = new Timeline({
      tableMode: prefersReducedMotion(),
      onFrame(fr, i, n, instant) {
        if (!tl.tableMode) {
          stage.set(fr, instant ? 0 : 420 / tl.speed, view);
        }
        note.innerHTML = DSA.fmt(fr.note || '');
        note.className = 'viz-note ' + (fr.tone || '');
        prog.max = Math.max(1, n - 1);
        prog.value = i;
        count.textContent = n > 0 ? `${i + 1} / ${n}` : '';
        btnPrev.disabled = i <= 0;
        btnNext.disabled = i >= n - 1;
        showCode(fr.op, fr.line);
        rowEls.forEach((tr, idx) => {
          const active = idx === i;
          tr.classList.toggle('on', active);
          if (active) tr.setAttribute('aria-current', 'step');
          else tr.removeAttribute('aria-current');
        });
      },
      onState(playing) {
        fill(btnPlay, icon(playing ? 'pause' : 'play'));
        btnPlay.title = playing ? 'Pause' : 'Play';
      },
      onMode(isTable) {
        syncModeUI(isTable);
      },
    });

    const inputs = {};
    const activeOps = () => (def.ops || []).filter((o) => !o.only || o.only.includes(variant));
    const primaryOp = () => {
      const ops = activeOps();
      return ops.find((o) => o.primary) || ops[0];
    };

    function formatArgForInput(a, val) {
      if (Array.isArray(val)) return val.join(', ');
      return val == null ? '' : String(val);
    }

    function readArgs(o) {
      const out = {};
      for (const key of o.uses || []) {
        const a = def.args[key];
        const raw = inputs[key] ? inputs[key].value.trim() : formatArgForInput(a, typeof a.def === 'function' ? a.def(state, variant) : a.def);
        if (a.type === 'int') {
          if (!/^-?\d+$/.test(raw)) throw new DSA.VizError(`${a.label} must be a whole number.`);
          const v = parseInt(raw, 10);
          const mn = a.min == null ? -999 : a.min;
          const mx = a.max == null ? 999 : a.max;
          if (v < mn || v > mx) throw new DSA.VizError(`${a.label} must be between ${mn} and ${mx}.`);
          out[key] = v;
        } else if (a.type === 'list') {
          const parts = raw.split(/[\s,]+/).filter(Boolean);
          if (!parts.length || parts.some((p) => !/^-?\d+$/.test(p))) throw new DSA.VizError(`${a.label}: enter whole numbers separated by commas.`);
          if (parts.length > (a.max || 12)) throw new DSA.VizError(`${a.label}: at most ${a.max || 12} values.`);
          out[key] = parts.map(Number);
        } else {
          if (!raw) throw new DSA.VizError(`${a.label} is empty.`);
          out[key] = raw;
        }
      }
      return out;
    }

    function runOp(o, explicitArgs, autoplay) {
      try {
        const args = explicitArgs || readArgs(o);
        state = def.create(variant);
        codeOp = undefined;
        stage.clear();
        const rec = recordViz(vizId, variant, o.id, args, state);
        view = fitView(rec.frames);
        renderSteppedTable(rec.frames);
        tl.load(rec.frames, { autoplay: autoplay === true });
      } catch (e) {
        if (!(e instanceof DSA.VizError)) throw e;
        note.textContent = e.message;
        note.className = 'viz-note bad';
      }
    }

    function randomize() {
      const op = primaryOp();
      if (!op) return;
      if (typeof def.randomize === 'function') {
        const randArgs = def.randomize(variant);
        for (const [k, val] of Object.entries(randArgs || {})) {
          if (inputs[k]) inputs[k].value = formatArgForInput(def.args[k], val);
        }
        runOp(op, randArgs, false);
        return;
      }
      // Fallback: regenerate from arg definitions or small random values
      const args = {};
      for (const k of op.uses || []) {
        const a = def.args[k];
        let val;
        if (typeof a.def === 'function') val = a.def(state, variant);
        else if (a.type === 'list') val = Array.from({ length: 7 }, () => DSA.UI.rand(3, 90));
        else if (a.type === 'int') val = DSA.UI.rand(Math.max(1, a.min == null ? 1 : a.min), Math.min(99, a.max == null ? 99 : a.max));
        else val = a.def;
        if (inputs[k]) inputs[k].value = formatArgForInput(a, val);
        args[k] = a.type === 'list' && typeof val === 'string' ? val.split(/[\s,]+/).filter(Boolean).map(Number) : val;
      }
      runOp(op, args, false);
    }

    function resetToDefault() {
      state = def.create(variant);
      buildControls();
      const op = primaryOp();
      if (op && opts.autorun) runOp(op, null, false);
    }

    function buildControls() {
      fill(controls);
      if (allowedVariants && allowedVariants.length > 1) {
        controls.appendChild(h('div', { class: 'seg', role: 'group', 'aria-label': 'Algorithm variant' },
          allowedVariants.map((v) => h('button', {
            type: 'button',
            class: 'seg-btn' + (v.id === variant ? ' active' : ''),
            onclick: () => { variant = v.id; resetToDefault(); },
          }, v.label))));
      }
      const ops = activeOps();
      const used = new Set(ops.flatMap((o) => o.uses || []));
      const fields = h('div', { class: 'viz-fields' });
      for (const key of Object.keys(def.args || {})) {
        if (!used.has(key)) continue;
        const a = def.args[key];
        const rawDef = typeof a.def === 'function' ? a.def(state, variant) : a.def;
        const inp = h('input', {
          class: 'viz-input' + (a.type === 'text' || a.type === 'list' ? ' wide' : ''),
          type: 'text',
          inputmode: a.type === 'int' ? 'numeric' : 'text',
          value: formatArgForInput(a, rawDef),
          'aria-label': a.label,
          spellcheck: 'false',
        });
        inputs[key] = inp;
        fields.appendChild(h('label', { class: 'viz-field' }, h('span', {}, a.label), inp));
        if (a.examples && a.examples.length) {
          fields.appendChild(h('div', { class: 'viz-examples' },
            a.examples.map((ex) => h('button', { type: 'button', class: 'chip-btn', onclick: () => { inp.value = ex; } }, ex))));
        }
      }
      if (fields.children.length) controls.appendChild(fields);
      controls.appendChild(h('div', { class: 'viz-ops' },
        ops.map((o) => h('button', { type: 'button', class: 'btn' + (o.primary ? ' primary' : ''), onclick: () => runOp(o, null, !tl.tableMode) }, o.label)),
        h('button', { type: 'button', class: 'btn ghost', title: 'Generate random input', onclick: randomize }, icon('shuffle'), 'Randomize'),
        h('button', { type: 'button', class: 'btn ghost', title: 'Reset input', onclick: resetToDefault }, icon('replay'), 'Reset')));
    }

    syncModeUI(tl.tableMode);
    resetToDefault();

    let mq = null, onMq = null;
    try {
      if (window.matchMedia) {
        mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        onMq = (e) => tl.setTableMode(e.matches);
        if (mq.addEventListener) mq.addEventListener('change', onMq);
      }
    } catch (e) { /* ignore */ }

    return {
      timeline: tl,
      setTableMode: (on) => tl.setTableMode(on),
      randomize,
      destroy() {
        if (mq && onMq && mq.removeEventListener) mq.removeEventListener('change', onMq);
        tl.destroy();
        stage.destroy();
        root.remove();
      },
    };
  };
})();
