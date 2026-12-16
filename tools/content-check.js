#!/usr/bin/env node
/**
 * Validate Study Material/<CODE>/manifest.json files (PLAN.md §6.3, MODULES.md M9)
 * and optionally emit the bundled offline snapshot for Front-End New.
 *
 * Usage:
 *   node tools/content-check.js [--write-snapshot] [SUBJECT_CODE ...]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const STUDY_DIR = path.join(REPO_ROOT, 'Study Material');
const SNAPSHOT_OUT = path.join(REPO_ROOT, 'Front-End New', 'src', 'data', 'subjectsSnapshot.json');

const VALID_KINDS = new Set(['handwritten', 'quick', 'full', 'slides', 'practice', 'other']);
const VALID_SCOPES = new Set(['combined', 'topicwise']);
const FORBIDDEN_RE = /(?:^|\/)(?:~\$|\.ds_store|thumbs\.db)|\.(?:zip|rar|7z|tmp)$/i;
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

function checkSubject(code) {
  const sdir = path.join(STUDY_DIR, code);
  const manifestPath = path.join(sdir, 'manifest.json');
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(manifestPath)) {
    return { code, errors: [`Missing manifest.json in ${code}`], warnings, manifest: null };
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    return { code, errors: [`Invalid JSON in ${code}/manifest.json: ${err.message}`], warnings, manifest: null };
  }

  if (manifest.code !== code) errors.push(`manifest.code (${manifest.code}) !== folder (${code})`);
  if (!manifest.name) errors.push('Missing manifest.name');
  if (![1, 2, 3, 4, 5, 6, 7, 8].includes(manifest.semester)) errors.push(`Invalid semester: ${manifest.semester}`);
  if (!Array.isArray(manifest.modules) || manifest.modules.length !== 5) {
    errors.push(`Expected 5 modules, got ${manifest.modules?.length}`);
  } else {
    manifest.modules.forEach((m, i) => {
      if (m.n !== i + 1) errors.push(`Module index ${i} has n=${m.n}`);
      if (!m.title) errors.push(`Module ${i + 1} missing title`);
    });
  }

  const checkFile = (relPath, label, { isNew = false } = {}) => {
    if (!relPath || typeof relPath !== 'string') {
      errors.push(`${label}: missing path`);
      return;
    }
    if (relPath.startsWith('/') || relPath.includes('\\') || relPath.split('/').includes('..')) {
      errors.push(`${label}: unsafe path "${relPath}"`);
      return;
    }
    if (FORBIDDEN_RE.test(relPath)) {
      errors.push(`${label}: forbidden lock/archive/temp file "${relPath}"`);
    }
    const full = path.resolve(sdir, relPath);
    if (!full.startsWith(sdir + path.sep)) {
      errors.push(`${label}: path escapes subject directory "${relPath}"`);
      return;
    }
    if (!fs.existsSync(full)) {
      errors.push(`${label}: missing file "${relPath}"`);
      return;
    }
    const stat = fs.statSync(full);
    if (!stat.isFile() || stat.size === 0) {
      errors.push(`${label}: empty or non-file "${relPath}"`);
      return;
    }
    if (stat.size > MAX_ASSET_BYTES) {
      const msg = `${label}: ${(stat.size / (1024 * 1024)).toFixed(1)} MiB exceeds 25 MiB cap ("${relPath}")`;
      if (isNew) warnings.push(`[NEW] ${msg}`);
      else warnings.push(`[LEGACY] ${msg}`);
    }
  };

  if (manifest.syllabus) checkFile(manifest.syllabus, 'syllabus');

  const seenPaths = new Set();
  for (const r of manifest.resources || []) {
    checkFile(r.path, `resource(${r.title})`, { isNew: r.source === 'new-notes-2026-12' });
    if (!VALID_KINDS.has(r.kind)) errors.push(`resource "${r.path}": invalid kind "${r.kind}"`);
    if (r.scope && !VALID_SCOPES.has(r.scope)) errors.push(`resource "${r.path}": invalid scope "${r.scope}"`);
    const mods = Array.isArray(r.modules) && r.modules.length ? r.modules : [r.module];
    if (!mods.every((n) => Number.isInteger(n) && n >= 1 && n <= 5)) {
      errors.push(`resource "${r.path}": invalid modules ${JSON.stringify(mods)}`);
    }
    if (seenPaths.has(r.path)) warnings.push(`duplicate manifest path in resources: "${r.path}"`);
    seenPaths.add(r.path);
  }

  for (const p of manifest.coursePacks || []) {
    checkFile(p.path, `coursePack(${p.title})`, { isNew: p.source === 'new-notes-2026-12' });
    if (!VALID_KINDS.has(p.kind)) errors.push(`coursePack "${p.path}": invalid kind "${p.kind}"`);
  }

  for (const b of manifest.books || []) {
    checkFile(b.path, `book(${b.title})`, { isNew: b.source === 'new-notes-2026-12' });
  }

  for (const q of manifest.pyqs || []) {
    checkFile(q.path, `pyq(${q.label})`, { isNew: q.source === 'new-notes-2026-12' });
  }

  return { code, errors, warnings, manifest };
}

const args = process.argv.slice(2);
const writeSnapshot = args.includes('--write-snapshot');
const requestedCodes = args.filter((a) => !a.startsWith('--'));

const codes = requestedCodes.length
  ? requestedCodes
  : fs
      .readdirSync(STUDY_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(STUDY_DIR, d.name, 'manifest.json')))
      .map((d) => d.name)
      .sort();

let totalErrors = 0;
let totalWarnings = 0;
const snapshot = {
  generatedAt: new Date().toISOString(),
  version: 1,
  subjects: {},
};

for (const code of codes) {
  const res = checkSubject(code);
  totalErrors += res.errors.length;
  totalWarnings += res.warnings.length;
  const status = res.errors.length === 0 ? 'OK' : 'FAIL';
  const rCount = res.manifest?.resources?.length || 0;
  const cCount = res.manifest?.coursePacks?.length || 0;
  const pCount = res.manifest?.pyqs?.length || 0;
  const bCount = res.manifest?.books?.length || 0;
  console.log(
    `${status.padEnd(4)} ${code}  res=${String(rCount).padStart(2)}  packs=${cCount}  pyqs=${String(pCount).padStart(2)}  books=${bCount}  warn=${res.warnings.length}  err=${res.errors.length}`
  );
  res.errors.forEach((e) => console.error(`  ERR  [${code}] ${e}`));
  res.warnings.forEach((w) => console.warn(`  WARN [${code}] ${w}`));
  if (res.manifest) snapshot.subjects[code] = res.manifest;
}

if (writeSnapshot && totalErrors === 0) {
  fs.mkdirSync(path.dirname(SNAPSHOT_OUT), { recursive: true });
  fs.writeFileSync(SNAPSHOT_OUT, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  console.log(`\nWrote snapshot: ${path.relative(REPO_ROOT, SNAPSHOT_OUT)} (${Object.keys(snapshot.subjects).length} subjects)`);
}

if (totalErrors > 0) {
  console.error(`\nFAILED: ${totalErrors} error(s), ${totalWarnings} warning(s)`);
  process.exit(1);
}
console.log(`\nPASSED: ${codes.length} subjects, 0 errors, ${totalWarnings} warning(s)`);
