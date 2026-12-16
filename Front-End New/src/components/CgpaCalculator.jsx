import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DEGREES,
  getDegreeById,
  getSpecializationById,
  getCurriculumForProgramme,
  getSemesterOptionsForCurriculum,
} from '../data/cgpaCurriculum';
import {
  ASSESSMENT_PROFILES,
  GRADING_SYSTEM_META,
  getGradingScale,
  calculateOverallCGPA,
  calculateTargetPrediction,
  formatGPA,
  formatPercentage,
} from '../utils/cgpaCalculator';
import {
  loadActiveSelection,
  saveActiveSelection,
  loadProgrammeState,
  saveProgrammeState,
  clearProgrammeState,
  getSavedSummaryForProgramme,
} from '../services/cgpaStorage';

const INPUT_MODES = [
  { id: 'components', label: 'Split Marks', hint: 'Mid-Sem · Q1 · Q2 · IA · End-Sem' },
  { id: 'total', label: 'Total (/100)', hint: 'Quick single mark per course' },
  { id: 'grade', label: 'Letter Grade', hint: 'Direct ERP / Relative Grade' },
];

function CgpaCalculator({ theme, onToggleTheme, onBack, onBackToLanding, headerSlot }) {
  const initialSelection = useMemo(() => loadActiveSelection(), []);

  const [degreeId, setDegreeId] = useState(() => {
    const saved = initialSelection?.degreeId || '';
    return getDegreeById(saved) ? saved : '';
  });

  const [specializationId, setSpecializationId] = useState(() => {
    const d = initialSelection?.degreeId || '';
    const s = initialSelection?.specializationId || '';
    return getSpecializationById(d, s) ? s : '';
  });

  const [scorecardOpen, setScorecardOpen] = useState(() => {
    const d = initialSelection?.degreeId || '';
    const s = initialSelection?.specializationId || '';
    return Boolean(
      initialSelection?.scorecardOpen &&
        getDegreeById(d) &&
        getSpecializationById(d, s)
    );
  });

  const [selectedSemester, setSelectedSemester] = useState(() => {
    const d = initialSelection?.degreeId || '';
    const s = initialSelection?.specializationId || '';
    const curr = getCurriculumForProgramme(d, s);
    const maxSem = curr?.semesterCount || 8;
    const savedSem = initialSelection?.semester || 1;
    return savedSem >= 1 && savedSem <= maxSem ? savedSem : 1;
  });

  const [inputMode, setInputMode] = useState(() => initialSelection?.inputMode || 'components');

  const [entriesBySemester, setEntriesBySemester] = useState(() => {
    const d = initialSelection?.degreeId || '';
    const s = initialSelection?.specializationId || '';
    if (getSpecializationById(d, s)) {
      return loadProgrammeState(d, s).entriesBySemester;
    }
    return {};
  });

  const [manualSgpaBySemester, setManualSgpaBySemester] = useState(() => {
    const d = initialSelection?.degreeId || '';
    const s = initialSelection?.specializationId || '';
    if (getSpecializationById(d, s)) {
      return loadProgrammeState(d, s).manualSgpaBySemester;
    }
    return {};
  });

  const [showRules, setShowRules] = useState(false);
  const [targetScope, setTargetScope] = useState('sem'); // 'sem' | 'cgpa'
  const [targetGpaInput, setTargetGpaInput] = useState('');

  const selectedDegree = useMemo(() => getDegreeById(degreeId), [degreeId]);
  const selectedSpecialization = useMemo(
    () => getSpecializationById(degreeId, specializationId),
    [degreeId, specializationId]
  );
  const curriculum = useMemo(
    () => getCurriculumForProgramme(degreeId, specializationId),
    [degreeId, specializationId]
  );
  const semesterOptions = useMemo(
    () => getSemesterOptionsForCurriculum(curriculum),
    [curriculum]
  );
  const gradingScale = useMemo(
    () => getGradingScale(curriculum?.level || selectedDegree?.level || 'UG'),
    [curriculum, selectedDegree]
  );

  // Persist active navigation selection
  useEffect(() => {
    saveActiveSelection({
      degreeId,
      specializationId,
      semester: selectedSemester,
      scorecardOpen,
      inputMode,
    });
  }, [degreeId, specializationId, selectedSemester, scorecardOpen, inputMode]);

  // Live SGPA / CGPA / Standing report
  const overallReport = useMemo(() => {
    if (!curriculum) {
      return {
        cgpa: null,
        equivalentPercentage: null,
        standing: null,
        level: 'UG',
        semesterCount: 8,
        totalProgrammeCredits: 0,
        totalIncludedCredits: 0,
        remainingProgrammeCredits: 0,
        includedSemestersCount: 0,
        totalFailedSubjects: 0,
        semesterSummaries: {},
      };
    }
    return calculateOverallCGPA(curriculum, entriesBySemester, {
      inputMode,
      manualSgpaBySemester,
    });
  }, [curriculum, entriesBySemester, inputMode, manualSgpaBySemester]);

  const currentSemesterConfig = curriculum?.semesters?.[selectedSemester] || {
    dataStatus: 'missing',
    officialCredits: 0,
    sourceNote: '',
    subjects: [],
  };

  const currentSemesterResult = useMemo(
    () =>
      overallReport.semesterSummaries[selectedSemester] || {
        subjectRows: [],
        totalSubjects: 0,
        totalCreditCourses: 0,
        completedSubjects: 0,
        ciaOnlySubjects: 0,
        failedSubjects: 0,
        totalSemesterCredits: 0,
        includedCredits: 0,
        remainingCredits: 0,
        totalCreditPoints: 0,
        sgpa: null,
        usedManualSgpa: false,
        manualSgpaError: null,
        hasValidationError: false,
      },
    [overallReport.semesterSummaries, selectedSemester]
  );

  // Persist programme state whenever marks or manual SGPAs change
  useEffect(() => {
    if (!degreeId || !specializationId) return;
    saveProgrammeState(
      degreeId,
      specializationId,
      { entriesBySemester, manualSgpaBySemester },
      {
        cgpa: overallReport.cgpa,
        totalIncludedCredits: overallReport.totalIncludedCredits,
        includedSemestersCount: overallReport.includedSemestersCount,
      }
    );
  }, [
    degreeId,
    specializationId,
    entriesBySemester,
    manualSgpaBySemester,
    overallReport.cgpa,
    overallReport.totalIncludedCredits,
    overallReport.includedSemestersCount,
  ]);

  // Reverse Target Predictor
  const targetPrediction = useMemo(() => {
    if (!curriculum || !targetGpaInput.trim()) return { status: 'idle' };
    if (targetScope === 'sem') {
      return calculateTargetPrediction(
        currentSemesterResult.totalCreditPoints,
        currentSemesterResult.includedCredits,
        currentSemesterResult.remainingCredits,
        targetGpaInput
      );
    }
    const earnedPts =
      overallReport.cgpa !== null ? overallReport.cgpa * overallReport.totalIncludedCredits : 0;
    return calculateTargetPrediction(
      earnedPts,
      overallReport.totalIncludedCredits,
      overallReport.remainingProgrammeCredits,
      targetGpaInput
    );
  }, [curriculum, targetScope, targetGpaInput, currentSemesterResult, overallReport]);

  /* ---------------- Navigation Handlers ---------------- */

  const openProgrammeScorecard = useCallback((nextDegreeId, nextSpecId) => {
    const saved = loadProgrammeState(nextDegreeId, nextSpecId);
    setDegreeId(nextDegreeId);
    setSpecializationId(nextSpecId);
    setEntriesBySemester(saved.entriesBySemester);
    setManualSgpaBySemester(saved.manualSgpaBySemester);
    setSelectedSemester(1);
    setTargetGpaInput('');
    setScorecardOpen(true);
  }, []);

  const handleSelectDegree = useCallback(
    (degree) => {
      if (!degree.hasSpecializations) {
        const defaultSpecId = degree.defaultSpecializationId || degree.specializations[0]?.id;
        if (defaultSpecId) {
          openProgrammeScorecard(degree.id, defaultSpecId);
          return;
        }
      }
      setDegreeId(degree.id);
      setSpecializationId('');
      setScorecardOpen(false);
    },
    [openProgrammeScorecard]
  );

  const handleSelectSpecialization = useCallback(
    (specId) => {
      if (!degreeId) return;
      openProgrammeScorecard(degreeId, specId);
    },
    [degreeId, openProgrammeScorecard]
  );

  const handleBackToDegrees = useCallback(() => {
    setScorecardOpen(false);
    setDegreeId('');
    setSpecializationId('');
  }, []);

  const handleSwitchBranch = useCallback(() => {
    if (selectedDegree && !selectedDegree.hasSpecializations) {
      handleBackToDegrees();
      return;
    }
    setScorecardOpen(false);
  }, [selectedDegree, handleBackToDegrees]);

  /* ---------------- Marks & State Mutation Handlers ---------------- */

  const handleComponentChange = useCallback(
    (subjectCode, compKey, value) => {
      setEntriesBySemester((prev) => {
        const semMap = prev[selectedSemester] || {};
        const existing =
          semMap[subjectCode] && typeof semMap[subjectCode] === 'object'
            ? semMap[subjectCode]
            : { components: {}, total: '', grade: '' };
        return {
          ...prev,
          [selectedSemester]: {
            ...semMap,
            [subjectCode]: {
              ...existing,
              components: {
                ...(existing.components || {}),
                [compKey]: value,
              },
            },
          },
        };
      });
    },
    [selectedSemester]
  );

  const handleTotalChange = useCallback(
    (subjectCode, value) => {
      setEntriesBySemester((prev) => {
        const semMap = prev[selectedSemester] || {};
        const existing =
          semMap[subjectCode] && typeof semMap[subjectCode] === 'object'
            ? semMap[subjectCode]
            : { components: {}, total: '', grade: '' };
        return {
          ...prev,
          [selectedSemester]: {
            ...semMap,
            [subjectCode]: {
              ...existing,
              total: value,
            },
          },
        };
      });
    },
    [selectedSemester]
  );

  const handleGradeChange = useCallback(
    (subjectCode, value) => {
      setEntriesBySemester((prev) => {
        const semMap = prev[selectedSemester] || {};
        const existing =
          semMap[subjectCode] && typeof semMap[subjectCode] === 'object'
            ? semMap[subjectCode]
            : { components: {}, total: '', grade: '' };
        return {
          ...prev,
          [selectedSemester]: {
            ...semMap,
            [subjectCode]: {
              ...existing,
              grade: value,
            },
          },
        };
      });
    },
    [selectedSemester]
  );

  const handleManualSgpaChange = useCallback(
    (value) => {
      setManualSgpaBySemester((prev) => ({
        ...prev,
        [selectedSemester]: value,
      }));
    },
    [selectedSemester]
  );

  const handleResetSemester = useCallback(() => {
    setEntriesBySemester((prev) => {
      const next = { ...prev };
      delete next[selectedSemester];
      return next;
    });
    setManualSgpaBySemester((prev) => {
      const next = { ...prev };
      delete next[selectedSemester];
      return next;
    });
  }, [selectedSemester]);

  const handleResetProgramme = useCallback(() => {
    if (degreeId && specializationId) {
      clearProgrammeState(degreeId, specializationId);
    }
    setEntriesBySemester({});
    setManualSgpaBySemester({});
    setTargetGpaInput('');
  }, [degreeId, specializationId]);

  // Distinct assessment profiles actually present in current semester (for legend & rules)
  const activeProfilesInSemester = useMemo(() => {
    const ids = new Set();
    for (const row of currentSemesterResult.subjectRows) {
      if (!row.isAudit && row.profile?.id) ids.add(row.profile.id);
    }
    return Array.from(ids).map((id) => ASSESSMENT_PROFILES[id]).filter(Boolean);
  }, [currentSemesterResult.subjectRows]);

  const ugDegrees = useMemo(() => DEGREES.filter((d) => d.level === 'UG'), []);
  const pgDegrees = useMemo(() => DEGREES.filter((d) => d.level === 'PG'), []);

  /* ---------------- Determine Active View ---------------- */
  const activeView =
    scorecardOpen && selectedDegree && selectedSpecialization && curriculum
      ? 'scorecard'
      : selectedDegree && selectedDegree.hasSpecializations
      ? 'specializations'
      : 'degrees';

  const hasCurrentSemActivity =
    currentSemesterResult.completedSubjects > 0 ||
    currentSemesterResult.ciaOnlySubjects > 0 ||
    Boolean(manualSgpaBySemester[selectedSemester]);

  return (
    <div className="selector-page-container" id="cgpa-calculator-page">
      {/* TOP HEADER — uses shared ProsperoHeader when supplied, else .dash-header */}
      {headerSlot || (
      <header className="dash-header" id="cgpa-header">
        <div className="dash-header__left">
          <div
            className="logo-container"
            onClick={onBackToLanding}
            title="Go back to campus landing page"
          >
            <div className="logo-icon-wrapper">
              <svg
                className="logo-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M4 19.5V15a2 2 0 0 1 2-2h14M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V17" />
                <path d="M6 2v11" />
              </svg>
            </div>
            <span className="logo-text">BitHub</span>
          </div>
        </div>

        <div className="dash-header__right">
          <button
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme mode"
            id="cgpa-theme-toggle"
          >
            {theme === 'light' ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="toggle-icon"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="toggle-icon"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span className="theme-toggle-slider">
              <span className="theme-toggle-knob" />
            </span>
          </button>

          <button
            className="campus-select-btn cgpa-back-header-btn"
            onClick={onBack}
            id="cgpa-back-to-subjects-btn"
          >
            <svg
              className="campus-btn-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Back to Subjects</span>
          </button>
        </div>
      </header>
      )}

      <main className="selector-main-content cgpa-main-content">
        {/* ============================================================
            VIEW 1: DEGREE SELECTION CARDS (ALL BIT JAIPUR DEGREES)
            ============================================================ */}
        {activeView === 'degrees' && (
          <section className="cgpa-picker-wrapper cgpa-fade-in" id="cgpa-degree-picker">
            <div className="cgpa-hero-head">
              <span className="cgpa-kicker">BIT Mesra · Jaipur Off-Campus · Official Curricula</span>
              <h1 className="selector-main-title">CGPA Calculator</h1>
              <p className="cgpa-subtitle">
                Choose your degree to begin. Every semester, subject credit, and official BIT Mesra
                marks breakdown (Mid-Sem, Quiz 1, Quiz 2, IA &amp; End-Sem) is pre-loaded.
              </p>
            </div>

            {/* Undergraduate Degrees */}
            <div className="cgpa-degree-group">
              <div className="cgpa-group-heading">
                <span className="cgpa-level-badge level-ug">Undergraduate · UG</span>
                <span className="cgpa-group-note">Relative Grading ≥ 20 students · Min Pass E (40%)</span>
              </div>
              <div className="cgpa-degree-grid">
                {ugDegrees.map((deg) => (
                  <button
                    key={deg.id}
                    type="button"
                    className={`dashboard-card cgpa-degree-card accent-${deg.accent}`}
                    onClick={() => handleSelectDegree(deg)}
                    id={`cgpa-degree-${deg.id}`}
                  >
                    <div className="cgpa-degree-card-top">
                      <span className="cgpa-degree-code">{deg.name}</span>
                      <span className="cgpa-level-pill level-ug">{deg.level}</span>
                    </div>
                    <h2 className="cgpa-degree-fullname">{deg.fullName}</h2>
                    <p className="cgpa-degree-tagline">{deg.tagline}</p>
                    <div className="cgpa-degree-meta">
                      <span>{deg.duration}</span>
                      <span className="bullet-separator">•</span>
                      <span>{deg.creditsLabel}</span>
                    </div>
                    <div className="cgpa-degree-cta">
                      <span>
                        {deg.hasSpecializations
                          ? `${deg.specializations.length} Specialisations`
                          : 'Open Scorecard Directly'}
                      </span>
                      <span className="cgpa-arrow" aria-hidden="true">→</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Postgraduate Degrees */}
            <div className="cgpa-degree-group">
              <div className="cgpa-group-heading">
                <span className="cgpa-level-badge level-pg">Postgraduate · PG</span>
                <span className="cgpa-group-note">Absolute Grading · Min Pass D (50%) · Min CGPA 6.00</span>
              </div>
              <div className="cgpa-degree-grid cgpa-degree-grid-pg">
                {pgDegrees.map((deg) => {
                  const directSummary = !deg.hasSpecializations
                    ? getSavedSummaryForProgramme(deg.id, deg.defaultSpecializationId)
                    : null;
                  return (
                    <button
                      key={deg.id}
                      type="button"
                      className={`dashboard-card cgpa-degree-card accent-${deg.accent}`}
                      onClick={() => handleSelectDegree(deg)}
                      id={`cgpa-degree-${deg.id}`}
                    >
                      <div className="cgpa-degree-card-top">
                        <span className="cgpa-degree-code">{deg.name}</span>
                        <div className="cgpa-card-badges">
                          {directSummary && (
                            <span className="cgpa-saved-pill">
                              CGPA {formatGPA(directSummary.cgpa)}
                            </span>
                          )}
                          <span className="cgpa-level-pill level-pg">{deg.level}</span>
                        </div>
                      </div>
                      <h2 className="cgpa-degree-fullname">{deg.fullName}</h2>
                      <p className="cgpa-degree-tagline">{deg.tagline}</p>
                      <div className="cgpa-degree-meta">
                        <span>{deg.duration}</span>
                        <span className="bullet-separator">•</span>
                        <span>{deg.creditsLabel}</span>
                      </div>
                      <div className="cgpa-degree-cta">
                        <span>
                          {deg.hasSpecializations
                            ? `${deg.specializations.length} Specialisations`
                            : 'Open Scorecard Directly'}
                        </span>
                        <span className="cgpa-arrow" aria-hidden="true">→</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            VIEW 2: SPECIALISATION SELECTION CARDS (FOR MULTI-TRACK DEGREES)
            ============================================================ */}
        {activeView === 'specializations' && selectedDegree && (
          <section className="cgpa-picker-wrapper cgpa-fade-in" id="cgpa-spec-picker">
            <div className="cgpa-breadcrumb-bar">
              <button
                type="button"
                className="filter-badge-btn cgpa-crumb-back"
                onClick={handleBackToDegrees}
                id="cgpa-back-to-degrees-btn"
              >
                ← All Degrees
              </button>
              <span className={`cgpa-level-badge level-${selectedDegree.level.toLowerCase()}`}>
                {selectedDegree.name} · {selectedDegree.level}
              </span>
            </div>

            <div className="cgpa-hero-head">
              <h1 className="selector-main-title">
                Select {selectedDegree.name} Specialisation
              </h1>
              <p className="cgpa-subtitle">
                {selectedDegree.fullName} · {selectedDegree.duration} · Pick your branch or track to
                open your semester-wise marks &amp; CGPA dashboard.
              </p>
            </div>

            <div className="cgpa-spec-grid">
              {selectedDegree.specializations.map((spec) => {
                const saved = getSavedSummaryForProgramme(selectedDegree.id, spec.id);
                return (
                  <button
                    key={spec.id}
                    type="button"
                    className={`dashboard-card cgpa-spec-card accent-${selectedDegree.accent}`}
                    onClick={() => handleSelectSpecialization(spec.id)}
                    id={`cgpa-spec-${spec.id}`}
                  >
                    <div className="cgpa-spec-card-top">
                      <span className="cgpa-code-pill">{spec.shortCode}</span>
                      {saved && (
                        <span className="cgpa-saved-pill">
                          Saved · CGPA {formatGPA(saved.cgpa)} ({saved.includedSemestersCount} sem)
                        </span>
                      )}
                    </div>
                    <h2 className="cgpa-spec-name">{spec.name}</h2>
                    <p className="cgpa-spec-scheme">{spec.scheme}</p>
                    <div className="cgpa-degree-cta">
                      <span>{spec.creditsLabel}</span>
                      <span className="cgpa-arrow" aria-hidden="true">Open Dashboard →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ============================================================
            VIEW 3: ACADEMIC SCORECARD & SPLIT-MARKS CALCULATOR DASHBOARD
            ============================================================ */}
        {activeView === 'scorecard' && (
          <section className="cgpa-scorecard-wrapper cgpa-fade-in" id="cgpa-scorecard-section">
            {/* Programme Header Box — matches JaipurDashboard .subject-header-box */}
            <div className="subject-header-box cgpa-header-box">
              <div className="subject-meta-left">
                <div className="math-logo-box">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="math-logo-svg"
                  >
                    <rect x="4" y="2" width="16" height="20" rx="2" />
                    <line x1="8" y1="6" x2="16" y2="6" />
                    <line x1="8" y1="11" x2="16" y2="11" />
                    <line x1="8" y1="15" x2="12" y2="15" />
                  </svg>
                </div>
                <div className="subject-titles">
                  <h1 className="subject-title-name cgpa-programme-title">
                    {curriculum.title}
                  </h1>
                  <div className="subject-title-sub">
                    <span>{selectedDegree.name}</span>
                    <span className="bullet-separator">•</span>
                    <span>{curriculum.level === 'PG' ? 'PG Scale (Pass ≥ 50%)' : 'UG Scale (Pass ≥ 40%)'}</span>
                    <span className="bullet-separator">•</span>
                    <span>
                      {curriculum.threeYearCredits
                        ? `${curriculum.threeYearCredits} cr (3-Yr) / ${curriculum.totalCredits} cr (Hons)`
                        : `${curriculum.totalCredits} Total Credits`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="cgpa-header-actions">
                {/* Scheme toggle for MCA (NEP 2026 vs CBCS Senior Cohort) */}
                {selectedDegree.id === 'mca' && (
                  <div className="cgpa-scheme-toggle" role="group" aria-label="MCA Curriculum Scheme">
                    {selectedDegree.specializations.map((spec) => (
                      <button
                        key={spec.id}
                        type="button"
                        className={`cgpa-scheme-pill ${specializationId === spec.id ? 'is-active' : ''}`}
                        onClick={() => openProgrammeScorecard('mca', spec.id)}
                      >
                        {spec.shortCode}
                      </button>
                    ))}
                  </div>
                )}

                {selectedDegree.hasSpecializations && (
                  <button
                    type="button"
                    className="back-subjects-btn cgpa-change-prog-btn"
                    onClick={handleSwitchBranch}
                    id="cgpa-switch-branch-btn"
                  >
                    Switch Branch
                  </button>
                )}
                <button
                  type="button"
                  className="back-subjects-btn cgpa-change-prog-btn"
                  onClick={handleBackToDegrees}
                  id="cgpa-change-degree-btn"
                >
                  All Degrees
                </button>
              </div>

              <div className="subject-header-hills" aria-hidden="true">
                <svg viewBox="0 0 250 120" className="hills-svg" preserveAspectRatio="none">
                  <path
                    d="M0,120 C50,40 120,80 180,30 C210,5 240,40 250,20 L250,120 Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    opacity="0.6"
                  />
                  <path
                    d="M30,120 C80,60 140,100 200,50 C225,30 245,60 250,50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    opacity="0.4"
                  />
                </svg>
              </div>
            </div>

            {/* SEMESTER TABS + INPUT MODE CONTROLS */}
            <div className="dashboard-card cgpa-controls-card">
              {/* Visual Semester Pill Strip */}
              <div className="cgpa-sem-tabs-wrap">
                <span className="cgpa-field-label">Select Semester</span>
                <div className="cgpa-sem-tabs" role="tablist" aria-label="Semesters">
                  {semesterOptions.map((semNum) => {
                    const semInfo = curriculum.semesters[semNum];
                    const semRes = overallReport.semesterSummaries[semNum];
                    const isActive = selectedSemester === semNum;
                    const hasSgpa = semRes && semRes.sgpa !== null;
                    return (
                      <button
                        key={semNum}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        id={`cgpa-sem-tab-${semNum}`}
                        className={`cgpa-sem-tab ${isActive ? 'is-active' : ''} ${
                          hasSgpa ? 'has-sgpa' : ''
                        }`}
                        onClick={() => setSelectedSemester(semNum)}
                      >
                        <span className="cgpa-sem-tab-title">Sem {semNum}</span>
                        <span className="cgpa-sem-tab-meta">
                          {hasSgpa
                            ? `SGPA ${formatGPA(semRes.sgpa)}`
                            : `${semInfo?.officialCredits ?? 0} cr`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Input Mode Switcher & Quick Action Buttons */}
              <div className="cgpa-toolbar-row">
                <div className="cgpa-mode-switcher" role="group" aria-label="Marks Input Mode">
                  {INPUT_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      id={`cgpa-mode-${m.id}`}
                      className={`cgpa-mode-btn ${inputMode === m.id ? 'is-active' : ''}`}
                      onClick={() => setInputMode(m.id)}
                      title={m.hint}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="cgpa-controls-actions">
                  <button
                    type="button"
                    className="filter-badge-btn"
                    onClick={() => setShowRules((prev) => !prev)}
                    id="cgpa-toggle-rules-btn"
                  >
                    {showRules ? 'Hide Ordinance & Splits' : 'BIT Mesra Grading & Splits'}
                  </button>
                  {hasCurrentSemActivity && (
                    <button
                      type="button"
                      className="filter-badge-btn"
                      onClick={handleResetSemester}
                      id="cgpa-reset-sem-btn"
                    >
                      Clear Sem {selectedSemester}
                    </button>
                  )}
                  {(overallReport.includedSemestersCount > 0 || hasCurrentSemActivity) && (
                    <button
                      type="button"
                      className="filter-badge-btn cgpa-danger-outline"
                      onClick={handleResetProgramme}
                      id="cgpa-reset-all-btn"
                    >
                      Reset All
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Past-Semester Quick SGPA Input */}
              <div className="cgpa-manual-sgpa-bar">
                <div className="cgpa-manual-sgpa-text">
                  <strong>Already have your Semester {selectedSemester} SGPA?</strong>
                  <span>
                    {currentSemesterResult.completedSubjects > 0
                      ? 'Clear entered subjects above to enter a direct SGPA override.'
                      : `Enter it directly to weight ${currentSemesterResult.totalSemesterCredits} credits into your Overall CGPA.`}
                  </span>
                </div>
                <div className="cgpa-manual-sgpa-input-wrap">
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="e.g. 8.65"
                    disabled={currentSemesterResult.completedSubjects > 0}
                    className={`cgpa-marks-input cgpa-manual-sgpa-input ${
                      currentSemesterResult.manualSgpaError ? 'has-error' : ''
                    }`}
                    value={manualSgpaBySemester[selectedSemester] ?? ''}
                    onChange={(e) => handleManualSgpaChange(e.target.value)}
                    id="cgpa-manual-sgpa-input"
                  />
                  {currentSemesterResult.manualSgpaError && (
                    <span className="cgpa-input-error">{currentSemesterResult.manualSgpaError}</span>
                  )}
                </div>
              </div>

              {/* Collapsible BIT Mesra Ordinance & Marks Split Reference Panel */}
              {showRules && (
                <div className="cgpa-rules-panel" id="cgpa-grading-rules-panel">
                  <div className="cgpa-rules-header">
                    <strong>{gradingScale.label}</strong>
                    <span>
                      {GRADING_SYSTEM_META.ordinanceRef} · Equivalent % = 10 × CGPA (Circular 60/2018-19)
                    </span>
                  </div>

                  <div className="cgpa-rules-grid">
                    {gradingScale.bands.map((tier) => (
                      <div key={tier.grade} className="cgpa-rule-chip">
                        <span className="cgpa-rule-grade">{tier.grade}</span>
                        <span className="cgpa-rule-range">
                          {tier.min}–{tier.max}%
                        </span>
                        <span className="cgpa-rule-gp">{tier.gradePoint} pts</span>
                      </div>
                    ))}
                  </div>

                  <div className="cgpa-splits-reference">
                    <span className="cgpa-field-label">Official Marks Distribution in This Semester</span>
                    <div className="cgpa-splits-ref-grid">
                      {activeProfilesInSemester.map((prof) => (
                        <div key={prof.id} className="cgpa-split-ref-item">
                          <strong>{prof.label}</strong>
                          <span>{prof.ruleSummary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* MAIN SCORECARD TABLE / MOBILE CARDS */}
            <div className="dashboard-card cgpa-scorecard-card">
              <div className="card-header cgpa-scorecard-card-header">
                <div className="card-header-icon-wrapper circle-pink">
                  <svg
                    className="card-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                </div>
                <div className="card-header-titles">
                  <h2 className="card-title-main">
                    Semester {selectedSemester} Scorecard · {currentSemesterResult.totalSemesterCredits} Credits
                  </h2>
                  <p className="card-title-sub">
                    {currentSemesterConfig.sourceNote}
                    {inputMode === 'components' &&
                      ' · Enter CIA marks anytime to see exact End-Sem marks needed for A / A+.'}
                    {inputMode === 'grade' &&
                      ' · Select official relative / ERP grades directly.'}
                  </p>
                </div>
              </div>

              {/* Desktop Structured Table */}
              <div className="cgpa-table-scroll">
                <table className="cgpa-scorecard-table" id="cgpa-scorecard-table">
                  <thead>
                    <tr>
                      <th>Subject &amp; Type</th>
                      <th>Credits</th>
                      <th>
                        {inputMode === 'components'
                          ? 'Official Marks Split (CIA + End-Sem = 100)'
                          : inputMode === 'total'
                          ? 'Total Marks (0–100)'
                          : 'Official Letter Grade'}
                      </th>
                      <th>Score / Target</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentSemesterResult.subjectRows.map((row) => (
                      <tr
                        key={row.code}
                        className={`${row.isIncluded ? 'cgpa-row-complete' : ''} ${
                          row.isAudit ? 'cgpa-row-audit' : ''
                        }`}
                      >
                        {/* Subject Metadata */}
                        <td className="cgpa-col-subject">
                          <div className="cgpa-subj-title">{row.name}</div>
                          <div className="cgpa-subj-badges">
                            <span className="cgpa-code-pill">{row.code}</span>
                            <span className={`cgpa-type-pill type-${row.profile.id}`}>
                              {row.profile.shortBadge}
                            </span>
                            {row.ltp && <span className="cgpa-ltp-pill">L-T-P {row.ltp}</span>}
                            {row.note && <span className="cgpa-note-pill">{row.note}</span>}
                          </div>
                        </td>

                        {/* Credits */}
                        <td className="cgpa-col-credits">
                          <strong>{row.credits}</strong>
                        </td>

                        {/* Input Zone */}
                        <td className="cgpa-col-inputs">
                          {row.isAudit ? (
                            <span className="cgpa-audit-note">
                              Mandatory Non-Credit Audit (0 cr — excluded from SGPA)
                            </span>
                          ) : inputMode === 'components' ? (
                            <div className="cgpa-comp-grid">
                              {row.profile.components.map((comp) => {
                                const err = row.componentErrors[comp.key];
                                const val = row.entry.components[comp.key] ?? '';
                                return (
                                  <label
                                    key={comp.key}
                                    className={`cgpa-comp-box group-${comp.group}`}
                                    title={`${comp.label} (Max ${comp.max})`}
                                  >
                                    <span className="cgpa-comp-lbl">
                                      {comp.shortLabel}
                                      <small>/{comp.max}</small>
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      max={comp.max}
                                      step="any"
                                      inputMode="decimal"
                                      placeholder="—"
                                      aria-label={`${row.name} ${comp.label} out of ${comp.max}`}
                                      className={`cgpa-comp-input ${err ? 'has-error' : ''}`}
                                      value={val}
                                      onChange={(e) =>
                                        handleComponentChange(row.code, comp.key, e.target.value)
                                      }
                                      id={`comp-${row.code.toLowerCase()}-${comp.key}`}
                                    />
                                    {err && <span className="cgpa-comp-err">{err}</span>}
                                  </label>
                                );
                              })}
                            </div>
                          ) : inputMode === 'total' ? (
                            <div className="cgpa-marks-input-wrap">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                inputMode="decimal"
                                placeholder="0–100"
                                aria-label={`Total marks for ${row.name}`}
                                className={`cgpa-marks-input ${row.hasError ? 'has-error' : ''}`}
                                value={row.entry.total}
                                onChange={(e) => handleTotalChange(row.code, e.target.value)}
                                id={`total-${row.code.toLowerCase()}`}
                              />
                              {row.totalError && (
                                <span className="cgpa-input-error">{row.totalError}</span>
                              )}
                            </div>
                          ) : (
                            <select
                              aria-label={`Letter grade for ${row.name}`}
                              className="cgpa-select-input cgpa-grade-select"
                              value={row.entry.grade}
                              onChange={(e) => handleGradeChange(row.code, e.target.value)}
                              id={`grade-${row.code.toLowerCase()}`}
                            >
                              <option value="">-- Select Grade --</option>
                              {gradingScale.letterOptions.map((opt) => (
                                <option key={opt.grade} value={opt.grade}>
                                  {opt.grade} ({opt.gradePoint} pts — {opt.remark})
                                </option>
                              ))}
                            </select>
                          )}
                        </td>

                        {/* Live Score / CIA + End-Sem Needed */}
                        <td className="cgpa-col-score">
                          {row.isAudit ? (
                            <span className="cgpa-muted-dash">—</span>
                          ) : row.status === 'cia_only' ? (
                            <div className="cgpa-cia-live">
                              <span className="cgpa-cia-badge">
                                CIA {row.ciaEarned}/{row.profile.ciaMax}
                              </span>
                              <div className="cgpa-needed-chips">
                                {row.neededEndSem
                                  .filter((h) => h.grade === 'A' || h.grade === 'A+')
                                  .map((h) => (
                                    <span
                                      key={h.grade}
                                      className={`cgpa-need-chip ${h.possible ? '' : 'is-impossible'}`}
                                    >
                                      {h.possible
                                        ? `${h.needed}→${h.grade}`
                                        : `${h.grade} N/A`}
                                    </span>
                                  ))}
                              </div>
                            </div>
                          ) : row.totalMarks !== null ? (
                            <div className="cgpa-score-live">
                              <strong>{row.totalMarks} / 100</strong>
                              {inputMode === 'components' && (
                                <span className="cgpa-score-sub">
                                  CIA {row.ciaEarned} + End {row.seeEarned}
                                </span>
                              )}
                            </div>
                          ) : row.gradeInfo ? (
                            <span className="cgpa-score-sub">{row.gradeInfo.remark}</span>
                          ) : (
                            <span className="cgpa-muted-dash">—</span>
                          )}
                        </td>

                        {/* Grade & Grade Points */}
                        <td className="cgpa-col-grade">
                          {row.gradeInfo ? (
                            <div className="cgpa-grade-stack">
                              <span
                                className={`cgpa-grade-pill grade-${
                                  row.gradeInfo.gradePoint === 0 ? 'fail' : 'pass'
                                }`}
                              >
                                {row.gradeInfo.grade}
                              </span>
                              <span className="cgpa-gp-sub">{row.gradeInfo.gradePoint} GP</span>
                            </div>
                          ) : (
                            <span className="cgpa-muted-dash">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Subject Cards (<= 960px) */}
              <div className="cgpa-mobile-rows">
                {currentSemesterResult.subjectRows.map((row) => (
                  <div
                    key={`mobile-${row.code}`}
                    className={`cgpa-mobile-subject-card ${
                      row.isIncluded ? 'cgpa-row-complete' : ''
                    } ${row.isAudit ? 'cgpa-row-audit' : ''}`}
                  >
                    <div className="cgpa-mobile-card-top">
                      <div>
                        <div className="cgpa-mobile-subj-name">{row.name}</div>
                        <div className="cgpa-subj-badges">
                          <span className="cgpa-code-pill">{row.code}</span>
                          <span className={`cgpa-type-pill type-${row.profile.id}`}>
                            {row.profile.shortBadge}
                          </span>
                          <span className="cgpa-ltp-pill">{row.credits} cr</span>
                        </div>
                      </div>
                      <div className="cgpa-mobile-grade-box">
                        {row.gradeInfo ? (
                          <span
                            className={`cgpa-grade-pill grade-${
                              row.gradeInfo.gradePoint === 0 ? 'fail' : 'pass'
                            }`}
                          >
                            {row.gradeInfo.grade} ({row.gradeInfo.gradePoint})
                          </span>
                        ) : row.status === 'cia_only' ? (
                          <span className="cgpa-cia-badge">
                            CIA {row.ciaEarned}/{row.profile.ciaMax}
                          </span>
                        ) : (
                          <span className="cgpa-muted-dash">—</span>
                        )}
                      </div>
                    </div>

                    {row.isAudit ? (
                      <div className="cgpa-audit-note">Mandatory Non-Credit Audit (0 cr)</div>
                    ) : inputMode === 'components' ? (
                      <>
                        <div className="cgpa-comp-grid cgpa-comp-grid-mobile">
                          {row.profile.components.map((comp) => {
                            const err = row.componentErrors[comp.key];
                            const val = row.entry.components[comp.key] ?? '';
                            return (
                              <label key={comp.key} className={`cgpa-comp-box group-${comp.group}`}>
                                <span className="cgpa-comp-lbl">
                                  {comp.shortLabel}
                                  <small>/{comp.max}</small>
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  max={comp.max}
                                  step="any"
                                  inputMode="decimal"
                                  placeholder="—"
                                  className={`cgpa-comp-input ${err ? 'has-error' : ''}`}
                                  value={val}
                                  onChange={(e) =>
                                    handleComponentChange(row.code, comp.key, e.target.value)
                                  }
                                />
                                {err && <span className="cgpa-comp-err">{err}</span>}
                              </label>
                            );
                          })}
                        </div>
                        {row.status === 'cia_only' && (
                          <div className="cgpa-needed-chips">
                            <span className="cgpa-score-sub">End-Sem needed:</span>
                            {row.neededEndSem
                              .filter((h) => h.grade === 'A' || h.grade === 'A+')
                              .map((h) => (
                                <span
                                  key={h.grade}
                                  className={`cgpa-need-chip ${h.possible ? '' : 'is-impossible'}`}
                                >
                                  {h.possible ? `${h.needed}/${row.profile.seeMax} → ${h.grade}` : `${h.grade} N/A`}
                                </span>
                              ))}
                          </div>
                        )}
                      </>
                    ) : inputMode === 'total' ? (
                      <div className="cgpa-mobile-card-input-row">
                        <span className="cgpa-mobile-input-label">Total Marks (0–100)</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          inputMode="decimal"
                          placeholder="0–100"
                          className={`cgpa-marks-input ${row.hasError ? 'has-error' : ''}`}
                          value={row.entry.total}
                          onChange={(e) => handleTotalChange(row.code, e.target.value)}
                        />
                      </div>
                    ) : (
                      <select
                        className="cgpa-select-input cgpa-grade-select"
                        value={row.entry.grade}
                        onChange={(e) => handleGradeChange(row.code, e.target.value)}
                      >
                        <option value="">-- Select Official Grade --</option>
                        {gradingScale.letterOptions.map((opt) => (
                          <option key={opt.grade} value={opt.grade}>
                            {opt.grade} ({opt.gradePoint} pts — {opt.remark})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* LIVE SUMMARY, EQUIVALENT %, STANDING & REVERSE TARGET PREDICTOR */}
            <div className="dashboard-card light-cream-card cgpa-summary-card" id="cgpa-summary">
              <div className="cgpa-summary-grid cgpa-summary-grid-5">
                <div className="cgpa-stat-box">
                  <span className="cgpa-stat-label">Sem {selectedSemester} Credits</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-total-credits">
                    {currentSemesterResult.includedCredits}
                    <small className="cgpa-stat-denom">/{currentSemesterResult.totalSemesterCredits}</small>
                  </strong>
                  <span className="cgpa-stat-sub">
                    {currentSemesterResult.usedManualSgpa
                      ? 'Direct SGPA entry'
                      : `${currentSemesterResult.completedSubjects} of ${currentSemesterResult.totalCreditCourses} graded`}
                  </span>
                </div>

                <div className="cgpa-stat-box cgpa-stat-highlight">
                  <span className="cgpa-stat-label">Semester {selectedSemester} SGPA</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-sgpa">
                    {formatGPA(currentSemesterResult.sgpa)}
                  </strong>
                  <span className="cgpa-stat-sub">Credit-weighted (out of 10)</span>
                </div>

                <div className="cgpa-stat-box cgpa-stat-highlight-primary">
                  <span className="cgpa-stat-label">Overall CGPA</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-cgpa">
                    {formatGPA(overallReport.cgpa)}
                  </strong>
                  <span className="cgpa-stat-sub">
                    {overallReport.includedSemestersCount > 0
                      ? `${overallReport.totalIncludedCredits}/${overallReport.totalProgrammeCredits} cr · ${overallReport.includedSemestersCount} sem(s)`
                      : 'Enter marks to compute'}
                  </span>
                </div>

                <div className="cgpa-stat-box">
                  <span className="cgpa-stat-label">Equivalent %</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-percentage">
                    {formatPercentage(overallReport.equivalentPercentage)}
                  </strong>
                  <span className="cgpa-stat-sub">10 × CGPA (BIT Official)</span>
                </div>

                <div className="cgpa-stat-box">
                  <span className="cgpa-stat-label">Degree Standing</span>
                  <strong
                    className={`cgpa-stat-value cgpa-standing-val tone-${
                      overallReport.standing?.tone || 'none'
                    }`}
                    id="cgpa-stat-standing"
                  >
                    {overallReport.standing ? overallReport.standing.label : '—'}
                  </strong>
                  <span className="cgpa-stat-sub">
                    {overallReport.standing?.note ||
                      `${curriculum.level} min CGPA ${gradingScale.minGraduationCgpa.toFixed(2)}`}
                  </span>
                </div>
              </div>

              {/* Reverse Target SGPA / CGPA Predictor */}
              <div className="cgpa-target-bar" id="cgpa-target-predictor">
                <div className="cgpa-target-controls">
                  <span className="cgpa-target-title">Target Predictor</span>
                  <div className="cgpa-target-scope">
                    <button
                      type="button"
                      className={`cgpa-scope-btn ${targetScope === 'sem' ? 'is-active' : ''}`}
                      onClick={() => setTargetScope('sem')}
                    >
                      Sem {selectedSemester} SGPA
                    </button>
                    <button
                      type="button"
                      className={`cgpa-scope-btn ${targetScope === 'cgpa' ? 'is-active' : ''}`}
                      onClick={() => setTargetScope('cgpa')}
                    >
                      Overall CGPA
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.05"
                    inputMode="decimal"
                    placeholder="Target e.g. 8.50"
                    className="cgpa-marks-input cgpa-target-input"
                    value={targetGpaInput}
                    onChange={(e) => setTargetGpaInput(e.target.value)}
                    id="cgpa-target-input"
                  />
                </div>
                {targetPrediction.status !== 'idle' && (
                  <div className={`cgpa-target-result status-${targetPrediction.status}`}>
                    {targetPrediction.message}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default CgpaCalculator;
