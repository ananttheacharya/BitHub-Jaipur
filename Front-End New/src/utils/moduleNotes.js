/**
 * Partition and normalize module study materials into Combined Notes (upfront),
 * Topic-wise Notes (when present), Slides, and Practice/Tutorial sheets.
 *
 * Supports:
 *  1. Structured objects: { combined, topicwise, slides, practice, other }
 *  2. M9 manifest-style objects: { full, handwritten, quick, slides, topicwise }
 *  3. Legacy flat string[] returned by Backend/index.js GET /api/subjects/:code/materials
 */

const IGNORED_FILE_RE = /(?:^|\/)(?:~\$|\.ds_store|thumbs\.db)|\.(?:zip|rar|7z)$/i;
const SLIDE_EXT_RE = /\.(?:pptx?|key)$/i;
const DOC_EXT_RE = /\.(?:pdf|pptx?|docx?|key)$/i;
const PRACTICE_RE =
  /(?:tutorials?|tutorial\s*questions?|model\s*questions?|question\s*papers?\d*|solved\s*numericals?|important\s*topics?|assignments?|pyqs?|quiz(?:zes)?|worksheet|practice\s*sheet|question\s*bank|(?:^|[\s_-])(?:sp|mo)\d{2}\b|bee(?:sp|mo)\d{2})/i;
const EXPLICIT_COMBINED_RE =
  /\b(?:combined|complete(?:\s+(?:module|notes|unit))?|full(?:\s+(?:module|notes|unit))?|all[\s_-]*(?:topics|notes)|compiled|consolidated|handwritten\s*notes)\b/i;
const BOOK_EXCERPT_RE = /\b(?:book|textbook|edition)\b/i;
const CODE_TOKEN_RE = /\b[a-z]{2,4}\s*\d{3,5}[a-z]?\d?\b/gi;
const DEPT_ALIAS_RE = /\b(?:ma|be|bee|bme|ch|ce|ec|ee|me|cs|ph|bt|pps|evs|dsa|dsd|em|math|maths|physics|chemistry|chem|phy|bio)\b/gi;
const MODULE_LABEL_RE = /\b(?:module|mod|unit)[\s._-]*(?:0?[1-9]|i{1,3}|iv|v)\b/gi;
const NOTES_WORD_RE = /\b(?:notes?|note|pdf|new|final|updated|rev\d*|r\d+)\b/gi;
const COPY_NUM_RE = /\(\s*\d+\s*\)/g;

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

function buildMaterialUrl({ apiBase = '', subjectCode, modKey, relPath, explicitUrl }) {
  if (explicitUrl) return explicitUrl;
  const base = String(apiBase || '').replace(/\/$/, '');
  const encodedRel = String(relPath || '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
  // If path already starts with MOD<n>/, avoid doubling modKey
  if (/^mod\d+\//i.test(String(relPath || ''))) {
    return `${base}/study-material/${encodeURIComponent(subjectCode)}/${encodedRel}`;
  }
  return `${base}/study-material/${encodeURIComponent(subjectCode)}/${encodeURIComponent(modKey)}/${encodedRel}`;
}

function isStandaloneModuleFilename(filename, subjectCode) {
  const base = String(filename || '').split('/').pop() || '';
  let stem = base.replace(DOC_EXT_RE, '').replace(/\.+$/, '');

  // Catch numeric shorthand like math_2_1.pdf or phy.pdf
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

function normalizeItem(entry, idx, ctx, defaultKind = null) {
  if (!entry) return null;
  if (typeof entry === 'string') {
    if (IGNORED_FILE_RE.test(entry)) return null;
    return {
      id: `${ctx.modKey}-${idx}-${entry}`,
      filename: entry,
      title: cleanNoteTitle(entry),
      ext: getFileExt(entry),
      kind: defaultKind,
      credit: null,
      pages: null,
      scope: null,
      url: buildMaterialUrl({ ...ctx, relPath: entry }),
    };
  }
  if (typeof entry === 'object') {
    const relPath = entry.path || entry.filename || entry.file || '';
    if (relPath && IGNORED_FILE_RE.test(relPath)) return null;
    if (!relPath && !entry.url) return null;
    return {
      id: entry.id || `${ctx.modKey}-${idx}-${relPath || entry.url}`,
      filename: relPath || entry.title || `note-${idx}`,
      title: entry.title || cleanNoteTitle(relPath),
      ext: entry.ext || (entry.url && !relPath ? 'LINK' : getFileExt(relPath)),
      kind: entry.kind || defaultKind,
      credit: entry.credit || null,
      pages: entry.pages || null,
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
    return { bucket: 'combined', kind: item.kind || 'Combined' };
  }
  if (lower.startsWith('handwritten/')) {
    return { bucket: 'combined', kind: item.kind || 'Handwritten' };
  }
  if (lower.startsWith('quick/')) {
    return { bucket: 'combined', kind: item.kind || 'Quick notes' };
  }
  if (lower.startsWith('topicwise/') || lower.startsWith('topic-wise/') || lower.startsWith('topics/')) {
    return { bucket: 'topicwise', kind: item.kind };
  }
  if (lower.startsWith('slides/') || lower.startsWith('ppt/')) {
    return { bucket: 'slides', kind: item.kind || 'Slides' };
  }
  if (lower.startsWith('practice/') || lower.startsWith('tutorials/')) {
    return { bucket: 'practice', kind: item.kind || 'Practice' };
  }

  if (item.scope === 'combined') return { bucket: 'combined', kind: item.kind || 'Combined' };
  if (item.scope === 'topic' || item.scope === 'topicwise') return { bucket: 'topicwise', kind: item.kind };

  const base = rel.split('/').pop() || rel;
  if (SLIDE_EXT_RE.test(base)) return { bucket: 'slides', kind: item.kind || 'Slides' };
  if (PRACTICE_RE.test(base)) return { bucket: 'practice', kind: item.kind };
  if (BOOK_EXCERPT_RE.test(base)) return { bucket: 'other', kind: item.kind || 'Book' };
  if (EXPLICIT_COMBINED_RE.test(base) || isStandaloneModuleFilename(base, subjectCode)) {
    return { bucket: 'combined', kind: item.kind };
  }
  return { bucket: 'topicwise', kind: item.kind };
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
  const ctx = { subjectCode, modKey, apiBase };

  const pushUnique = (bucket, item) => {
    if (!item) return;
    if (result[bucket].some((existing) => existing.url === item.url && existing.title === item.title)) return;
    result[bucket].push(item);
  };

  if (Array.isArray(rawModuleNotes)) {
    rawModuleNotes.forEach((entry, idx) => {
      const item = normalizeItem(entry, idx, ctx);
      if (!item) return;
      const { bucket, kind } = classifyFlatItem(item, subjectCode);
      pushUnique(bucket, kind ? { ...item, kind } : item);
    });
  } else if (typeof rawModuleNotes === 'object') {
    const combinedGroups = [
      { key: 'combined', label: null },
      { key: 'full', label: 'Full notes' },
      { key: 'handwritten', label: 'Handwritten' },
      { key: 'quick', label: 'Quick notes' },
    ];
    for (const g of combinedGroups) {
      if (Array.isArray(rawModuleNotes[g.key])) {
        rawModuleNotes[g.key].forEach((entry, idx) => {
          const item = normalizeItem(entry, idx, ctx, g.label);
          if (!item) return;
          pushUnique(item.scope === 'topic' ? 'topicwise' : 'combined', item);
        });
      }
    }

    const topicArr = rawModuleNotes.topicwise || rawModuleNotes['topic-wise'] || rawModuleNotes.topics || [];
    if (Array.isArray(topicArr)) {
      topicArr.forEach((entry, idx) => pushUnique('topicwise', normalizeItem(entry, idx, ctx)));
    }
    if (Array.isArray(rawModuleNotes.slides)) {
      rawModuleNotes.slides.forEach((entry, idx) => pushUnique('slides', normalizeItem(entry, idx, ctx, 'Slides')));
    }
    if (Array.isArray(rawModuleNotes.practice)) {
      rawModuleNotes.practice.forEach((entry, idx) => pushUnique('practice', normalizeItem(entry, idx, ctx)));
    }
    const extraArr = [...(rawModuleNotes.other || []), ...(rawModuleNotes.resources || [])];
    extraArr.forEach((entry, idx) => pushUnique('other', normalizeItem(entry, idx, ctx)));
  }

  result.total =
    result.combined.length +
    result.topicwise.length +
    result.slides.length +
    result.practice.length +
    result.other.length;

  return result;
}
