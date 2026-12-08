import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { CURATED_BRANCH_COURSES, DEFAULT_CAMPUS_COLLEGE } from '../lib/degreeCatalog';
import { FIREBASE_AUTH_PROVIDERS_URL, FIREBASE_AUTH_SETTINGS_URL } from '../lib/firebase';
import type { SignupProfileDraft } from '../lib/studyService';
import { SCHEMA_LIMITS } from '../types/studysnap';
import { StudySnapLogo } from './StudySnapLogo';

export type AuthModalMode = 'signin' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalMode;
  onClose: () => void;
  onGoogleSignIn: (draft?: SignupProfileDraft) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (
    email: string,
    password: string,
    draft: SignupProfileDraft,
  ) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  busy: boolean;
  externalError: string | null;
  emailPasswordDisabled?: boolean;
  unauthorizedDomain?: boolean;
  onClearExternalError: () => void;
}

function getPasswordStrength(pw: string): { label: string; score: number; barClass: string } {
  if (!pw) return { label: '', score: 0, barClass: 'bg-slate-200 dark:bg-slate-700' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', score: 1, barClass: 'bg-red-500' };
  if (score === 2) return { label: 'Fair', score: 2, barClass: 'bg-amber-500' };
  if (score === 3) return { label: 'Good', score: 3, barClass: 'bg-teal-500' };
  return { label: 'Strong', score: 4, barClass: 'bg-emerald-600' };
}

export function AuthModal({
  open,
  initialMode,
  onClose,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  busy,
  externalError,
  emailPasswordDisabled = false,
  unauthorizedDomain = false,
  onClearExternalError,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Sign In fields
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPw, setShowSignInPw] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resettingPw, setResettingPw] = useState(false);

  // Sign Up fields (User details + Email + Password)
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [accountType, setAccountType] = useState<'student' | 'professor'>('student');
  const [collegeName, setCollegeName] = useState(DEFAULT_CAMPUS_COLLEGE.name);
  const [selectedCourseId, setSelectedCourseId] = useState(CURATED_BRANCH_COURSES[0]?.id || '');
  const [rollNumber, setRollNumber] = useState('');
  const [bio, setBio] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignUpPw, setShowSignUpPw] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLocalError(null);
      setInfoMsg(null);
      setResetMode(false);
      onClearExternalError();
    }
  }, [open, initialMode, onClearExternalError]);

  const strength = useMemo(() => getPasswordStrength(signUpPassword), [signUpPassword]);
  const selectedCourse = useMemo(
    () => CURATED_BRANCH_COURSES.find((c) => c.id === selectedCourseId),
    [selectedCourseId],
  );
  const displayError = localError || externalError;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setResetMode(false);
    setLocalError(null);
    setInfoMsg(null);
    onClearExternalError();
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    onClearExternalError();

    if (!signInEmail.trim() || !signInPassword) {
      setLocalError('Enter your email address and password.');
      return;
    }
    await onEmailSignIn(signInEmail, signInPassword);
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    if (!signInEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(signInEmail.trim())) {
      setLocalError('Enter the valid email address linked to your account.');
      return;
    }
    setResettingPw(true);
    try {
      await onPasswordReset(signInEmail);
      setInfoMsg('Password reset link sent! Check your email inbox to choose a new password.');
      setResetMode(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setResettingPw(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    onClearExternalError();

    const trimmedName = fullName.trim();
    const trimmedEmail = signUpEmail.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setLocalError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (signUpPassword.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }
    if (signUpPassword !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    try {
      await onEmailSignUp(trimmedEmail, signUpPassword, buildSignupDraft(trimmedName));
    } catch {
      // App.tsx populates externalError with a friendly mapped Firebase auth message
    }
  };

  const buildSignupDraft = (nameOverride?: string): SignupProfileDraft => ({
    fullName: (nameOverride ?? fullName).trim(),
    username: username.trim() || undefined,
    accountType,
    collegeName: collegeName.trim() || DEFAULT_CAMPUS_COLLEGE.name,
    courseId: selectedCourse?.id || '',
    courseName: selectedCourse?.name || '',
    rollNumber: rollNumber.trim() || '',
    bio: bio.trim() || '',
  });

  const handleGoogleAction = () => {
    const draft = mode === 'signup' ? buildSignupDraft() : undefined;
    void onGoogleSignIn(draft);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#08101C]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Top Brand & Close */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 bg-white dark:bg-[#0F1B2D] z-10">
          <StudySnapLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 text-slate-400 hover:text-[#0B192C] dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Mode Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {displayError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 text-xs sm:text-sm text-red-800 dark:text-red-200 leading-relaxed space-y-2.5"
            >
              <p>{displayError}</p>
              {emailPasswordDisabled && (
                <div className="pt-2 border-t border-red-200/80 dark:border-red-900/70 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGoogleAction}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Continue with Google Now
                  </button>
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-900 dark:text-red-100 bg-white/80 dark:bg-slate-900/70 border border-red-300 dark:border-red-800 rounded-lg hover:underline"
                  >
                    Enable Email/Password in Firebase
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
              {unauthorizedDomain && (
                <div className="pt-2 border-t border-red-200/80 dark:border-red-900/70 flex flex-wrap items-center gap-2">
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

          {infoMsg && (
            <div
              role="status"
              className="p-3.5 rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50 dark:bg-teal-950/50 text-xs sm:text-sm text-teal-900 dark:text-teal-200 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* ==================== SIGN IN VIEW ==================== */}
          {mode === 'signin' && (
            <div className="space-y-4">
              {resetMode ? (
                <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
                      Reset your password
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Enter your campus email and we will send a password reset link.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="you@campus.edu"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setResetMode(false)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Sign In
                    </button>
                    <button
                      type="submit"
                      disabled={resettingPw}
                      className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      {resettingPw ? 'Sending...' : 'Send Reset Link'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSignInSubmit} className="space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
                      Welcome back to StudySnap
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Sign in with your email and password or Google campus account.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="you@campus.edu"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setInfoMsg(null);
                          setResetMode(true);
                        }}
                        className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showSignInPw ? 'text' : 'password'}
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignInPw((v) => !v)}
                        aria-label={showSignInPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showSignInPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {busy ? 'Signing in...' : 'Sign In with Email'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-xs text-slate-500 dark:text-slate-400">or</span>
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              </div>

              <button
                type="button"
                onClick={handleGoogleAction}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-semibold text-[#0B192C] dark:text-white bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                Continue with Google
              </button>
            </div>
          )}

          {/* ==================== SIGN UP VIEW ==================== */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
                  Create your StudySnap account
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Enter your academic details, email, and password to join with +10 welcome
                  StudyTokens.
                </p>
              </div>

              {/* User Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={SCHEMA_LIMITS.displayNameMax}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Campus Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={40}
                    placeholder="e.g., aarav.cse"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {/* Role Picker */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Campus Role
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAccountType('student')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      accountType === 'student'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B192C] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('professor')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      accountType === 'professor'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B192C] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Faculty (Apply)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    College / Institution
                  </label>
                  <input
                    type="text"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    maxLength={SCHEMA_LIMITS.collegeNameMax}
                    placeholder="Your University / College"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Roll Number / ID (optional)
                  </label>
                  <input
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    maxLength={SCHEMA_LIMITS.rollNumberMax}
                    placeholder="e.g., 22CSE104"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Degree Branch &amp; Primary Course
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {CURATED_BRANCH_COURSES.map((crs) => (
                    <option key={crs.id} value={crs.id}>
                      {crs.degreeCategory} · {crs.branch} · {crs.code} ({crs.name})
                    </option>
                  ))}
                </select>
              </div>

              {/* Email + Password */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="student@university.edu"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showSignUpPw ? 'text' : 'password'}
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Min 6 characters"
                      className="w-full pl-9 pr-9 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPw((v) => !v)}
                      aria-label={showSignUpPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showSignUpPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type={showSignUpPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {signUpPassword && (
                <div className="space-y-1">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className={`h-1.5 rounded-full transition-colors ${
                          seg <= strength.score
                            ? strength.barClass
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Password strength:{' '}
                    <span className="font-semibold text-[#0B192C] dark:text-slate-200">
                      {strength.label}
                    </span>
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Academic Bio / Focus (optional)
                </label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={SCHEMA_LIMITS.bioMax}
                  placeholder="e.g., 3rd year CSE · Preparing for OS & Algorithms"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {busy ? 'Creating Account...' : 'Create StudySnap Account (+10 Tokens)'}
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-xs text-slate-500 dark:text-slate-400">or quick signup</span>
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              </div>

              <button
                type="button"
                onClick={handleGoogleAction}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[#0B192C] dark:text-white bg-white dark:bg-[#0B192C] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                Create Account with Google
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
