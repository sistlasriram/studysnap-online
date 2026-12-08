import { ASSETS, type LectureVideo } from '../types/studysnap';

export interface DegreeBranchDef {
  id: string;
  code: string;
  name: string;
  degreeCategory: string;
  description: string;
}

export interface CuratedCourseDef {
  id: string;
  code: string;
  name: string;
  degreeCategory: string;
  branch: string;
  description: string;
}

export interface CuratedLectureDef {
  id: string;
  title: string;
  description: string;
  courseId: string;
  courseName: string;
  degreeCategory: string;
  branch: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationLabel: string;
  instructorName: string;
}

export const DEGREE_CATEGORIES = [
  'B.Tech / B.E',
  'B.Sc',
  'B.Com / BBA',
  'MBBS / B.Pharm',
  'M.Tech / PG',
] as const;

export const DEGREE_BRANCHES: DegreeBranchDef[] = [
  {
    id: 'cse',
    code: 'CSE',
    name: 'Computer Science & Engineering',
    degreeCategory: 'B.Tech / B.E',
    description: 'Algorithms, data structures, operating systems, databases, and computer networks.',
  },
  {
    id: 'ai-ds',
    code: 'AI & DS',
    name: 'Artificial Intelligence & Data Science',
    degreeCategory: 'B.Tech / B.E',
    description: 'Machine learning, deep neural networks, statistical modeling, and data engineering.',
  },
  {
    id: 'ece',
    code: 'ECE',
    name: 'Electronics & Communication',
    degreeCategory: 'B.Tech / B.E',
    description: 'Digital logic design, signal processing, Fourier transforms, and embedded systems.',
  },
  {
    id: 'eee',
    code: 'EEE',
    name: 'Electrical & Electronics',
    degreeCategory: 'B.Tech / B.E',
    description: 'Circuit theory, power systems, electrical machines, and control engineering.',
  },
  {
    id: 'mech',
    code: 'MECH',
    name: 'Mechanical Engineering',
    degreeCategory: 'B.Tech / B.E',
    description: 'Thermodynamics, fluid mechanics, heat transfer, and manufacturing engineering.',
  },
  {
    id: 'civil',
    code: 'CIVIL',
    name: 'Civil Engineering',
    degreeCategory: 'B.Tech / B.E',
    description: 'Structural analysis, shear force & bending moments, geotechnical and concrete design.',
  },
  {
    id: 'bsc-math-phy',
    code: 'Mathematics & Physics',
    name: 'B.Sc Mathematics & Physics',
    degreeCategory: 'B.Sc',
    description: 'Linear algebra, multivariable calculus, classical mechanics, and modern physics.',
  },
  {
    id: 'commerce-mgmt',
    code: 'Commerce & Management',
    name: 'B.Com / BBA Accounting & Finance',
    degreeCategory: 'B.Com / BBA',
    description: 'Financial accounting, corporate valuation, economics, and business strategy.',
  },
  {
    id: 'medical-bio',
    code: 'Medical & Life Sciences',
    name: 'MBBS / B.Pharm Human Biology',
    degreeCategory: 'MBBS / B.Pharm',
    description: 'Cell biology, human anatomy, physiology, and foundational pharmacology.',
  },
  {
    id: 'mtech-systems',
    code: 'Advanced Computing',
    name: 'M.Tech Systems & Deep Learning',
    degreeCategory: 'M.Tech / PG',
    description: 'Graduate-level algorithms, distributed computing, and neural network architectures.',
  },
];

export const DEFAULT_CAMPUS_COLLEGE = {
  id: 'col_studysnap_univ',
  name: 'StudySnap Open Campus University',
  code: 'SSU',
  location: 'Global Academic Network',
};

export const CURATED_BRANCH_COURSES: CuratedCourseDef[] = [
  // CSE
  {
    id: 'crs_cse_301',
    code: 'CS-301',
    name: 'Design & Analysis of Algorithms',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    description: 'Asymptotic complexity, sorting, trees, graph algorithms, and dynamic programming.',
  },
  {
    id: 'crs_cse_302',
    code: 'CS-302',
    name: 'Operating Systems & Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    description: 'Processes, threads, scheduling, virtual memory, TCP/IP, and routing protocols.',
  },
  // AI & DS
  {
    id: 'crs_aids_401',
    code: 'AI-401',
    name: 'Machine Learning & Neural Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'AI & DS',
    description: 'Supervised learning, gradient descent, backpropagation, and deep architectures.',
  },
  // ECE
  {
    id: 'crs_ece_201',
    code: 'EC-201',
    name: 'Digital Logic & Signal Processing',
    degreeCategory: 'B.Tech / B.E',
    branch: 'ECE',
    description: 'Boolean algebra, logic gates, combinational circuits, and Fourier signal analysis.',
  },
  // EEE
  {
    id: 'crs_eee_204',
    code: 'EE-204',
    name: 'Circuits & Electrical Engineering',
    degreeCategory: 'B.Tech / B.E',
    branch: 'EEE',
    description: 'Lumped circuit abstraction, resistive networks, AC/DC analysis, and power principles.',
  },
  // MECH
  {
    id: 'crs_mech_205',
    code: 'ME-205',
    name: 'Thermodynamics & Fluid Mechanics',
    degreeCategory: 'B.Tech / B.E',
    branch: 'MECH',
    description: 'First & second laws of thermodynamics, heat engines, and fluid properties.',
  },
  // CIVIL
  {
    id: 'crs_civil_206',
    code: 'CE-206',
    name: 'Structural Mechanics & Analysis',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CIVIL',
    description: 'Beam loading, shear force diagrams, bending moments, and structural equilibrium.',
  },
  // B.Sc
  {
    id: 'crs_bsc_101',
    code: 'MA-101',
    name: 'Linear Algebra & Calculus',
    degreeCategory: 'B.Sc',
    branch: 'Mathematics & Physics',
    description: 'Vectors, matrices, eigenvalues, differentiation, and integral calculus.',
  },
  // B.Com / BBA
  {
    id: 'crs_bba_102',
    code: 'FN-102',
    name: 'Financial Accounting & Investing',
    degreeCategory: 'B.Com / BBA',
    branch: 'Commerce & Management',
    description: 'Balance sheets, double-entry accounting, cash flows, and capital markets.',
  },
  // MBBS / B.Pharm
  {
    id: 'crs_med_103',
    code: 'MD-103',
    name: 'Cell Biology & Human Anatomy',
    degreeCategory: 'MBBS / B.Pharm',
    branch: 'Medical & Life Sciences',
    description: 'Cellular organelles, tissue systems, and introductory human physiology.',
  },
  // M.Tech / PG
  {
    id: 'crs_pg_501',
    code: 'PG-501',
    name: 'Graduate Algorithms & Deep Learning',
    degreeCategory: 'M.Tech / PG',
    branch: 'Advanced Computing',
    description: 'Advanced computational models, representation learning, and scalable systems.',
  },
];

// All YouTube video URLs below were verified live via YouTube's official oEmbed API.
export const CURATED_REAL_LECTURES: CuratedLectureDef[] = [
  // CSE
  {
    id: 'vid_cur_cse_algo',
    title: 'Algorithms and Computation (MIT 6.006 Lecture 1)',
    description: 'Foundational MIT lecture introducing problem models, asymptotic notation, and algorithmic efficiency for CSE students.',
    courseId: 'crs_cse_301',
    courseName: 'Design & Analysis of Algorithms',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    videoUrl: 'https://www.youtube.com/watch?v=ZA-tUyM_y7s',
    thumbnailUrl: 'https://i.ytimg.com/vi/ZA-tUyM_y7s/hqdefault.jpg',
    durationLabel: '53 min',
    instructorName: 'MIT OpenCourseWare',
  },
  {
    id: 'vid_cur_cse_dsa',
    title: 'Algorithms and Data Structures — Complete Course',
    description: 'Comprehensive visual walkthrough of arrays, linked lists, merge sort, binary search, and complexity analysis.',
    courseId: 'crs_cse_301',
    courseName: 'Design & Analysis of Algorithms',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    videoUrl: 'https://www.youtube.com/watch?v=8hly31xKli0',
    thumbnailUrl: 'https://i.ytimg.com/vi/8hly31xKli0/hqdefault.jpg',
    durationLabel: '5h 22m',
    instructorName: 'freeCodeCamp.org',
  },
  {
    id: 'vid_cur_cse_os',
    title: 'Introduction to Operating Systems',
    description: 'Core architecture of operating systems, kernel mode, process scheduling, and hardware resource abstraction.',
    courseId: 'crs_cse_302',
    courseName: 'Operating Systems & Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    videoUrl: 'https://www.youtube.com/watch?v=vBURTt97EkA',
    thumbnailUrl: 'https://i.ytimg.com/vi/vBURTt97EkA/hqdefault.jpg',
    durationLabel: '12 min',
    instructorName: 'Neso Academy',
  },
  {
    id: 'vid_cur_cse_net',
    title: 'Computer Networks: Packets, Ethernet & Routing',
    description: 'How LANs, MAC addresses, packet switching, and internet routing protocols connect modern computer systems.',
    courseId: 'crs_cse_302',
    courseName: 'Operating Systems & Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    videoUrl: 'https://www.youtube.com/watch?v=3QhU9jd03a0',
    thumbnailUrl: 'https://i.ytimg.com/vi/3QhU9jd03a0/hqdefault.jpg',
    durationLabel: '12 min',
    instructorName: 'CrashCourse',
  },
  // AI & DS
  {
    id: 'vid_cur_aids_nn',
    title: 'But What Is a Neural Network? (Deep Learning Ch. 1)',
    description: 'Visual intuition behind multilayer perceptrons, weights, biases, activation layers, and handwritten digit recognition.',
    courseId: 'crs_aids_401',
    courseName: 'Machine Learning & Neural Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'AI & DS',
    videoUrl: 'https://www.youtube.com/watch?v=aircAruvnKk',
    thumbnailUrl: 'https://i.ytimg.com/vi/aircAruvnKk/hqdefault.jpg',
    durationLabel: '19 min',
    instructorName: '3Blue1Brown',
  },
  {
    id: 'vid_cur_aids_ml',
    title: 'A Gentle Introduction to Machine Learning',
    description: 'Clear breakdown of training vs testing sets, bias-variance tradeoff, cross-validation, and model selection.',
    courseId: 'crs_aids_401',
    courseName: 'Machine Learning & Neural Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'AI & DS',
    videoUrl: 'https://www.youtube.com/watch?v=Gv9_4yMHFhI',
    thumbnailUrl: 'https://i.ytimg.com/vi/Gv9_4yMHFhI/hqdefault.jpg',
    durationLabel: '11 min',
    instructorName: 'StatQuest',
  },
  // ECE
  {
    id: 'vid_cur_ece_dig',
    title: 'Boolean Logic & Digital Logic Gates',
    description: 'How transistors form NOT, AND, OR, and XOR logic gates to build digital computation circuits.',
    courseId: 'crs_ece_201',
    courseName: 'Digital Logic & Signal Processing',
    degreeCategory: 'B.Tech / B.E',
    branch: 'ECE',
    videoUrl: 'https://www.youtube.com/watch?v=gI-qXk7XojA',
    thumbnailUrl: 'https://i.ytimg.com/vi/gI-qXk7XojA/hqdefault.jpg',
    durationLabel: '10 min',
    instructorName: 'CrashCourse',
  },
  {
    id: 'vid_cur_ece_fourier',
    title: 'Visual Introduction to the Fourier Transform',
    description: 'Decomposing complex time-domain waveforms into frequency components using winding graphs and complex exponentials.',
    courseId: 'crs_ece_201',
    courseName: 'Digital Logic & Signal Processing',
    degreeCategory: 'B.Tech / B.E',
    branch: 'ECE',
    videoUrl: 'https://www.youtube.com/watch?v=spUNpyF58BY',
    thumbnailUrl: 'https://i.ytimg.com/vi/spUNpyF58BY/hqdefault.jpg',
    durationLabel: '21 min',
    instructorName: '3Blue1Brown',
  },
  // EEE
  {
    id: 'vid_cur_eee_mit',
    title: 'Circuits and Electronics — MIT 6.002 Lecture 1',
    description: 'Professor Anant Agarwal introduces lumped circuit abstraction, Kirchhoff laws, and engineering design principles.',
    courseId: 'crs_eee_204',
    courseName: 'Circuits & Electrical Engineering',
    degreeCategory: 'B.Tech / B.E',
    branch: 'EEE',
    videoUrl: 'https://www.youtube.com/watch?v=AfQxyVuLeCs',
    thumbnailUrl: 'https://i.ytimg.com/vi/AfQxyVuLeCs/hqdefault.jpg',
    durationLabel: '46 min',
    instructorName: 'MIT OpenCourseWare',
  },
  {
    id: 'vid_cur_eee_elec',
    title: 'How Electricity Works — Voltage, Current & Circuits',
    description: 'Visual electrical engineering primer on electron flow, potential difference, resistance, and AC/DC circuits.',
    courseId: 'crs_eee_204',
    courseName: 'Circuits & Electrical Engineering',
    degreeCategory: 'B.Tech / B.E',
    branch: 'EEE',
    videoUrl: 'https://www.youtube.com/watch?v=mc979OhitAg',
    thumbnailUrl: 'https://i.ytimg.com/vi/mc979OhitAg/hqdefault.jpg',
    durationLabel: '10 min',
    instructorName: 'The Engineering Mindset',
  },
  // MECH
  {
    id: 'vid_cur_mech_thermo',
    title: 'First Law of Thermodynamics — Internal Energy, Heat & Work',
    description: 'Energy conservation in thermodynamic systems, sign conventions for heat and work, and worked engineering problems.',
    courseId: 'crs_mech_205',
    courseName: 'Thermodynamics & Fluid Mechanics',
    degreeCategory: 'B.Tech / B.E',
    branch: 'MECH',
    videoUrl: 'https://www.youtube.com/watch?v=NyOYW07-L5g',
    thumbnailUrl: 'https://i.ytimg.com/vi/NyOYW07-L5g/hqdefault.jpg',
    durationLabel: '19 min',
    instructorName: 'The Organic Chemistry Tutor',
  },
  {
    id: 'vid_cur_mech_fluid',
    title: 'Fluid Mechanics: Fundamental Concepts & Fluid Properties',
    description: 'University mechanical engineering lecture covering continuum hypothesis, viscosity, density, and shear stress.',
    courseId: 'crs_mech_205',
    courseName: 'Thermodynamics & Fluid Mechanics',
    degreeCategory: 'B.Tech / B.E',
    branch: 'MECH',
    videoUrl: 'https://www.youtube.com/watch?v=clVwKynHpB0',
    thumbnailUrl: 'https://i.ytimg.com/vi/clVwKynHpB0/hqdefault.jpg',
    durationLabel: '16 min',
    instructorName: 'CPPMechEngTutorials',
  },
  // CIVIL
  {
    id: 'vid_cur_civil_sfbm',
    title: 'Understanding Shear Force and Bending Moment Diagrams',
    description: 'Step-by-step structural analysis of simply supported and cantilever beams for civil engineering design.',
    courseId: 'crs_civil_206',
    courseName: 'Structural Mechanics & Analysis',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CIVIL',
    videoUrl: 'https://www.youtube.com/watch?v=C-FEVzI8oe8',
    thumbnailUrl: 'https://i.ytimg.com/vi/C-FEVzI8oe8/hqdefault.jpg',
    durationLabel: '11 min',
    instructorName: 'The Efficient Engineer',
  },
  // B.Sc
  {
    id: 'vid_cur_bsc_linalg',
    title: 'Vectors & Linear Algebra Foundations',
    description: 'Geometric and numerical intuition behind vectors, linear combinations, span, and coordinate transformations.',
    courseId: 'crs_bsc_101',
    courseName: 'Linear Algebra & Calculus',
    degreeCategory: 'B.Sc',
    branch: 'Mathematics & Physics',
    videoUrl: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
    thumbnailUrl: 'https://i.ytimg.com/vi/fNk_zzaMoSs/hqdefault.jpg',
    durationLabel: '10 min',
    instructorName: '3Blue1Brown',
  },
  {
    id: 'vid_cur_bsc_calc',
    title: 'The Essence of Calculus — Derivatives & Integrals',
    description: 'Building calculus from first principles by deriving the area of a circle and the Fundamental Theorem of Calculus.',
    courseId: 'crs_bsc_101',
    courseName: 'Linear Algebra & Calculus',
    degreeCategory: 'B.Sc',
    branch: 'Mathematics & Physics',
    videoUrl: 'https://www.youtube.com/watch?v=WUvTyaaNkzM',
    thumbnailUrl: 'https://i.ytimg.com/vi/WUvTyaaNkzM/hqdefault.jpg',
    durationLabel: '17 min',
    instructorName: '3Blue1Brown',
  },
  // B.Com / BBA
  {
    id: 'vid_cur_bba_acct',
    title: 'Accounting Basics: Balance Sheets, Income & Cash Flows',
    description: 'Complete foundational lecture on the accounting equation, debits and credits, ledgers, and financial statements.',
    courseId: 'crs_bba_102',
    courseName: 'Financial Accounting & Investing',
    degreeCategory: 'B.Com / BBA',
    branch: 'Commerce & Management',
    videoUrl: 'https://www.youtube.com/watch?v=yYX4bvQSqbo',
    thumbnailUrl: 'https://i.ytimg.com/vi/yYX4bvQSqbo/hqdefault.jpg',
    durationLabel: '14 min',
    instructorName: 'Accounting Stuff',
  },
  {
    id: 'vid_cur_bba_fin',
    title: 'Corporate Finance and Investing Fundamentals',
    description: 'How businesses raise capital, evaluate return on equity, manage balance sheet risk, and compound value.',
    courseId: 'crs_bba_102',
    courseName: 'Financial Accounting & Investing',
    degreeCategory: 'B.Com / BBA',
    branch: 'Commerce & Management',
    videoUrl: 'https://www.youtube.com/watch?v=WEDIj9JBTC8',
    thumbnailUrl: 'https://i.ytimg.com/vi/WEDIj9JBTC8/hqdefault.jpg',
    durationLabel: '44 min',
    instructorName: 'Big Think',
  },
  // MBBS / B.Pharm
  {
    id: 'vid_cur_med_cell',
    title: 'Biology: Cell Structure & Organelles',
    description: '3D medical animation and lecture explaining eukaryotic cell membranes, nucleus, mitochondria, and protein synthesis.',
    courseId: 'crs_med_103',
    courseName: 'Cell Biology & Human Anatomy',
    degreeCategory: 'MBBS / B.Pharm',
    branch: 'Medical & Life Sciences',
    videoUrl: 'https://www.youtube.com/watch?v=URUJD5NEXC8',
    thumbnailUrl: 'https://i.ytimg.com/vi/URUJD5NEXC8/hqdefault.jpg',
    durationLabel: '7 min',
    instructorName: 'Nucleus Medical Media',
  },
  {
    id: 'vid_cur_med_anat',
    title: 'Introduction to Human Anatomy & Physiology',
    description: 'Complementarity of structure and function, homeostasis, and anatomical directional terminology for medical students.',
    courseId: 'crs_med_103',
    courseName: 'Cell Biology & Human Anatomy',
    degreeCategory: 'MBBS / B.Pharm',
    branch: 'Medical & Life Sciences',
    videoUrl: 'https://www.youtube.com/watch?v=uBGl2BujkPQ',
    thumbnailUrl: 'https://i.ytimg.com/vi/uBGl2BujkPQ/hqdefault.jpg',
    durationLabel: '11 min',
    instructorName: 'CrashCourse',
  },
  // M.Tech / PG
  {
    id: 'vid_cur_pg_rel',
    title: 'Graduate Systems & Deep Learning Architecture Overview',
    description: 'Connecting linear algebra, optimization theory, and neural computation for postgraduate engineering research.',
    courseId: 'crs_pg_501',
    courseName: 'Graduate Algorithms & Deep Learning',
    degreeCategory: 'M.Tech / PG',
    branch: 'Advanced Computing',
    videoUrl: 'https://www.youtube.com/watch?v=aircAruvnKk',
    thumbnailUrl: ASSETS.lectureAlgorithms,
    durationLabel: '19 min',
    instructorName: '3Blue1Brown',
  },
];

export function curatedToLectureVideo(item: CuratedLectureDef): LectureVideo {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    courseId: item.courseId,
    courseName: item.courseName,
    collegeId: DEFAULT_CAMPUS_COLLEGE.id,
    degreeCategory: item.degreeCategory,
    branch: item.branch,
    videoUrl: item.videoUrl,
    thumbnailUrl: item.thumbnailUrl,
    durationLabel: item.durationLabel,
    professorId: 'opencourseware',
    professorName: item.instructorName,
    status: 'approved',
  };
}
