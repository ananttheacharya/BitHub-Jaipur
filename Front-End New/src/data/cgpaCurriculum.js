/**
 * BIT Mesra (Jaipur Campus) Structured Academic Curriculum & Credit Data
 *
 * IMPORTANT DATA INTEGRITY NOTICE:
 * - B.Tech Semesters 1 & 2 (NEP-2020 / 2024–25 common first-year structure) use
 *   verified subject codes and credits from BitHub Jaipur + bitmesra.ac.in.
 * - Selected Semester 3 core courses verified from bitmesra.ac.in are marked with
 *   `dataStatus: 'partial'` alongside a notice that full elective/lab lists are
 *   not yet configured.
 * - Semesters and programmes where official BIT Mesra Jaipur credit/subject lists
 *   are not yet available in this repository are marked `dataStatus: 'missing'`
 *   with empty subject lists rather than invented data.
 *
 * To add or update official subjects & credits for any programme/semester:
 *   Edit `PROGRAMME_CURRICULA[curriculumKey].semesters[semesterNumber]`.
 */

export const DEPARTMENTS = [
  {
    id: 'cse',
    name: 'Computer Science and Engineering',
    shortLabel: 'CSE',
    category: 'B.Tech',
    specializations: [
      {
        id: 'btech-cse',
        name: 'B.Tech. in Computer Science and Engineering (CSE)',
        curriculumKey: 'btech-cse',
      },
      {
        id: 'btech-cse-aiml',
        name: 'B.Tech. in Computer Science and Engineering (AI & ML)',
        curriculumKey: 'btech-cse-aiml',
      },
      {
        id: 'btech-ai',
        name: 'B.Tech. in Artificial Intelligence (AI)',
        curriculumKey: 'btech-ai',
      },
    ],
  },
  {
    id: 'ece',
    name: 'Electronics and Communication Engineering',
    shortLabel: 'ECE',
    category: 'B.Tech',
    specializations: [
      {
        id: 'btech-ece',
        name: 'B.Tech. in Electronics and Communication Engineering (General / Core)',
        curriculumKey: 'btech-ece',
        isDefault: true,
      },
    ],
  },
  {
    id: 'eee',
    name: 'Electrical and Electronics Engineering',
    shortLabel: 'EEE',
    category: 'B.Tech',
    specializations: [
      {
        id: 'btech-eee',
        name: 'B.Tech. in Electrical and Electronics Engineering (General / Core)',
        curriculumKey: 'btech-eee',
        isDefault: true,
      },
    ],
  },
  {
    id: 'mechanical',
    name: 'Mechanical Discipline',
    shortLabel: 'ME',
    category: 'B.Tech',
    specializations: [
      {
        id: 'btech-me',
        name: 'B.Tech. in Mechanical Engineering (Default / Common Foundation)',
        curriculumKey: 'btech-me',
        isDefault: true,
      },
    ],
  },
  {
    id: 'management',
    name: 'Management',
    shortLabel: 'MGMT',
    category: 'Management',
    specializations: [
      {
        id: 'bba-finance',
        name: 'BBA — Finance',
        curriculumKey: 'bba-general',
      },
      {
        id: 'bba-marketing',
        name: 'BBA — Marketing & Digital Marketing',
        curriculumKey: 'bba-general',
      },
      {
        id: 'bba-hrm',
        name: 'BBA — Human Resource Management (HRM)',
        curriculumKey: 'bba-general',
      },
      {
        id: 'bba-ba-it',
        name: 'BBA — Business Analytics & IT',
        curriculumKey: 'bba-general',
      },
    ],
  },
  {
    id: 'sciences',
    name: 'Sciences (Physics, Chemistry, and Mathematics)',
    shortLabel: 'SCI',
    category: 'Sciences',
    specializations: [
      {
        id: 'sci-physics',
        name: 'Physics (Department of Sciences)',
        curriculumKey: 'sciences-physics',
      },
      {
        id: 'sci-chemistry',
        name: 'Chemistry (Department of Sciences)',
        curriculumKey: 'sciences-chemistry',
      },
      {
        id: 'sci-mathematics',
        name: 'Mathematics (Department of Sciences)',
        curriculumKey: 'sciences-mathematics',
      },
    ],
  },
  {
    id: 'animation',
    name: 'Animation and Multimedia',
    shortLabel: 'ANIM',
    category: 'Animation & Multimedia',
    specializations: [
      {
        id: 'bsc-anim-multimedia',
        name: 'B.Sc. (Hons.) in Animation and Multimedia',
        curriculumKey: 'bsc-animation',
      },
      {
        id: 'bsc-visual-comm',
        name: 'B.Sc. (Hons.) in Visual Communication',
        curriculumKey: 'bsc-visual-comm',
      },
      {
        id: 'msc-anim-design',
        name: 'M.Sc. in Animation Design',
        curriculumKey: 'msc-animation',
      },
    ],
  },
];

/**
 * Verified Common B.Tech First-Year Curriculum (NEP-2020 / 2024–25 Batch)
 * Source: BitHub Jaipur subject registry + BIT Mesra official course structure
 */
const BTECH_COMMON_SEM1 = {
  dataStatus: 'verified',
  sourceNote: 'Verified BIT Mesra NEP-2020 First-Year Common B.Tech Structure (Sem 1).',
  subjects: [
    { name: 'Mathematics 1', code: 'MA24101', credits: 4 },
    { name: 'Chemistry', code: 'CH24101', credits: 4 },
    { name: 'Basics of Electronic Engineering', code: 'EC24101', credits: 3 },
    { name: 'Basics of Mechanical Engineering', code: 'ME24101', credits: 3 },
    { name: 'Environmental Sciences', code: 'CE24101', credits: 2 },
    { name: 'Engineering Drawing (Lab)', code: 'ME24102', credits: 2 },
    { name: 'Electronics Engineering Lab', code: 'EC24102', credits: 1 },
    { name: 'Chemistry Lab', code: 'CH24102', credits: 1 },
    { name: 'Engineering Workshop', code: 'PE24102', credits: 1 },
  ],
};

const BTECH_COMMON_SEM2 = {
  dataStatus: 'verified',
  sourceNote: 'Verified BIT Mesra NEP-2020 First-Year Common B.Tech Structure (Sem 2).',
  subjects: [
    { name: 'Mathematics 2', code: 'MA24103', credits: 4 },
    { name: 'Physics', code: 'PH24101', credits: 4 },
    { name: 'Programming for Problem Solving', code: 'CS24101', credits: 4 },
    { name: 'Basics of Electrical Engineering', code: 'EE24101', credits: 3 },
    { name: 'Biological Science for Engineers', code: 'BE24101', credits: 2 },
    { name: 'Physics Lab', code: 'PH24102', credits: 1 },
    { name: 'Electrical Lab', code: 'EE24102', credits: 1 },
    { name: 'Programming for Problem Solving Lab', code: 'CS24102', credits: 1 },
  ],
};

function buildMissingSemester(programmeLabel, semesterNum, extraReason) {
  return {
    dataStatus: 'missing',
    sourceNote:
      extraReason ||
      `Official BIT Mesra subject codes and credit structure for ${programmeLabel} (Semester ${semesterNum}) are not yet available in this dataset. Update src/data/cgpaCurriculum.js once verified.`,
    subjects: [],
  };
}

function buildBtechSemesters(programmeLabel, overrides = {}) {
  return {
    1: BTECH_COMMON_SEM1,
    2: BTECH_COMMON_SEM2,
    3: overrides[3] || buildMissingSemester(programmeLabel, 3),
    4: overrides[4] || buildMissingSemester(programmeLabel, 4),
    5: overrides[5] || buildMissingSemester(programmeLabel, 5),
    6: overrides[6] || buildMissingSemester(programmeLabel, 6),
    7: overrides[7] || buildMissingSemester(programmeLabel, 7),
    8: overrides[8] || buildMissingSemester(programmeLabel, 8),
  };
}

function buildAllMissingSemesters(programmeLabel, extraReason, overrides = {}) {
  const semesters = {};
  for (let sem = 1; sem <= 8; sem += 1) {
    semesters[sem] = overrides[sem] || buildMissingSemester(programmeLabel, sem, extraReason);
  }
  return semesters;
}

const CSE_SEM3_CORE = {
  dataStatus: 'partial',
  sourceNote:
    'Partial data: includes verified BIT Mesra NEP-2024 core CSE courses & labs. Remaining electives/hons tracks await full syllabus mapping in src/data/cgpaCurriculum.js.',
  subjects: [
    { name: 'Data Structures and Algorithms', code: 'CS24201', credits: 4 },
    { name: 'Mathematics for Computer Science', code: 'CS24203', credits: 3 },
    { name: 'Computer Organization and Architecture', code: 'CS24205', credits: 3 },
    { name: 'Data Structures Lab', code: 'CS24202', credits: 1.5 },
    { name: 'IT Workshop / OOPDP Lab', code: 'CS24204', credits: 1.5 },
  ],
};

const CSE_SEM4_CORE = {
  dataStatus: 'partial',
  sourceNote:
    'Partial data: includes verified BIT Mesra NEP-2024 Semester 4 CSE core subjects (CS24211, CS24213, CS24215). Remaining Semester 4 labs and electives await full syllabus mapping.',
  subjects: [
    { name: 'Database Management System', code: 'CS24211', credits: 4 },
    { name: 'Design and Analysis of Algorithms', code: 'CS24213', credits: 3 },
    { name: 'Operating System', code: 'CS24215', credits: 3 },
  ],
};

const CSE_SEM5_CORE = {
  dataStatus: 'partial',
  sourceNote:
    'Partial data: includes verified BIT Mesra NEP-2024 Semester 5 CSE core subjects (CS24301, CS24303). Remaining Semester 5 courses and electives await full syllabus mapping.',
  subjects: [
    { name: 'Compiler Design', code: 'CS24301', credits: 3 },
    { name: 'Data Mining Concepts and Techniques', code: 'CS24303', credits: 3 },
  ],
};

export const PROGRAMME_CURRICULA = {
  'btech-cse': {
    title: 'B.Tech. in Computer Science and Engineering',
    semesters: buildBtechSemesters('B.Tech. CSE', {
      3: CSE_SEM3_CORE,
      4: CSE_SEM4_CORE,
      5: CSE_SEM5_CORE,
    }),
  },
  'btech-cse-aiml': {
    title: 'B.Tech. in CSE (Artificial Intelligence & Machine Learning)',
    semesters: buildBtechSemesters('B.Tech. CSE (AI & ML)', {
      3: CSE_SEM3_CORE,
      4: CSE_SEM4_CORE,
    }),
  },
  'btech-ai': {
    title: 'B.Tech. in Artificial Intelligence',
    semesters: buildBtechSemesters('B.Tech. Artificial Intelligence', {
      3: {
        dataStatus: 'partial',
        sourceNote:
          'Partial data: includes verified BIT Mesra NEP-2024 core course (CS24201). Remaining Semester 3 AI courses and labs await official syllabus mapping.',
        subjects: [{ name: 'Data Structures and Algorithms', code: 'CS24201', credits: 4 }],
      },
    }),
  },
  'btech-ece': {
    title: 'B.Tech. in Electronics and Communication Engineering',
    semesters: buildBtechSemesters('B.Tech. ECE', {
      3: {
        dataStatus: 'partial',
        sourceNote:
          'Partial data: includes verified BIT Mesra NEP-2024 Semester 3 ECE core subjects & labs. Remaining electives/labs await official syllabus mapping.',
        subjects: [
          { name: 'Electronic Devices', code: 'EC24201', credits: 4 },
          { name: 'Digital System Design', code: 'EC24203', credits: 3 },
          { name: 'Network Theory', code: 'EC24205', credits: 4 },
          { name: 'Signals and Systems', code: 'EC24207', credits: 3 },
          { name: 'Probability and Random Processes', code: 'EC24209', credits: 3 },
          { name: 'Electronic Devices Lab', code: 'EC24202', credits: 1 },
          { name: 'Digital System Design Lab', code: 'EC24204', credits: 1 },
        ],
      },
      5: {
        dataStatus: 'partial',
        sourceNote:
          'Partial data: includes verified BIT Mesra NEP-2024 Semester 5 ECE core subjects (EC24301, EC24303). Remaining Semester 5 courses and labs await official syllabus mapping.',
        subjects: [
          { name: 'Electromagnetic Fields and Waves', code: 'EC24301', credits: 3 },
          { name: 'Digital Communication', code: 'EC24303', credits: 3 },
        ],
      },
    }),
  },
  'btech-eee': {
    title: 'B.Tech. in Electrical and Electronics Engineering',
    semesters: buildBtechSemesters('B.Tech. EEE', {
      3: {
        dataStatus: 'partial',
        sourceNote:
          'Partial data: includes verified BIT Mesra NEP-2024 Semester 3 EEE core courses. Remaining labs and electives await official syllabus mapping.',
        subjects: [
          { name: 'Electrical Measurement & Instrumentation', code: 'EE24201', credits: 3 },
          { name: 'Analog and Digital Circuits', code: 'EE24203', credits: 3 },
          { name: 'Engineering Electromagnetics', code: 'EE24205', credits: 4 },
        ],
      },
    }),
  },
  'btech-me': {
    title: 'B.Tech. in Mechanical Engineering',
    semesters: buildBtechSemesters('B.Tech. Mechanical Engineering', {
      3: {
        dataStatus: 'partial',
        sourceNote:
          'Partial data: includes verified BIT Mesra NEP-2024 core subject (ME24201). Note: Mechanical Discipline at BIT Jaipur primarily covers first-year foundational courses while full B.Tech. ME is hosted at BIT Mesra main campus.',
        subjects: [{ name: 'Thermodynamics', code: 'ME24201', credits: 3 }],
      },
    }),
  },
  'bba-general': {
    title: 'Bachelor of Business Administration (BBA — NEP 2020)',
    semesters: buildAllMissingSemesters(
      'BBA (Management)',
      'Official BIT Mesra Jaipur semester-wise BBA subject codes and credit distribution (120 credits / 3-yr or 160 credits / 4-yr Hons.) are not yet fully configured in src/data/cgpaCurriculum.js.',
      {
        1: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra Department of Management Semester 1 core courses (MT101–MT105, MT107). Remaining NEP AEC/SEC/MDC courses await full mapping.',
          subjects: [
            { name: 'General Principles of Management', code: 'MT101', credits: 3 },
            { name: 'Business Statistics', code: 'MT102', credits: 4 },
            { name: 'Introduction to Business Accounting', code: 'MT103', credits: 3 },
            { name: 'Computerized Accounting Lab', code: 'MT104', credits: 2 },
            { name: 'Business Communication-I', code: 'MT105', credits: 2 },
            { name: 'Organizational Behaviour', code: 'MT107', credits: 3 },
          ],
        },
        2: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra Management course MT111. Remaining Semester 2 core & NEP courses await full mapping.',
          subjects: [
            {
              name: 'Introduction to Materials Management and Production Management',
              code: 'MT111',
              credits: 3,
            },
          ],
        },
        3: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra Department of Management Semester 3 courses (MT201, MT203). Remaining Semester 3 courses await full mapping.',
          subjects: [
            { name: 'Human Resource Management', code: 'MT201', credits: 3 },
            { name: 'Introduction to Indian Financial System', code: 'MT203', credits: 3 },
          ],
        },
        4: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra Management course MT209. Remaining Semester 4 specialization electives await full mapping.',
          subjects: [{ name: 'Management and Control of Cost', code: 'MT209', credits: 3 }],
        },
      }
    ),
  },
  'sciences-physics': {
    title: 'Department of Sciences — Physics',
    semesters: buildAllMissingSemesters(
      'Sciences (Physics)',
      'At BIT Jaipur, the Department of Sciences teaches foundational engineering courses and doctoral tracks rather than a standalone 8-semester UG degree. Configure custom/updated semester subjects in src/data/cgpaCurriculum.js if needed.'
    ),
  },
  'sciences-chemistry': {
    title: 'Department of Sciences — Chemistry',
    semesters: buildAllMissingSemesters(
      'Sciences (Chemistry)',
      'At BIT Jaipur, the Department of Sciences teaches foundational engineering courses and doctoral tracks rather than a standalone 8-semester UG degree. Configure custom/updated semester subjects in src/data/cgpaCurriculum.js if needed.'
    ),
  },
  'sciences-mathematics': {
    title: 'Department of Sciences — Mathematics',
    semesters: buildAllMissingSemesters(
      'Sciences (Mathematics)',
      'At BIT Jaipur, the Department of Sciences teaches foundational engineering courses and doctoral tracks rather than a standalone 8-semester UG degree. Configure custom/updated semester subjects in src/data/cgpaCurriculum.js if needed.'
    ),
  },
  'bsc-animation': {
    title: 'B.Sc. (Hons.) in Animation and Multimedia (NEP 2020)',
    semesters: buildAllMissingSemesters(
      'B.Sc. (Hons.) Animation and Multimedia',
      'Official BIT Mesra Jaipur semester-wise subject codes and credits for Semesters 4–8 of B.Sc. (Hons.) Animation & Multimedia (130/170 credits NEP structure) are not yet configured in src/data/cgpaCurriculum.js.',
      {
        1: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra NEP B.Sc. Animation & Multimedia Semester 1 core/lab courses. Variable MD/VAC/SEC elective slots are omitted pending track selection.',
          subjects: [
            { name: 'History of Art & Animation-I', code: 'AN101', credits: 2 },
            { name: 'Introduction to Multimedia', code: 'AN102', credits: 2 },
            { name: 'Introduction to Visual Study', code: 'AN103', credits: 2 },
            { name: 'Communication Skills-I', code: 'MT132', credits: 1.5 },
            { name: 'Experimental Animation', code: 'AN104', credits: 1.5 },
            { name: 'Introduction to 3D', code: 'AN105', credits: 1.5 },
            { name: 'Outdoor Study-I', code: 'AN106', credits: 1.5 },
          ],
        },
        2: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra NEP B.Sc. Animation & Multimedia Semester 2 core/lab courses. Variable MD/VAC/SEC elective slots are omitted pending track selection.',
          subjects: [
            { name: 'Introduction to Game Design & Development', code: 'AN113', credits: 2 },
            { name: 'Environment Science', code: 'CE101', credits: 2 },
            { name: 'Principles of Animation', code: 'AN114', credits: 2 },
            { name: 'Graphic Design Tools & Techniques-I', code: 'AN115', credits: 1.5 },
            { name: '3D Modeling Techniques-I', code: 'AN116', credits: 2 },
            { name: 'Visual Studies-II', code: 'AN117', credits: 1.5 },
            { name: 'Outdoor Study-II', code: 'AN118', credits: 1.5 },
          ],
        },
        3: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra NEP B.Sc. Animation & Multimedia Semester 3 core/lab courses. Variable MD/AEC/SEC elective slots are omitted pending track selection.',
          subjects: [
            { name: 'Writing & Storytelling', code: 'AN201', credits: 2 },
            { name: 'Audio Visual Technology', code: 'AN202', credits: 2 },
            { name: 'Animation Techniques', code: 'AN203', credits: 2 },
            { name: 'Graphic Design Tools & Techniques-II', code: 'AN204', credits: 1.5 },
            { name: 'Visual Studies-III', code: 'AN205', credits: 1.5 },
            { name: '3D Modeling Techniques-II', code: 'AN206', credits: 2 },
            { name: 'Outdoor Study-III', code: 'AN207', credits: 2 },
          ],
        },
        5: {
          dataStatus: 'partial',
          sourceNote:
            'Partial data: includes verified BIT Mesra Semester 5 Animation core courses (AN301, AN302). Remaining Semester 5 labs/electives await full mapping.',
          subjects: [
            { name: 'Direction for Animation', code: 'AN301', credits: 3 },
            { name: 'Character Design', code: 'AN302', credits: 3 },
          ],
        },
      }
    ),
  },
  'bsc-visual-comm': {
    title: 'B.Sc. (Hons.) in Visual Communication',
    semesters: buildAllMissingSemesters(
      'B.Sc. (Hons.) Visual Communication',
      'Official BIT Mesra Jaipur semester-wise subject codes and credits for B.Sc. (Hons.) Visual Communication are not yet configured in src/data/cgpaCurriculum.js.'
    ),
  },
  'msc-animation': {
    title: 'M.Sc. in Animation Design',
    semesters: buildAllMissingSemesters(
      'M.Sc. in Animation Design',
      'Official BIT Mesra Jaipur semester-wise subject codes and credits for M.Sc. in Animation Design are not yet configured in src/data/cgpaCurriculum.js.'
    ),
  },
};

export const SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8];

export function getDepartmentById(departmentId) {
  return DEPARTMENTS.find((dept) => dept.id === departmentId) || null;
}

export function getSpecializationById(departmentId, specializationId) {
  const dept = getDepartmentById(departmentId);
  if (!dept) return null;
  return dept.specializations.find((spec) => spec.id === specializationId) || null;
}

export function getCurriculumForProgramme(departmentId, specializationId) {
  const spec = getSpecializationById(departmentId, specializationId);
  if (!spec) return null;
  return PROGRAMME_CURRICULA[spec.curriculumKey] || null;
}
