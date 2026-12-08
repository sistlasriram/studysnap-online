import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Flame,
  HelpCircle,
  MessageSquare,
  ScanLine,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { performCampusIdScan, performDailyCheckin } from '../lib/studyService';
import {
  formatDateKey,
  formatDateTime,
  type NavSection,
  type PublicProfile,
  type TokenTransaction,
} from '../types/studysnap';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface DashboardViewProps {
  profile: PublicProfile;
  transactions: TokenTransaction[];
  onRefreshTransactions: () => void;
  onNavigate: (section: NavSection) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function DashboardView({
  profile,
  transactions,
  onRefreshTransactions,
  onNavigate,
  onToast,
}: DashboardViewProps) {
  const [checkingIn, setCheckingIn] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanning, setScanning] = useState(false);

  const today = formatDateKey(new Date());
  const checkedInToday = profile.lastCheckinDate === today;
  const scansToday = profile.lastScanDate === today ? profile.scanCountToday || 0 : 0;

  const handleCheckin = async () => {
    setCheckingIn(true);
    try {
      const res = await performDailyCheckin(profile.uid);
      onToast(`Checked in! +${res.tokensAwarded} StudyTokens · Day ${res.newStreak} streak.`);
      onRefreshTransactions();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleVerifyRoll = async (rollValue: string) => {
    setScanning(true);
    try {
      const res = await performCampusIdScan(profile.uid, rollValue);
      onToast(`ID ${res.rollNumber} verified! Earned +${res.tokensAwarded} StudyTokens.`);
      setScanModalOpen(false);
      onRefreshTransactions();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ID scan failed', 'error');
    } finally {
      setScanning(false);
    }
  };

  const quickModules: {
    id: NavSection;
    index: string;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'library',
      index: '01',
      title: 'Study Library',
      subtitle: 'Upload PDFs, slides, and course notes (+5 tokens per upload)',
      icon: BookOpen,
    },
    {
      id: 'videos',
      index: '02',
      title: 'Lecture Videos',
      subtitle: 'Stream branch-wise university lectures and faculty uploads',
      icon: Video,
    },
    {
      id: 'quizzes',
      index: '03',
      title: 'Quizzes & Missions',
      subtitle: '60 branch-wise MCQs with instant grading and token generation',
      icon: HelpCircle,
    },
    {
      id: 'groups',
      index: '04',
      title: 'Study Groups',
      subtitle: 'Create capped study rooms by purpose category with live chat',
      icon: Users,
    },
    {
      id: 'connect',
      index: '05',
      title: 'Campus Connect',
      subtitle: 'Find classmates and verified faculty across courses and branches',
      icon: UserPlus,
    },
    {
      id: 'messages',
      index: '06',
      title: 'Direct Messages',
      subtitle: 'Private real-time 1-on-1 chats, Saved Notes, and file sharing',
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-8">
      {/* StudySnap Oxford-Ink Scholar Banner with Viewfinder Framing */}
      <section className="snap-viewfinder">
        <div className="snap-ink-surface rounded-xl border border-slate-800 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-teal-300 mb-2">
              {profile.collegeName || 'Campus Profile'} ·{' '}
              {profile.courseName || 'Select your course in Profile'}
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Welcome back, {profile.displayName}
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
              Check in daily, verify your campus ID, and complete branch quizzes to grow your
              StudyToken balance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCheckin}
              disabled={checkedInToday || checkingIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:bg-white/10 disabled:text-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {checkedInToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-teal-300" />
                  Checked In Today
                </>
              ) : (
                <>
                  <CalendarCheck2 className="w-4 h-4" />
                  {checkingIn ? 'Recording...' : 'Daily Check-In (+5 Tokens)'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setScanModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/16 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ScanLine className="w-4 h-4 text-amber-400" />
              Scan Campus ID ({scansToday}/2)
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white dark:bg-[#0F1B2D] border border-slate-200/90 dark:border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200/90 dark:divide-slate-800 shadow-[0_1px_2px_rgba(11,25,44,0.04)]">
        <div className="p-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>StudyToken Balance</span>
            <Coins className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-[#0B192C] dark:text-white">
            {profile.studyTokens}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Earned via check-ins, ID scans, notes & quizzes
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Daily Study Streak</span>
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-[#0B192C] dark:text-white">
            {profile.dailyStreak} {profile.dailyStreak === 1 ? 'day' : 'days'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {checkedInToday
              ? 'Today’s streak is secured'
              : 'Check in today to extend your streak'}
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Verified Roll Number</span>
            <ScanLine className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C] dark:text-white truncate">
            {profile.rollNumber || 'Not linked'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {scansToday}/2 scans today · Max 10 tokens/day
          </p>
        </div>
      </div>

      {/* Quick Navigation Modules */}
      <div>
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
            Study Modules
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            6 integrated academic tools
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="group text-left p-5 bg-white dark:bg-[#0F1B2D] border border-slate-200/90 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-400/50 rounded-xl transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between shadow-[0_1px_2px_rgba(11,25,44,0.03)]"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <span className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {mod.index}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-300 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
                    {mod.title}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mod.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(11,25,44,0.03)]">
        <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
            Recent Token Activity
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('tokens')}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap cursor-pointer"
          >
            View full ledger
          </button>
        </div>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No token activity recorded yet. Complete your daily check-in or take a quiz to get
            started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Activity</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-6 text-right">Tokens</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {transactions.slice(0, 6).map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-6 text-slate-800 dark:text-slate-200">
                      {tx.description}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {tx.type.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                      +{tx.amount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Real Live Camera + Photo Barcode Scanner Modal */}
      {scanModalOpen && (
        <BarcodeScannerModal
          lockedRollNumber={profile.rollNumber}
          scansToday={scansToday}
          submitting={scanning}
          onClose={() => setScanModalOpen(false)}
          onVerifyRoll={handleVerifyRoll}
        />
      )}
    </div>
  );
}
