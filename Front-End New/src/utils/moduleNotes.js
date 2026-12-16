/**
 * Normalize, partition, and format module study materials for the Subject Page (M7/M9).
 *
 * Supports:
 *  1. Verified M9 manifest.json ({ resources[], coursePacks[], modules[], pyqs[], books[] })
 *  2. Structured per-module objects ({ combined, topicwise, slides, practice, other })
 *  3. M9 folder-style objects ({ full, handwritten, quick, slides, topicwise })
 *  4. Legacy flat string[] returned by frozen Backend/index.js GET /api/subjects/:code/materials
 */

const IGNORED_FILE_RE = /(?:^|\/)(?:~\$|\.ds_store|thumbs\.db)|\.(?:zip|rar|7z|tmp)$/i;
const SLIDE_EXT_RE = /\.(?:pptx?|key)$/i;
const DOC_EXT_RE = /\.(?:pdf|pptx?|docx?|key)$/i;
const PRACTICE_RE =
  /(?:tutorials?|tutorial\s*questions?|model\s*questions?|question\s*papers?\d*|solved\s*numericals?|important\s*topics?|assignments?|pyqs?|quiz(?:zes)?|worksheet|practice\s*sheet|problem\s*sheet|question\s*bank|(?:^|[\s_-])(?:sp|mo)\d{2}\b|bee(?:sp|mo)\d{2})/i;
const EXPLICIT_COMBINED_RE =
  /\b(?:combined|complete(?:\s+(?:module|notes|unit))?|full(?:\s+(?:module|notes|unit))?|all[\s_-]*(?:topics|notes)|compiled|consolidated|handwritten\s*notes)\b/i;
const BOOK_EXCERPT_RE = /\b(?:book|textbook|edition)\b/i;
const CODE_TOKEN_RE = /\b[a-z]{2,4}\s*\d{3,5}[a-z]?\d?\b/gi;
const DEPT_ALIAS_RE =
  /\b(?:ma|be|bee|bme|ch|ce|ec|ee|me|cs|ph|bt|pps|evs|dsa|dsd|em|math|maths|physics|chemistry|chem|phy|bio)\b/gi;
const MODULE_LABEL_RE = /\b(?:module|mod|unit)[\s._-]*(?:0?[1-9]|i{1,3}|iv|v)\b/gi;
const NOTES_WORD_RE = /\b(?:notes?|note|pdf|new|final|updated|rev\d*|r\d+)\b/gi;
const COPY_NUM_RE = /\(\s*\d+\s*\)/g;

export const KIND_META = {
  handwritten: { label: 'Handwritten', short: 'Handwritten', order: 0 },
  full: { label: 'Full notes', short: 'Full', order: 1 },
  quick: { label: 'Quick notes', short: 'Quick', order: 2 },
  slides: { label: 'Slides', short: 'Slides', order: 3 },
  practice: { label: 'Practice', short: 'Practice', order: 4 },
  other: { label: 'Reference', short: 'More', order: 5 },
};

export function normalizeKindKey(rawKind) {
  if (!rawKind) return 'full';
  const k = String(rawKind).trim().toLowerCase();
  if (KIND_META[k]) return k;
  if (k.includes('hand')) return 'handwritten';
  if (k.includes('quick') || k.includes('short') || k.includes('cheat') || k.includes('summary')) return 'quick';
  if (k.includes('slide') || k.includes('ppt')) return 'slides';
  if (k.includes('pract') || k.includes('tut') || k.includes('sheet')) return 'practice';
  if (k.includes('full') || k.includes('complete') || k.includes('combined')) return 'full';
  return 'other';
}

export function getKindLabel(kind) {
  const key = normalizeKindKey(kind);
  return KIND_META[key]?.label || 'Notes';
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  const kb = num / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export function formatModuleSpan(modules) {
  if (!Array.isArray(modules) || modules.length <= 1) return null;
  const sorted = [...new Set(modules.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
  if (sorted.length <= 1) return null;
  const isContiguous = sorted.every((val, i) => i === 0 || val === sorted[i - 1] + 1);
  if (isContiguous) return `M${sorted[0]}–M${sorted[sorted.length - 1]}`;
  return sorted.map((n) => `M${n}`).join(', ');
}

export function cleanNoteTitle(rawName) {
  const base = String(rawName || '').split('/').pop() || '';
  return base
    .replace(DOC_EXT_RE, '')
    .replace(/\.+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s*-\s*-\s*/g, ' — ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function getFileExt(rawName) {
  const match = String(rawName || '').match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toUpperCase() : 'PDF';
}

export function encodePathSegments(relPath) {
  return String(relPath || '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

export function buildSubjectFileUrl(apiBase = '', subjectCode = '', relPath = '') {
  if (!subjectCode || !relPath) return null;
  const base = String(apiBase || '').replace(/\/$/, '');
  return `${base}/study-material/${encodeURIComponent(subjectCode)}/${encodePathSegments(relPath)}`;
}

function buildMaterialUrl({ apiBase = '', subjectCode, modKey, relPath, explicitUrl }) {
  if (explicitUrl) return explicitUrl;
  const raw = String(relPath || '');
  if (/^(?:mod\d+|course|books|qpa)\//i.test(raw)) {
    return buildSubjectFileUrl(apiBase, subjectCode, raw);
  }
  return buildSubjectFileUrl(apiBase, subjectCode, `${modKey}/${raw}`);
}

function isStandaloneModuleFilename(filename, subjectCode) {
  const base = String(filename || '').split('/').pop() || '';
  let stem = base.replace(DOC_EXT_RE, '').replace(/\.+$/, '');

  if (/^(?:math|maths|phy|chem|bio|bee|bme|evs|pps)[\s._-]*(?:\d[\s._-]*)*$/i.test(stem.trim())) {
    return true;
  }
  if (/^(?:mod|module|unit|m)[\s._-]*(?:0?[1-9]|i{1,3}|iv|v)$/i.test(stem.trim())) {
    return true;
  }

  if (subjectCode) {
    const escaped = subjectCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    stem = stem.replace(new RegExp(escaped, 'ig'), ' ');
  }
  stem = stem
    .replace(CODE_TOKEN_RE, ' ')
    .replace(MODULE_LABEL_RE, ' ')
    .replace(DEPT_ALIAS_RE, ' ')
    .replace(NOTES_WORD_RE, ' ')
    .replace(COPY_NUM_RE, ' ')
    .replace(/[\s._\-–—]+/g, ' ')
    .trim();

  return stem.length === 0;
}

function normalizeLegacyItem(entry, idx, ctx, defaultKind = null) {
  if (!entry) return null;
  if (typeof entry === 'string') {
    if (IGNORED_FILE_RE.test(entry)) return null;
    return {
      id: `${ctx.modKey}-${idx}-${entry}`,
      filename: entry,
      path: entry,
      title: cleanNoteTitle(entry),
      ext: getFileExt(entry),
      kind: defaultKind,
      credit: null,
      source: 'legacy',
      pages: null,
      sizeBytes: null,
      sizeLabel: '',
      modules: [ctx.modN].filter(Boolean),
      moduleSpan: null,
      scope: null,
      url: buildMaterialUrl({ ...ctx, relPath: entry }),
    };
  }
  if (typeof entry === 'object') {
    const relPath = entry.path || entry.filename || entry.file || '';
    if (relPath && IGNORED_FILE_RE.test(relPath)) return null;
    if (!relPath && !entry.url) return null;
    const mods = Array.isArray(entry.modules) && entry.modules.length
      ? entry.modules
      : entry.module
        ? [entry.module]
        : [ctx.modN].filter(Boolean);
    return {
      id: entry.id || `${ctx.modKey}-${idx}-${relPath || entry.url}`,
      filename: relPath || entry.title || `note-${idx}`,
      path: relPath,
      title: entry.title || cleanNoteTitle(relPath),
      ext: entry.ext || (entry.url && !relPath ? 'LINK' : getFileExt(relPath)),
      kind: entry.kind || defaultKind,
      credit: entry.credit || null,
      source: entry.source || 'legacy',
      pages: entry.pages ?? null,
      sizeBytes: entry.sizeBytes ?? null,
      sizeLabel: formatFileSize(entry.sizeBytes),
      modules: mods,
      moduleSpan: formatModuleSpan(mods),
      scope: entry.scope || null,
      url: buildMaterialUrl({ ...ctx, relPath, explicitUrl: entry.url }),
    };
  }
  return null;
}

function classifyFlatItem(item, subjectCode) {
  const rel = String(item.filename || '');
  const lower = rel.toLowerCase();

  if (lower.startsWith('combined/') || lower.startsWith('full/') || lower.startsWith('complete/')) {
    return { bucket: 'combined', kind: 'full' };
  }
  if (lower.startsWith('handwritten/')) return { bucket: 'combined', kind: 'handwritten' };
  if (lower.startsWith('quick/')) return { bucket: 'combined', kind: 'quick' };
  if (lower.startsWith('topicwise/') || lower.startsWith('topic-wise/') || lower.startsWith('topics/')) {
    return { bucket: 'topicwise', kind: normalizeKindKey(item.kind) };
  }
  if (lower.startsWith('slides/') || lower.startsWith('ppt/')) return { bucket: 'slides', kind: 'slides' };
  if (lower.startsWith('practice/') || lower.startsWith('tutorials/')) return { bucket: 'practice', kind: 'practice' };

  if (item.scope === 'combined') return { bucket: 'combined', kind: normalizeKindKey(item.kind) };
  if (item.scope === 'topic' || item.scope === 'topicwise') {
    return { bucket: 'topicwise', kind: normalizeKindKey(item.kind) };
  }

  const base = rel.split('/').pop() || rel;
  if (SLIDE_EXT_RE.test(base)) return { bucket: 'slides', kind: 'slides' };
  if (PRACTICE_RE.test(base)) return { bucket: 'practice', kind: 'practice' };
  if (BOOK_EXCERPT_RE.test(base)) return { bucket: 'other', kind: 'other' };
  if (EXPLICIT_COMBINED_RE.test(base) || isStandaloneModuleFilename(base, subjectCode)) {
    return { bucket: 'combined', kind: normalizeKindKey(item.kind) };
  }
  return { bucket: 'topicwise', kind: normalizeKindKey(item.kind) };
}

export function partitionModuleNotes(rawModuleNotes, { subjectCode = '', modKey = 'MOD1', apiBase = '' } = {}) {
  const result = {
    combined: [],
    topicwise: [],
    slides: [],
    practice: [],
    other: [],
    total: 0,
  };

  if (!rawModuleNotes) return result;
  const modN = Number(String(modKey).replace(/\D/g, '')) || 1;
  const ctx = { subjectCode, modKey, modN, apiBase };

  const pushUnique = (bucket, item) => {
    if (!item) return;
    if (result[bucket].some((existing) => existing.url === item.url && existing.title === item.title)) return;
    result[bucket].push(item);
  };

  if (Array.isArray(rawModuleNotes)) {
    rawModuleNotes.forEach((entry, idx) => {
      const item = normalizeLegacyItem(entry, idx, ctx);
      if (!item) return;
      const { bucket, kind } = classifyFlatItem(item, subjectCode);
      pushUnique(bucket, {
        ...item,
        kind,
        kindLabel: getKindLabel(kind),
        scope: bucket === 'combined' ? 'combined' : 'topicwise',
      });
    });
  } else if (typeof rawModuleNotes === 'object') {
    const combinedGroups = [
      { key: 'combined', kind: 'full' },
      { key: 'full', kind: 'full' },
      { key: 'handwritten', kind: 'handwritten' },
      { key: 'quick', kind: 'quick' },
    ];
    for (const g of combinedGroups) {
      if (Array.isArray(rawModuleNotes[g.key])) {
        rawModuleNotes[g.key].forEach((entry, idx) => {
          const item = normalizeLegacyItem(entry, idx, ctx, g.kind);
          if (!item) return;
          const kind = normalizeKindKey(item.kind || g.kind);
          const bucket = item.scope === 'topic' ? 'topicwise' : 'combined';
          pushUnique(bucket, {
            ...item,
            kind,
            kindLabel: getKindLabel(kind),
            scope: bucket,
          });
        });
      }
    }

    const topicArr = rawModuleNotes.topicwise || rawModuleNotes['topic-wise'] || rawModuleNotes.topics || [];
    if (Array.isArray(topicArr)) {
      topicArr.forEach((entry, idx) => {
        const item = normalizeLegacyItem(entry, idx, ctx, 'full');
        if (!item) return;
        const kind = normalizeKindKey(item.kind);
        pushUnique('topicwise', { ...item, kind, kindLabel: getKindLabel(kind), scope: 'topicwise' });
      });
    }
    if (Array.isArray(rawModuleNotes.slides)) {
      rawModuleNotes.slides.forEach((entry, idx) => {
        const item = normalizeLegacyItem(entry, idx, ctx, 'slides');
        if (!item) return;
        pushUnique('slides', { ...item, kind: 'slides', kindLabel: getKindLabel('slides'), scope: 'topicwise' });
      });
    }
    if (Array.isArray(rawModuleNotes.practice)) {
      rawModuleNotes.practice.forEach((entry, idx) => {
        const item = normalizeLegacyItem(entry, idx, ctx, 'practice');
        if (!item) return;
        pushUnique('practice', { ...item, kind: 'practice', kindLabel: getKindLabel('practice'), scope: 'topicwise' });
      });
    }
    const extraArr = [...(rawModuleNotes.other || []), ...(rawModuleNotes.resources || [])];
    extraArr.forEach((entry, idx) => {
      const item = normalizeLegacyItem(entry, idx, ctx, 'other');
      if (!item) return;
      const kind = normalizeKindKey(item.kind);
      pushUnique('other', { ...item, kind, kindLabel: getKindLabel(kind), scope: 'topicwise' });
    });
  }

  result.total =
    result.combined.length +
    result.topicwise.length +
    result.slides.length +
    result.practice.length +
    result.other.length;

  return result;
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    const scopeDiff = (a.scope === 'combined' ? 0 : 1) - (b.scope === 'combined' ? 0 : 1);
    if (scopeDiff !== 0) return scopeDiff;
    const kindDiff = (KIND_META[a.kind]?.order ?? 9) - (KIND_META[b.kind]?.order ?? 9);
    if (kindDiff !== 0) return kindDiff;
    const srcDiff = (a.source === 'new-notes-2026-12' ? 0 : 1) - (b.source === 'new-notes-2026-12' ? 0 : 1);
    if (srcDiff !== 0) return srcDiff;
    return a.title.localeCompare(b.title);
  });
}

function computeKindCounts(items) {
  const counts = new Map();
  for (const item of items) {
    const key = normalizeKindKey(item.kind);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({
      key,
      label: KIND_META[key]?.short || 'Other',
      count,
      order: KIND_META[key]?.order ?? 9,
    }))
    .sort((a, b) => a.order - b.order);
}

/**
 * Group normalized module items for display in the Subject Page.
 * - Combined notes always appear upfront.
 * - When filtered to a specific kind, splits into Combined (if any) and Topic-wise/Items.
 */
export function groupItemsForDisplay(items, activeKind = 'all') {
  const filtered = activeKind === 'all' ? items : items.filter((item) => item.kind === activeKind);
  const combined = [];
  const topicwise = [];
  const slides = [];
  const practice = [];
  const other = [];

  for (const item of filtered) {
    if (item.kind === 'practice') {
      if (activeKind === 'practice') {
        if (item.scope === 'combined') combined.push(item);
        else topicwise.push(item);
      } else {
        practice.push(item);
      }
      continue;
    }
    if (item.kind === 'other') {
      if (activeKind === 'other') {
        if (item.scope === 'combined') combined.push(item);
        else topicwise.push(item);
      } else {
        other.push(item);
      }
      continue;
    }
    if (item.scope === 'combined') {
      combined.push(item);
    } else if (item.kind === 'slides' && activeKind === 'all') {
      slides.push(item);
    } else {
      topicwise.push(item);
    }
  }

  return {
    combined,
    topicwise,
    slides,
    practice,
    other,
    total: filtered.length,
  };
}

/**
 * Build the view model for a single module (1..5) from an M9 manifest
 * (with automatic fallback to legacy `notes.MOD<n>` if `resources` is absent).
 */
export function buildModuleViewModel(manifest, modN, apiBase = '') {
  const subjectCode = manifest?.code || '';
  const modKey = `MOD${modN}`;
  let all = [];

  if (Array.isArray(manifest?.resources)) {
    const seen = new Set();
    manifest.resources.forEach((r, idx) => {
      const mods = Array.isArray(r.modules) && r.modules.length ? r.modules : [r.module];
      if (!mods.includes(modN)) return;
      if (!r.path || IGNORED_FILE_RE.test(r.path)) return;
      const url = buildSubjectFileUrl(apiBase, subjectCode, r.path);
      const dedupKey = `${url}::${r.title}`;
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);
      const kind = normalizeKindKey(r.kind);
      all.push({
        id: r.id || `${subjectCode}-m${modN}-${idx}-${r.path}`,
        path: r.path,
        title: r.title || cleanNoteTitle(r.path),
        ext: getFileExt(r.path),
        kind,
        kindLabel: getKindLabel(kind),
        scope: r.scope === 'combined' ? 'combined' : 'topicwise',
        modules: mods,
        moduleSpan: formatModuleSpan(mods),
        credit: r.credit || null,
        source: r.source || 'legacy',
        pages: r.pages ?? null,
        sizeBytes: r.sizeBytes ?? null,
        sizeLabel: formatFileSize(r.sizeBytes),
        url,
      });
    });
    all = sortItems(all);
  } else if (manifest?.notes) {
    const raw = manifest.notes[modKey] || manifest.notes[modKey.toLowerCase()] || null;
    const legacy = partitionModuleNotes(raw, { subjectCode, modKey, apiBase });
    all = sortItems([
      ...legacy.combined,
      ...legacy.topicwise,
      ...legacy.slides,
      ...legacy.practice,
      ...legacy.other,
    ]);
  }

  const grouped = groupItemsForDisplay(all, 'all');
  return {
    all,
    ...grouped,
    kindCounts: computeKindCounts(all),
    combinedCount: grouped.combined.length,
    total: all.length,
  };
}

/**
 * Merge a bundled/baseline M9 manifest with a live backend payload.
 * Prefers full live M9 manifests (`resources[]`); when hitting frozen Backend/index.js
 * (flat `notes.MOD<n>`), keeps the verified manifest metadata and appends any untracked files.
 */
export function mergeManifestWithLegacy(baseManifest, liveData) {
  if (!liveData || liveData.error) return baseManifest;
  if (Array.isArray(liveData.resources)) {
    return baseManifest ? { ...baseManifest, ...liveData } : liveData;
  }
  if (!baseManifest) return liveData;

  const next = {
    ...baseManifest,
    resources: [...(baseManifest.resources || [])],
    syllabus: baseManifest.syllabus || liveData.syllabus || null,
  };

  if (liveData.notes && typeof liveData.notes === 'object') {
    const existingPaths = new Set(next.resources.map((r) => String(r.path || '').toLowerCase()));
    const modCount = next.modules?.length || 5;
    for (let modN = 1; modN <= modCount; modN += 1) {
      const modKey = `MOD${modN}`;
      const raw = liveData.notes[modKey] || liveData.notes[modKey.toLowerCase()];
      if (!raw) continue;
      const legacy = partitionModuleNotes(raw, { subjectCode: next.code, modKey });
      for (const item of [...legacy.combined, ...legacy.topicwise, ...legacy.slides, ...legacy.practice, ...legacy.other]) {
        const rel = /^(?:mod\d+|course|books|qpa)\//i.test(item.path) ? item.path : `${modKey}/${item.path}`;
        if (existingPaths.has(rel.toLowerCase())) continue;
        existingPaths.add(rel.toLowerCase());
        next.resources.push({
          path: rel,
          module: modN,
          modules: [modN],
          kind: item.kind,
          scope: item.scope,
          title: item.title,
          credit: item.credit,
          source: 'legacy',
          pages: item.pages,
          sizeBytes: item.sizeBytes,
        });
      }
    }
  }

  return next;
}
