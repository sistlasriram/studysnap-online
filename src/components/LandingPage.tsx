import { ArrowRight, BookOpen, CheckCircle2, ExternalLink, ShieldCheck, UserPlus, Users, Video } from 'lucide-react';
import { ASSETS } from '../types/studysnap';
import { FIREBASE_AUTH_SETTINGS_URL } from '../lib/firebase';
import { SafeImage } from './SafeImage';
import { StudySnapLogo } from './StudySnapLogo';
import { ThemeToggle } from './ThemeToggle';
import type { AuthModalMode } from './AuthModal';

interface LandingPageProps {
  onOpenAuth: (mode: AuthModalMode) => void;
  onGoogleSignIn: () => void;
  signingIn: boolean;
  authError: string | null;
  unauthorizedDomain?: boolean;
}

const FEATURES = [
  {
    index: '01.',
    title: 'Shared Course Library',
    description:
      'Browse and publish structured lecture notes, past question banks, and lab guides organized by college, degree branch, and course code.',
  },
  {
    index: '02.',
    title: 'Branch-Wise Lecture Videos',
    description:
      'Stream real university lectures across 10 degree branches and upload new recordings through an explicit faculty moderation pipeline.',
  },
  {
    index: '03.',
    title: '60 Branch MCQs & StudyTokens',
    description:
      'Test mastery with branch-wise quizzes, daily check-ins, and verified campus ID scans—minting StudyTokens directly into your ledger.',
  },
  {
    index: '04.',
    title: 'Purpose-Built Study Groups',
    description:
      'Create live collaborative study rooms with custom study purpose categories, enforced person limits, and real-time file sharing.',
  },
  {
    index: '05.',
    title: 'Campus Connect & Direct Chats',
    description:
      'Discover verified classmates and faculty across courses, inspect academic profiles, manage connections, and message 1-on-1 in real time.',
  },
  {
    index: '06.',
    title: 'Faculty & Admin Governance',
    description:
      'Dedicated role portals for professor verification, lecture approval queues, college and course catalogs, and campus announcements.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create your campus account',
    description: 'Register with your campus profile, email, and password—or sign in directly with Google.',
  },
  {
    step: '02',
    title: 'Check in & verify ID',
    description: 'Build your daily study streak and scan your campus ID roll number for StudyTokens.',
  },
  {
    step: '03',
    title: 'Watch lectures & ace MCQs',
    description: 'Learn from branch-wise university lectures and earn tokens on 60 graded MCQs.',
  },
  {
    step: '04',
    title: 'Collaborate in real time',
    description: 'Join capped study groups, share study files, and chat directly with peers and faculty.',
  },
];

export function LandingPage({
  onOpenAuth,
  onGoogleSignIn,
  signingIn,
  authError,
  unauthorizedDomain = false,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#08101C] text-[#0B192C] dark:text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B192C]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0" aria-label="StudySnap Home">
            <StudySnapLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#features"
              className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#collaboration"
              className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              Study Groups
            </a>
            <a
              href="#portals"
              className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
            >
              Portals
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              disabled={signingIn}
              className="px-3.5 py-2 text-sm font-semibold text-[#0B192C] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign Up
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section on StudySnap Architectural Dot-Grid Paper */}
        <section className="snap-canvas-grid border-b border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-4">
                  StudySnap Academic Commons · Students, Faculty & Administration
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-[#0B192C] dark:text-white leading-[1.08] mb-6 max-w-xl"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                >
                  Capture campus knowledge, earn StudyTokens, master every course.
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                  StudySnap unites branch-wise university lectures, course notes, 60 graded MCQs,
                  purpose-built study groups, and real-time campus messaging inside one focused
                  academic workspace.
                </p>

                {authError && (
                  <div className="mb-6 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-800 dark:text-red-200 max-w-xl space-y-2.5">
                    <p>{authError}</p>
                    {unauthorizedDomain && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenAuth('signin')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                        >
                          Sign In with Email Now
                        </button>
                        <a
                          href={FIREBASE_AUTH_SETTINGS_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-900 dark:text-red-100 bg-white/80 dark:bg-slate-900/70 border border-red-300 dark:border-red-800 rounded-lg hover:underline"
                        >
                          Authorize Domain in Firebase
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B192C] dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Sign In with Email
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {signingIn ? 'Connecting...' : 'Or continue with Google'}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="snap-viewfinder h-full min-h-[320px] lg:min-h-[430px]">
                  <div className="h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1B2D] shadow-sm">
                    <SafeImage
                      src={ASSETS.heroLibrary}
                      alt="Sunlit university library study desk with open notebooks and laptop"
                      fallbackTitle="StudySnap Campus Workspace"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Oxford-Ink 4-column high-contrast proof strip below hero split */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 snap-ink-surface rounded-xl border border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 overflow-hidden">
              <div className="p-6">
                <div className="font-mono tabular-nums text-2xl font-semibold text-amber-400">
                  +5 Tokens
                </div>
                <p className="text-sm text-slate-300 mt-1">Daily check-in & streak reward</p>
              </div>
              <div className="p-6">
                <div className="font-mono tabular-nums text-2xl font-semibold text-teal-300">
                  60 MCQs
                </div>
                <p className="text-sm text-slate-300 mt-1">10 degree branches · instant grading</p>
              </div>
              <div className="p-6">
                <div className="font-mono tabular-nums text-2xl font-semibold text-white">
                  3 Portals
                </div>
                <p className="text-sm text-slate-300 mt-1">Student, Professor & Admin roles</p>
              </div>
              <div className="p-6">
                <div className="font-mono tabular-nums text-2xl font-semibold text-teal-300">
                  Real-Time
                </div>
                <p className="text-sm text-slate-300 mt-1">Firestore sync, groups & direct chat</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="bg-white dark:bg-[#0F1B2D] py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-14">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                Core Capabilities
              </p>
              <h2
                className="font-display text-3xl font-bold text-[#0B192C] dark:text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Every academic workflow in one structured system
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {FEATURES.map((feat) => (
                <div
                  key={feat.index}
                  className="pt-5 border-t border-slate-200 dark:border-slate-800"
                >
                  <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mb-2">
                    {feat.index}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-2">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Collaboration Spotlight */}
        <section
          id="collaboration"
          className="py-20 bg-[#F4F7FA] dark:bg-[#08101C] snap-canvas-grid border-t border-slate-200/80 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-6">
                <div className="snap-viewfinder">
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1B2D] aspect-[4/3]">
                    <SafeImage
                      src={ASSETS.studyGroupCollab}
                      alt="University students collaborating around a study table"
                      fallbackTitle="Collaborative Study Groups"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
              <div className="lg:col-span-6">
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                  Collaborative Revision
                </p>
                <h2
                  className="font-display text-3xl font-bold text-[#0B192C] dark:text-white tracking-tight mb-4"
                  style={{ textWrap: 'balance' }}
                >
                  Built for real campus study groups and faculty review
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                  Instead of scattered chat threads and broken file links, StudySnap ties every
                  study group, lecture video, note sheet, and quiz directly to your college,
                  degree branch, and course catalog.
                </p>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>
                      Explicit video moderation statuses (Pending, Approved, Rejected) with
                      reviewer notes for verified faculty.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>
                      Verified campus ID roll-number lock preventing duplicate token claims across
                      accounts.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>
                      Purpose-categorized study groups with real seat limits and private 1-on-1
                      direct chats with file sharing.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="workflow"
          className="py-20 bg-white dark:bg-[#0F1B2D] border-t border-slate-200/80 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                How It Works
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B192C] dark:text-white tracking-tight">
                From first sign-in to exam readiness
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FA]/70 dark:bg-[#08101C]/70"
                >
                  <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mb-3">
                    Step {item.step}
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Portals Overview */}
        <section
          id="portals"
          className="py-20 bg-[#F4F7FA] dark:bg-[#08101C] border-t border-slate-200/80 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                Dedicated Role Workspaces
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B192C] dark:text-white tracking-tight">
                Three portals, one synchronized database
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 bg-white dark:bg-[#0F1B2D] rounded-xl border border-slate-200 dark:border-slate-800">
                <BookOpen className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-2">
                  Student Workspace
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Daily check-ins, ID verification rewards, shared study notes, branch-wise
                  lecture streams, 60 graded MCQs, study groups, and direct messaging.
                </p>
              </div>
              <div className="p-6 bg-white dark:bg-[#0F1B2D] rounded-xl border border-slate-200 dark:border-slate-800">
                <Video className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-2">
                  Professor Portal
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Apply for faculty status directly from your profile, publish course lectures,
                  author graded course quizzes, and track approval status.
                </p>
              </div>
              <div className="p-6 bg-white dark:bg-[#0F1B2D] rounded-xl border border-slate-200 dark:border-slate-800">
                <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-2">
                  Administration Console
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Manage colleges and courses, review pending faculty requests, approve or reject
                  submitted lecture videos, and broadcast announcements.
                </p>
              </div>
            </div>

            <div className="mt-12 p-8 snap-ink-surface rounded-xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div>
                <h3 className="font-display text-xl font-semibold text-white mb-1">
                  Ready to enter StudySnap?
                </h3>
                <p className="text-sm text-slate-300">
                  Create your campus account or sign in to start with{' '}
                  <span className="font-mono font-semibold text-amber-400">10 welcome StudyTokens</span>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-100 bg-white/10 hover:bg-white/15 border border-slate-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  {signingIn ? 'Connecting...' : 'Create Account'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B192C] py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <StudySnapLogo size="sm" />
          <span>© {new Date().getFullYear()} StudySnap Campus Learning Platform.</span>
        </div>
      </footer>
    </div>
  );
}
