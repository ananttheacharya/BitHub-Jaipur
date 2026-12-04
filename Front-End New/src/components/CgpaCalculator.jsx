import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DEPARTMENTS,
  SEMESTER_OPTIONS,
  getDepartmentById,
  getSpecializationById,
  getCurriculumForProgramme,
} from '../data/cgpaCurriculum';
import {
  BIT_MESRA_GRADING_SCALE,
  GRADING_SYSTEM_META,
  calculateOverallCGPA,
  formatGPA,
} from '../utils/cgpaCalculator';
import {
  loadActiveSelection,
  saveActiveSelection,
  loadProgrammeMarks,
  saveProgrammeMarks,
  clearProgrammeMarks,
} from '../services/cgpaStorage';

function CgpaCalculator({ theme, onToggleTheme, onBack, onBackToLanding }) {
  const initialSelection = useMemo(() => loadActiveSelection(), []);

  const [departmentId, setDepartmentId] = useState(() => {
    const saved = initialSelection?.departmentId || '';
    return getDepartmentById(saved) ? saved : '';
  });

  const [specializationId, setSpecializationId] = useState(() => {
    const savedDept = initialSelection?.departmentId || '';
    const savedSpec = initialSelection?.specializationId || '';
    return getSpecializationById(savedDept, savedSpec) ? savedSpec : '';
  });

  const [selectedSemester, setSelectedSemester] = useState(() => {
    const sem = initialSelection?.semester || 1;
    return SEMESTER_OPTIONS.includes(sem) ? sem : 1;
  });

  const [scorecardOpen, setScorecardOpen] = useState(() => {
    const savedDept = initialSelection?.departmentId || '';
    const savedSpec = initialSelection?.specializationId || '';
    return Boolean(
      initialSelection?.scorecardOpen &&
        getDepartmentById(savedDept) &&
        getSpecializationById(savedDept, savedSpec)
    );
  });

  const [marksBySemester, setMarksBySemester] = useState(() => {
    const savedDept = initialSelection?.departmentId || '';
    const savedSpec = initialSelection?.specializationId || '';
    if (getSpecializationById(savedDept, savedSpec)) {
      return loadProgrammeMarks(savedDept, savedSpec);
    }
    return {};
  });

  const [showGradingTable, setShowGradingTable] = useState(false);

  const selectedDepartment = useMemo(() => getDepartmentById(departmentId), [departmentId]);
  const availableSpecializations = useMemo(
    () => (selectedDepartment ? selectedDepartment.specializations : []),
    [selectedDepartment]
  );
  const selectedSpecialization = useMemo(
    () => getSpecializationById(departmentId, specializationId),
    [departmentId, specializationId]
  );
  const curriculum = useMemo(
    () => getCurriculumForProgramme(departmentId, specializationId),
    [departmentId, specializationId]
  );

  // Persist active navigation/selection state
  useEffect(() => {
    saveActiveSelection({
      departmentId,
      specializationId,
      semester: selectedSemester,
      scorecardOpen,
    });
  }, [departmentId, specializationId, selectedSemester, scorecardOpen]);

  // Compute live semester SGPAs and credit-weighted Overall CGPA
  const overallReport = useMemo(() => {
    if (!curriculum) {
      return {
        cgpa: null,
        totalIncludedCredits: 0,
        includedSemestersCount: 0,
        semesterSummaries: {},
      };
    }
    return calculateOverallCGPA(curriculum.semesters, marksBySemester);
  }, [curriculum, marksBySemester]);

  const currentSemesterConfig = curriculum?.semesters?.[selectedSemester] || {
    dataStatus: 'missing',
    sourceNote: '',
    subjects: [],
  };

  const currentSemesterResult = overallReport.semesterSummaries[selectedSemester] || {
    subjectRows: [],
    totalSubjects: 0,
    completedSubjects: 0,
    totalSemesterCredits: 0,
    includedCredits: 0,
    totalCreditPoints: 0,
    sgpa: null,
    hasValidationError: false,
  };

  // Persist marks whenever marks change for an active programme
  useEffect(() => {
    if (!departmentId || !specializationId) return;
    saveProgrammeMarks(departmentId, specializationId, marksBySemester, {
      cgpa: overallReport.cgpa,
      totalIncludedCredits: overallReport.totalIncludedCredits,
      includedSemestersCount: overallReport.includedSemestersCount,
    });
  }, [
    departmentId,
    specializationId,
    marksBySemester,
    overallReport.cgpa,
    overallReport.totalIncludedCredits,
    overallReport.includedSemestersCount,
  ]);

  const handleDepartmentChange = useCallback((e) => {
    const nextDeptId = e.target.value;
    setDepartmentId(nextDeptId);
    setSpecializationId('');
    setScorecardOpen(false);
    setMarksBySemester({});
  }, []);

  const handleSpecializationChange = useCallback(
    (e) => {
      const nextSpecId = e.target.value;
      setSpecializationId(nextSpecId);

      if (departmentId && nextSpecId) {
        const loadedMarks = loadProgrammeMarks(departmentId, nextSpecId);
        setMarksBySemester(loadedMarks);
        setSelectedSemester(1);
        setScorecardOpen(true);
      } else {
        setScorecardOpen(false);
        setMarksBySemester({});
      }
    },
    [departmentId]
  );

  const handleMarksChange = useCallback(
    (subjectCode, value) => {
      setMarksBySemester((prev) => ({
        ...prev,
        [selectedSemester]: {
          ...(prev[selectedSemester] || {}),
          [subjectCode]: value,
        },
      }));
    },
    [selectedSemester]
  );

  const handleResetSemester = useCallback(() => {
    setMarksBySemester((prev) => {
      const next = { ...prev };
      delete next[selectedSemester];
      return next;
    });
  }, [selectedSemester]);

  const handleResetProgramme = useCallback(() => {
    if (departmentId && specializationId) {
      clearProgrammeMarks(departmentId, specializationId);
    }
    setMarksBySemester({});
  }, [departmentId, specializationId]);

  const handleChangeProgramme = useCallback(() => {
    setScorecardOpen(false);
  }, []);

  return (
    <div className="selector-page-container" id="cgpa-calculator-page">
      {/* TOP HEADER — matches existing BitHub .dash-header */}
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
          {/* Light/Dark Toggle Switch */}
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

      <main className="selector-main-content cgpa-main-content">
        {!scorecardOpen || !selectedDepartment || !selectedSpecialization ? (
          /* ============================================================
             STEP 1 & STEP 2: DEPARTMENT & SPECIALIZATION SELECTION
             ============================================================ */
          <section className="cgpa-setup-wrapper" id="cgpa-setup-section">
            <h1 className="selector-main-title">CGPA Calculator</h1>
            <p className="cgpa-subtitle">
              BIT Mesra (Jaipur Campus) · Select your department and specialization to open your
              academic scorecard.
            </p>

            <div className="dashboard-card cgpa-setup-card">
              <div className="card-header">
                <div className="card-header-icon-wrapper circle-pink">
                  <svg
                    className="card-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <rect x="4" y="2" width="16" height="20" rx="2" />
                    <line x1="8" y1="6" x2="16" y2="6" />
                    <line x1="8" y1="10" x2="8" y2="10.01" />
                    <line x1="12" y1="10" x2="12" y2="10.01" />
                    <line x1="16" y1="10" x2="16" y2="10.01" />
                    <line x1="8" y1="14" x2="8" y2="14.01" />
                    <line x1="12" y1="14" x2="12" y2="14.01" />
                    <line x1="16" y1="14" x2="16" y2="14.01" />
                    <line x1="8" y1="18" x2="12" y2="18" />
                    <line x1="16" y1="18" x2="16" y2="18.01" />
                  </svg>
                </div>
                <div className="card-header-titles">
                  <h2 className="card-title-main">Academic Programme Selection</h2>
                  <p className="card-title-sub">
                    Step 1: Choose Department · Step 2: Choose Specialization
                  </p>
                </div>
              </div>

              <div className="cgpa-form-stack">
                {/* Step 1: Select Department */}
                <div className="cgpa-field-group">
                  <label htmlFor="cgpa-department-select" className="cgpa-field-label">
                    Step 1 · Select Department
                  </label>
                  <select
                    id="cgpa-department-select"
                    className="cgpa-select-input"
                    value={departmentId}
                    onChange={handleDepartmentChange}
                  >
                    <option value="">-- Select Main Department --</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Step 2: Select Specialization (appears after department is selected) */}
                {selectedDepartment && (
                  <div className="cgpa-field-group cgpa-fade-in">
                    <label htmlFor="cgpa-specialization-select" className="cgpa-field-label">
                      Step 2 · Select Specialization / Programme
                    </label>
                    <select
                      id="cgpa-specialization-select"
                      className="cgpa-select-input"
                      value={specializationId}
                      onChange={handleSpecializationChange}
                    >
                      <option value="">-- Select Specialization --</option>
                      {availableSpecializations.map((spec) => (
                        <option key={spec.id} value={spec.id}>
                          {spec.name}
                        </option>
                      ))}
                    </select>
                    <p className="cgpa-field-hint">
                      Selecting a specialization automatically opens your 8-semester academic
                      scorecard.
                    </p>
                  </div>
                )}

                {selectedDepartment && selectedSpecialization && (
                  <button
                    type="button"
                    className="start-practice-btn cgpa-open-btn"
                    onClick={() => setScorecardOpen(true)}
                    id="cgpa-open-scorecard-btn"
                  >
                    Open Academic Scorecard →
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          /* ============================================================
             STEP 3, 4 & 5: ACADEMIC SCORECARD & LIVE CALCULATOR
             ============================================================ */
          <section className="cgpa-scorecard-wrapper" id="cgpa-scorecard-section">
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
                    {selectedSpecialization.name}
                  </h1>
                  <div className="subject-title-sub">
                    <span>{selectedDepartment.name}</span>
                    <span className="bullet-separator">•</span>
                    <span>Academic Scorecard</span>
                  </div>
                </div>
              </div>

              <div className="cgpa-header-actions">
                <button
                  type="button"
                  className="back-subjects-btn cgpa-change-prog-btn"
                  onClick={handleChangeProgramme}
                  id="cgpa-change-programme-btn"
                >
                  Change Programme
                </button>
              </div>

              {/* Decorative Hills SVG matching JaipurDashboard */}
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

            {/* Top Controls Card: Semester Dropdown & Quick Actions */}
            <div className="dashboard-card cgpa-controls-card">
              <div className="cgpa-controls-row">
                <div className="cgpa-semester-select-wrap">
                  <label htmlFor="cgpa-semester-select" className="cgpa-field-label">
                    Select Semester
                  </label>
                  <select
                    id="cgpa-semester-select"
                    className="cgpa-select-input"
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(Number(e.target.value))}
                  >
                    {SEMESTER_OPTIONS.map((sem) => {
                      const semSummary = overallReport.semesterSummaries[sem];
                      const hasEntered = semSummary && semSummary.completedSubjects > 0;
                      const semStatus = curriculum?.semesters?.[sem]?.dataStatus;
                      return (
                        <option key={sem} value={sem}>
                          Semester {sem}
                          {hasEntered ? ` (SGPA: ${formatGPA(semSummary.sgpa)})` : ''}
                          {semStatus === 'missing' ? ' — Data Pending' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="cgpa-controls-actions">
                  <button
                    type="button"
                    className="filter-badge-btn"
                    onClick={() => setShowGradingTable((prev) => !prev)}
                    id="cgpa-toggle-rules-btn"
                  >
                    {showGradingTable ? 'Hide Grading Rules' : 'BIT Mesra Grading Rules'}
                  </button>
                  {currentSemesterResult.completedSubjects > 0 && (
                    <button
                      type="button"
                      className="filter-badge-btn"
                      onClick={handleResetSemester}
                      id="cgpa-reset-sem-btn"
                    >
                      Clear Semester {selectedSemester}
                    </button>
                  )}
                  {overallReport.includedSemestersCount > 0 && (
                    <button
                      type="button"
                      className="filter-badge-btn cgpa-danger-outline"
                      onClick={handleResetProgramme}
                      id="cgpa-reset-all-btn"
                    >
                      Clear All Marks
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Collapsible Grading Rules Table */}
              {showGradingTable && (
                <div className="cgpa-rules-panel" id="cgpa-grading-rules-panel">
                  <div className="cgpa-rules-header">
                    <strong>{GRADING_SYSTEM_META.schemeName}</strong>
                    <span>
                      SGPA = Σ(Credit × Grade Point) / Σ(Credits) · CGPA = Σ(Sem Credits × SGPA) /
                      Σ(All Included Credits)
                    </span>
                  </div>
                  <div className="cgpa-rules-grid">
                    {BIT_MESRA_GRADING_SCALE.map((tier) => (
                      <div key={tier.grade} className="cgpa-rule-chip">
                        <span className="cgpa-rule-grade">{tier.grade}</span>
                        <span className="cgpa-rule-range">
                          {tier.min}–{tier.max}%
                        </span>
                        <span className="cgpa-rule-gp">{tier.gradePoint} pts</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Missing / Partial Official Data Banner */}
            {currentSemesterConfig.dataStatus !== 'verified' && (
              <div
                className={`cgpa-data-notice ${
                  currentSemesterConfig.dataStatus === 'missing' ? 'is-missing' : 'is-partial'
                }`}
                role="status"
                id="cgpa-data-status-notice"
              >
                <strong>
                  {currentSemesterConfig.dataStatus === 'missing'
                    ? 'Official Curriculum Data Unavailable'
                    : 'Partial Official Curriculum Data'}
                </strong>
                <p>{currentSemesterConfig.sourceNote}</p>
              </div>
            )}

            {/* Main Scorecard Card */}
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
                  <h2 className="card-title-main">Semester {selectedSemester} Scorecard</h2>
                  <p className="card-title-sub">
                    Enter marks (0–100) for instant grade, grade-point, SGPA &amp; CGPA updates
                  </p>
                </div>
              </div>

              {currentSemesterResult.subjectRows.length === 0 ? (
                <div className="cgpa-empty-semester" id="cgpa-empty-semester">
                  <p>
                    No verified subjects are configured yet for{' '}
                    <strong>{selectedSpecialization.name}</strong> —{' '}
                    <strong>Semester {selectedSemester}</strong>.
                  </p>
                  <p className="cgpa-empty-sub">
                    Select Semester 1 or Semester 2 (for B.Tech programmes) to enter marks, or
                    populate official subjects in <code>src/data/cgpaCurriculum.js</code>.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop / Tablet Structured Table */}
                  <div className="cgpa-table-scroll">
                    <table className="cgpa-scorecard-table" id="cgpa-scorecard-table">
                      <thead>
                        <tr>
                          <th>Subject Name</th>
                          <th>Subject Code</th>
                          <th>Credits</th>
                          <th>Marks (0–100)</th>
                          <th>Grade</th>
                          <th>Grade Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentSemesterResult.subjectRows.map((row) => {
                          const hasError = !row.validation.valid;
                          return (
                            <tr
                              key={row.code}
                              className={row.isIncluded ? 'cgpa-row-complete' : ''}
                            >
                              <td className="cgpa-col-name">{row.name}</td>
                              <td className="cgpa-col-code">
                                <span className="cgpa-code-pill">{row.code}</span>
                              </td>
                              <td className="cgpa-col-credits">{row.credits}</td>
                              <td className="cgpa-col-marks">
                                <div className="cgpa-marks-input-wrap">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="any"
                                    inputMode="decimal"
                                    placeholder="0–100"
                                    aria-label={`Marks for ${row.name} (${row.code})`}
                                    className={`cgpa-marks-input ${hasError ? 'has-error' : ''}`}
                                    value={row.rawMarks}
                                    onChange={(e) => handleMarksChange(row.code, e.target.value)}
                                    id={`marks-input-${row.code.toLowerCase()}`}
                                  />
                                  {hasError && (
                                    <span className="cgpa-input-error">{row.validation.error}</span>
                                  )}
                                </div>
                              </td>
                              <td className="cgpa-col-grade">
                                {row.gradeInfo ? (
                                  <span
                                    className={`cgpa-grade-pill grade-${
                                      row.gradeInfo.grade === 'F' ? 'fail' : 'pass'
                                    }`}
                                  >
                                    {row.gradeInfo.grade}
                                  </span>
                                ) : (
                                  <span className="cgpa-muted-dash">—</span>
                                )}
                              </td>
                              <td className="cgpa-col-gp">
                                {row.gradeInfo ? (
                                  <strong>{row.gradeInfo.gradePoint}</strong>
                                ) : (
                                  <span className="cgpa-muted-dash">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List (displayed <= 768px) */}
                  <div className="cgpa-mobile-rows">
                    {currentSemesterResult.subjectRows.map((row) => {
                      const hasError = !row.validation.valid;
                      return (
                        <div
                          key={`mobile-${row.code}`}
                          className={`cgpa-mobile-subject-card ${
                            row.isIncluded ? 'cgpa-row-complete' : ''
                          }`}
                        >
                          <div className="cgpa-mobile-card-top">
                            <div>
                              <div className="cgpa-mobile-subj-name">{row.name}</div>
                              <div className="cgpa-mobile-subj-meta">
                                <span className="cgpa-code-pill">{row.code}</span>
                                <span>{row.credits} Credits</span>
                              </div>
                            </div>
                            <div className="cgpa-mobile-grade-box">
                              <span className="cgpa-mobile-grade-lbl">Grade</span>
                              {row.gradeInfo ? (
                                <span
                                  className={`cgpa-grade-pill grade-${
                                    row.gradeInfo.grade === 'F' ? 'fail' : 'pass'
                                  }`}
                                >
                                  {row.gradeInfo.grade} ({row.gradeInfo.gradePoint})
                                </span>
                              ) : (
                                <span className="cgpa-muted-dash">—</span>
                              )}
                            </div>
                          </div>

                          <div className="cgpa-mobile-card-input-row">
                            <label
                              htmlFor={`mobile-marks-${row.code.toLowerCase()}`}
                              className="cgpa-mobile-input-label"
                            >
                              Marks (0–100)
                            </label>
                            <div className="cgpa-marks-input-wrap">
                              <input
                                id={`mobile-marks-${row.code.toLowerCase()}`}
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                inputMode="decimal"
                                placeholder="0–100"
                                className={`cgpa-marks-input ${hasError ? 'has-error' : ''}`}
                                value={row.rawMarks}
                                onChange={(e) => handleMarksChange(row.code, e.target.value)}
                              />
                              {hasError && (
                                <span className="cgpa-input-error">{row.validation.error}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Summary Strip Below Scorecard */}
            <div className="dashboard-card light-cream-card cgpa-summary-card" id="cgpa-summary">
              <div className="cgpa-summary-grid">
                <div className="cgpa-stat-box">
                  <span className="cgpa-stat-label">Total Subjects</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-total-subjects">
                    {currentSemesterResult.totalSubjects}
                  </strong>
                  <span className="cgpa-stat-sub">
                    {currentSemesterResult.completedSubjects} entered
                  </span>
                </div>

                <div className="cgpa-stat-box">
                  <span className="cgpa-stat-label">Total Credits</span>
                  <strong className="cgpa-stat-value" id="cgpa-stat-total-credits">
                    {currentSemesterResult.totalSemesterCredits}
                  </strong>
                  <span className="cgpa-stat-sub">
                    {currentSemesterResult.includedCredits} included in SGPA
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
                      ? `${overallReport.totalIncludedCredits} credits across ${overallReport.includedSemestersCount} sem(s)`
                      : 'Enter marks to compute'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default CgpaCalculator;
