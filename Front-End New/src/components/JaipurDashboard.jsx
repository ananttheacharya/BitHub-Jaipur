import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import subjectsSnapshot from '../data/subjectsSnapshot.json';
import { API_BASE, V2_API_BASE } from '../config';
import {
  KIND_META,
  buildModuleViewModel,
  buildSubjectFileUrl,
  formatFileSize,
  getKindLabel,
  groupItemsForDisplay,
  mergeManifestWithLegacy,
} from '../utils/moduleNotes';

const PracticeMode = lazy(() => import('./PracticeMode'));
import TopicVideoDrawer from './TopicVideoDrawer';

function renderSubjectIcon(code) {
  switch (code) {
    case 'MA24101':
    case 'MA24103':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <path d="M4 12h2l3 7 5-14h6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="14" y="16" fontSize="8" fontWeight="bold" fontFamily="sans-serif" fill="currentColor" stroke="none">x</text>
        </svg>
      );
    case 'PH24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="math-logo-svg">
          <circle cx="12" cy="12" r="2.6" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(30 12 12)" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(150 12 12)" />
        </svg>
      );
    case 'CH24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <path d="M6 3h12M9 3v4L4.3 17.6A2 2 0 0 0 6 20h12a2 2 0 0 0 1.7-2.4L15 7V3" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="6.5" y1="14" x2="17.5" y2="14" />
        </svg>
      );
    case 'EC24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M7.5 12h9M12 7.5v9" strokeLinecap="round" />
          <circle cx="7.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'CS24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <polyline points="16 18 22 12 16 6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="8 6 2 12 8 18" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="14" y1="4" x2="10" y2="20" strokeLinecap="round" />
        </svg>
      );
    case 'CE24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="math-logo-svg">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 2.5c-2.6 2.8-3.8 6-3.8 9.5s1.2 6.7 3.8 9.5c2.6-2.8 3.8-6 3.8-9.5S14.6 5.3 12 2.5Z" />
          <path d="M2.5 12h19" />
        </svg>
      );
    case 'ME24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M6.7 17.3l-1.77 1.77M19.07 4.93l-1.77 1.77" strokeLinecap="round" />
        </svg>
      );
    case 'EE24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" strokeLinejoin="round" />
        </svg>
      );
    case 'BE24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <path d="M7 3c0 5 10 5 10 9s-10 4-10 9" strokeLinecap="round" />
          <path d="M17 3c0 5-10 5-10 9s10 4 10 9" strokeLinecap="round" />
          <path d="M8.5 6.5h7M8.5 17.5h7" strokeLinecap="round" />
        </svg>
      );
    case 'CS24201':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <circle cx="12" cy="5" r="2.5" />
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M10.8 7.2L7.2 15.8M13.2 7.2l3.6 8.6" strokeLinecap="round" />
        </svg>
      );
    case 'CS24205':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" strokeLinecap="round" />
        </svg>
      );
    case 'EC24203':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <path d="M3 8h4M3 16h4M17 12h4" strokeLinecap="round" />
          <path d="M7 5h4.5a7 7 0 0 1 0 14H7V5Z" strokeLinejoin="round" />
        </svg>
      );
    case 'MA24205':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <circle cx="5.5" cy="12" r="2.2" />
          <circle cx="12" cy="5.5" r="2.2" />
          <circle cx="18.5" cy="12" r="2.2" />
          <circle cx="12" cy="18.5" r="2.2" />
          <path d="M7.2 10.3l3.1-3.1M13.7 7.2l3.1 3.1M16.8 13.7l-3.1 3.1M10.3 16.8l-3.1-3.1" strokeLinecap="round" />
        </svg>
      );
    case 'AI24201':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="math-logo-svg">
          <circle cx="5" cy="7" r="2" />
          <circle cx="5" cy="17" r="2" />
          <circle cx="12" cy="12" r="2.4" />
          <circle cx="19" cy="7" r="2" />
          <circle cx="19" cy="17" r="2" />
          <path d="M6.8 8.2l3.3 2.4M6.8 15.8l3.3-2.4M13.9 10.6l3.3-2.4M13.9 13.4l3.3 2.4" strokeLinecap="round" />
        </svg>
      );
    case 'MT24131':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="math-logo-svg">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 3v5.5M12 15.5V21" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="math-logo-svg">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2 2 0 0 1 2-2h14v19H6.5A2.5 2.5 0 0 1 4 19.5Z" strokeLinejoin="round" />
        </svg>
      );
  }
}

function getModuleSubtitle(mod) {
  const raw = String(mod?.title || mod?.name || '').trim();
  const stripped = raw.replace(/^module[\s-]*\d+\s*[:–—-]\s*/i, '').trim();
  return stripped || raw;
}

function formatNoteMeta(item, { includeKind = true, includeCredit = true } = {}) {
  const parts = [];
  if (includeKind) parts.push(item.kindLabel || 'Notes');
  if (item.pages) parts.push(`${item.pages} pp.`);
  if (item.sizeLabel) parts.push(item.sizeLabel);
  if (includeCredit && item.credit) parts.push(`Notes by ${item.credit}`);
  return parts.join(' · ');
}

function formatCompactMeta(item) {
  const parts = [];
  if (item.pages) parts.push(`${item.pages}p`);
  if (item.sizeLabel) parts.push(item.sizeLabel);
  return parts.join(' · ');
}

function parseLegacyPapers(qpa, qpaFolder, subjectCode, subjectName, apiBase) {
  if (!Array.isArray(qpa)) return [];
  const folder = qpaFolder || 'QPA';
  return qpa.map((entry, i) => {
    if (entry && typeof entry === 'object') {
      const rel = entry.path || (entry.filename ? `${folder}/${entry.filename}` : '');
      return {
        id: entry.id || `qpa-${i}-${rel}`,
        label: entry.label || `${subjectName} (${entry.term || 'Exam'})`,
        year: String(entry.year || 'Other'),
        term: entry.term || 'End Term',
        session: entry.session || '',
        solved: Boolean(entry.solved),
        pages: entry.pages ?? null,
        sizeLabel: formatFileSize(entry.sizeBytes),
        url: buildSubjectFileUrl(apiBase, subjectCode, rel),
      };
    }
    const filename = String(entry || '');
    let year = '2024';
    let term = 'Mid Term';
    const match = filename.match(/(SP|MO)-(\d{2})_(MID|END)/i);
    if (match) {
      year = `20${match[2]}`;
      term = match[3].toUpperCase() === 'MID' ? 'Mid Term' : 'End Term';
    } else {
      const altMatch = filename.match(/\((MID|END)_(SP|MO)(\d{2})\)/i);
      if (altMatch) {
        term = altMatch[1].toUpperCase() === 'MID' ? 'Mid Term' : 'End Term';
        year = `20${altMatch[3]}`;
      }
    }
    return {
      id: `qpa-${i}-${filename}`,
      label: `${subjectName} (${term})`,
      year,
      term,
      session: '',
      solved: false,
      pages: null,
      sizeLabel: '',
      url: buildSubjectFileUrl(apiBase, subjectCode, `${folder}/${filename}`),
    };
  });
}

function NoteRow({ item }) {
  const compact = formatCompactMeta(item);
  return (
    <a
      className="sp-note-row"
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className={`sp-kind-dot is-${item.kind}`} aria-hidden="true" />
      <div className="sp-note-row-main">
        <span className="sp-note-row-title">{item.title}</span>
        {(compact || item.moduleSpan || item.credit) && (
          <span className="sp-note-row-sub">
            {item.moduleSpan ? `${item.moduleSpan}` : ''}
            {item.moduleSpan && compact ? ' · ' : ''}
            {compact}
            {item.credit && (item.moduleSpan || compact) ? ' · ' : ''}
            {item.credit ? item.credit : ''}
          </span>
        )}
      </div>
      <span className="sp-note-open" aria-hidden="true">&#8599;</span>
    </a>
  );
}

function CombinedNoteCard({ item }) {
  const meta = formatNoteMeta(item, { includeKind: false, includeCredit: true });
  return (
    <a
      className="sp-note-card is-combined"
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className={`sp-note-icon is-${item.kind}`} aria-hidden="true">
        {item.kind === 'slides' ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2.5" y="4" width="19" height="13" rx="2" />
            <path d="M8 21h8M12 17v4" strokeLinecap="round" />
          </svg>
        ) : item.kind === 'quick' ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" strokeLinejoin="round" />
          </svg>
        ) : item.kind === 'handwritten' ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 20h9" strokeLinecap="round" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        )}
      </span>
      <div className="sp-note-copy">
        <div className="sp-note-badges">
          <span className={`sp-kind-tag is-${item.kind}`}>{item.kindLabel}</span>
          {item.moduleSpan && <span className="sp-span-tag mono">{item.moduleSpan}</span>}
        </div>
        <span className="sp-note-title">{item.title}</span>
        {meta && <span className="sp-note-meta">{meta}</span>}
      </div>
      <span className="sp-note-open" aria-hidden="true">&#8599;</span>
    </a>
  );
}

function JaipurDashboard({
  subjectCode,
  theme,
  onToggleTheme,
  onBack,
  onOpenLab,
  initialModule = null,
  initialPractice = false,
  headerSlot,
}) {
  const apiBase = API_BASE;
  const v2Base = V2_API_BASE;

  const snapshotManifest = useMemo(
    () => subjectsSnapshot?.subjects?.[subjectCode] || null,
    [subjectCode]
  );

  const [manifest, setManifest] = useState(snapshotManifest);
  const [filesLoading, setFilesLoading] = useState(!snapshotManifest);
  const [filesError, setFilesError] = useState(false);
  const [isOfflineCatalog, setIsOfflineCatalog] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Desktop/foldable split pane always displays selectedModN (default 1).
  // Mobile accordion expands expandedModN inline (default null = calm 5-module overview).
  const [selectedModN, setSelectedModN] = useState(() => (initialModule ? Number(initialModule) || 1 : 1));
  const [expandedModN, setExpandedModN] = useState(() => (initialModule ? Number(initialModule) || null : null));
  const [activeKind, setActiveKind] = useState('all');
  const [topicsOpen, setTopicsOpen] = useState(false);

  // Secondary sheet: 'papers' | 'books' | 'practice' | 'packs' | null
  const [activeSheet, setActiveSheet] = useState(() => (initialPractice ? 'practice' : null));

  const [practiceMeta, setPracticeMeta] = useState(null);
  const [selectedPracticeModules, setSelectedPracticeModules] = useState(() =>
    initialModule ? [`mod${Number(initialModule) || 1}`] : ['mod1']
  );
  const [selectedDifficulties, setSelectedDifficulties] = useState(['easy', 'medium', 'hard']);
  const [selectedMarks, setSelectedMarks] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [isPracticing, setIsPracticing] = useState(false);

  // PYQ filters inside Past Papers sheet
  const [yearFilter, setYearFilter] = useState('All');
  const [termFilter, setTermFilter] = useState('All');
  const [solvedFilter, setSolvedFilter] = useState('All');

  // Transient toast
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef(null);
  const workspaceRef = useRef(null);

  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    setToastVisible(true);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeSheet) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet]);

  // Fetch live M9 manifest (/v2/subjects/:code) with fallback to legacy /api/subjects/:code/materials
  // and quiet bundled snapshot offline fallback.
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const tryJson = async (url) => {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      return res.json();
    };

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!snapshotManifest) setFilesLoading(true);
      setFilesError(false);

      let liveData = null;
      try {
        liveData = await tryJson(`${v2Base}/v2/subjects/${encodeURIComponent(subjectCode)}`);
      } catch (err) {
        if (err.name === 'AbortError') return;
      }

      if (!liveData || liveData.error) {
        try {
          liveData = await tryJson(`${apiBase}/api/subjects/${encodeURIComponent(subjectCode)}/materials`);
        } catch (err) {
          if (err.name === 'AbortError') return;
        }
      }

      if (cancelled) return;
      if (liveData && !liveData.error) {
        setManifest(mergeManifestWithLegacy(snapshotManifest, liveData));
        setIsOfflineCatalog(false);
        setFilesError(false);
      } else if (snapshotManifest) {
        setManifest(snapshotManifest);
        setIsOfflineCatalog(true);
        setFilesError(false);
      } else {
        setFilesError(true);
      }
      setFilesLoading(false);
    })();

    fetch(`${apiBase}/api/practice/meta?subject=${encodeURIComponent(subjectCode)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok && (res.headers.get('content-type') || '').includes('application/json') ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || data.error) return;
        setPracticeMeta(data);
        if (Array.isArray(data.years)) setSelectedYears(data.years.map(String));
        if (Array.isArray(data.marks)) setSelectedMarks(data.marks);
        if (Array.isArray(data.difficulties)) {
          const diffs = data.difficulties.filter(Boolean).map((d) => d.toLowerCase());
          if (diffs.length > 0) setSelectedDifficulties(diffs);
        }
      })
      .catch(() => {
        // Silent fallback
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiBase, v2Base, subjectCode, snapshotManifest, reloadTick]);

  const subjectData = manifest || snapshotManifest || {
    code: subjectCode,
    name: subjectCode,
    semesterLabel: '',
    modules: [],
  };

  const modulesList = useMemo(() => {
    const raw = Array.isArray(subjectData.modules) ? subjectData.modules : [];
    return raw.map((mod, idx) => {
      const n = Number(mod.n ?? idx + 1);
      return {
        ...mod,
        n,
        id: mod.id || `Module-${n}`,
        modKey: `MOD${n}`,
        title: getModuleSubtitle(mod),
        hours: mod.hours ?? null,
        summary: mod.summary || '',
        topics: Array.isArray(mod.topics) ? mod.topics : [],
        vm: buildModuleViewModel(manifest || snapshotManifest, n, apiBase),
      };
    });
  }, [subjectData.modules, manifest, snapshotManifest, apiBase]);

  const activeModuleEntry = useMemo(
    () => modulesList.find((m) => m.n === selectedModN) || modulesList[0] || null,
    [modulesList, selectedModN]
  );

  const coursePacks = useMemo(() => {
    return (subjectData.coursePacks || [])
      .map((pack, i) => ({
        id: `pack-${i}-${pack.path}`,
        title: pack.title,
        kind: pack.kind || 'full',
        kindLabel: getKindLabel(pack.kind || 'full'),
        pages: pack.pages ?? null,
        sizeLabel: formatFileSize(pack.sizeBytes),
        credit: pack.credit || null,
        url: buildSubjectFileUrl(apiBase, subjectData.code, pack.path),
      }))
      .sort((a, b) => (KIND_META[a.kind]?.order ?? 9) - (KIND_META[b.kind]?.order ?? 9));
  }, [subjectData.coursePacks, subjectData.code, apiBase]);

  const referenceBooks = useMemo(() => {
    const rawBooks = Array.isArray(subjectData.books)
      ? subjectData.books
      : Array.isArray(subjectData.referenceBooks)
        ? subjectData.referenceBooks
        : [];
    return rawBooks.map((item, i) => {
      if (typeof item === 'string') {
        return {
          id: `book-${i}`,
          title: item.replace(/\.pdf$/i, '').replace(/_/g, ' '),
          author: 'Department',
          tags: [],
          pages: null,
          sizeLabel: '',
          credit: null,
          url: buildSubjectFileUrl(apiBase, subjectData.code, item),
        };
      }
      const rel = item.path || item.filename || '';
      return {
        id: item.id || `book-${i}-${rel}`,
        title: item.title || rel.replace(/\.pdf$/i, '').replace(/_/g, ' '),
        author: item.author || 'Department',
        tags: Array.isArray(item.tags) ? item.tags : [],
        pages: item.pages ?? null,
        sizeLabel: formatFileSize(item.sizeBytes),
        credit: item.credit || null,
        url: rel ? buildSubjectFileUrl(apiBase, subjectData.code, rel) : null,
      };
    });
  }, [subjectData.books, subjectData.referenceBooks, subjectData.code, apiBase]);

  const papers = useMemo(() => {
    if (Array.isArray(subjectData.pyqs)) {
      return parseLegacyPapers(subjectData.pyqs, '', subjectData.code, subjectData.name, apiBase);
    }
    return parseLegacyPapers(subjectData.qpa, subjectData.qpaFolder, subjectData.code, subjectData.name, apiBase);
  }, [subjectData.pyqs, subjectData.qpa, subjectData.qpaFolder, subjectData.code, subjectData.name, apiBase]);

  const hasSolvedPapers = useMemo(() => papers.some((p) => p.solved), [papers]);

  const availableYears = useMemo(
    () => [...new Set(papers.map((p) => p.year).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [papers]
  );

  const filteredPapers = useMemo(
    () =>
      papers.filter((paper) => {
        if (yearFilter !== 'All' && paper.year !== yearFilter) return false;
        if (termFilter !== 'All' && paper.term !== termFilter) return false;
        if (solvedFilter === 'Solved' && !paper.solved) return false;
        if (solvedFilter === 'Unsolved' && paper.solved) return false;
        return true;
      }),
    [papers, yearFilter, termFilter, solvedFilter]
  );

  const syllabusUrl = subjectData.syllabus
    ? buildSubjectFileUrl(apiBase, subjectData.code, subjectData.syllabus)
    : null;

  const labLink = useMemo(() => {
    const lab = subjectData.lab;
    if (!lab) return null;
    if (lab.href) {
      const basePath = window.location.pathname.replace(/(\/index\.html)?\/?$/, '');
      const apiParam = import.meta.env.VITE_API_BASE_URL
        ? `&api=${encodeURIComponent(import.meta.env.VITE_API_BASE_URL)}`
        : '';
      const suffix = lab.href === 'dsa' ? `${apiParam}` : '';
      return {
        type: 'external',
        title: lab.title,
        href: `${basePath}/${lab.href}/?from=bithub&theme=${theme}${suffix}`,
      };
    }
    if (lab.action && onOpenLab) {
      return {
        type: 'internal',
        title: lab.title,
        action: lab.action,
        code: lab.code,
      };
    }
    return null;
  }, [subjectData.lab, theme, onOpenLab]);

  const totalNotesCount = useMemo(() => {
    if (Array.isArray(subjectData.resources)) return subjectData.resources.length;
    return modulesList.reduce((acc, m) => acc + m.vm.total, 0);
  }, [subjectData.resources, modulesList]);

  const selectModule = useCallback((n, { fromAccordion = false } = {}) => {
    setSelectedModN(n);
    setActiveKind('all');
    setTopicsOpen(false);
    if (fromAccordion) {
      setExpandedModN((prev) => (prev === n ? null : n));
    } else {
      setExpandedModN(n);
      if (workspaceRef.current && window.matchMedia('(min-width: 840px)').matches) {
        const rect = workspaceRef.current.getBoundingClientRect();
        if (rect.top < 80) {
          workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  }, []);

  const toggleItem = (setter, value) => {
    setter((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]));
  };

  const practiceUnavailable = Boolean(practiceMeta && practiceMeta.total_count === 0);

  const handleStartPractice = () => {
    if (practiceUnavailable) {
      showToast('Practice questions are not loaded for this subject yet.');
      return;
    }
    if (selectedPracticeModules.length === 0) {
      showToast('Select at least one module to start.');
      return;
    }
    if (selectedDifficulties.length === 0) {
      showToast('Select at least one difficulty level.');
      return;
    }
    if (selectedMarks.length === 0) {
      showToast('Select at least one marks bracket.');
      return;
    }
    if (selectedYears.length === 0) {
      showToast('Select at least one exam year.');
      return;
    }
    setActiveSheet(null);
    setIsPracticing(true);
  };

  const openPracticeForModule = (modN) => {
    setSelectedPracticeModules([`mod${modN}`]);
    setActiveSheet('practice');
  };

  const renderModuleBody = (entry, { isPane = false } = {}) => {
    const { n, title, hours, summary, topics, vm } = entry;
    const isCurrent = selectedModN === n;
    const currentKind = isCurrent ? activeKind : 'all';
    const currentTopicsOpen = isCurrent ? topicsOpen : false;
    const grouped = groupItemsForDisplay(vm.all, currentKind);
    const hasPrev = n > 1;
    const hasNext = n < modulesList.length;

    return (
      <div className={`sp-module-body ${isPane ? 'is-pane' : ''}`}>
        {/* Module Header (shown prominently inside desktop/foldable right pane; compact summary inside mobile accordion) */}
        <div className="sp-ws-head">
          {isPane && (
            <>
              <div className="sp-ws-kicker-row">
                <span className="sp-ws-kicker mono">Module {String(n).padStart(2, '0')}</span>
                {hours ? <span className="sp-ws-hours">{hours} hrs</span> : null}
              </div>
              <h2 className="sp-ws-title">{title}</h2>
            </>
          )}
          {summary && <p className="sp-ws-summary">{summary}</p>}

          {topics.length > 0 && (
            <div className="sp-topics-wrap">
              <button
                type="button"
                className="sp-topics-toggle"
                aria-expanded={currentTopicsOpen}
                onClick={() => {
                  if (!isCurrent) setSelectedModN(n);
                  setTopicsOpen((v) => !v);
                }}
              >
                <span>Syllabus topics ({topics.length})</span>
                <svg
                  className={`sp-topics-chev ${currentTopicsOpen ? 'is-open' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {currentTopicsOpen && (
                <TopicVideoDrawer
                  subjectCode={subjectCode}
                  moduleNumber={n}
                  topics={topics}
                />
              )}
            </div>
          )}
        </div>

        {/* Kind Filter Pills — rendered ONLY when ≥ 2 note kinds exist */}
        {vm.kindCounts.length >= 2 && (
          <div className="sp-kind-bar" role="group" aria-label={`Filter Module ${n} notes by type`}>
            <button
              type="button"
              className={`sp-kind-pill ${currentKind === 'all' ? 'active' : ''}`}
              aria-pressed={currentKind === 'all'}
              onClick={() => {
                if (!isCurrent) setSelectedModN(n);
                setActiveKind('all');
              }}
            >
              <span>All</span>
              <span className="sp-kind-count mono tabular">{vm.total}</span>
            </button>
            {vm.kindCounts.map((kc) => (
              <button
                key={kc.key}
                type="button"
                className={`sp-kind-pill ${currentKind === kc.key ? 'active' : ''}`}
                aria-pressed={currentKind === kc.key}
                onClick={() => {
                  if (!isCurrent) setSelectedModN(n);
                  setActiveKind(kc.key);
                }}
              >
                <span>{kc.label}</span>
                <span className="sp-kind-count mono tabular">{kc.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Notes Content */}
        {filesLoading && vm.total === 0 ? (
          <p className="sp-mod-empty">Loading notes…</p>
        ) : grouped.total === 0 ? (
          <div className="sp-mod-empty-box">
            <p className="sp-mod-empty">
              {filesError
                ? 'Could not reach the notes server right now.'
                : `No notes uploaded for Module ${n} yet.`}
            </p>
            {filesError && (
              <button type="button" className="sp-retry-link" onClick={() => setReloadTick((k) => k + 1)}>
                Try again
              </button>
            )}
          </div>
        ) : (
          <div className="sp-notes-groups">
            {/* 1. Combined Notes — always upfront */}
            {grouped.combined.length > 0 && (
              <div className="sp-notes-group" data-group="combined">
                <div className="sp-group-head">
                  <h3 className="sp-group-title">Combined notes</h3>
                  <span className="sp-group-count mono tabular">{grouped.combined.length}</span>
                </div>
                <div className="sp-combined-grid">
                  {grouped.combined.map((item) => (
                    <CombinedNoteCard key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* 2. Topic-wise Notes — only when present */}
            {grouped.topicwise.length > 0 && (
              <div className="sp-notes-group" data-group="topicwise">
                <div className="sp-group-head">
                  <h3 className="sp-group-title">
                    {currentKind === 'practice'
                      ? 'Tutorials & practice'
                      : currentKind === 'slides'
                        ? 'Topic slides'
                        : 'Topic-wise notes'}
                  </h3>
                  <span className="sp-group-count mono tabular">{grouped.topicwise.length}</span>
                </div>
                <div className="sp-topic-list">
                  {grouped.topicwise.map((item) => (
                    <NoteRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* 3. Slides — only when present in All view */}
            {grouped.slides.length > 0 && (
              <div className="sp-notes-group" data-group="slides">
                <div className="sp-group-head">
                  <h3 className="sp-group-title">Topic slides</h3>
                  <span className="sp-group-count mono tabular">{grouped.slides.length}</span>
                </div>
                <div className="sp-topic-list">
                  {grouped.slides.map((item) => (
                    <NoteRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* 4. Tutorials & practice — only when present in All view */}
            {grouped.practice.length > 0 && (
              <div className="sp-notes-group" data-group="practice">
                <div className="sp-group-head">
                  <h3 className="sp-group-title">Tutorials &amp; practice</h3>
                  <span className="sp-group-count mono tabular">{grouped.practice.length}</span>
                </div>
                <div className="sp-topic-list">
                  {grouped.practice.map((item) => (
                    <NoteRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}

            {/* 5. More materials — only when present */}
            {grouped.other.length > 0 && (
              <div className="sp-notes-group" data-group="other">
                <div className="sp-group-head">
                  <h3 className="sp-group-title">More materials</h3>
                  <span className="sp-group-count mono tabular">{grouped.other.length}</span>
                </div>
                <div className="sp-topic-list">
                  {grouped.other.map((item) => (
                    <NoteRow key={item.id} item={item} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quiet Module Footer: Prev/Next + Practice */}
        <div className="sp-module-foot">
          <div className="sp-mod-nav-links">
            {hasPrev && (
              <button
                type="button"
                className="sp-mod-step-btn"
                onClick={() => selectModule(n - 1)}
              >
                &larr; Module {n - 1}
              </button>
            )}
            {hasNext && (
              <button
                type="button"
                className="sp-mod-step-btn"
                onClick={() => selectModule(n + 1)}
              >
                Module {n + 1} &rarr;
              </button>
            )}
          </div>
          <button
            type="button"
            className="sp-mod-practice-btn"
            onClick={() => openPracticeForModule(n)}
          >
            Practice Module {n} &rarr;
          </button>
        </div>
      </div>
    );
  };

  if (isPracticing) {
    return (
      <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner" /></div>}>
        <PracticeMode
          subjectCode={subjectData.code}
          selectedModules={selectedPracticeModules}
          difficulties={selectedDifficulties}
          marks={selectedMarks}
          years={selectedYears}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setIsPracticing(false)}
        />
      </Suspense>
    );
  }

  const maxInlinePacks = labLink && coursePacks.length >= 2 ? 1 : 2;
  const inlinePacks = coursePacks.slice(0, maxInlinePacks);
  const extraPacksCount = Math.max(0, coursePacks.length - inlinePacks.length);

  return (
    <div className="sp-page" id="dashboard-container">
      <div className={`dashboard-toast ${toastVisible ? 'dashboard-toast--visible' : ''}`} id="dashboard-toast">
        {toastMessage}
      </div>

      {headerSlot || (
        <header className="cf-header" id="dash-header">
          <div className="cf-header-left">
            <button type="button" className="cf-back-btn" onClick={onBack}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Subjects</span>
            </button>
          </div>
          <div className="cf-header-right">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label="Toggle theme mode"
              id="theme-toggle-button"
            >
              <span className="theme-toggle-slider">
                <span className="theme-toggle-knob" />
              </span>
            </button>
          </div>
        </header>
      )}

      <main className="sp-main" id="dash-main-content">
        {/* Breadcrumb */}
        <div className="sp-crumb-row">
          <button type="button" className="sp-back-link" onClick={onBack} id="back-subjects-button">
            &larr; Course Material
          </button>
          {isOfflineCatalog && (
            <span className="sp-offline-note">Offline catalog</span>
          )}
        </div>

        {/* Editorial Subject Hero */}
        <header className="sp-hero" id="subject-header-box">
          <div className="sp-hero-info">
            <div className="sp-hero-meta">
              <span className="sp-subject-icon" aria-hidden="true">
                {renderSubjectIcon(subjectData.code)}
              </span>
              <span className="sp-code-pill mono">{subjectData.code}</span>
              {subjectData.semesterLabel && (
                <>
                  <span className="sp-meta-dot" aria-hidden="true">&middot;</span>
                  <span className="sp-sem-text">{subjectData.semesterLabel}</span>
                </>
              )}
              {subjectData.credits ? (
                <>
                  <span className="sp-meta-dot" aria-hidden="true">&middot;</span>
                  <span className="sp-sem-text">{subjectData.credits} cr</span>
                </>
              ) : null}
              {subjectData.branch && (
                <>
                  <span className="sp-meta-dot sp-hide-xs" aria-hidden="true">&middot;</span>
                  <span className="sp-sem-text sp-hide-xs">{subjectData.branch}</span>
                </>
              )}
            </div>
            <h1 className="sp-title">{subjectData.name}</h1>
          </div>

          {syllabusUrl ? (
            <a
              className="sp-syllabus-btn"
              href={syllabusUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="syllabus-view-button"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>Syllabus</span>
            </a>
          ) : (
            <button
              type="button"
              className="sp-syllabus-btn is-muted"
              id="syllabus-view-button"
              onClick={() => showToast('Syllabus PDF is not uploaded yet.')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>Syllabus</span>
            </button>
          )}
        </header>

        {/* Quiet Quick Strip: Full-course packs & 1-line lab shortcut (only when present, ≤ 3 pills) */}
        {(inlinePacks.length > 0 || labLink) && (
          <div className="sp-utility-strip" aria-label="Full-course packs and lab shortcut">
            {inlinePacks.map((pack) => (
              <a
                key={pack.id}
                className="sp-util-chip"
                href={pack.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="sp-util-label">All modules</span>
                <span className="sp-util-title">{pack.title}</span>
                {pack.pages ? <span className="sp-util-meta mono">{pack.pages}p</span> : null}
                <span className="sp-util-arrow" aria-hidden="true">&#8599;</span>
              </a>
            ))}
            {extraPacksCount > 0 && (
              <button
                type="button"
                className="sp-util-chip is-more"
                onClick={() => setActiveSheet('packs')}
              >
                +{extraPacksCount} more {extraPacksCount === 1 ? 'pack' : 'packs'}
              </button>
            )}
            {labLink && (
              labLink.type === 'external' ? (
                <a className="sp-util-chip is-lab" href={labLink.href} id="subject-lab-shortcut">
                  <span className="sp-util-label">Lab</span>
                  <span className="sp-util-title">{labLink.title}</span>
                  <span className="sp-util-arrow" aria-hidden="true">&rarr;</span>
                </a>
              ) : (
                <button
                  type="button"
                  className="sp-util-chip is-lab"
                  id="subject-lab-shortcut"
                  onClick={() => onOpenLab(labLink.action, labLink.code)}
                >
                  <span className="sp-util-label">Lab</span>
                  <span className="sp-util-title">{labLink.title}</span>
                  <span className="sp-util-arrow" aria-hidden="true">&rarr;</span>
                </button>
              )
            )}
          </div>
        )}

        {/* Center Stage: Adaptive 5-Module Workspace (Accordion on mobile/cover, 2-pane split on unfolded foldable & desktop) */}
        <section className="sp-modules-section" aria-label="Course modules and notes">
          <div className="sp-section-head">
            <h2 className="sp-section-label">
              Modules &amp; Notes
              {totalNotesCount > 0 ? <span className="sp-section-count mono tabular"> · {totalNotesCount}</span> : null}
            </h2>
            {!filesLoading && filesError && (
              <button
                type="button"
                className="sp-retry-link"
                onClick={() => setReloadTick((k) => k + 1)}
              >
                Notes server offline · Retry
              </button>
            )}
          </div>

          <div className="sp-workspace" ref={workspaceRef}>
            {/* Left Rail (desktop/foldable) / Centered Stack (mobile) */}
            <div className="sp-modules-list" id="modules-nav">
              {modulesList.map((entry) => {
                const { n, id, modKey, title, hours, summary, vm } = entry;
                const isSelected = selectedModN === n;
                const isExpanded = expandedModN === n;
                const numLabel = String(n).padStart(2, '0');
                const countLabel =
                  filesLoading && vm.total === 0
                    ? null
                    : vm.total > 0
                      ? `${vm.total} ${vm.total === 1 ? 'file' : 'files'}`
                      : 'Soon';

                return (
                  <article
                    key={id}
                    className={`sp-module-card ${isSelected ? 'is-selected' : ''} ${isExpanded ? 'is-open' : ''}`}
                    id={`module-card-${modKey.toLowerCase()}`}
                  >
                    <button
                      type="button"
                      className="sp-module-trigger"
                      id={`module-btn-${id.toLowerCase()}`}
                      aria-expanded={isExpanded}
                      aria-current={isSelected ? 'true' : undefined}
                      aria-controls={`module-panel-${modKey.toLowerCase()}`}
                      onClick={() => selectModule(n, { fromAccordion: true })}
                    >
                      <span className="sp-mod-num mono tabular">{numLabel}</span>
                      <div className="sp-mod-copy">
                        <span className="sp-mod-kicker">
                          Module {n}{hours ? ` · ${hours}h` : ''}
                        </span>
                        <span className="sp-mod-title">{title}</span>
                        {summary && !isExpanded && (
                          <span className="sp-mod-summary">{summary}</span>
                        )}
                      </div>
                      <div className="sp-mod-right">
                        {countLabel && (
                          <span className={`sp-mod-count ${vm.total === 0 ? 'is-empty' : ''}`}>
                            {countLabel}
                          </span>
                        )}
                        <svg
                          className={`sp-mod-chev ${isExpanded ? 'is-open' : ''}`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          aria-hidden="true"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </button>

                    {/* Mobile / narrow accordion panel (hidden in 2-pane desktop/foldable mode via CSS) */}
                    {isExpanded && (
                      <div
                        className="sp-accordion-slot"
                        id={`module-panel-${modKey.toLowerCase()}`}
                        role="region"
                        aria-label={`Module ${n} notes`}
                      >
                        {renderModuleBody(entry, { isPane: false })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Right Pane (visible on >= 840px and dual-screen horizontal foldables) */}
            {activeModuleEntry && (
              <div
                className="sp-workspace-pane"
                id="module-workspace-pane"
                role="region"
                aria-live="polite"
                aria-label={`Module ${activeModuleEntry.n}: ${activeModuleEntry.title}`}
              >
                {renderModuleBody(activeModuleEntry, { isPane: true })}
              </div>
            )}
          </div>
        </section>

        {/* Quiet Secondary Resource Dock */}
        <section className="sp-resources-section" aria-label="Additional study resources">
          <div className="sp-resources-grid">
            <button
              type="button"
              className="sp-resource-btn"
              id="open-papers-sheet-btn"
              onClick={() => setActiveSheet('papers')}
            >
              <div className="sp-resource-copy">
                <span className="sp-resource-title">Past Papers</span>
                <span className="sp-resource-sub">
                  {papers.length > 0
                    ? `${papers.length} ${papers.length === 1 ? 'paper' : 'papers'}`
                    : 'None uploaded yet'}
                </span>
              </div>
              <span className="sp-resource-chev" aria-hidden="true">&rsaquo;</span>
            </button>

            <button
              type="button"
              className="sp-resource-btn"
              id="open-books-sheet-btn"
              onClick={() => setActiveSheet('books')}
            >
              <div className="sp-resource-copy">
                <span className="sp-resource-title">Reference Books</span>
                <span className="sp-resource-sub">
                  {referenceBooks.length > 0
                    ? `${referenceBooks.length} ${referenceBooks.length === 1 ? 'book' : 'books'}`
                    : 'None uploaded yet'}
                </span>
              </div>
              <span className="sp-resource-chev" aria-hidden="true">&rsaquo;</span>
            </button>

            <button
              type="button"
              className="sp-resource-btn"
              id="open-practice-sheet-btn"
              onClick={() => setActiveSheet('practice')}
            >
              <div className="sp-resource-copy">
                <span className="sp-resource-title">Practice Mode</span>
                <span className="sp-resource-sub">
                  {practiceMeta?.total_count
                    ? `${practiceMeta.total_count} questions`
                    : practiceUnavailable
                      ? 'Bank coming soon'
                      : 'Custom quiz session'}
                </span>
              </div>
              <span className="sp-resource-chev" aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
        </section>
      </main>

      {/* ==================== SECONDARY SHEETS ==================== */}
      {activeSheet && (
        <div
          className="cf-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveSheet(null);
          }}
        >
          <div
            className="cf-sheet"
            role="dialog"
            aria-modal="true"
            id={`subject-sheet-${activeSheet}`}
          >
            <div className="cf-sheet-head">
              <div>
                <span className="cf-sheet-code">{subjectData.code}</span>
                <h2 className="cf-sheet-title">
                  {activeSheet === 'papers'
                    ? 'Previous Year Papers'
                    : activeSheet === 'books'
                      ? 'Reference Books'
                      : activeSheet === 'packs'
                        ? 'Full-Course Packs'
                        : 'Practice Mode'}
                </h2>
              </div>
              <button
                type="button"
                className="cf-sheet-close"
                onClick={() => setActiveSheet(null)}
                aria-label="Close panel"
              >
                &times;
              </button>
            </div>

            <div className="cf-sheet-body">
              {activeSheet === 'packs' && (
                <div className="sp-topic-list">
                  {coursePacks.map((pack) => (
                    <a
                      key={pack.id}
                      className="sp-note-row"
                      href={pack.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className={`sp-kind-tag is-${pack.kind}`}>{pack.kindLabel}</span>
                      <div className="sp-note-row-main">
                        <span className="sp-note-row-title">{pack.title}</span>
                        <span className="sp-note-row-sub">
                          {[pack.pages ? `${pack.pages} pp.` : '', pack.sizeLabel, pack.credit ? `by ${pack.credit}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                      <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                    </a>
                  ))}
                </div>
              )}

              {activeSheet === 'papers' && (
                <>
                  {papers.length > 0 && (
                    <div className={`sp-filter-row ${hasSolvedPapers ? '' : 'is-two'}`}>
                      <select
                        aria-label="Filter by year"
                        className="sp-select"
                        value={yearFilter}
                        onChange={(e) => setYearFilter(e.target.value)}
                      >
                        <option value="All">All years</option>
                        {availableYears.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter by term"
                        className="sp-select"
                        value={termFilter}
                        onChange={(e) => setTermFilter(e.target.value)}
                      >
                        <option value="All">Mid &amp; End</option>
                        <option value="Mid Term">Mid Term</option>
                        <option value="End Term">End Term</option>
                      </select>
                      {hasSolvedPapers && (
                        <select
                          aria-label="Filter by solution status"
                          className="sp-select"
                          value={solvedFilter}
                          onChange={(e) => setSolvedFilter(e.target.value)}
                        >
                          <option value="All">All</option>
                          <option value="Solved">Solved</option>
                          <option value="Unsolved">Unsolved</option>
                        </select>
                      )}
                    </div>
                  )}

                  {filteredPapers.length === 0 ? (
                    <div className="sp-sheet-empty">
                      <p>
                        {papers.length === 0
                          ? 'No previous year papers uploaded yet.'
                          : 'No papers match the selected filters.'}
                      </p>
                      {papers.length > 0 && (
                        <button
                          type="button"
                          className="sp-retry-link"
                          onClick={() => {
                            setYearFilter('All');
                            setTermFilter('All');
                            setSolvedFilter('All');
                          }}
                        >
                          Reset filters
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="sp-topic-list">
                      {filteredPapers.map((paper) => (
                        <a
                          key={paper.id}
                          className="sp-note-row"
                          href={paper.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="sp-ext-badge mono">{paper.year}</span>
                          <div className="sp-note-row-main">
                            <span className="sp-note-row-title">{paper.label}</span>
                            <span className="sp-note-row-sub">
                              {[paper.term, paper.pages ? `${paper.pages} pp.` : '', paper.sizeLabel]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                          {paper.solved && <span className="sp-paper-tag">Solved</span>}
                          <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                        </a>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSheet === 'books' && (
                referenceBooks.length === 0 ? (
                  <p className="sp-sheet-empty">No reference books listed yet.</p>
                ) : (
                  <div className="sp-books-list">
                    {referenceBooks.map((book) => (
                      <a
                        key={book.id}
                        className="sp-book-row"
                        href={book.url || '#'}
                        target={book.url ? '_blank' : undefined}
                        rel={book.url ? 'noopener noreferrer' : undefined}
                        onClick={(e) => {
                          if (!book.url) {
                            e.preventDefault();
                            showToast('Book PDF is not available on the server.');
                          }
                        }}
                      >
                        <div className="sp-book-copy">
                          <span className="sp-book-title">{book.title}</span>
                          <span className="sp-book-author">
                            by {book.author}
                            {book.pages || book.sizeLabel
                              ? ` · ${[book.pages ? `${book.pages} pp.` : '', book.sizeLabel].filter(Boolean).join(' · ')}`
                              : ''}
                          </span>
                          {book.tags?.length > 0 && (
                            <div className="sp-book-tags">
                              {book.tags.slice(0, 4).map((tag) => (
                                <span key={tag} className="sp-book-tag">{tag}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                      </a>
                    ))}
                  </div>
                )
              )}

              {activeSheet === 'practice' && (
                <div className="sp-practice-form">
                  <div className="sp-form-group">
                    <span className="cf-sheet-section-title">Modules</span>
                    <div className="sp-pill-group">
                      {modulesList.map((mod) => {
                        const pid = `mod${mod.n}`;
                        const active = selectedPracticeModules.includes(pid);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            className={`sp-toggle-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleItem(setSelectedPracticeModules, pid)}
                          >
                            Mod {mod.n}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sp-form-group">
                    <span className="cf-sheet-section-title">Difficulty</span>
                    <div className="sp-pill-group">
                      {(practiceMeta?.difficulties || ['easy', 'medium', 'hard']).map((diff) => {
                        const val = diff.toLowerCase();
                        const active = selectedDifficulties.includes(val);
                        return (
                          <button
                            key={val}
                            type="button"
                            className={`sp-toggle-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleItem(setSelectedDifficulties, val)}
                          >
                            {val.charAt(0).toUpperCase() + val.slice(1)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sp-form-group">
                    <span className="cf-sheet-section-title">Marks</span>
                    <div className="sp-pill-group">
                      {(practiceMeta?.marks || [2, 3, 5]).map((mark) => {
                        const active = selectedMarks.includes(mark);
                        return (
                          <button
                            key={mark}
                            type="button"
                            className={`sp-toggle-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleItem(setSelectedMarks, mark)}
                          >
                            {mark} marks
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sp-form-group">
                    <span className="cf-sheet-section-title">Exam years</span>
                    <div className="sp-pill-group">
                      {(practiceMeta?.years?.length ? practiceMeta.years.map(String) : ['2022', '2023', '2024']).map((yr) => {
                        const active = selectedYears.includes(yr);
                        return (
                          <button
                            key={yr}
                            type="button"
                            className={`sp-toggle-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleItem(setSelectedYears, yr)}
                          >
                            {yr}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {practiceMeta && (
                    <p className="sp-practice-count">
                      {practiceUnavailable
                        ? 'Question bank is not loaded on this server yet.'
                        : <><strong>{practiceMeta.total_count}</strong> questions available in bank.</>}
                    </p>
                  )}

                  <button
                    type="button"
                    className="ph-btn-primary"
                    id="start-practice-button"
                    disabled={practiceUnavailable}
                    onClick={handleStartPractice}
                  >
                    {practiceUnavailable ? 'No questions available yet' : 'Start practice →'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default JaipurDashboard;
