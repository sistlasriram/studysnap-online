import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  Database,
  Megaphone,
  Pencil,
  Play,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { DEGREE_BRANCHES, DEGREE_CATEGORIES } from '../lib/degreeCatalog';
import {
  approveOrRejectProfessor,
  createCollege,
  createCourse,
  deleteCollege,
  deleteCourse,
  deleteLectureVideo,
  importDegreeCatalogToFirestore,
  reviewLectureVideo,
  sendNotification,
  updateCollege,
  updateCourse,
  updateUserRoleAdmin,
} from '../lib/studyService';
import { getEmbedUrl, isDirectVideoFile } from '../lib/videoUtils';
import {
  formatTimestamp,
  SCHEMA_LIMITS,
  type College,
  type Course,
  type LectureVideo,
  type PublicProfile,
  type UserRole,
} from '../types/studysnap';

interface AdminViewProps {
  profile: PublicProfile;
  directory: PublicProfile[];
  colleges: College[];
  courses: Course[];
  allVideos: LectureVideo[];
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

type AdminTab = 'overview' | 'videos' | 'professors' | 'catalog' | 'broadcast';

export function AdminView({
  profile,
  directory,
  colleges,
  courses,
  allVideos,
  onRefresh,
  onToast,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');

  // College create / edit state
  const [editingCollegeId, setEditingCollegeId] = useState<string | null>(null);
  const [colName, setColName] = useState('');
  const [colCode, setColCode] = useState('');
  const [colLocation, setColLocation] = useState('');

  // Course create / edit state
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [crsName, setCrsName] = useState('');
  const [crsCode, setCrsCode] = useState('');
  const [crsCollegeId, setCrsCollegeId] = useState('');
  const [crsDegree, setCrsDegree] = useState<string>(DEGREE_CATEGORIES[0]);
  const [crsBranch, setCrsBranch] = useState<string>(DEGREE_BRANCHES[0].code);
  const [crsDesc, setCrsDesc] = useState('');
  const [courseBranchFilter, setCourseBranchFilter] = useState<string>('all');
  const [importingCatalog, setImportingCatalog] = useState(false);

  // Video moderation & preview state
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [previewVideoId, setPreviewVideoId] = useState<string | null>(null);

  // Role update state
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  // Broadcast form
  const [announcement, setAnnouncement] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);

  const pendingVideos = allVideos.filter((v) => v.status === 'pending');
  const pendingProfessors = directory.filter((p) => p.professorStatus === 'pending');

  const branchesForSelectedDegree = useMemo(
    () => DEGREE_BRANCHES.filter((b) => b.degreeCategory === crsDegree),
    [crsDegree],
  );

  const filteredAdminCourses = useMemo(() => {
    if (courseBranchFilter === 'all') return courses;
    return courses.filter((c) => (c.branch || 'CSE') === courseBranchFilter);
  }, [courses, courseBranchFilter]);

  const handleImportCatalog = async () => {
    setImportingCatalog(true);
    try {
      const res = await importDegreeCatalogToFirestore(profile);
      if (res.coursesAdded === 0 && res.videosAdded === 0) {
        onToast('All degree branches, courses, and real lectures are already imported.');
      } else {
        onToast(
          `Imported ${res.coursesAdded} branch courses and ${res.videosAdded} playable lectures live to Firestore.`,
        );
      }
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Catalog import failed', 'error');
    } finally {
      setImportingCatalog(false);
    }
  };

  const handleSaveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCollegeId) {
        await updateCollege(editingCollegeId, {
          name: colName,
          code: colCode,
          location: colLocation,
        });
        onToast('College updated.');
      } else {
        await createCollege(profile.uid, {
          name: colName,
          code: colCode,
          location: colLocation,
        });
        onToast('College created.');
      }
      setEditingCollegeId(null);
      setColName('');
      setColCode('');
      setColLocation('');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save college', 'error');
    }
  };

  const startEditCollege = (col: College) => {
    setEditingCollegeId(col.id);
    setColName(col.name);
    setColCode(col.code);
    setColLocation(col.location);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const col = colleges.find((c) => c.id === crsCollegeId);
    if (!col) {
      onToast('Select a college for this course.', 'error');
      return;
    }
    try {
      if (editingCourseId) {
        await updateCourse(editingCourseId, {
          name: crsName,
          code: crsCode,
          collegeId: col.id,
          collegeName: col.name,
          degreeCategory: crsDegree,
          branch: crsBranch,
          description: crsDesc,
        });
        onToast('Course updated.');
      } else {
        await createCourse(profile.uid, {
          name: crsName,
          code: crsCode,
          collegeId: col.id,
          collegeName: col.name,
          degreeCategory: crsDegree,
          branch: crsBranch,
          description: crsDesc,
        });
        onToast('Course created.');
      }
      setEditingCourseId(null);
      setCrsName('');
      setCrsCode('');
      setCrsDesc('');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save course', 'error');
    }
  };

  const startEditCourse = (crs: Course) => {
    setEditingCourseId(crs.id);
    setCrsName(crs.name);
    setCrsCode(crs.code);
    setCrsCollegeId(crs.collegeId);
    setCrsDegree(crs.degreeCategory || DEGREE_CATEGORIES[0]);
    setCrsBranch(crs.branch || DEGREE_BRANCHES[0].code);
    setCrsDesc(crs.description || '');
  };

  const handleVideoDecision = async (vid: LectureVideo, decision: 'approved' | 'rejected') => {
    try {
      await reviewLectureVideo(profile, vid, decision, reviewNotes[vid.id] || '');
      onToast(`Lecture "${vid.title}" marked as ${decision}.`);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Review update failed', 'error');
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      await deleteLectureVideo(videoId);
      onToast('Lecture video permanently deleted.');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleProfessorDecision = async (target: PublicProfile, approve: boolean) => {
    try {
      await approveOrRejectProfessor(profile, target, approve);
      onToast(
        `${target.displayName} ${approve ? 'approved as Professor' : 'application declined'}.`,
      );
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Moderation failed', 'error');
    }
  };

  const handleRoleChange = async (target: PublicProfile, nextRole: UserRole) => {
    if (target.uid === profile.uid) {
      onToast('You cannot change your own active admin role.', 'error');
      return;
    }
    setUpdatingRoleUid(target.uid);
    try {
      await updateUserRoleAdmin(profile, target, nextRole);
      onToast(`${target.displayName} is now assigned the ${nextRole} role.`);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Role update failed', 'error');
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcement.trim()) return;
    setBroadcasting(true);
    try {
      const targets = directory.slice(0, 40);
      await Promise.all(
        targets.map((user) =>
          sendNotification({
            targetUserId: user.uid,
            type: 'announcement',
            message: announcement,
            senderId: profile.uid,
            senderName: `${profile.displayName} (Admin)`,
          }),
        ),
      );
      onToast(`Announcement delivered to ${targets.length} campus accounts.`);
      setAnnouncement('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Broadcast failed', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Admin Console</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Manage campus accounts, moderate faculty lectures, and maintain colleges & courses.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto self-start">
          {(
            [
              { id: 'overview', label: 'Overview & Roles' },
              { id: 'videos', label: `Videos (${pendingVideos.length})` },
              { id: 'professors', label: `Faculty (${pendingProfessors.length})` },
              { id: 'catalog', label: 'Colleges & Courses' },
              { id: 'broadcast', label: 'Broadcast' },
            ] as { id: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Registered Profiles</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C] dark:text-white mt-1">
                {directory.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Colleges / Courses</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C] dark:text-white mt-1">
                {colleges.length} / {courses.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pending Videos</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 dark:text-amber-400 mt-1">
                {pendingVideos.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pending Faculty</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-teal-700 dark:text-teal-400 mt-1">
                {pendingProfessors.length}
              </p>
            </div>
          </div>

          {/* Registered Users Table with Real Role Management */}
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                Campus Directory Accounts & Roles
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6">Name</th>
                    <th className="py-3 px-4">Role Assignment</th>
                    <th className="py-3 px-4">College / Course</th>
                    <th className="py-3 px-6 text-right">Tokens</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {directory.map((u) => {
                    const isSelf = u.uid === profile.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50/60">
                        <td className="py-3 px-6">
                          <p className="font-medium text-[#0B192C] dark:text-white">
                            {u.displayName} {isSelf ? '(You)' : ''}
                          </p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">@{u.username}</p>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Assign role for ${u.displayName}`}
                            value={u.role}
                            disabled={isSelf || updatingRoleUid === u.uid}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 disabled:bg-slate-100 disabled:text-slate-500 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          >
                            <option value="student">Student</option>
                            <option value="professor">Professor</option>
                            <option value="admin">Admin</option>
                          </select>
                          {u.professorStatus === 'pending' && (
                            <span className="ml-2 text-xs text-amber-700 dark:text-amber-400 font-medium">
                              Faculty Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {u.collegeName || '—'} {u.courseName ? `· ${u.courseName}` : ''}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-[#0B192C] dark:text-white">
                          {u.studyTokens}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'videos' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          <div className="px-6 py-4 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
              Lecture Video Moderation Queue
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {pendingVideos.length} pending · {allVideos.length} total
            </span>
          </div>

          {allVideos.length === 0 ? (
            <div className="p-10 text-center">
              <Video className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">No lecture videos submitted yet.</p>
            </div>
          ) : (
            allVideos.map((vid) => {
              const isPreviewing = previewVideoId === vid.id;
              const ytEmbed = getEmbedUrl(vid.videoUrl);

              return (
                <div key={vid.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {vid.branch ? `${vid.degreeCategory || 'B.Tech / B.E'} · ${vid.branch} · ` : ''}
                        {vid.courseName} · Faculty: {vid.professorName} ·{' '}
                        {formatTimestamp(vid.createdAt)} ·{' '}
                        <span className="font-semibold capitalize text-slate-800 dark:text-slate-100">
                          {vid.status}
                        </span>
                      </p>
                      <h4 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                        {vid.title}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{vid.description}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewVideoId(isPreviewing ? null : vid.id)
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          {isPreviewing ? 'Hide Preview' : 'Preview Video'}
                        </button>
                        <a
                          href={vid.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-slate-500 dark:text-slate-400 hover:text-[#0B192C] dark:hover:text-white hover:underline"
                        >
                          Open Source URL
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVideoDecision(vid, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVideoDecision(vid, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-[#0F1B2D] border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVideo(vid.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                        title="Delete video"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isPreviewing && (
                    <div className="rounded-lg overflow-hidden bg-slate-950 aspect-video max-w-xl">
                      {ytEmbed ? (
                        <iframe
                          src={ytEmbed}
                          title={vid.title}
                          className="w-full h-full"
                          allowFullScreen
                        />
                      ) : isDirectVideoFile(vid.videoUrl) ? (
                        <video src={vid.videoUrl} controls className="w-full h-full" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-300 p-4">
                          External stream — use &ldquo;Open Source URL&rdquo; above to inspect.
                        </div>
                      )}
                    </div>
                  )}

                  <input
                    type="text"
                    value={reviewNotes[vid.id] ?? vid.reviewNote ?? ''}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({ ...prev, [vid.id]: e.target.value }))
                    }
                    placeholder="Optional reviewer note sent to professor..."
                    maxLength={SCHEMA_LIMITS.reviewNoteMax}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'professors' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          <div className="px-6 py-4">
            <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
              Pending Professor Applications
            </h3>
          </div>
          {pendingProfessors.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending faculty verification requests.
            </p>
          ) : (
            pendingProfessors.map((cand) => (
              <div
                key={cand.uid}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0B192C] dark:text-white">{cand.displayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    @{cand.username} · {cand.collegeName || 'No college selected'}{' '}
                    {cand.courseName ? `· ${cand.courseName}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleProfessorDecision(cand, true)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve Faculty
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProfessorDecision(cand, false)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-[#0F1B2D] border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Colleges Manager */}
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                  Colleges ({colleges.length})
                </h3>
              </div>
              {editingCollegeId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCollegeId(null);
                    setColName('');
                    setColCode('');
                    setColLocation('');
                  }}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form onSubmit={handleSaveCollege} className="space-y-3">
              <input
                type="text"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                required
                placeholder="College Full Name"
                maxLength={SCHEMA_LIMITS.collegeNameMax}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={colCode}
                  onChange={(e) => setColCode(e.target.value)}
                  required
                  placeholder="Code (e.g., NIEC)"
                  maxLength={SCHEMA_LIMITS.codeMax}
                  className="px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                />
                <input
                  type="text"
                  value={colLocation}
                  onChange={(e) => setColLocation(e.target.value)}
                  required
                  placeholder="City, Country"
                  maxLength={SCHEMA_LIMITS.locationMax}
                  className="px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                {editingCollegeId ? 'Save College Changes' : 'Add College'}
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-200 dark:border-slate-800 pt-2">
              {colleges.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  No colleges added yet. Add your first college above.
                </p>
              ) : (
                colleges.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[#0B192C] dark:text-white">{c.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{c.code}</span> · {c.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditCollege(c)}
                        className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer"
                        title="Edit college"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCollege(c.id);
                          onToast('College deleted.');
                          onRefresh();
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        title="Delete college"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Courses Manager */}
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                  Degree Branch Courses ({courses.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={importingCatalog}
                  onClick={handleImportCatalog}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  {importingCatalog ? 'Importing...' : 'Import All Branches & Lectures'}
                </button>
                {editingCourseId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourseId(null);
                      setCrsName('');
                      setCrsCode('');
                      setCrsDesc('');
                    }}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveCourse} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  value={crsName}
                  onChange={(e) => setCrsName(e.target.value)}
                  required
                  placeholder="Course Name"
                  maxLength={SCHEMA_LIMITS.courseNameMax}
                  className="col-span-2 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                />
                <input
                  type="text"
                  value={crsCode}
                  onChange={(e) => setCrsCode(e.target.value)}
                  required
                  placeholder="CS-301"
                  maxLength={SCHEMA_LIMITS.codeMax}
                  className="px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={crsDegree}
                  onChange={(e) => {
                    const nextDeg = e.target.value;
                    setCrsDegree(nextDeg);
                    const firstBranch = DEGREE_BRANCHES.find((b) => b.degreeCategory === nextDeg);
                    if (firstBranch) setCrsBranch(firstBranch.code);
                  }}
                  aria-label="Degree category"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                >
                  {DEGREE_CATEGORIES.map((deg) => (
                    <option key={deg} value={deg}>
                      {deg}
                    </option>
                  ))}
                </select>

                <select
                  value={crsBranch}
                  onChange={(e) => setCrsBranch(e.target.value)}
                  aria-label="Degree branch"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                >
                  {branchesForSelectedDegree.map((b) => (
                    <option key={b.id} value={b.code}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={crsCollegeId}
                onChange={(e) => setCrsCollegeId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
              >
                <option value="">Select College</option>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={crsDesc}
                onChange={(e) => setCrsDesc(e.target.value)}
                placeholder="Short syllabus description (optional)"
                maxLength={500}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
              />

              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                {editingCourseId ? 'Save Course Changes' : 'Add Course'}
              </button>
            </form>

            {courses.length > 0 && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Filter by Branch</span>
                <select
                  value={courseBranchFilter}
                  onChange={(e) => setCourseBranchFilter(e.target.value)}
                  aria-label="Filter courses by branch"
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100"
                >
                  <option value="all">All Branches ({courses.length})</option>
                  {DEGREE_BRANCHES.map((b) => (
                    <option key={b.id} value={b.code}>
                      {b.degreeCategory} · {b.code}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-200 dark:border-slate-800 pt-2 max-h-[380px] overflow-y-auto">
              {filteredAdminCourses.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  {courses.length === 0
                    ? 'No courses added yet. Click "Import All Branches & Lectures" above or create a college first.'
                    : 'No courses in this branch yet.'}
                </p>
              ) : (
                filteredAdminCourses.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[#0B192C] dark:text-white">
                        <span className="font-mono text-xs text-teal-700 dark:text-teal-400 mr-2">{c.code}</span>
                        {c.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {c.degreeCategory || 'B.Tech / B.E'} · {c.branch || 'CSE'} · {c.collegeName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditCourse(c)}
                        className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer"
                        title="Edit course"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCourse(c.id);
                          onToast('Course deleted.');
                          onRefresh();
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        title="Delete course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'broadcast' && (
        <form
          onSubmit={handleBroadcast}
          className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
              Send Campus Announcement
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Deliver an inbox notification to all active StudySnap campus accounts ({directory.length}{' '}
            profiles).
          </p>
          <textarea
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            required
            rows={4}
            maxLength={300}
            placeholder="e.g., Mid-semester question banks for CS-301 and EE-204 are now available in the Study Library."
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={broadcasting}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            {broadcasting ? 'Sending...' : 'Broadcast Notification'}
          </button>
        </form>
      )}
    </div>
  );
}
