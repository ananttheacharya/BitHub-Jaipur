import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { partitionModuleNotes } from '../utils/moduleNotes';
const PracticeMode = lazy(() => import('./PracticeMode'));

// ============================================================
// LOCAL REFERENCE BOOKS REGISTRY (MANUAL HIGH-FIDELITY BOOK DATA)
// ============================================================
const REFERENCE_BOOKS_REGISTRY = {
  "MA24101": [
    {
      filename: "Linear_Algebra_and_its_application.pdf",
      title: "Linear Algebra and Its Applications",
      author: "David C. Lay, Steven R. Lay & Judi J. McDonald",
      tags: ["Mathematics", "Linear Algebra", "Matrices", "Eigenvalues"]
    },
    {
      filename: "Thomas_Calculus.pdf",
      title: "Thomas' Calculus",
      author: "George B. Thomas Jr., Joel R. Hass & Christopher Heil",
      tags: ["Mathematics", "Calculus", "Integration", "Multivariable"]
    }
  ],
  "CE24101": [
    {
      filename: "Basic Concepts of Environmental Chemistry (D.W. Conell).pdf",
      title: "Basic Concepts of Environmental Chemistry",
      author: "D.W. Connell",
      tags: ["Environmental Science", "Chemistry", "Pollution", "Ecology"]
    }
  ],
  "BE24101": [
    {
      filename: "Biochemistry 5th Edition, Jeremy M. Berg.pdf",
      title: "Biochemistry",
      author: "Jeremy M. Berg, John L. Tymoczko & Lubert Stryer",
      tags: ["Biology", "Biochemistry", "Metabolism", "Biomolecules"]
    },
    {
      filename: "Lehninger Principles of Biochemistry Fourth Edition.pdf",
      title: "Principles of Biochemistry",
      author: "Albert L. Lehninger, David L. Nelson & Michael M. Cox",
      tags: ["Biology", "Biochemistry", "Enzymes & Catalysis", "Cell Metabolism"]
    }
  ],
  "CS24101": [
    {
      filename: "Let us c - Yashwant Kanetkar.pdf",
      title: "Let Us C",
      author: "Yashavant Kanetkar",
      tags: ["Programming", "C Language", "Control Statements", "Arrays & Pointers"]
    },
    {
      filename: "Programming-with-C-Byron-Gottfried.pdf",
      title: "Programming with C (Schaum's Outlines)",
      author: "Byron S. Gottfried",
      tags: ["Programming", "C Language", "Functions", "Structures & Unions"]
    },
    {
      filename: "The.C.Programming.Language.2Nd.Ed Prentice.Hall.Brian.W.Kernighan.and.Dennis.M.Ritchie.pdf",
      title: "The C Programming Language",
      author: "Brian W. Kernighan & Dennis M. Ritchie",
      tags: ["Programming", "C Language", "Standard Library", "Pointers & Arrays"]
    }
  ],
  "EE24101": [
    {
      filename: "A Textbook of Electrical Engineering B.L Theraja.pdf",
      title: "A Textbook of Electrical Technology",
      author: "B.L. Theraja & A.K. Theraja",
      tags: ["Electrical Engineering", "DC Circuits", "AC Circuits", "Magnetic Circuits"]
    },
    {
      filename: "Basics of Electrical Engineering Edward Hughes.pdf",
      title: "Electrical and Electronic Technology",
      author: "Edward Hughes",
      tags: ["Electrical Engineering", "AC Circuits", "Transformers", "DC Machines"]
    },
    {
      filename: "Hayt Engineering Circuit Analysis 8th txtbk.pdf",
      title: "Engineering Circuit Analysis",
      author: "William H. Hayt, Jack E. Kemmerly & Steven M. Durbin",
      tags: ["Electrical Engineering", "Circuit Analysis", "Network Theorems", "AC Steady State"]
    }
  ],
  "MA24103": [
    {
      filename: "197-advanced-engineering-mathematics KA Stroud.pdf",
      title: "Advanced Engineering Mathematics",
      author: "K.A. Stroud",
      tags: ["Mathematics", "Engineering Math", "Differential Equations", "Fourier Analysis"]
    },
    {
      filename: "Advanced Engineering Mathematics 9th Edition by ERWIN KREYSZIG.pdf",
      title: "Advanced Engineering Mathematics",
      author: "Erwin Kreyszig",
      tags: ["Mathematics", "Advanced Calculus", "Linear Algebra", "Complex Analysis"]
    },
    {
      filename: "Complex Variables and Applications.pdf",
      title: "Complex Variables and Applications",
      author: "James Ward Brown & Ruel V. Churchill",
      tags: ["Complex Variables", "Mathematics", "Analytic Functions", "Integration"]
    },
    {
      filename: "NumericalMethods.pdf",
      title: "Numerical Methods for Engineers",
      author: "Steven C. Chapra & Raymond P. Canale",
      tags: ["Numerical Methods", "Mathematics", "Root Finding", "Interpolation"]
    },
    {
      filename: "Probability and Statistics for Engineers.pdf",
      title: "Probability and Statistics for Engineers & Scientists",
      author: "Ronald E. Walpole & Raymond H. Myers",
      tags: ["Probability", "Statistics", "Random Variables", "Distributions"]
    }
  ],
  "PH24101": [
    {
      filename: "Concepts of Modern Physics by Arthur Beiser.pdf",
      title: "Concepts of Modern Physics",
      author: "Arthur Beiser",
      tags: ["Physics", "Modern Physics", "Quantum Theory", "Relativity"]
    },
    {
      filename: "emft_sadiku.pdf",
      title: "Elements of Electromagnetics",
      author: "Matthew N.O. Sadiku",
      tags: ["Physics", "Electromagnetic Theory", "Maxwell Equations", "Vector Calculus"]
    },
    {
      filename: "OPTICS A GHATAK.pdf",
      title: "Optics",
      author: "Ajoy Ghatak",
      tags: ["Physics", "Optics", "Interference", "Diffraction", "Lasers"]
    }
  ],
  "ME24101": [
    {
      filename: "A Textbook of Engineering Mechanics By R. S. Khurmi.pdf",
      title: "A Textbook of Engineering Mechanics",
      author: "R.S. Khurmi",
      tags: ["Mechanical Engineering", "Statics", "Dynamics", "Trusses"]
    },
    {
      filename: "ME24101 Complete Course Material.pdf",
      title: "ME24101 Complete Course Material",
      author: "Department of Mechanical Engineering",
      tags: ["Mechanical Engineering", "Course Notes", "Manufacturing", "Thermodynamics"]
    }
  ]
};

// ============================================================
// SUBJECTS REGISTRY & DATA INTEGRATION ENDPOINTS
// ============================================================
// Future developers can connect this registry object to backend API fetches
// (e.g. fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/subjects/${code}`).then(res => res.json()))

const SUBJECTS_REGISTRY = {
  "MA24101": {
    name: "Mathematics 1",
    code: "MA24101",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Calculus: Limits, Continuity & Differentiability' },
      { id: 'Module-2', name: 'Module-2', title: 'Infinite Series & Convergence Tests' },
      { id: 'Module-3', name: 'Module-3', title: 'Matrices & Systems of Linear Equations' },
      { id: 'Module-4', name: 'Module-4', title: 'Multivariable Calculus & Partial Derivatives' },
      { id: 'Module-5', name: 'Module-5', title: 'Vector Calculus & Multiple Integrals' }
    ],
    books: [
      { id: 'book1', title: 'Thomas\' Calculus', author: 'George B. Thomas Jr.', size: '22.1 MB' },
      { id: 'book2', title: 'Linear Algebra and Its Applications', author: 'David C. Lay', size: '29.4 MB' }
    ],
    papers: []
  },
  "EC24101": {
    name: "Basics of Electronic Engineering",
    code: "EC24101",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Semiconductor Physics & PN Junction Diodes' },
      { id: 'Module-2', name: 'Module-2', title: 'Bipolar Junction Transistors (BJTs)' },
      { id: 'Module-3', name: 'Module-3', title: 'Field Effect Transistors (MOSFETs)' },
      { id: 'Module-4', name: 'Module-4', title: 'Operational Amplifiers & Applications' },
      { id: 'Module-5', name: 'Module-5', title: 'Digital Electronics & Logic Gates' }
    ],
    books: [
      { id: 'book1', title: 'Electronic Devices & Circuit Theory', author: 'Boylestad & Nashelsky', size: '18.4 MB' },
      { id: 'book2', title: 'Microelectronic Circuits', author: 'Sedra & Smith', size: '34.2 MB' }
    ],
    papers: []
  },
  "CH24101": {
    name: "Chemistry",
    code: "CH24101",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Atomic & Molecular Structure' },
      { id: 'Module-2', name: 'Module-2', title: 'Spectroscopic Techniques & Molecular Spectroscopy' },
      { id: 'Module-3', name: 'Module-3', title: 'Thermodynamics & Chemical Equilibrium' },
      { id: 'Module-4', name: 'Module-4', title: 'Electrochemistry & Corrosion' },
      { id: 'Module-5', name: 'Module-5', title: 'Polymers & Engineering Materials' }
    ],
    books: [
      { id: 'book1', title: 'Engineering Chemistry', author: 'Shashi Chawla', size: '15.6 MB' },
      { id: 'book2', title: 'A Textbook of Engineering Chemistry', author: 'Jain & Jain', size: '22.1 MB' }
    ],
    papers: []
  },
  "CE24101": {
    name: "Environmental Sciences",
    code: "CE24101",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Ecology, Ecosystems & Energy Flow' },
      { id: 'Module-2', name: 'Module-2', title: 'Air Pollution & Atmospheric Chemistry' },
      { id: 'Module-3', name: 'Module-3', title: 'Water & Wastewater Treatment' },
      { id: 'Module-4', name: 'Module-4', title: 'Soil Pollution & Solid Waste Management' },
      { id: 'Module-5', name: 'Module-5', title: 'Noise Pollution & Environmental Impact Assessment' }
    ],
    books: [
      { id: 'book1', title: 'Basic Concepts of Environmental Chemistry', author: 'D.W. Connell', size: '14.0 MB' }
    ],
    papers: []
  },
  "ME24101": {
    name: "Basics of Mechanical Engineering",
    code: "ME24101",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Statics: Force Systems, Equilibrium & Trusses' },
      { id: 'Module-2', name: 'Module-2', title: 'Kinematics & Kinetics of Rigid Bodies' },
      { id: 'Module-3', name: 'Module-3', title: 'Friction, Vibrations & Simple Harmonic Motion' },
      { id: 'Module-4', name: 'Module-4', title: 'Thermodynamics: IC Engines, Boilers & Heat Transfer' },
      { id: 'Module-5', name: 'Module-5', title: 'Manufacturing Processes & Engineering Materials' }
    ],
    books: [
      { id: 'book1', title: 'A Textbook of Engineering Mechanics', author: 'R.S. Khurmi', size: '20.0 MB' },
      { id: 'book2', title: 'ME24101 Complete Course Material', author: 'Department of ME', size: '5.1 MB' }
    ],
    papers: []
  },
  "LAB-SEM1": {
    name: "1st Semester Labs",
    code: "LAB-SEM1",
    semester: "1st Semester",
    modules: [
      { id: 'Module-1', name: 'Exp-1 & 2', title: 'Chemistry Lab: Titrations & Water Hardness' },
      { id: 'Module-2', name: 'Exp-3 & 4', title: 'Electronics Lab: V-I Characteristics & Rectifiers' },
      { id: 'Module-3', name: 'Exp-5 & 6', title: 'Workshop Practice: Fitting & Carpentry' },
      { id: 'Module-4', name: 'Exp-7 & 8', title: 'Drawing & Graphics: Orthographic Projection' }
    ],
    books: [
      { id: 'book1', title: 'Engineering Chemistry Lab Manual', author: 'Dept. of Chemistry', size: '4.8 MB' },
      { id: 'book2', title: 'Electronics & Workshop Practical Guide', author: 'Workshop Instructors', size: '6.5 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'End Term', solved: true, filename: 'Viva_Questions_Sem1_Labs.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: true, filename: 'Lab_Exam_Calculations_2023.pdf' }
    ]
  },
  "CS24101": {
    name: "Programming for Problem Solving",
    code: "CS24101",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Algorithms & Flowcharts' },
      { id: 'Module-2', name: 'Module-2', title: 'C Program Structure, Variables & I/O' },
      { id: 'Module-3', name: 'Module-3', title: 'Iterative Structures, Loops & Arrays' },
      { id: 'Module-4', name: 'Module-4', title: 'Functions, Parameters & Recursion' },
      { id: 'Module-5', name: 'Module-5', title: 'Structures, Pointers & Macros' }
    ],
    books: [
      { id: 'book1', title: 'Programming in ANSI C', author: 'E. Balagurusamy', size: '11.8 MB' },
      { id: 'book2', title: 'Let Us C', author: 'Yashavant Kanetkar', size: '9.2 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'Mid Term', solved: true, filename: 'Programming_Mid_2024_Solved.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: true, filename: 'Programming_End_2023_Solved.pdf' },
      { id: 'paper3', year: '2023', term: 'Mid Term', solved: false, filename: 'Programming_Mid_2023_Unsolved.pdf' }
    ]
  },
  "MA24103": {
    name: "Mathematics 2",
    code: "MA24103",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Ordinary Differential Equations of 2nd & higher order' },
      { id: 'Module-2', name: 'Module-2', title: 'Series Solutions & Special Functions (Bessel, Legendre)' },
      { id: 'Module-3', name: 'Module-3', title: 'Fourier Series & Separation of Variables for PDEs' },
      { id: 'Module-4', name: 'Module-4', title: 'Analytic functions, Complex Differentiation & Integration' },
      { id: 'Module-5', name: 'Module-5', title: 'Applied Probability, Expectation, Random Variables & distributions' }
    ],
    books: [
      { id: 'book1', title: 'Higher Engineering Mathematics Vol II', author: 'B.S. Grewal', size: '15.4 MB' },
      { id: 'book2', title: 'Advanced Engineering Mathematics', author: 'H.K. Dass', size: '20.6 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'Mid Term', solved: true, filename: 'Math2_Mid_2024_Solved.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: true, filename: 'Math2_End_2023_Solved.pdf' }
    ]
  },
  "PH24101": {
    name: "Physics",
    code: "PH24101",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Physical Optics & Wave Optics (Interference, Diffraction, Polarization)' },
      { id: 'Module-2', name: 'Module-2', title: 'Gradient, Divergence, Curl & Electromagnetic Theory' },
      { id: 'Module-3', name: 'Module-3', title: 'Special Theory of Relativity & Lorentz Transformations' },
      { id: 'Module-4', name: 'Module-4', title: 'Planck Black-body radiation, Wave-particle Duality & Quantum Mechanics' },
      { id: 'Module-5', name: 'Module-5', title: 'Lasers, Spontaneous & Stimulated emission, Nuclear & Plasma Physics' }
    ],
    books: [
      { id: 'book1', title: 'Fundamentals of Physics', author: 'Halliday, Resnick & Walker', size: '31.5 MB' },
      { id: 'book2', title: 'A Textbook of Engineering Physics', author: 'M.N. Avadhanulu', size: '17.8 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'Mid Term', solved: true, filename: 'Physics_Mid_2024_Solved.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: false, filename: 'Physics_End_2023_Unsolved.pdf' }
    ]
  },
  "EE24101": {
    name: "Basics of Electrical Engineering",
    code: "EE24101",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Introduction to Electrical Elements & classification' },
      { id: 'Module-2', name: 'Module-2', title: 'Steady State D.C. Circuit Analysis' },
      { id: 'Module-3', name: 'Module-3', title: 'Sinusoidal Steady State Single-phase AC Circuits' },
      { id: 'Module-4', name: 'Module-4', title: 'Three-Phase AC Balanced & Unbalanced Systems' },
      { id: 'Module-5', name: 'Module-5', title: 'Magnetic Circuits & Eddy/Hysteresis losses' }
    ],
    books: [
      { id: 'book1', title: 'Basic Electrical Engineering', author: 'C.L. Wadhwa', size: '14.5 MB' },
      { id: 'book2', title: 'Electrical Technology', author: 'B.L. Theraja', size: '24.1 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'Mid Term', solved: true, filename: 'Electrical_Mid_2024_Solved.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: true, filename: 'Electrical_End_2023_Solved.pdf' }
    ]
  },
  "BE24101": {
    name: "Biological Science for Engineers",
    code: "BE24101",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Module-1', title: 'Introduction to Biological Sciences' },
      { id: 'Module-2', name: 'Module-2', title: 'Molecular Biology and Genetics' },
      { id: 'Module-3', name: 'Module-3', title: 'Biochemistry' },
      { id: 'Module-4', name: 'Module-4', title: 'Applications of Biological Sciences in Engineering' },
      { id: 'Module-5', name: 'Module-5', title: 'Global Challenges and Ethical Considerations' }
    ],
    books: [
      { id: 'book1', title: 'Biology for Engineers', author: 'Arthur T. Johnson', size: '21.0 MB' }
    ],
    papers: []
  },
  "LAB-SEM2": {
    name: "2nd Semester Labs",
    code: "LAB-SEM2",
    semester: "2nd Semester",
    modules: [
      { id: 'Module-1', name: 'Exp-1 & 2', title: 'Physics Lab: Newton Rings & Laser Diffractions' },
      { id: 'Module-2', name: 'Exp-3 & 4', title: 'Electrical Lab: KVL/KCL & Transformer Ratios' },
      { id: 'Module-3', name: 'Exp-5 & 6', title: 'Programming Lab: Matrix Operations & File I/O' },
      { id: 'Module-4', name: 'Exp-7 & 8', title: 'Viva Voice: Practical Concepts & Viva Cards' }
    ],
    books: [
      { id: 'book1', title: 'Engineering Physics Practical Guide', author: 'Dept. of Physics', size: '5.2 MB' },
      { id: 'book2', title: 'Electrical Lab Manual & C Programs', author: 'Lab Instructors', size: '7.8 MB' }
    ],
    papers: [
      { id: 'paper1', year: '2024', term: 'End Term', solved: true, filename: 'Viva_Questions_Sem2_Labs.pdf' },
      { id: 'paper2', year: '2023', term: 'End Term', solved: true, filename: 'Lab_Calculations_Sem2_Solved.pdf' }
    ]
  }
};

// Unique SVG Icon Renderer matching subject themes
const renderSubjectIcon = (code) => {
  switch (code) {
    case 'MA24101':
    case 'MA24103':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M4 12h2l3 7 5-14h6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="14" y="16" fontSize="8" fontWeight="bold" fontFamily="sans-serif" fill="currentColor">x</text>
        </svg>
      );
    case 'PH24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <circle cx="12" cy="12" r="3" />
          <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" />
          <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(150 12 12)" />
        </svg>
      );
    case 'CH24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M6 3h12M9 3v4L4.3 17.6A2 2 0 0 0 6 20h12a2 2 0 0 0 1.7-2.4L15 7V3" />
          <line x1="6" y1="14" x2="18" y2="14" />
        </svg>
      );
    case 'EC24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <rect x="2" y="2" width="20" height="20" rx="4" />
          <path d="M7 12h10M12 7v10" />
          <circle cx="7" cy="12" r="1.5" fill="currentColor" />
          <circle cx="17" cy="12" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'CS24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
          <line x1="14" y1="4" x2="10" y2="20" />
        </svg>
      );
    case 'CE24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2Z" />
          <path d="M12 6c-2 2-3 4-3 6s1 4 3 6c2-2 3-4 3-6s-1-4-3-6Z" />
          <path d="M2 12h20" />
        </svg>
      );
    case 'ME24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      );
    case 'EE24101':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      );
    case 'LAB-SEM1':
    case 'LAB-SEM2':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
          <path d="M9 14h6M9 10h6M9 18h4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="math-logo-svg">
          <path d="M12 2L2 22h20L12 2z" />
        </svg>
      );
  }
};

function encodePathSegments(relPath) {
  return String(relPath || '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

function getModuleSubtitle(mod) {
  const raw = String(mod?.title || mod?.name || '').trim();
  const stripped = raw.replace(/^module[\s-]*\d+\s*[:–—-]\s*/i, '').trim();
  return stripped || raw;
}

function JaipurDashboard({ subjectCode, theme, onToggleTheme, onBack, headerSlot }) {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  const subjectData = SUBJECTS_REGISTRY[subjectCode] || SUBJECTS_REGISTRY.MA24101;
  const isLab = subjectCode.startsWith('LAB');

  // Expanded module in the centered 5-module list (null = clean collapsed overview)
  const [expandedModuleId, setExpandedModuleId] = useState(null);
  // Secondary sheet: 'papers' | 'books' | 'practice' | null
  const [activeSheet, setActiveSheet] = useState(null);

  // Dynamic files & practice metadata from backend
  const [subjectFiles, setSubjectFiles] = useState(null);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [practiceMeta, setPracticeMeta] = useState(null);
  const [selectedPracticeModules, setSelectedPracticeModules] = useState(['mod1']);
  const [selectedDifficulties, setSelectedDifficulties] = useState(['easy', 'medium', 'hard']);
  const [selectedMarks, setSelectedMarks] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [isPracticing, setIsPracticing] = useState(false);

  // PYQ filters inside the Past Papers sheet
  const [yearFilter, setYearFilter] = useState('All');
  const [termFilter, setTermFilter] = useState('All');
  const [solvedFilter, setSolvedFilter] = useState('All');

  // Transient toast
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef(null);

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

  // Close open secondary sheet on Escape
  useEffect(() => {
    if (!activeSheet) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet]);

  // Fetch subject study materials & practice metadata
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setFilesLoading(true);
      setFilesError(false);

      try {
        const res = await fetch(
          `${apiBase}/api/subjects/${encodeURIComponent(subjectCode)}/materials`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          if (data && !data.error) setSubjectFiles(data);
          else setFilesError(true);
        }
      } catch (err) {
        if (!cancelled && err.name !== 'AbortError') {
          setFilesError(true);
        }
      } finally {
        if (!cancelled) setFilesLoading(false);
      }
    })();

    fetch(`${apiBase}/api/practice/meta?subject=${encodeURIComponent(subjectCode)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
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
        // Silent fallback: Practice sheet remains usable with default options
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiBase, subjectCode, reloadTick]);

  // Pre-partition notes for every module
  const modulePartitions = useMemo(() => {
    return subjectData.modules.map((mod, index) => {
      const modKey = `MOD${index + 1}`;
      const raw = subjectFiles?.notes?.[modKey] || subjectFiles?.notes?.[modKey.toLowerCase()] || null;
      return {
        mod,
        index,
        modKey,
        title: getModuleSubtitle(mod),
        notes: partitionModuleNotes(raw, { subjectCode, modKey, apiBase }),
      };
    });
  }, [subjectData.modules, subjectFiles, subjectCode, apiBase]);

  // Normalize reference books
  const referenceBooks = useMemo(() => {
    const subjectRegistry = REFERENCE_BOOKS_REGISTRY[subjectCode] || [];
    if (Array.isArray(subjectFiles?.referenceBooks)) {
      return subjectFiles.referenceBooks.map((item, i) => {
        const isObj = typeof item === 'object' && item !== null;
        const filename = isObj ? item.filename || '' : String(item || '');
        const matched = subjectRegistry.find((b) => b.filename === filename);
        return {
          id: `ref-${i}`,
          filename,
          title: (isObj && item.title) || matched?.title || filename.replace(/\.pdf$/i, '').replace(/_/g, ' '),
          author: (isObj && item.author) || matched?.author || 'Department',
          tags: (isObj && item.tags) || matched?.tags || [],
          url: `${apiBase}/study-material/${encodeURIComponent(subjectCode)}/${encodePathSegments(filename)}`,
        };
      });
    }
    return (subjectData.books || []).map((b, i) => ({
      id: b.id || `book-${i}`,
      filename: b.filename || null,
      title: b.title,
      author: b.author || 'Department',
      tags: b.tags || [],
      url: b.filename
        ? `${apiBase}/study-material/${encodeURIComponent(subjectCode)}/${encodePathSegments(b.filename)}`
        : null,
    }));
  }, [subjectFiles, subjectCode, subjectData.books, apiBase]);

  // Normalize previous year papers
  const dynamicPapers = useMemo(() => {
    if (!Array.isArray(subjectFiles?.qpa)) return subjectData.papers || [];
    const qpaFolder = subjectFiles?.qpaFolder || 'QPA';
    return subjectFiles.qpa.map((filename, i) => {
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
        id: `qpa-${i}`,
        year,
        term,
        solved: false,
        filename,
        url: `${apiBase}/study-material/${encodeURIComponent(subjectCode)}/${encodeURIComponent(qpaFolder)}/${encodePathSegments(filename)}`,
      };
    });
  }, [subjectFiles, subjectData.papers, subjectCode, apiBase]);

  const availableYears = useMemo(
    () => [...new Set(dynamicPapers.map((p) => p.year))].sort((a, b) => b.localeCompare(a)),
    [dynamicPapers]
  );

  const filteredPapers = useMemo(
    () =>
      dynamicPapers.filter((paper) => {
        if (yearFilter !== 'All' && paper.year !== yearFilter) return false;
        if (termFilter !== 'All' && paper.term !== termFilter) return false;
        if (solvedFilter === 'Solved' && !paper.solved) return false;
        if (solvedFilter === 'Unsolved' && paper.solved) return false;
        return true;
      }),
    [dynamicPapers, yearFilter, termFilter, solvedFilter]
  );

  const syllabusUrl = subjectFiles?.syllabus
    ? `${apiBase}/study-material/${encodeURIComponent(subjectCode)}/${encodePathSegments(subjectFiles.syllabus)}`
    : null;

  const toggleItem = (setter, value) => {
    setter((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]));
  };

  const handleStartPractice = () => {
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

  const openPracticeForModule = (modIndex) => {
    setSelectedPracticeModules([`mod${modIndex + 1}`]);
    setActiveSheet('practice');
  };

  if (isPracticing) {
    return (
      <Suspense fallback={<div className="practice-loader-container"><div className="practice-spinner" /></div>}>
        <PracticeMode
          subjectCode={subjectCode}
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

  return (
    <div className="sp-page" id="dashboard-container">
      <div className={`dashboard-toast ${toastVisible ? 'dashboard-toast--visible' : ''}`} id="dashboard-toast">
        {toastMessage}
      </div>

      {headerSlot || (
        <header className="cf-header" id="dash-header">
          <div className="cf-header-left">
            <button type="button" className="cf-back-btn" onClick={onBack} id="back-subjects-button">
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
        </div>

        {/* Clean Centered Subject Hero */}
        <header className="sp-hero" id="subject-header-box">
          <div className="sp-hero-info">
            <div className="sp-hero-meta">
              <span className="sp-subject-icon" aria-hidden="true">
                {renderSubjectIcon(subjectData.code)}
              </span>
              <span className="sp-code-pill mono">{subjectData.code}</span>
              <span className="sp-meta-dot" aria-hidden="true">&middot;</span>
              <span className="sp-sem-text">{subjectData.semester}</span>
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
              <span>{isLab ? 'Lab Info' : 'Syllabus'}</span>
            </a>
          ) : (
            <button
              type="button"
              className="sp-syllabus-btn"
              id="syllabus-view-button"
              onClick={() => showToast('Syllabus PDF is not uploaded yet.')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>{isLab ? 'Lab Info' : 'Syllabus'}</span>
            </button>
          )}
        </header>

        {/* Center Stage: The 5 Modules */}
        <section className="sp-modules-section" aria-label="Course modules and notes">
          <div className="sp-section-head">
            <h2 className="sp-section-label">{isLab ? 'Experiments' : 'Modules & Notes'}</h2>
            {!filesLoading && filesError && (
              <button
                type="button"
                className="sp-retry-link"
                onClick={() => setReloadTick((n) => n + 1)}
              >
                Notes server offline · Retry
              </button>
            )}
          </div>

          <div className="sp-modules-list" id="modules-nav">
            {modulePartitions.map(({ mod, index, modKey, title, notes }) => {
              const isOpen = expandedModuleId === mod.id;
              const numLabel = String(index + 1).padStart(2, '0');
              const countLabel =
                filesLoading && !subjectFiles
                  ? null
                  : notes.total > 0
                    ? `${notes.total} ${notes.total === 1 ? 'file' : 'files'}`
                    : subjectFiles
                      ? 'Soon'
                      : null;

              return (
                <article
                  key={mod.id}
                  className={`sp-module-card ${isOpen ? 'is-open' : ''}`}
                  id={`module-card-${modKey.toLowerCase()}`}
                >
                  <button
                    type="button"
                    className="sp-module-trigger"
                    id={`module-btn-${mod.id.toLowerCase()}`}
                    aria-expanded={isOpen}
                    aria-controls={`module-panel-${modKey.toLowerCase()}`}
                    onClick={() => setExpandedModuleId((prev) => (prev === mod.id ? null : mod.id))}
                  >
                    <span className="sp-mod-num mono tabular">{numLabel}</span>
                    <div className="sp-mod-copy">
                      <span className="sp-mod-kicker">Module {index + 1}</span>
                      <span className="sp-mod-title">{title}</span>
                    </div>
                    <div className="sp-mod-right">
                      {countLabel && (
                        <span className={`sp-mod-count ${notes.total === 0 ? 'is-empty' : ''}`}>
                          {countLabel}
                        </span>
                      )}
                      <svg
                        className={`sp-mod-chev ${isOpen ? 'is-open' : ''}`}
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

                  {isOpen && (
                    <div
                      className="sp-module-body"
                      id={`module-panel-${modKey.toLowerCase()}`}
                      role="region"
                      aria-label={`Module ${index + 1} notes`}
                    >
                      {filesLoading && !subjectFiles ? (
                        <p className="sp-mod-empty">Loading notes…</p>
                      ) : notes.total === 0 ? (
                        <div className="sp-mod-empty-box">
                          <p className="sp-mod-empty">
                            {filesError
                              ? 'Could not reach the notes server right now.'
                              : `No notes uploaded for Module ${index + 1} yet.`}
                          </p>
                          {filesError && (
                            <button
                              type="button"
                              className="sp-retry-link"
                              onClick={() => setReloadTick((n) => n + 1)}
                            >
                              Try again
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="sp-notes-groups">
                          {/* 1. Combined Notes — always upfront */}
                          {notes.combined.length > 0 && (
                            <div className="sp-notes-group" data-group="combined">
                              <h3 className="sp-group-title">Combined notes</h3>
                              <div className="sp-combined-grid">
                                {notes.combined.map((item) => (
                                  <a
                                    key={item.id}
                                    className="sp-note-card is-combined"
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span className="sp-note-icon" aria-hidden="true">
                                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                        <polyline points="14 2 14 8 20 8" />
                                        <line x1="16" y1="13" x2="8" y2="13" />
                                        <line x1="16" y1="17" x2="8" y2="17" />
                                      </svg>
                                    </span>
                                    <div className="sp-note-copy">
                                      <span className="sp-note-title">{item.title}</span>
                                      <span className="sp-note-meta">
                                        {item.kind || 'Complete module'}
                                        {item.credit ? ` · by ${item.credit}` : ''}
                                        {item.pages ? ` · ${item.pages} pp.` : ''}
                                      </span>
                                    </div>
                                    <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 2. Topic-wise Notes — shown only when topic-wise files exist */}
                          {notes.topicwise.length > 0 && (
                            <div className="sp-notes-group" data-group="topicwise">
                              <div className="sp-group-head">
                                <h3 className="sp-group-title">Topic-wise notes</h3>
                                <span className="sp-group-count mono tabular">{notes.topicwise.length}</span>
                              </div>
                              <div className="sp-topic-list">
                                {notes.topicwise.map((item) => (
                                  <a
                                    key={item.id}
                                    className="sp-note-row"
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span className="sp-ext-badge mono">{item.ext}</span>
                                    <span className="sp-note-row-title">{item.title}</span>
                                    {item.credit && (
                                      <span className="sp-note-row-credit">{item.credit}</span>
                                    )}
                                    <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 3. Slides — only if present */}
                          {notes.slides.length > 0 && (
                            <div className="sp-notes-group" data-group="slides">
                              <div className="sp-group-head">
                                <h3 className="sp-group-title">Slides</h3>
                                <span className="sp-group-count mono tabular">{notes.slides.length}</span>
                              </div>
                              <div className="sp-topic-list">
                                {notes.slides.map((item) => (
                                  <a
                                    key={item.id}
                                    className="sp-note-row"
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span className="sp-ext-badge mono">{item.ext}</span>
                                    <span className="sp-note-row-title">{item.title}</span>
                                    <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 4. Tutorials & practice sheets — only if present */}
                          {notes.practice.length > 0 && (
                            <div className="sp-notes-group" data-group="practice">
                              <div className="sp-group-head">
                                <h3 className="sp-group-title">Tutorials &amp; practice sheets</h3>
                                <span className="sp-group-count mono tabular">{notes.practice.length}</span>
                              </div>
                              <div className="sp-topic-list">
                                {notes.practice.map((item) => (
                                  <a
                                    key={item.id}
                                    className="sp-note-row"
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span className="sp-ext-badge mono">{item.ext}</span>
                                    <span className="sp-note-row-title">{item.title}</span>
                                    <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 5. Other materials (e.g. textbook chapters, videos) — only if present */}
                          {notes.other.length > 0 && (
                            <div className="sp-notes-group" data-group="other">
                              <div className="sp-group-head">
                                <h3 className="sp-group-title">More materials</h3>
                                <span className="sp-group-count mono tabular">{notes.other.length}</span>
                              </div>
                              <div className="sp-topic-list">
                                {notes.other.map((item) => (
                                  <a
                                    key={item.id}
                                    className="sp-note-row"
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span className="sp-ext-badge mono">{item.ext}</span>
                                    <span className="sp-note-row-title">{item.title}</span>
                                    <span className="sp-note-open" aria-hidden="true">&#8599;</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {!isLab && (
                        <div className="sp-module-foot">
                          <button
                            type="button"
                            className="sp-mod-practice-btn"
                            onClick={() => openPracticeForModule(index)}
                          >
                            Practice Module {index + 1} &rarr;
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Quiet Secondary Resources Strip */}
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
                  {dynamicPapers.length > 0
                    ? `${dynamicPapers.length} ${dynamicPapers.length === 1 ? 'paper' : 'papers'}`
                    : 'Mid & End term'}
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
                  {referenceBooks.length} {referenceBooks.length === 1 ? 'book' : 'books'}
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
                <span className="sp-resource-title">{isLab ? 'Viva Mode' : 'Practice Mode'}</span>
                <span className="sp-resource-sub">
                  {practiceMeta?.total_count
                    ? `${practiceMeta.total_count} questions`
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
                      : isLab
                        ? 'Viva Mode'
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
              {activeSheet === 'papers' && (
                <>
                  <div className="sp-filter-row">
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
                  </div>

                  {filteredPapers.length === 0 ? (
                    <div className="sp-sheet-empty">
                      <p>
                        {dynamicPapers.length === 0
                          ? 'No previous year papers uploaded yet.'
                          : 'No papers match the selected filters.'}
                      </p>
                      {dynamicPapers.length > 0 && (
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
                          <span className="sp-note-row-title">
                            {subjectData.name} ({paper.term})
                          </span>
                          <span className="sp-paper-tag">
                            {paper.solved ? 'Solved' : 'Unsolved'}
                          </span>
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
                          <span className="sp-book-author">by {book.author}</span>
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
                      {subjectData.modules.map((mod, index) => {
                        const pid = `mod${index + 1}`;
                        const active = selectedPracticeModules.includes(pid);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            className={`sp-toggle-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleItem(setSelectedPracticeModules, pid)}
                          >
                            Mod {index + 1}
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
                      {(practiceMeta?.years?.map(String) || ['2022', '2023', '2024']).map((yr) => {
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
                      <strong>{practiceMeta.total_count}</strong> questions available in bank.
                    </p>
                  )}

                  <button
                    type="button"
                    className="ph-btn-primary"
                    id="start-practice-button"
                    onClick={handleStartPractice}
                  >
                    Start practice &rarr;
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
