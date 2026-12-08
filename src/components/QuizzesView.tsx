import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Database,
  GraduationCap,
  HelpCircle,
  Play,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { CURATED_BRANCH_QUIZZES, curatedToQuiz } from '../lib/branchQuizzes';
import { DEGREE_BRANCHES, DEGREE_CATEGORIES } from '../lib/degreeCatalog';
import { importBranchQuizzesToFirestore, submitQuizAttempt } from '../lib/studyService';
import {
  formatDateTime,
  type Course,
  type PublicProfile,
  type Quiz,
  type QuizAttempt,
} from '../types/studysnap';

interface QuizzesViewProps {
  profile: PublicProfile;
  courses: Course[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

interface QuizResultSummary {
  score: number;
  incorrect: number;
  total: number;
  percentage: number;
  tokensEarned: number;
  earnedForScore: number;
  tokensPerCorrect: number;
  elapsedSeconds: number;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getPerformanceLabel(percentage: number): { label: string; toneClass: string } {
  if (percentage >= 85) return { label: 'Distinction', toneClass: 'text-emerald-700 dark:text-emerald-400' };
  if (percentage >= 60) return { label: 'Passed', toneClass: 'text-teal-700 dark:text-teal-400' };
  if (percentage > 0) return { label: 'Needs Review', toneClass: 'text-amber-700 dark:text-amber-400' };
  return { label: 'No Correct Answers', toneClass: 'text-red-700 dark:text-red-400' };
}

export function QuizzesView({
  profile,
  courses,
  quizzes,
  attempts,
  onRefresh,
  onToast,
}: QuizzesViewProps) {
  const [selectedDegree, setSelectedDegree] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [syncingQuizzes, setSyncingQuizzes] = useState(false);

  // Active quiz session state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submittedResult, setSubmittedResult] = useState<QuizResultSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = profile.role === 'admin';

  // Map courses by ID so older Firestore quizzes inherit their course's degreeCategory & branch
  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) {
      map.set(c.id, c);
    }
    return map;
  }, [courses]);

  // Merge live Firestore quizzes with the 10 curated branch quizzes (60 MCQs)
  const mergedQuizzes = useMemo(() => {
    const list: Quiz[] = [];
    const seenIds = new Set<string>();

    for (const qz of quizzes) {
      const course = courseMap.get(qz.courseId);
      const normalized: Quiz = {
        ...qz,
        degreeCategory: qz.degreeCategory || course?.degreeCategory || 'B.Tech / B.E',
        branch: qz.branch || course?.branch || 'CSE',
      };
      seenIds.add(normalized.id);
      list.push(normalized);
    }

    for (const cur of CURATED_BRANCH_QUIZZES) {
      if (seenIds.has(cur.id)) continue;
      list.push(curatedToQuiz(cur));
    }

    return list;
  }, [quizzes, courseMap]);

  const hasUnsyncedBranchQuizzes = useMemo(() => {
    const existingIds = new Set(quizzes.map((q) => q.id));
    return CURATED_BRANCH_QUIZZES.some((q) => !existingIds.has(q.id));
  }, [quizzes]);

  // Per-quiz attempt stats (best score & cumulative tokens earned for that quiz)
  const quizStatsById = useMemo(() => {
    const stats: Record<
      string,
      { attemptsCount: number; bestScore: number; totalQuestions: number; tokensEarnedTotal: number }
    > = {};
    for (const att of attempts) {
      const existing = stats[att.quizId];
      if (!existing) {
        stats[att.quizId] = {
          attemptsCount: 1,
          bestScore: att.score,
          totalQuestions: att.totalQuestions,
          tokensEarnedTotal: att.tokensEarned,
        };
      } else {
        existing.attemptsCount += 1;
        existing.bestScore = Math.max(existing.bestScore, att.score);
        existing.totalQuestions = Math.max(existing.totalQuestions, att.totalQuestions);
        existing.tokensEarnedTotal += att.tokensEarned;
      }
    }
    return stats;
  }, [attempts]);

  // Overall MCQ bank & user performance metrics
  const overallStats = useMemo(() => {
    const totalMcqs = mergedQuizzes.reduce((sum, q) => sum + q.questions.length, 0);
    const completedQuizzesCount = mergedQuizzes.filter((q) => Boolean(quizStatsById[q.id])).length;
    const totalBestCorrect = mergedQuizzes.reduce(
      (sum, q) => sum + (quizStatsById[q.id]?.bestScore || 0),
      0,
    );
    const totalQuizTokensEarned = attempts.reduce((sum, a) => sum + (a.tokensEarned || 0), 0);
    return {
      totalMcqs,
      completedQuizzesCount,
      totalBestCorrect,
      totalQuizTokensEarned,
    };
  }, [mergedQuizzes, quizStatsById, attempts]);

  // Branches visible under active Degree Category
  const visibleBranches = useMemo(() => {
    const base =
      selectedDegree === 'all'
        ? DEGREE_BRANCHES
        : DEGREE_BRANCHES.filter((b) => b.degreeCategory === selectedDegree);

    const known = new Set(base.map((b) => b.code));
    const extras: typeof DEGREE_BRANCHES = [];
    for (const q of mergedQuizzes) {
      const dCat = q.degreeCategory || 'B.Tech / B.E';
      const bCode = q.branch || 'CSE';
      if (selectedDegree !== 'all' && dCat !== selectedDegree) continue;
      if (!known.has(bCode)) {
        known.add(bCode);
        extras.push({
          id: bCode.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          code: bCode,
          name: bCode,
          degreeCategory: dCat,
          description: `Course quizzes for ${bCode}.`,
        });
      }
    }
    return [...base, ...extras];
  }, [selectedDegree, mergedQuizzes]);

  // MCQ question counts per branch
  const branchQuestionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of mergedQuizzes) {
      const dCat = q.degreeCategory || 'B.Tech / B.E';
      if (selectedDegree !== 'all' && dCat !== selectedDegree) continue;
      const bCode = q.branch || 'CSE';
      counts[bCode] = (counts[bCode] || 0) + q.questions.length;
    }
    return counts;
  }, [mergedQuizzes, selectedDegree]);

  // Filtered quizzes
  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedQuizzes.filter((qz) => {
      if (selectedDegree !== 'all' && qz.degreeCategory !== selectedDegree) return false;
      if (selectedBranch !== 'all' && qz.branch !== selectedBranch) return false;
      if (
        q &&
        !qz.title.toLowerCase().includes(q) &&
        !qz.description.toLowerCase().includes(q) &&
        !qz.courseName.toLowerCase().includes(q) &&
        !(qz.branch || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mergedQuizzes, selectedDegree, selectedBranch, search]);

  // Timer for active quiz
  useEffect(() => {
    if (!activeQuiz || submittedResult) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz, submittedResult]);

  const startQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setSelectedAnswers({});
    setElapsedSeconds(0);
    setSubmittedResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSyncAllQuizzes = async () => {
    if (!isAdmin) return;
    setSyncingQuizzes(true);
    try {
      const res = await importBranchQuizzesToFirestore(profile);
      if (res.quizzesAdded === 0 && res.coursesAdded === 0) {
        onToast('All 10 branch quizzes (60 MCQs) are already synced in Firestore.');
      } else {
        onToast(
          `Synced ${res.quizzesAdded} branch quizzes (60 MCQs) and ${res.coursesAdded} courses to Firestore.`,
        );
      }
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Quiz catalog sync failed', 'error');
    } finally {
      setSyncingQuizzes(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeQuiz) return;
    if (Object.keys(selectedAnswers).length < activeQuiz.questions.length) {
      onToast(
        `Please answer all ${activeQuiz.questions.length} questions before submitting.`,
        'error',
      );
      return;
    }

    let score = 0;
    activeQuiz.questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) score += 1;
    });

    const total = activeQuiz.questions.length;
    const prevTokensEarned = quizStatsById[activeQuiz.id]?.tokensEarnedTotal || 0;

    setSubmitting(true);
    try {
      const res = await submitQuizAttempt(profile.uid, activeQuiz, score, prevTokensEarned);
      const tokensPerCorrect = total > 0 ? Number((activeQuiz.tokenReward / total).toFixed(1)) : 0;
      setSubmittedResult({
        score,
        incorrect: total - score,
        total,
        percentage: res.percentage,
        tokensEarned: res.tokensEarned,
        earnedForScore: res.earnedForScore,
        tokensPerCorrect,
        elapsedSeconds,
      });

      if (res.tokensEarned > 0) {
        onToast(
          `Result: ${score}/${total} correct (${res.percentage}%) — Generated +${res.tokensEarned} StudyTokens!`,
        );
      } else if (score === 0) {
        onToast('Quiz graded: 0 correct answers (0 StudyTokens generated). Review explanations below.');
      } else {
        onToast(
          `Practice retake graded: ${score}/${total} (${res.percentage}%). Beat your previous best to earn additional tokens.`,
        );
      }
      onRefresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Quiz submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ===========================================================================
  // ACTIVE QUIZ TAKING & RESULT SCORECARD VIEW
  // ===========================================================================
  if (activeQuiz) {
    const answeredCount = Object.keys(selectedAnswers).length;
    const totalCount = activeQuiz.questions.length;
    const progressPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
    const tokensPerQ =
      totalCount > 0 ? Number((activeQuiz.tokenReward / totalCount).toFixed(1)) : 0;

    return (
      <div className="space-y-6 max-w-4xl">
        {/* Top Action & Timer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveQuiz(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Branch Quizzes
          </button>

          <div className="inline-flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span>
              {answeredCount}/{totalCount} answered
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#0B192C] dark:text-white font-semibold">
              <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              {formatTimer(submittedResult ? submittedResult.elapsedSeconds : elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Quiz Header & Question Quick-Jump Strip */}
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span className="font-medium text-teal-700 dark:text-teal-400">
                {activeQuiz.degreeCategory || 'B.Tech / B.E'} · {activeQuiz.branch || 'CSE'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{activeQuiz.courseName}</span>
              <span aria-hidden="true"> · </span>
              <span className="capitalize">{activeQuiz.difficulty}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">
                +{tokensPerQ} Tokens / correct answer (Max +{activeQuiz.tokenReward})
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white mb-1.5">
              {activeQuiz.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{activeQuiz.description}</p>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-700 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeQuiz.questions.map((q, idx) => {
              const isAnswered = selectedAnswers[idx] !== undefined;
              const isReviewed = submittedResult !== null;
              const isCorrect = isReviewed && selectedAnswers[idx] === q.correctIndex;

              let btnStyle = 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';
              if (isReviewed) {
                btnStyle = isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-300 font-semibold'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-300 text-red-800 dark:text-red-300 font-semibold';
              } else if (isAnswered) {
                btnStyle = 'bg-teal-700 border-teal-700 text-white font-semibold';
              }

              return (
                <a
                  key={idx}
                  href={`#quiz-q-${idx}`}
                  className={`w-9 h-9 inline-flex items-center justify-center text-xs font-mono tabular-nums rounded-lg border transition-colors ${btnStyle}`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </a>
              );
            })}
          </div>
        </div>

        {/* Detailed Quiz Result & Token Generation Scorecard */}
        {submittedResult && (() => {
          const perf = getPerformanceLabel(submittedResult.percentage);
          return (
            <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold mb-1">
                    <Award className={`w-4 h-4 ${perf.toneClass}`} />
                    <span className={perf.toneClass}>
                      Quiz Result · {perf.label}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Time {formatTimer(submittedResult.elapsedSeconds)}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">
                    {submittedResult.score} of {submittedResult.total} Correct (
                    <span className="font-mono tabular-nums">{submittedResult.percentage}%</span>)
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {submittedResult.tokensEarned > 0 ? (
                      <>
                        Generated{' '}
                        <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          +{submittedResult.tokensEarned} StudyTokens
                        </span>{' '}
                        ({submittedResult.score} correct × {submittedResult.tokensPerCorrect}{' '}
                        tokens) and credited directly to your wallet.
                      </>
                    ) : submittedResult.score === 0 ? (
                      '0 correct answers yielded 0 StudyTokens. Review each explanation below and retake to earn tokens.'
                    ) : (
                      `This score equals ${submittedResult.earnedForScore} tokens max, which you already earned on a prior attempt. Score higher than your previous best to earn additional tokens.`
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {submittedResult.score < submittedResult.total && (
                    <button
                      type="button"
                      onClick={() => startQuiz(activeQuiz)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Retake Quiz
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveQuiz(null)}
                    className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    All Branch Quizzes
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Correct Answers</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {submittedResult.score}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Incorrect Answers</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-red-700 dark:text-red-400 mt-0.5">
                    {submittedResult.incorrect}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0B192C] dark:text-white mt-0.5">
                    {submittedResult.percentage}%
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Tokens Credited</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                    +{submittedResult.tokensEarned}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Questions List */}
        <div className="space-y-4">
          {activeQuiz.questions.map((q, qIdx) => {
            const chosen = selectedAnswers[qIdx];
            const isReviewed = submittedResult !== null;

            return (
              <div
                key={qIdx}
                id={`quiz-q-${qIdx}`}
                className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[#0B192C] dark:text-white leading-relaxed">
                    <span className="font-mono text-slate-500 dark:text-slate-400 mr-2">
                      {String(qIdx + 1).padStart(2, '0')}.
                    </span>
                    {q.prompt}
                  </p>
                  {isReviewed &&
                    (chosen === q.correctIndex ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4" />
                        Correct (+{tokensPerQ} Tokens)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 shrink-0 whitespace-nowrap">
                        <XCircle className="w-4 h-4" />
                        Incorrect (0 Tokens)
                      </span>
                    ))}
                </div>

                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx;
                    let optionStyle =
                      'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1B2D] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60';
                    if (isReviewed) {
                      if (optIdx === q.correctIndex) {
                        optionStyle =
                          'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 font-medium';
                      } else if (isSelected && optIdx !== q.correctIndex) {
                        optionStyle = 'border-red-300 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-100';
                      }
                    } else if (isSelected) {
                      optionStyle = 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100 font-medium';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isReviewed}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                        }
                        className={`w-full text-left px-4 py-3 text-sm rounded-lg border transition-colors cursor-pointer disabled:cursor-default flex items-center justify-between gap-3 ${optionStyle}`}
                      >
                        <span>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 mr-3">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </span>
                        {isReviewed && optIdx === q.correctIndex && (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                            Correct Answer
                          </span>
                        )}
                        {isReviewed && isSelected && optIdx !== q.correctIndex && (
                          <span className="text-xs font-medium text-red-700 dark:text-red-400 shrink-0">
                            Your Choice
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {isReviewed && q.explanation && (
                  <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 leading-relaxed">
                    <span className="font-semibold text-[#0B192C] dark:text-white">Explanation: </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {!submittedResult && (
          <div className="flex items-center justify-between gap-4 pt-2 pb-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {answeredCount} of {totalCount} questions answered
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'Grading & Crediting Tokens...' : 'Submit & Calculate Result'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // BRANCH-WISE MCQ QUIZ HUB & ATTEMPT HISTORY
  // ===========================================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Branch-Wise MCQ Quizzes & Rewards
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {overallStats.totalMcqs} verified MCQ questions across {DEGREE_BRANCHES.length} degree
            branches. View instant graded results and generate StudyTokens for every correct answer.
          </p>
        </div>

        {isAdmin && hasUnsyncedBranchQuizzes && (
          <button
            type="button"
            disabled={syncingQuizzes}
            onClick={handleSyncAllQuizzes}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            <Database className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            {syncingQuizzes ? 'Syncing Quizzes...' : 'Sync All 60 MCQs to Database'}
          </button>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total MCQ Bank</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C] dark:text-white mt-1">
            {overallStats.totalMcqs}{' '}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">MCQs</span>
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Quizzes Attempted</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C] dark:text-white mt-1">
            {overallStats.completedQuizzesCount} / {mergedQuizzes.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best Correct Answers</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
            {overallStats.totalBestCorrect} / {overallStats.totalMcqs}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tokens Earned From Quizzes</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-teal-700 dark:text-teal-400 mt-1">
            +{overallStats.totalQuizTokensEarned}
          </p>
        </div>
      </div>

      {/* Degree Category & Branch Filter Bar */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <span>Degree Category</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedDegree('all');
                setSelectedBranch('all');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedDegree === 'all'
                  ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              All Degrees
            </button>
            {DEGREE_CATEGORIES.map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => {
                  setSelectedDegree(deg);
                  setSelectedBranch('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDegree === deg
                    ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
                }`}
              >
                {deg}
              </button>
            ))}
          </div>
        </div>

        {/* Branch Selector Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedBranch('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              selectedBranch === 'all'
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Branches (
            {Object.values(branchQuestionCounts).reduce((a, b) => a + b, 0)} Qs)
          </button>
          {visibleBranches.map((b) => {
            const qCount = branchQuestionCounts[b.code] || 0;
            const active = selectedBranch === b.code;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBranch(b.code)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {b.code}{' '}
                <span
                  className={`font-mono tabular-nums ${active ? 'text-teal-100' : 'text-slate-400'}`}
                >
                  ({qCount} Qs)
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative max-w-md pt-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branch quizzes, courses, or topics..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {/* Quiz Grid */}
      {filteredQuizzes.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
            No quizzes match your filter
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Switch the degree category, select another branch, or clear your search query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredQuizzes.map((quiz) => {
            const stat = quizStatsById[quiz.id];
            const totalQs = quiz.questions.length;
            const tokensPerQ = totalQs > 0 ? Number((quiz.tokenReward / totalQs).toFixed(1)) : 0;
            const bestPct = stat && totalQs > 0 ? Math.round((stat.bestScore / totalQs) * 100) : 0;
            const remainingTokens = Math.max(0, quiz.tokenReward - (stat?.tokensEarnedTotal || 0));

            return (
              <article
                key={quiz.id}
                className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="font-medium text-teal-700 dark:text-teal-400">{quiz.branch || 'CSE'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{quiz.degreeCategory || 'B.Tech / B.E'}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="capitalize">{quiz.difficulty}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{totalQs} MCQs</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white leading-snug mb-1.5">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{quiz.courseName}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4 line-clamp-2">
                    {quiz.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                  {stat ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        Best: {stat.bestScore}/{totalQs} ({bestPct}%)
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        +{stat.tokensEarnedTotal} / {quiz.tokenReward} Tokens
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>+{tokensPerQ} Tokens per correct</span>
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                        Max +{quiz.tokenReward}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      <Coins className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      {remainingTokens > 0
                        ? stat
                          ? `+${remainingTokens} Left`
                          : `+${quiz.tokenReward} Tokens`
                        : 'Max Earned'}
                    </span>
                    <button
                      type="button"
                      onClick={() => startQuiz(quiz)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {!stat ? 'Start Quiz' : remainingTokens > 0 ? 'Improve Score' : 'Practice Again'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Real-Time Quiz Results & Token Generation History */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
              My Quiz Results & Generated Tokens
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live record of every graded attempt and StudyTokens earned per correct answer.
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {attempts.length} {attempts.length === 1 ? 'attempt' : 'attempts'}
          </span>
        </div>
        {attempts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            You haven&apos;t completed any branch quizzes yet. Start any branch MCQ above to view
            your graded result and earn StudyTokens.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Quiz</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Correct / Total</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-6 text-right">Tokens Generated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {attempts.map((att) => {
                  const pct =
                    att.totalQuestions > 0 ? Math.round((att.score / att.totalQuestions) * 100) : 0;
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-6 font-medium text-[#0B192C] dark:text-white">{att.quizTitle}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{att.branch || 'General'}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-100">
                        {att.score} / {att.totalQuestions}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {pct}%
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(att.createdAt)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        +{att.tokensEarned}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
