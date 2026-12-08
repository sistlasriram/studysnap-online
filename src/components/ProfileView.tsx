import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, GraduationCap, Palette, Save } from 'lucide-react';
import { applyForProfessorStatus, updateAcademicProfile } from '../lib/studyService';
import { ThemePreferenceCards } from './ThemeToggle';
import {
  SCHEMA_LIMITS,
  type College,
  type Course,
  type PublicProfile,
} from '../types/studysnap';

interface ProfileViewProps {
  profile: PublicProfile;
  userEmail: string | null;
  colleges: College[];
  courses: Course[];
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function ProfileView({
  profile,
  userEmail,
  colleges,
  courses,
  onToast,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [collegeId, setCollegeId] = useState(profile.collegeId || '');
  const [courseId, setCourseId] = useState(profile.courseId || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [saving, setSaving] = useState(false);
  const [applyingProf, setApplyingProf] = useState(false);

  const filteredCourses = useMemo(() => {
    if (!collegeId) return courses;
    return courses.filter((c) => c.collegeId === collegeId);
  }, [courses, collegeId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const col = colleges.find((c) => c.id === collegeId);
      const crs = courses.find((c) => c.id === courseId);
      await updateAcademicProfile(profile.uid, {
        displayName,
        username,
        collegeId: col?.id || '',
        collegeName: col?.name || '',
        courseId: crs?.id || '',
        courseName: crs?.name || '',
        bio,
      });
      onToast('Academic profile saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Profile update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyProfessor = async () => {
    setApplyingProf(true);
    try {
      const col = colleges.find((c) => c.id === collegeId);
      const crs = courses.find((c) => c.id === courseId);
      await applyForProfessorStatus(
        profile.uid,
        col?.id || '',
        col?.name || '',
        crs?.id || '',
        crs?.name || '',
      );
      onToast('Professor verification request submitted for admin approval.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Application failed', 'error');
    } finally {
      setApplyingProf(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Academic Profile</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Manage your public campus directory details. Your email stays private in your isolated
          account record.
        </p>
      </div>

      {/* Account Summary */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Private Account Email</p>
          <p className="text-sm font-medium text-[#0B192C] dark:text-white truncate">{userEmail || 'Verified'}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Role</p>
          <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 capitalize">{profile.role}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Verified Roll Number</p>
          <p className="text-sm font-mono tabular-nums text-[#0B192C] dark:text-white">
            {profile.rollNumber || 'Not verified'}
          </p>
        </div>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
          Public Directory Information
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              maxLength={SCHEMA_LIMITS.displayNameMax}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={SCHEMA_LIMITS.usernameMin}
              maxLength={SCHEMA_LIMITS.usernameMax}
              className="w-full px-3.5 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">College</label>
            <select
              value={collegeId}
              onChange={(e) => {
                setCollegeId(e.target.value);
                setCourseId('');
              }}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">Select College</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Primary Course</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">Select Course</option>
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.branch ? `${c.branch} · ` : ''}
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Academic Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            maxLength={SCHEMA_LIMITS.bioMax}
            placeholder="Share your semester focus, study interests, or project topics..."
            className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Professor Verification Section */}
      {profile.role !== 'admin' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                Faculty / Professor Verification
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {profile.professorStatus === 'approved'
                ? 'Your account is verified as Faculty. You can upload lectures and author quizzes.'
                : profile.professorStatus === 'pending'
                  ? 'Your professor verification request is awaiting review by a StudySnap administrator.'
                  : profile.professorStatus === 'rejected'
                    ? 'Your previous request was not approved. Update your college/course details and reapply.'
                    : 'Teaching a course? Request professor verification to unlock the Professor Portal.'}
            </p>
          </div>

          {profile.professorStatus === 'approved' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Approved Faculty
            </span>
          ) : profile.professorStatus === 'pending' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 shrink-0">
              <Clock className="w-4 h-4" />
              Pending Review
            </span>
          ) : (
            <button
              type="button"
              disabled={applyingProf}
              onClick={handleApplyProfessor}
              className="px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {applyingProf ? 'Submitting...' : 'Apply as Professor'}
            </button>
          )}
        </div>
      )}

      {/* Appearance: Light / Dark / System Mode */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Palette className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
              Appearance &amp; Theme Mode
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose between Light Mode, Dark Mode, or automatic System sync across your workspace.
          </p>
        </div>
        <ThemePreferenceCards />
      </div>
    </div>
  );
}
