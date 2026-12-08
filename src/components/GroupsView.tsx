import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Lock,
  LogIn,
  LogOut,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DEGREE_BRANCHES } from '../lib/degreeCatalog';
import {
  createStudyGroup,
  deleteStudyGroup,
  joinStudyGroup,
  leaveStudyGroup,
  postGroupMessage,
  subscribeGroupMembers,
  subscribeGroupMessages,
  updateStudyGroup,
} from '../lib/studyService';
import { uploadChatAttachment } from '../lib/uploadService';
import {
  formatDateTime,
  SCHEMA_LIMITS,
  STUDY_GROUP_PURPOSES,
  type Course,
  type GroupMember,
  type GroupMessage,
  type PublicProfile,
  type StudyGroup,
} from '../types/studysnap';

interface GroupsViewProps {
  profile: PublicProfile;
  courses: Course[];
  groups: StudyGroup[];
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const PERSON_LIMIT_PRESETS = [4, 6, 10, 20, 50] as const;

const PURPOSE_HINTS: Record<string, string> = {
  'Exam Preparation': 'Focused revision sessions, mock tests, and past paper walkthroughs.',
  'Project Collaboration': 'Coordinate capstone milestones, repositories, and team deliverables.',
  'Doubt Solving & Q&A': 'Peer problem-solving room for clearing tough lecture concepts.',
  'Placement & Interview Prep': 'DSA drills, aptitude practice, resume reviews, and mock interviews.',
  'Lab & Assignment Help': 'Work through lab manuals, experiments, and weekly problem sets.',
  'Research & Paper Reading': 'Discuss journal papers, literature reviews, and thesis topics.',
  'Competitive Coding & Hackathons': 'Team up for coding contests, hackathons, and rapid prototypes.',
  'Semester Notes & Revision': 'Pool structured lecture notes, formula sheets, and chapter summaries.',
};

function isImageUrl(url?: string): boolean {
  return Boolean(url && /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url));
}

function getCapacityInfo(group: StudyGroup, liveMemberCount?: number) {
  const count = typeof liveMemberCount === 'number' ? liveMemberCount : group.memberCount || 0;
  const max = typeof group.maxMembers === 'number' && group.maxMembers >= 2 ? group.maxMembers : null;
  const spotsLeft = max !== null ? Math.max(0, max - count) : null;
  const isFull = max !== null && count >= max;
  const pct = max !== null ? Math.min(100, Math.round((count / max) * 100)) : 0;
  return { count, max, spotsLeft, isFull, pct };
}

export function GroupsView({
  profile,
  courses,
  groups,
  onToast,
}: GroupsViewProps) {
  // Filters
  const [selectedPurpose, setSelectedPurpose] = useState<string>('ALL');
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOpenSeats, setOnlyOpenSeats] = useState(false);

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudyGroup | null>(null);
  const [name, setName] = useState('');
  const [studyPurpose, setStudyPurpose] = useState<string>(STUDY_GROUP_PURPOSES[0]);
  const [maxMembersInput, setMaxMembersInput] = useState<string>('10');
  const [branch, setBranch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [description, setDescription] = useState('');
  const [submittingModal, setSubmittingModal] = useState(false);

  // Inline delete confirmation (avoids window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Active live room state (derived from live `groups` list to stay synchronized)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );

  const [members, setMembers] = useState<GroupMember[]>([]);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Composer state
  const [msgText, setMsgText] = useState('');
  const [msgUrl, setMsgUrl] = useState('');
  const [msgFileName, setMsgFileName] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [sending, setSending] = useState(false);

  const isMember = useMemo(
    () => members.some((m) => m.userId === profile.uid),
    [members, profile.uid],
  );

  // Real-time members subscription for open room
  useEffect(() => {
    if (!activeGroupId) {
      setMembers([]);
      setMembersLoaded(false);
      setMessages([]);
      return;
    }
    setMembersLoaded(false);
    const unsubMembers = subscribeGroupMembers(activeGroupId, (mems) => {
      setMembers(mems);
      setMembersLoaded(true);
    });
    return () => {
      unsubMembers();
    };
  }, [activeGroupId]);

  // Real-time messages subscription (master-gated to members or admin)
  useEffect(() => {
    if (!activeGroupId || !membersLoaded) return;
    if (!isMember && profile.role !== 'admin') {
      setMessages([]);
      return;
    }
    const unsubMsgs = subscribeGroupMessages(activeGroupId, setMessages);
    return () => {
      unsubMsgs();
    };
  }, [activeGroupId, membersLoaded, isMember, profile.role]);

  // Purpose counts across all live groups
  const purposeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of STUDY_GROUP_PURPOSES) map[p] = 0;
    for (const g of groups) {
      const key = g.studyPurpose || 'Exam Preparation';
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [groups]);

  // KPI metrics
  const kpiStats = useMemo(() => {
    const activePurposeCount = STUDY_GROUP_PURPOSES.filter((p) => (purposeCounts[p] || 0) > 0).length;
    let totalSeatsOpen = 0;
    let openRooms = 0;
    let totalLearners = 0;
    for (const g of groups) {
      const cap = getCapacityInfo(g);
      totalLearners += cap.count;
      if (!cap.isFull) {
        openRooms += 1;
        if (cap.spotsLeft !== null) {
          totalSeatsOpen += cap.spotsLeft;
        }
      }
    }
    return {
      totalGroups: groups.length,
      activePurposeCount,
      openRooms,
      totalSeatsOpen,
      totalLearners,
    };
  }, [groups, purposeCounts]);

  // Filtered groups list
  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((g) => {
      const gPurpose = g.studyPurpose || 'Exam Preparation';
      if (selectedPurpose !== 'ALL' && gPurpose !== selectedPurpose) return false;
      if (selectedBranch !== 'ALL' && (g.branch || '') !== selectedBranch) return false;
      if (onlyOpenSeats && getCapacityInfo(g).isFull) return false;
      if (q) {
        const hay = [
          g.name,
          g.description,
          gPurpose,
          g.branch || '',
          g.courseName || '',
          g.creatorName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [groups, selectedPurpose, selectedBranch, onlyOpenSeats, searchQuery]);

  // Filter courses in Create modal by chosen branch (or show all if none)
  const selectableCourses = useMemo(() => {
    if (!branch) return courses;
    const matched = courses.filter((c) => c.branch === branch);
    return matched.length > 0 ? matched : courses;
  }, [courses, branch]);

  const openCreateModal = () => {
    setEditingGroup(null);
    setName('');
    setStudyPurpose(
      selectedPurpose !== 'ALL' ? selectedPurpose : STUDY_GROUP_PURPOSES[0],
    );
    setMaxMembersInput('10');
    setBranch(selectedBranch !== 'ALL' ? selectedBranch : '');
    setCourseId('');
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (group: StudyGroup) => {
    setEditingGroup(group);
    setName(group.name);
    setStudyPurpose(group.studyPurpose || STUDY_GROUP_PURPOSES[0]);
    setMaxMembersInput(String(group.maxMembers || Math.max(10, group.memberCount)));
    setBranch(group.branch || '');
    setCourseId(group.courseId || '');
    setDescription(group.description);
    setModalOpen(true);
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMax = Math.floor(Number(maxMembersInput));
    const minAllowed = editingGroup ? Math.max(2, editingGroup.memberCount || 1) : 2;

    if (!Number.isFinite(parsedMax) || parsedMax < minAllowed || parsedMax > 500) {
      onToast(
        `Number of persons must be between ${minAllowed} and 500.`,
        'error',
      );
      return;
    }

    setSubmittingModal(true);
    try {
      if (editingGroup) {
        await updateStudyGroup(editingGroup.id, {
          name,
          description,
          studyPurpose,
          maxMembers: parsedMax,
          branch,
        });
        onToast(`Updated "${name.trim()}".`);
        setModalOpen(false);
        setEditingGroup(null);
      } else {
        const chosenCourse = courses.find((c) => c.id === courseId);
        const resolvedBranch = branch || chosenCourse?.branch || '';
        const newId = await createStudyGroup(profile, {
          name,
          description,
          studyPurpose,
          maxMembers: parsedMax,
          branch: resolvedBranch,
          courseId: chosenCourse?.id || '',
          courseName: chosenCourse?.name || '',
        });
        onToast(`Study group "${name.trim()}" created for up to ${parsedMax} persons.`);
        setModalOpen(false);
        setActiveGroupId(newId);
      }
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Could not save study group',
        'error',
      );
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleJoin = async (group: StudyGroup) => {
    setJoining(true);
    try {
      await joinStudyGroup(profile, group);
      onToast(`Joined "${group.name}".`);
      setActiveGroupId(group.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Join failed', 'error');
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async (group: StudyGroup) => {
    setLeaving(true);
    try {
      await leaveStudyGroup(profile, group);
      onToast(`Left "${group.name}".`);
      setActiveGroupId(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Leave failed', 'error');
    } finally {
      setLeaving(false);
    }
  };

  const handleDeleteGroup = async (group: StudyGroup) => {
    try {
      await deleteStudyGroup(group.id);
      onToast(`Study group "${group.name}" deleted.`);
      setConfirmDeleteId(null);
      if (activeGroupId === group.id) setActiveGroupId(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadChatAttachment(file);
      setMsgUrl(uploaded.url);
      setMsgFileName(uploaded.fileName);
      onToast(`Attached ${uploaded.fileName}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Attachment upload failed', 'error');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const trimmed = msgText.trim();
    if (!trimmed && !msgUrl) return;
    const finalText = trimmed || `Shared file: ${msgFileName || 'Attachment'}`;
    setSending(true);
    try {
      await postGroupMessage(profile, activeGroup.id, finalText, msgUrl, msgFileName);
      setMsgText('');
      setMsgUrl('');
      setMsgFileName('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Send failed', 'error');
    } finally {
      setSending(false);
    }
  };

  // Shared Create / Edit Modal
  const groupModal = modalOpen ? (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 my-8 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
              {editingGroup ? 'Edit Study Group' : 'Create Study Group'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Set the group name, study purpose category, and member capacity limit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setModalOpen(false);
              setEditingGroup(null);
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleModalSubmit} className="space-y-4">
          {/* 1. Group Name */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Group Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              maxLength={SCHEMA_LIMITS.groupNameMax}
              placeholder="e.g., CSE Algorithms Midterm Sprint"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* 2. Category of Study Purpose */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Category of Study Purpose
            </label>
            <select
              value={studyPurpose}
              onChange={(e) => setStudyPurpose(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {STUDY_GROUP_PURPOSES.map((purpose) => (
                <option key={purpose} value={purpose}>
                  {purpose}
                </option>
              ))}
            </select>
            {PURPOSE_HINTS[studyPurpose] && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {PURPOSE_HINTS[studyPurpose]}
              </p>
            )}
          </div>

          {/* 3. Number of Persons (Max Members Limit) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                Number of Persons (Capacity Limit)
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {editingGroup
                  ? `Min ${Math.max(2, editingGroup.memberCount)} · Max 500`
                  : 'Min 2 · Max 500'}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={maxMembersInput}
                onChange={(e) => setMaxMembersInput(e.target.value)}
                required
                min={editingGroup ? Math.max(2, editingGroup.memberCount) : 2}
                max={500}
                step={1}
                placeholder="10"
                className="w-full sm:w-32 px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {PERSON_LIMIT_PRESETS.map((preset) => {
                  const minRequired = editingGroup ? Math.max(2, editingGroup.memberCount) : 2;
                  const disabled = preset < minRequired;
                  const active = Number(maxMembersInput) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={disabled}
                      onClick={() => setMaxMembersInput(String(preset))}
                      className={`px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset} persons
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {editingGroup
                ? `Currently ${editingGroup.memberCount} member${editingGroup.memberCount === 1 ? '' : 's'} joined. New joins stop automatically once this limit is reached.`
                : 'You are automatically enrolled as person 1. New joins stop once the group reaches this limit.'}
            </p>
          </div>

          {/* 4. Branch & Course */}
          <div className={`grid grid-cols-1 ${editingGroup ? '' : 'sm:grid-cols-2'} gap-3`}>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Degree Branch (optional)
              </label>
              <select
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
                  setCourseId('');
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">All Branches / Interdisciplinary</option>
                {DEGREE_BRANCHES.map((b) => (
                  <option key={b.id} value={b.code}>
                    {b.code} · {b.name}
                  </option>
                ))}
              </select>
            </div>

            {!editingGroup && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Course (optional)
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">General Campus Study</option>
                  {selectableCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 5. Description */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Study Plan & Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={3}
              maxLength={SCHEMA_LIMITS.groupDescMax}
              placeholder="Outline topics, weekly meeting cadence, syllabus chapters, or deliverables..."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingGroup(null);
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingModal}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
            >
              {submittingModal
                ? editingGroup
                  ? 'Saving...'
                  : 'Creating...'
                : editingGroup
                  ? 'Save Changes'
                  : 'Create Study Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // ===========================================================================
  // ACTIVE ROOM VIEW
  // ===========================================================================
  if (activeGroup) {
    const canManage =
      activeGroup.creatorId === profile.uid || profile.role === 'admin';
    const liveCount = membersLoaded ? members.length : activeGroup.memberCount;
    const cap = getCapacityInfo(activeGroup, liveCount);
    const purposeLabel = activeGroup.studyPurpose || 'Exam Preparation';

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveGroupId(null);
              setConfirmDeleteId(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            All Study Groups
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <button
                type="button"
                onClick={() => openEditModal(activeGroup)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Group
              </button>
            )}

            {canManage &&
              (confirmDeleteId === activeGroup.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(activeGroup)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeGroup.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-[#0F1B2D] border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Group
                </button>
              ))}

            {isMember ? (
              <button
                type="button"
                disabled={leaving}
                onClick={() => handleLeave(activeGroup)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {leaving ? 'Leaving...' : 'Leave Group'}
              </button>
            ) : cap.isFull ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg whitespace-nowrap">
                <Lock className="w-3.5 h-3.5" />
                Group Full ({cap.count}/{cap.max} persons)
              </span>
            ) : (
              <button
                type="button"
                disabled={joining}
                onClick={() => handleJoin(activeGroup)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                {joining
                  ? 'Joining...'
                  : cap.spotsLeft !== null
                    ? `Join Group (${cap.spotsLeft} spot${cap.spotsLeft === 1 ? '' : 's'} left)`
                    : 'Join to Participate'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Chat Thread */}
          <div className="lg:col-span-8 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[600px] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-medium text-teal-700 dark:text-teal-400">{purposeLabel}</span>
                {activeGroup.branch && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeGroup.branch}</span>
                  </>
                )}
                {activeGroup.courseName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeGroup.courseName}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {cap.max !== null
                    ? `${cap.count} / ${cap.max} persons`
                    : `${cap.count} persons`}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mt-0.5">
                {activeGroup.name}
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/40 dark:bg-[#0A1322]">
              {!membersLoaded ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10">
                  Loading live study room...
                </p>
              ) : !isMember && profile.role !== 'admin' ? (
                <div className="text-center py-12 max-w-sm mx-auto">
                  {cap.isFull ? (
                    <>
                      <Lock className="w-8 h-8 text-amber-600 mx-auto mb-3" />
                      <p className="text-sm text-slate-800 dark:text-slate-100 font-semibold mb-1">
                        This study group is at full capacity
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                        All {cap.max} seats are currently filled ({cap.count}/{cap.max} persons).
                        Return to the directory to join another open room or create a new group.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveGroupId(null)}
                        className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                      >
                        Browse Open Groups
                      </button>
                    </>
                  ) : (
                    <>
                      <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                      <p className="text-sm text-slate-700 dark:text-slate-200 font-medium mb-1">
                        Members-only discussion
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                        Join this {purposeLabel.toLowerCase()} room to participate in real-time
                        discussion and share study files.
                        {cap.spotsLeft !== null &&
                          ` ${cap.spotsLeft} of ${cap.max} seats available.`}
                      </p>
                      <button
                        type="button"
                        disabled={joining}
                        onClick={() => handleJoin(activeGroup)}
                        className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {joining ? 'Joining...' : 'Join Study Group'}
                      </button>
                    </>
                  )}
                </div>
              ) : messages.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                  No messages yet. Start the discussion by sharing a study question or file.
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === profile.uid;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        {m.senderName} · {formatDateTime(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm leading-relaxed space-y-2 ${
                          isMine
                            ? 'bg-teal-700 text-white'
                            : 'bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                        {m.resourceUrl && isImageUrl(m.resourceUrl) && (
                          <a href={m.resourceUrl} target="_blank" rel="noopener noreferrer">
                            <img
                              src={m.resourceUrl}
                              alt={m.fileName || 'Shared attachment'}
                              className="max-h-56 rounded-lg border border-black/10 object-contain"
                            />
                          </a>
                        )}
                        {m.resourceUrl && (
                          <a
                            href={m.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={m.fileName || undefined}
                            className={`inline-flex items-center gap-1.5 text-xs underline ${
                              isMine ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                            }`}
                          >
                            <Paperclip className="w-3 h-3" />
                            {m.fileName || 'Attached Resource'}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {isMember && (
              <form
                onSubmit={handleSend}
                className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1B2D] space-y-2"
              >
                {msgFileName && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/70 rounded-lg text-xs text-teal-900 dark:text-teal-100">
                    <span className="inline-flex items-center gap-1.5 truncate font-mono">
                      <Paperclip className="w-3.5 h-3.5 shrink-0" />
                      {msgFileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMsgUrl('');
                        setMsgFileName('');
                      }}
                      className="text-red-700 dark:text-red-400 hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="flex gap-2">
                  <label
                    className="inline-flex items-center justify-center px-3 py-2 text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer shrink-0"
                    title="Attach file (PDF, image, doc)"
                  >
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.doc,.docx"
                      disabled={uploadingFile}
                      onChange={handleAttachFile}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder={
                      uploadingFile
                        ? 'Uploading attachment...'
                        : 'Write a message to the study group...'
                    }
                    maxLength={SCHEMA_LIMITS.messageMax}
                    className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={sending || uploadingFile || (!msgText.trim() && !msgUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Group Details & Live Members Sidebar */}
          <div className="lg:col-span-4 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 h-fit space-y-5">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0B192C] dark:text-white mb-3">
                Group Details
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Study Purpose</dt>
                  <dd className="text-[#0B192C] dark:text-white font-medium text-right">{purposeLabel}</dd>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Degree Branch</dt>
                  <dd className="text-[#0B192C] dark:text-white font-medium text-right">
                    {activeGroup.branch || 'All Branches'}
                  </dd>
                </div>
                {activeGroup.courseName && (
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Course</dt>
                    <dd className="text-[#0B192C] dark:text-white font-medium text-right">
                      {activeGroup.courseName}
                    </dd>
                  </div>
                )}
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Group Host</dt>
                  <dd className="text-[#0B192C] dark:text-white font-medium text-right">
                    {activeGroup.creatorName}
                  </dd>
                </div>
              </dl>

              {/* Live Capacity Progress */}
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Capacity</span>
                  <span className="font-mono tabular-nums font-medium text-[#0B192C] dark:text-white">
                    {cap.max !== null
                      ? `${cap.count} / ${cap.max} persons`
                      : `${cap.count} persons`}
                  </span>
                </div>
                {cap.max !== null && (
                  <>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          cap.isFull ? 'bg-amber-600' : 'bg-teal-700'
                        }`}
                        style={{ width: `${cap.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      {cap.isFull ? (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                          <span className="text-amber-800 dark:text-amber-300 font-medium">
                            Group Full · No spots open
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span className="text-emerald-800 dark:text-emerald-300 font-medium tabular-nums">
                            {cap.spotsLeft} spot{cap.spotsLeft === 1 ? '' : 's'} remaining
                          </span>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-[#0B192C] dark:text-white mb-1.5">
                About This Group
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeGroup.description}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3 tabular-nums">
                Members ({cap.max !== null ? `${members.length} / ${cap.max}` : members.length})
              </p>
              <ul className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {members.map((mem) => (
                  <li
                    key={mem.id}
                    className="flex items-center justify-between text-sm text-slate-800 dark:text-slate-100"
                  >
                    <span className="truncate">
                      {mem.displayName}
                      {mem.userId === profile.uid && (
                        <span className="text-xs text-slate-400"> (You)</span>
                      )}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 capitalize shrink-0 ml-2">
                      {mem.role === 'owner' ? 'Host' : 'Member'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {groupModal}
      </div>
    );
  }

  // ===========================================================================
  // STUDY GROUPS DIRECTORY VIEW
  // ===========================================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Study Groups</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Create or join real-time study groups organized by study purpose category and member capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Study Group
        </button>
      </div>

      {/* Live KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Study Groups</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {kpiStats.totalGroups}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {kpiStats.openRooms} accepting new members
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Study Purposes Active</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {kpiStats.activePurposeCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}/ {STUDY_GROUP_PURPOSES.length}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Purpose categories listed</p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Spots Available</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {kpiStats.totalSeatsOpen}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Across capped rooms</p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Participants</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {kpiStats.totalLearners}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Verified campus members</p>
        </div>
      </div>

      {/* Categories of Study Purpose Filter Bar */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Categories of Study Purpose
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredGroups.length} of {groups.length} group
            {groups.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedPurpose('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
              selectedPurpose === 'ALL'
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            All Purposes{' '}
            <span className="font-mono tabular-nums opacity-80">({groups.length})</span>
          </button>

          {STUDY_GROUP_PURPOSES.map((purpose) => {
            const count = purposeCounts[purpose] || 0;
            const active = selectedPurpose === purpose;
            return (
              <button
                key={purpose}
                type="button"
                onClick={() => setSelectedPurpose(purpose)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {purpose}{' '}
                <span className="font-mono tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Secondary Search + Branch + Open Seats Controls */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by group name, study purpose, branch, or host..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            aria-label="Filter by degree branch"
            className="px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">All Degree Branches</option>
            {DEGREE_BRANCHES.map((b) => (
              <option key={b.id} value={b.code}>
                {b.code} · {b.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg whitespace-nowrap cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyOpenSeats}
              onChange={(e) => setOnlyOpenSeats(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-teal-700 dark:text-teal-400 focus:ring-teal-600"
            />
            Open seats only
          </label>
        </div>
      </div>

      {/* Groups Grid or Empty State */}
      {groups.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
            No study groups created yet
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-md mx-auto">
            Start the first campus study group by choosing a group name, study purpose category,
            and the number of persons allowed to join.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Study Group
          </button>
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <Users className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
          <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
            No matching study groups
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            No groups match your current study purpose or branch filters. You can clear filters
            or create a group for{' '}
            <span className="font-medium text-[#0B192C] dark:text-white">
              {selectedPurpose !== 'ALL' ? selectedPurpose : 'this topic'}
            </span>
            .
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedPurpose('ALL');
                setSelectedBranch('ALL');
                setSearchQuery('');
                setOnlyOpenSeats(false);
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Study Group
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGroups.map((grp) => {
            const canManage = grp.creatorId === profile.uid || profile.role === 'admin';
            const cap = getCapacityInfo(grp);
            const purposeLabel = grp.studyPurpose || 'Exam Preparation';

            return (
              <article
                key={grp.id}
                className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  {/* Unboxed Metadata Line */}
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{purposeLabel}</span>
                    {(grp.branch || grp.courseName) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {grp.branch || grp.courseName}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Group Name & Description */}
                  <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1.5">
                    {grp.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4 line-clamp-2">
                    {grp.description}
                  </p>

                  {/* Capacity Bar & Dual-Coded Seat Availability */}
                  <div className="mb-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium">
                        {cap.isFull ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                            <span className="text-amber-800 dark:text-amber-300">Full</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                            <span className="text-emerald-800 dark:text-emerald-300 tabular-nums">
                              {cap.spotsLeft !== null
                                ? `${cap.spotsLeft} spot${cap.spotsLeft === 1 ? '' : 's'} open`
                                : 'Open'}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium">
                        {cap.max !== null
                          ? `${cap.count} / ${cap.max} persons`
                          : `${cap.count} persons`}
                      </span>
                    </div>

                    {cap.max !== null && (
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            cap.isFull ? 'bg-amber-600' : 'bg-teal-700'
                          }`}
                          style={{ width: `${cap.pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Host: {grp.creatorName}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canManage && confirmDeleteId === grp.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(grp)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(grp)}
                              className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                              title="Edit study group"
                              aria-label={`Edit ${grp.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(grp.id)}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                              title="Delete study group"
                              aria-label={`Delete ${grp.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveGroupId(grp.id)}
                          className="px-3.5 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Open Room
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {groupModal}
    </div>
  );
}
