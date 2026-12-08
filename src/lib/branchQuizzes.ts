import type { Quiz, QuizDifficulty, QuizQuestion } from '../types/studysnap';

export interface CuratedBranchQuizDef {
  id: string;
  title: string;
  description: string;
  courseId: string;
  courseName: string;
  degreeCategory: string;
  branch: string;
  difficulty: QuizDifficulty;
  tokenReward: number; // 5 StudyTokens per correct answer (6 * 5 = 30)
  authorName: string;
  questions: QuizQuestion[];
}

export const TOKENS_PER_CORRECT_ANSWER = 5;

// 10 Degree Branches × 6 MCQs each = 60 Real University-Level MCQ Questions Total
export const CURATED_BRANCH_QUIZZES: CuratedBranchQuizDef[] = [
  // 1. CSE (6 MCQs)
  {
    id: 'qz_cur_cse',
    title: 'CSE Core Mastery: Algorithms, OS & Networks',
    description:
      'Test asymptotic complexity, data structures, operating system deadlocks, database normalization, and TCP networking.',
    courseId: 'crs_cse_301',
    courseName: 'Design & Analysis of Algorithms',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CSE',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'CSE Faculty Panel',
    questions: [
      {
        prompt: 'What is the worst-case time complexity of Merge Sort on an array of n elements?',
        options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
        correctIndex: 1,
        explanation:
          'Merge Sort recursively divides the array in half (log n levels) and merges in O(n) at each level, giving O(n log n) in best, average, and worst cases.',
      },
      {
        prompt:
          'Which data structure provides O(1) expected average-case time complexity for key lookup and insertion?',
        options: ['Binary Search Tree', 'Linked List', 'Hash Table', 'Min-Heap'],
        correctIndex: 2,
        explanation:
          'A well-sized Hash Table with a uniform hash function maps keys directly to buckets in O(1) expected time.',
      },
      {
        prompt:
          'Which of the following is NOT one of the four necessary Coffman conditions for an OS deadlock?',
        options: ['Mutual Exclusion', 'Hold and Wait', 'Circular Wait', 'Preemptive Scheduling'],
        correctIndex: 3,
        explanation:
          'The four Coffman deadlock conditions are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Allowing preemption actually prevents deadlock.',
      },
      {
        prompt:
          'Using a binary min-heap priority queue, what is the time complexity of Dijkstra’s shortest-path algorithm for a graph with V vertices and E edges?',
        options: ['O((V + E) log V)', 'O(V² log E)', 'O(V + E)', 'O(E²)'],
        correctIndex: 0,
        explanation:
          'Each vertex is extracted once and each edge triggers at most one decrease-key operation in O(log V), totaling O((V + E) log V).',
      },
      {
        prompt: 'What is the correct packet sequence of the TCP three-way handshake?',
        options: [
          'ACK → SYN → FIN',
          'SYN → SYN-ACK → ACK',
          'SYN → ACK → FIN-ACK',
          'HELLO → SYN → ACK',
        ],
        correctIndex: 1,
        explanation:
          'The client initiates with SYN, the server responds with SYN-ACK, and the client completes connection setup with ACK.',
      },
      {
        prompt:
          'In relational database design, a table is in Boyce-Codd Normal Form (BCNF) when every non-trivial functional dependency X → Y has what property?',
        options: [
          'Y is a prime attribute',
          'X is a superkey of the relation',
          'X contains no composite keys',
          'Y has no null values',
        ],
        correctIndex: 1,
        explanation:
          'BCNF requires that for every non-trivial functional dependency X → Y, the determinant X must be a superkey.',
      },
    ],
  },

  // 2. AI & DS (6 MCQs)
  {
    id: 'qz_cur_aids',
    title: 'AI & Data Science: Machine Learning & Deep Learning',
    description:
      'Evaluate neural network activations, backpropagation, bias-variance tradeoff, regularization, and classification metrics.',
    courseId: 'crs_aids_401',
    courseName: 'Machine Learning & Neural Networks',
    degreeCategory: 'B.Tech / B.E',
    branch: 'AI & DS',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'AI & DS Faculty Panel',
    questions: [
      {
        prompt: 'What is the mathematical formula for the ReLU activation function?',
        options: ['1 / (1 + e⁻ˣ)', 'max(0, x)', 'tanh(x)', 'x / (1 + |x|)'],
        correctIndex: 1,
        explanation:
          'Rectified Linear Unit (ReLU) outputs x when x > 0 and 0 otherwise, helping mitigate vanishing gradients in deep networks.',
      },
      {
        prompt:
          'In supervised learning, high training accuracy paired with significantly lower validation accuracy indicates:',
        options: ['Underfitting (High Bias)', 'Overfitting (High Variance)', 'Data Leakage', 'Zero Gradient'],
        correctIndex: 1,
        explanation:
          'When a model memorizes training noise rather than generalizing to unseen validation data, it exhibits overfitting (high variance).',
      },
      {
        prompt: 'Which calculus rule powers the backpropagation algorithm across neural network layers?',
        options: ['L’Hôpital’s Rule', 'Chain Rule', 'Integration by Parts', 'Rolle’s Theorem'],
        correctIndex: 1,
        explanation:
          'Backpropagation recursively applies the multivariable Chain Rule to compute loss gradients with respect to every weight.',
      },
      {
        prompt: 'Which classification metric is defined as the harmonic mean of Precision and Recall?',
        options: ['ROC-AUC', 'F1-Score', 'Specificity', 'Log-Loss'],
        correctIndex: 1,
        explanation:
          'F1 = 2 · (Precision · Recall) / (Precision + Recall), balancing false positives and false negatives on imbalanced datasets.',
      },
      {
        prompt: 'Which regularization penalty encourages sparse feature weights by driving irrelevant weights exactly to zero?',
        options: ['L1 Regularization (Lasso)', 'L2 Regularization (Ridge)', 'Batch Normalization', 'Data Augmentation'],
        correctIndex: 0,
        explanation:
          'L1 penalty (λ Σ|wᵢ|) has diamond-shaped constraint corners on coordinate axes, naturally producing sparse models.',
      },
      {
        prompt: 'What does Principal Component Analysis (PCA) maximize when projecting high-dimensional data?',
        options: [
          'Class label entropy',
          'Variance along orthogonal principal axes',
          'Number of decision tree splits',
          'K-means cluster count',
        ],
        correctIndex: 1,
        explanation:
          'PCA finds orthogonal eigenvectors of the covariance matrix that capture the maximum variance in the data.',
      },
    ],
  },

  // 3. ECE (6 MCQs)
  {
    id: 'qz_cur_ece',
    title: 'ECE Fundamentals: Digital Logic & Signal Processing',
    description:
      'Practice Boolean algebra, universal logic gates, Nyquist sampling, Fourier analysis, flip-flops, and communication signals.',
    courseId: 'crs_ece_201',
    courseName: 'Digital Logic & Signal Processing',
    degreeCategory: 'B.Tech / B.E',
    branch: 'ECE',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'ECE Faculty Panel',
    questions: [
      {
        prompt: 'According to De Morgan’s Theorem, the Boolean expression NOT(A AND B) is equivalent to:',
        options: ['(NOT A) AND (NOT B)', '(NOT A) OR (NOT B)', 'A XOR B', 'A OR B'],
        correctIndex: 1,
        explanation:
          'De Morgan’s law states (A · B)’ = A’ + B’, converting a negated AND into an OR of negated inputs.',
      },
      {
        prompt:
          'According to the Nyquist-Shannon sampling theorem, to reconstruct a band-limited signal with maximum frequency f_max without aliasing, the sampling rate f_s must satisfy:',
        options: ['f_s ≥ f_max / 2', 'f_s ≥ f_max', 'f_s > 2 · f_max', 'f_s = f_max²'],
        correctIndex: 2,
        explanation:
          'Sampling strictly faster than twice the highest signal frequency (the Nyquist rate 2·f_max) avoids spectral aliasing.',
      },
      {
        prompt: 'Which pair of logic gates are each classified as "universal gates" capable of implementing any Boolean function?',
        options: ['AND and OR', 'XOR and XNOR', 'NAND and NOR', 'NOT and Buffer'],
        correctIndex: 2,
        explanation:
          'Any Boolean circuit (NOT, AND, OR, XOR) can be constructed solely from NAND gates or solely from NOR gates.',
      },
      {
        prompt: 'What domain transformation does the Fourier Transform perform on a time-domain signal x(t)?',
        options: [
          'Maps time domain to frequency domain',
          'Converts digital bits to voltage',
          'Amplifies DC offset linearly',
          'Encrypts carrier phase',
        ],
        correctIndex: 0,
        explanation:
          'The Fourier Transform decomposes a time-domain waveform into its constituent complex sinusoidal frequencies.',
      },
      {
        prompt: 'In a D Flip-Flop triggered on the rising clock edge, what does the next state Q(t+1) equal?',
        options: ['The complement of D', 'The current input D', 'Q(t) XOR D', 'Always 1'],
        correctIndex: 1,
        explanation:
          'A D (Data/Delay) flip-flop captures and holds the value of input D at each active clock edge: Q(t+1) = D.',
      },
      {
        prompt: 'What is the primary advantage of Frequency Modulation (FM) over Amplitude Modulation (AM) in radio communication?',
        options: [
          'Narrower channel bandwidth',
          'Superior immunity to additive amplitude noise',
          'Zero carrier power required',
          'Simpler envelope detection',
        ],
        correctIndex: 1,
        explanation:
          'Because information in FM is encoded in frequency variations rather than amplitude, amplitude noise can be clipped by limiters.',
      },
    ],
  },

  // 4. EEE (6 MCQs)
  {
    id: 'qz_cur_eee',
    title: 'EEE Circuits, Power Systems & Electrical Machines',
    description:
      'Solve core circuit laws, Thevenin equivalents, transformers, AC power factor, and series RLC resonance.',
    courseId: 'crs_eee_204',
    courseName: 'Circuits & Electrical Engineering',
    degreeCategory: 'B.Tech / B.E',
    branch: 'EEE',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'EEE Faculty Panel',
    questions: [
      {
        prompt: 'Kirchhoff’s Current Law (KCL) at any electrical circuit node is a direct consequence of conservation of:',
        options: ['Magnetic flux', 'Electric charge', 'Mechanical momentum', 'Thermal energy'],
        correctIndex: 1,
        explanation:
          'Charge cannot accumulate at an ideal node, so the algebraic sum of currents entering a node equals the sum leaving it.',
      },
      {
        prompt: 'Two 10 Ω resistors are connected in parallel. What is their equivalent resistance?',
        options: ['20 Ω', '10 Ω', '5 Ω', '2.5 Ω'],
        correctIndex: 2,
        explanation:
          'For two equal resistors R in parallel, R_eq = R / 2 = 10 / 2 = 5 Ω.',
      },
      {
        prompt: 'In an ideal transformer with primary turns N₁ = 200, secondary turns N₂ = 50, and primary voltage V₁ = 240 V, what is V₂?',
        options: ['960 V', '120 V', '60 V', '48 V'],
        correctIndex: 2,
        explanation:
          'Ideal transformer voltage scales with turns ratio: V₂ = V₁ · (N₂ / N₁) = 240 · (50 / 200) = 60 V.',
      },
      {
        prompt: 'In an AC circuit, Power Factor is defined as the ratio of:',
        options: [
          'Reactive power to Apparent power',
          'Real (Active) power to Apparent power',
          'Apparent power to Real power',
          'Peak voltage to RMS current',
        ],
        correctIndex: 1,
        explanation:
          'Power Factor = P / S = cos(φ), measuring the fraction of apparent power (VA) converted into real work (W).',
      },
      {
        prompt: 'At resonance in a series RLC circuit, what is the total circuit impedance Z equal to?',
        options: ['Zero', 'R (pure resistance)', 'X_L + X_C', 'Infinity'],
        correctIndex: 1,
        explanation:
          'At resonant frequency f₀ = 1/(2π√(LC)), inductive reactance X_L cancels capacitive reactance X_C, leaving Z = R.',
      },
      {
        prompt: 'To compute the Thevenin equivalent resistance R_th of a linear network containing only independent sources, you must:',
        options: [
          'Open-circuit voltage sources and short-circuit current sources',
          'Short-circuit voltage sources and open-circuit current sources',
          'Double all resistor values',
          'Ground all inductors only',
        ],
        correctIndex: 1,
        explanation:
          'Independent sources are turned off by setting V = 0 (short circuit) and I = 0 (open circuit) before measuring equivalent resistance.',
      },
    ],
  },

  // 5. MECH (6 MCQs)
  {
    id: 'qz_cur_mech',
    title: 'Mechanical Engineering: Thermodynamics & Fluid Mechanics',
    description:
      'Review thermodynamic laws, Carnot cycles, fluid flow regimes, Bernoulli’s principle, heat transfer, and material elasticity.',
    courseId: 'crs_mech_205',
    courseName: 'Thermodynamics & Fluid Mechanics',
    degreeCategory: 'B.Tech / B.E',
    branch: 'MECH',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'Mechanical Faculty Panel',
    questions: [
      {
        prompt: 'For a closed thermodynamic system, the First Law of Thermodynamics states ΔU = Q − W. Here, ΔU represents:',
        options: ['Entropy generation', 'Change in internal energy', 'Enthalpy flux', 'Specific heat ratio'],
        correctIndex: 1,
        explanation:
          'The First Law expresses energy conservation: heat added (Q) minus work done by the system (W) equals the change in internal energy (ΔU).',
      },
      {
        prompt: 'What is the maximum theoretical (Carnot) efficiency of a heat engine operating between T_H = 600 K and T_C = 300 K?',
        options: ['25%', '50%', '66.7%', '100%'],
        correctIndex: 1,
        explanation:
          'Carnot efficiency η = 1 − (T_C / T_H) = 1 − (300 / 600) = 0.50, or 50%.',
      },
      {
        prompt: 'In pipe flow, what dimensionless number predicts whether fluid flow is laminar or turbulent?',
        options: ['Mach Number', 'Reynolds Number', 'Prandtl Number', 'Froude Number'],
        correctIndex: 1,
        explanation:
          'Reynolds number (Re = ρVD/μ) compares inertial forces to viscous forces; Re < 2300 indicates laminar pipe flow.',
      },
      {
        prompt: 'Along a horizontal streamline of an incompressible, inviscid, steady fluid flow, when fluid velocity increases, static pressure:',
        options: ['Increases', 'Decreases', 'Remains constant', 'Becomes zero'],
        correctIndex: 1,
        explanation:
          'By Bernoulli’s equation (P + ½ρv² + ρgh = constant), an increase in kinetic energy term ½ρv² corresponds to a drop in static pressure P.',
      },
      {
        prompt: 'Within the linear elastic region of a ductile metal, Hooke’s Law defines Young’s Modulus (E) as:',
        options: ['Strain / Stress', 'Stress / Strain', 'Force × Area', 'Shear Stress × Length'],
        correctIndex: 1,
        explanation:
          'Young’s Modulus E = σ / ε is the slope of the linear elastic segment of the stress-strain curve.',
      },
      {
        prompt: 'Fourier’s Law governs which fundamental mode of heat transfer?',
        options: ['Thermal radiation', 'Thermal conduction', 'Forced convection', 'Evaporative cooling'],
        correctIndex: 1,
        explanation:
          'Fourier’s Law (q = −k·A·dT/dx) quantifies conductive heat transfer through a solid or stationary medium.',
      },
    ],
  },

  // 6. CIVIL (6 MCQs)
  {
    id: 'qz_cur_civil',
    title: 'Civil Engineering: Structural Analysis & Concrete Tech',
    description:
      'Master shear force and bending moment diagrams, concrete mix design, soil permeability, and beam mechanics.',
    courseId: 'crs_civil_206',
    courseName: 'Structural Mechanics & Analysis',
    degreeCategory: 'B.Tech / B.E',
    branch: 'CIVIL',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'Civil Engineering Panel',
    questions: [
      {
        prompt:
          'For a simply supported beam of span L carrying a central point load P, what is the maximum bending moment?',
        options: ['PL / 2', 'PL / 4', 'PL / 8', 'PL² / 8'],
        correctIndex: 1,
        explanation:
          'Each support reacts with P/2, producing maximum bending moment at midspan: M_max = (P/2) × (L/2) = PL / 4.',
      },
      {
        prompt: 'At a cross-section along a beam where the shear force V changes sign (equals zero), the bending moment M reaches:',
        options: ['Zero', 'A local maximum or minimum', 'Infinity', 'An inflection point'],
        correctIndex: 1,
        explanation:
          'Since dM/dx = V, points where shear force V = 0 correspond to stationary extrema (maximum/minimum) of bending moment.',
      },
      {
        prompt: 'In concrete mix design, what does the Slump Cone Test primarily measure?',
        options: ['Compressive strength at 28 days', 'Workability / consistency of fresh concrete', 'Reinforcement steel yield', 'Soil bearing capacity'],
        correctIndex: 1,
        explanation:
          'The slump test checks the flowability and workability of freshly mixed concrete on site before placement.',
      },
      {
        prompt: 'According to Abrams’ Law for fully compacted concrete, increasing the water-cement ratio generally causes compressive strength to:',
        options: ['Increase linearly', 'Decrease', 'Remain unchanged', 'Double immediately'],
        correctIndex: 1,
        explanation:
          'Higher water-cement ratios create excess capillary pores after hydration, lowering concrete compressive strength.',
      },
      {
        prompt: 'Which fundamental law describes laminar water seepage velocity through saturated soil?',
        options: ['Darcy’s Law', 'Snell’s Law', 'Boyle’s Law', 'Faraday’s Law'],
        correctIndex: 0,
        explanation:
          'Darcy’s Law (v = k · i) relates discharge velocity to hydraulic conductivity k and hydraulic gradient i.',
      },
      {
        prompt: 'Where does the maximum bending moment occur in a cantilever beam loaded at its free end?',
        options: ['At the free end', 'At midspan', 'At the fixed support', 'Uniformly everywhere'],
        correctIndex: 2,
        explanation:
          'Lever arm x is greatest at the fixed support (x = L), so M_max = P·L occurs right at the fixed end.',
      },
    ],
  },

  // 7. B.Sc Mathematics & Physics (6 MCQs)
  {
    id: 'qz_cur_bsc',
    title: 'B.Sc Honors: Linear Algebra, Calculus & Physics',
    description:
      'Practice eigenvalues, rank-nullity, Fundamental Theorem of Calculus, Taylor series, mechanics, and electrostatics.',
    courseId: 'crs_bsc_101',
    courseName: 'Linear Algebra & Calculus',
    degreeCategory: 'B.Sc',
    branch: 'Mathematics & Physics',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'Mathematics & Physics Dept.',
    questions: [
      {
        prompt: 'What equation defines the eigenvalues λ of a square matrix A?',
        options: ['det(A + λI) = 1', 'det(A − λI) = 0', 'trace(A − λI) = 0', 'A · λ = I'],
        correctIndex: 1,
        explanation:
          'Non-zero eigenvectors satisfy (A − λI)v = 0, which holds if and only if the characteristic determinant det(A − λI) = 0.',
      },
      {
        prompt: 'If a 3×5 matrix A has rank 3, what is the dimension of its null space (nullity) by the Rank-Nullity Theorem?',
        options: ['0', '2', '3', '5'],
        correctIndex: 1,
        explanation:
          'Rank + Nullity = number of columns (n = 5). With rank 3, nullity = 5 − 3 = 2.',
      },
      {
        prompt: 'What is the derivative of F(x) = ∫₀ˣ cos(t²) dt with respect to x?',
        options: ['sin(x²)', 'cos(x²)', '2x · cos(x²)', '−sin(x²)'],
        correctIndex: 1,
        explanation:
          'By the First Fundamental Theorem of Calculus, d/dx ∫ₐˣ f(t) dt = f(x), yielding cos(x²).',
      },
      {
        prompt: 'Which infinite series converges to eˣ for all real numbers x?',
        options: ['Σ xⁿ / n!', 'Σ (−1)ⁿ · xⁿ', 'Σ xⁿ / n', 'Σ n! · xⁿ'],
        correctIndex: 0,
        explanation:
          'The Maclaurin series of eˣ is 1 + x + x²/2! + x³/3! + ... = Σ_{n=0}^∞ xⁿ / n!.',
      },
      {
        prompt: 'Gauss’s Law in electrostatics states that total electric flux through a closed surface is proportional to:',
        options: [
          'Surface area only',
          'Total net electric charge enclosed inside the surface',
          'External magnetic field strength',
          'Distance squared from the origin',
        ],
        correctIndex: 1,
        explanation:
          '∮ E · dA = Q_enclosed / ε₀; only charges inside the Gaussian surface contribute to net outward flux.',
      },
      {
        prompt: 'In an isolated mechanical system with zero net external force, which physical quantity is strictly conserved?',
        options: ['Total linear momentum', 'Velocity of each individual particle', 'Acceleration', 'Potential energy alone'],
        correctIndex: 0,
        explanation:
          'Since F_net = dp/dt = 0, the total linear momentum vector p of the isolated system remains constant.',
      },
    ],
  },

  // 8. B.Com / BBA Commerce & Management (6 MCQs)
  {
    id: 'qz_cur_bba',
    title: 'B.Com / BBA: Accounting, Finance & Business Metrics',
    description:
      'Test balance sheet equations, liquidity ratios, capital budgeting (NPV), cash flow adjustments, and break-even analysis.',
    courseId: 'crs_bba_102',
    courseName: 'Financial Accounting & Investing',
    degreeCategory: 'B.Com / BBA',
    branch: 'Commerce & Management',
    difficulty: 'beginner',
    tokenReward: 30,
    authorName: 'Commerce & Finance Faculty',
    questions: [
      {
        prompt: 'Which equation represents the fundamental Balance Sheet accounting identity?',
        options: [
          'Assets = Revenue − Expenses',
          'Assets = Liabilities + Shareholders’ Equity',
          'Liabilities = Assets + Equity',
          'Equity = Cash + Inventory',
        ],
        correctIndex: 1,
        explanation:
          'Every resource controlled by a business (Assets) is financed either by creditors (Liabilities) or owners (Equity).',
      },
      {
        prompt: 'Under double-entry bookkeeping, increasing an Asset account (such as Cash) is recorded as a:',
        options: ['Debit', 'Credit', 'Liability accrual', 'Retained earning'],
        correctIndex: 0,
        explanation:
          'Assets and Expenses carry a normal debit balance; debits increase them and credits decrease them.',
      },
      {
        prompt: 'How is a company’s Current Ratio calculated to assess short-term liquidity?',
        options: [
          'Net Income / Total Assets',
          'Current Assets / Current Liabilities',
          'Total Debt / Shareholders’ Equity',
          'Gross Profit / Revenue',
        ],
        correctIndex: 1,
        explanation:
          'Current Ratio = Current Assets ÷ Current Liabilities, measuring ability to cover obligations due within one year.',
      },
      {
        prompt: 'In capital budgeting, an independent investment project should generally be accepted when its Net Present Value (NPV) is:',
        options: ['Less than zero', 'Greater than zero', 'Equal to the discount rate', 'Lower than payback period'],
        correctIndex: 1,
        explanation:
          'NPV > 0 means discounted future cash inflows exceed the initial investment cost, creating shareholder value.',
      },
      {
        prompt: 'Why is Depreciation added back to Net Income in the Operating Cash Flow section (indirect method)?',
        options: [
          'It is a non-cash expense that reduced net income without cash outflow',
          'It represents cash received from customers',
          'It is an investing cash inflow',
          'It increases bank loan principal',
        ],
        correctIndex: 0,
        explanation:
          'Depreciation allocates historical asset cost over time and does not consume cash in the current period.',
      },
      {
        prompt: 'What is the formula for Break-Even Point in units?',
        options: [
          'Fixed Costs / Selling Price per Unit',
          'Fixed Costs / (Selling Price per Unit − Variable Cost per Unit)',
          'Total Revenue / Fixed Costs',
          'Variable Costs / Contribution Margin',
        ],
        correctIndex: 1,
        explanation:
          'Dividing total fixed costs by the unit contribution margin (Price − Variable Cost) yields the exact unit volume for zero profit/loss.',
      },
    ],
  },

  // 9. MBBS / B.Pharm Medical & Life Sciences (6 MCQs)
  {
    id: 'qz_cur_med',
    title: 'MBBS / B.Pharm: Cell Biology, Anatomy & Pharmacology',
    description:
      'Assess cellular respiration, cardiac electrophysiology, renal anatomy, hemoglobin transport, and drug metabolism.',
    courseId: 'crs_med_103',
    courseName: 'Cell Biology & Human Anatomy',
    degreeCategory: 'MBBS / B.Pharm',
    branch: 'Medical & Life Sciences',
    difficulty: 'intermediate',
    tokenReward: 30,
    authorName: 'Medical & Life Sciences Panel',
    questions: [
      {
        prompt: 'Which eukaryotic organelle generates the majority of cellular ATP through oxidative phosphorylation?',
        options: ['Golgi apparatus', 'Mitochondrion', 'Lysosome', 'Smooth endoplasmic reticulum'],
        correctIndex: 1,
        explanation:
          'The inner mitochondrial membrane hosts the electron transport chain and ATP synthase for aerobic ATP production.',
      },
      {
        prompt: 'Which structure acts as the primary physiological pacemaker of the human heart?',
        options: ['Atrioventricular (AV) Node', 'Sinoatrial (SA) Node', 'Purkinje Fibers', 'Bundle of His'],
        correctIndex: 1,
        explanation:
          'Located in the right atrium, the SA Node has the highest intrinsic firing rate (60–100 bpm), setting normal sinus rhythm.',
      },
      {
        prompt: 'What is the basic structural and functional filtration unit of the human kidney?',
        options: ['Alveolus', 'Nephron', 'Hepatocyte', 'Sarcomere'],
        correctIndex: 1,
        explanation:
          'Each kidney contains roughly one million nephrons responsible for glomerular filtration, reabsorption, and urine formation.',
      },
      {
        prompt: 'According to the Bohr Effect, increased blood CO₂ and decreased pH in active muscles cause hemoglobin’s affinity for oxygen to:',
        options: ['Increase sharply', 'Decrease, promoting oxygen release to tissues', 'Stay fixed at 100%', 'Prevent CO₂ exhalation'],
        correctIndex: 1,
        explanation:
          'Acidic, CO₂-rich active tissue shifts the oxygen-hemoglobin dissociation curve right, unloading more O₂ where needed most.',
      },
      {
        prompt: 'For each ATP hydrolyzed, the plasma membrane Na⁺/K⁺-ATPase pump actively transports:',
        options: [
          '3 Na⁺ out of the cell and 2 K⁺ into the cell',
          '2 Na⁺ into the cell and 3 K⁺ out of the cell',
          'Equal numbers of Na⁺ and Cl⁻ outward',
          'Calcium ions into the nucleus',
        ],
        correctIndex: 0,
        explanation:
          'Exporting 3 Na⁺ while importing 2 K⁺ maintains the negative resting membrane potential and ionic gradients.',
      },
      {
        prompt: 'In pharmacology, "first-pass metabolism" primarily reduces the bioavailability of orally administered drugs in which organ?',
        options: ['Spleen', 'Liver', 'Pancreas', 'Thyroid gland'],
        correctIndex: 1,
        explanation:
          'Orally absorbed drugs travel via the hepatic portal vein to the liver, where enzymes metabolize a fraction before systemic circulation.',
      },
    ],
  },

  // 10. M.Tech / PG Advanced Computing (6 MCQs)
  {
    id: 'qz_cur_pg',
    title: 'M.Tech / PG: Distributed Systems, Theory & Transformers',
    description:
      'Challenge graduate-level mastery of CAP theorem, consensus protocols, Transformer attention, NP-completeness, and parallel speedup.',
    courseId: 'crs_pg_501',
    courseName: 'Graduate Algorithms & Deep Learning',
    degreeCategory: 'M.Tech / PG',
    branch: 'Advanced Computing',
    difficulty: 'advanced',
    tokenReward: 30,
    authorName: 'Postgraduate Systems Panel',
    questions: [
      {
        prompt: 'Under Eric Brewer’s CAP Theorem, during a network partition (P) a distributed data store must choose between:',
        options: [
          'Compression and Encryption',
          'Consistency (C) and Availability (A)',
          'Latency and Throughput',
          'Caching and Replication',
        ],
        correctIndex: 1,
        explanation:
          'When a network partition splits nodes, the system must either reject requests to preserve linearizable consistency (CP) or serve potentially stale responses (AP).',
      },
      {
        prompt: 'In Scaled Dot-Product Self-Attention used by Transformers, dot products QKᵀ are divided by √d_k primarily to:',
        options: [
          'Reduce vocabulary size',
          'Prevent large dot products from pushing softmax into vanishing-gradient regions',
          'Eliminate positional encodings',
          'Convert matrices to sparse integers',
        ],
        correctIndex: 1,
        explanation:
          'Scaling by 1/√d_k keeps dot-product variance near 1, preventing softmax saturation and stabilizing gradient flow.',
      },
      {
        prompt: 'To tolerate up to f crash failures in Raft or Paxos consensus, what is the minimum number of cluster nodes required?',
        options: ['f + 1', '2f', '2f + 1', '3f + 1'],
        correctIndex: 2,
        explanation:
          'Crash-fault-tolerant quorum consensus requires 2f + 1 nodes so any two majorities (f + 1) overlap in at least one healthy node.',
      },
      {
        prompt:
          'By Amdahl’s Law, if 20% of a program is strictly sequential (cannot be parallelized), what is the maximum theoretical speedup even with infinite processors?',
        options: ['2×', '5×', '20×', 'Infinite'],
        correctIndex: 1,
        explanation:
          'Max speedup = 1 / s = 1 / 0.20 = 5×; the sequential fraction strictly bounds parallel acceleration.',
      },
      {
        prompt: 'To prove a new decision problem B is NP-Complete (given B ∈ NP), you must construct a polynomial-time reduction:',
        options: [
          'From B to a problem in P',
          'From a known NP-Complete problem A to B (A ≤_p B)',
          'From B to a known NP-Complete problem A (B ≤_p A)',
          'In exponential time from SAT to B',
        ],
        correctIndex: 1,
        explanation:
          'Reducing a known NP-Complete problem A to B in polynomial time shows B is at least as hard as every problem in NP (NP-Hard).',
      },
      {
        prompt: 'Which database transaction isolation level guarantees that concurrent transactions behave identically to some sequential execution order?',
        options: ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable'],
        correctIndex: 3,
        explanation:
          'Serializable isolation prevents dirty reads, non-repeatable reads, phantom reads, and write skew anomalies.',
      },
    ],
  },
];

export const TOTAL_BRANCH_MCQS = CURATED_BRANCH_QUIZZES.reduce(
  (sum, q) => sum + q.questions.length,
  0,
);

export function curatedToQuiz(item: CuratedBranchQuizDef): Quiz {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    courseId: item.courseId,
    courseName: item.courseName,
    degreeCategory: item.degreeCategory,
    branch: item.branch,
    difficulty: item.difficulty,
    tokenReward: item.tokenReward,
    questions: item.questions,
    authorId: 'studysnap_faculty',
    authorName: item.authorName,
  };
}
