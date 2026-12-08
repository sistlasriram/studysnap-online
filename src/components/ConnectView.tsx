import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Clock,
  Coins,
  Copy,
  Flame,
  GraduationCap,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { DEGREE_BRANCHES } from '../lib/degreeCatalog';
import {
  registerCampusMemberAdmin,
  removeConnection,
  respondToConnection,
  sendConnectionRequest,
} from '../lib/studyService';
import {
  formatTimestamp,
  SCHEMA_LIMITS,
  type College,
  type Connection,
  type Course,
  type LectureVideo,
  type PublicProfile,
  type StudyMaterial,
  type UserRole,
} from '../types/studysnap';

interface ConnectViewProps {
  profile: PublicProfile;
  directory: PublicProfile[];
  courses: Course[];
  colleges: College[];
  connections: Connection[];
  materials: StudyMaterial[];
  approvedVideos: LectureVideo[];
  onRefresh: () => void;
  onStartChat: (peer: PublicProfile) => Promise<void> | void;
  onNavigateProfile: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

type ConnectTab = 'discover' | 'incoming' | 'sent' | 'connections';
type RoleFilter = 'all' | 'student' | 'professor' | 'admin';

function formatRoleLabel(role: UserRole): string {
  if (role === 'professor') return 'Verified Faculty';
  if (role === 'admin') return 'Campus Admin';
  return 'Student';
}

function RoleIcon({ role, className = 'w-3.5 h-3.5' }: { role: UserRole; className?: string }) {
  if (role === 'professor') return <GraduationCap className={className} />;
  if (role === 'admin') return <ShieldCheck className={className} />;
  return <User className={className} />;
}

export function ConnectView({
  profile,
  directory,
  courses,
  colleges,
  connections,
  materials,
  approvedVideos,
  onStartChat,
  onNavigateProfile,
  onToast,
}: ConnectViewProps) {
  const [tab, setTab] = useState<ConnectTab>('discover');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [collegeFilter, setCollegeFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [startingChatUid, setStartingChatUid] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Admin register real classmate / faculty member modal
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<'student' | 'professor'>('student');
  const [newCollegeId, setNewCollegeId] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [newBio, setNewBio] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [openChatAfterAdd, setOpenChatAfterAdd] = useState(false);

  // Store only UID so inspected profile always stays synced with live Firestore `directory`
  const [selectedPeerUid, setSelectedPeerUid] = useState<string | null>(null);
  const selectedPeer = useMemo(
    () => (selectedPeerUid ? directory.find((d) => d.uid === selectedPeerUid) ?? null : null),
    [directory, selectedPeerUid],
  );

  // Map courseId -> Course for branch resolution
  const courseById = useMemo(() => {
    const map = new Map<string, Course>();
    courses.forEach((c) => map.set(c.id, c));
    return map;
  }, [courses]);

  const getPeerBranch = (peer: PublicProfile): string => {
    if (peer.courseId) {
      const course = courseById.get(peer.courseId);
      if (course?.branch) return course.branch;
    }
    if (peer.courseName) {
      const byName = courses.find(
        (c) => c.name.toLowerCase() === peer.courseName?.toLowerCase(),
      );
      if (byName?.branch) return byName.branch;
    }
    return '';
  };

  // All real verified members excluding current user
  const otherUsers = useMemo(
    () => directory.filter((p) => p.uid !== profile.uid),
    [directory, profile.uid],
  );

  const roleCounts = useMemo(() => {
    let student = 0;
    let professor = 0;
    let admin = 0;
    for (const p of otherUsers) {
      if (p.role === 'professor') professor += 1;
      else if (p.role === 'admin') admin += 1;
      else student += 1;
    }
    return { all: otherUsers.length, student, professor, admin };
  }, [otherUsers]);

  const connectionByPeer = useMemo(() => {
    const map = new Map<string, Connection>();
    connections.forEach((c) => {
      const peerId = c.requesterId === profile.uid ? c.recipientId : c.requesterId;
      map.set(peerId, c);
    });
    return map;
  }, [connections, profile.uid]);

  const incomingPending = useMemo(
    () =>
      connections.filter(
        (c) => c.status === 'pending' && c.recipientId === profile.uid,
      ),
    [connections, profile.uid],
  );

  const outgoingPending = useMemo(
    () =>
      connections.filter(
        (c) => c.status === 'pending' && c.requesterId === profile.uid,
      ),
    [connections, profile.uid],
  );

  const acceptedConnections = useMemo(
    () => connections.filter((c) => c.status === 'accepted'),
    [connections],
  );

  const filteredPeers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return otherUsers.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (courseFilter !== 'ALL') {
        if (courseFilter === 'MY_COURSE') {
          if (!profile.courseId || p.courseId !== profile.courseId) return false;
        } else if (p.courseId !== courseFilter) {
          return false;
        }
      }
      if (branchFilter !== 'ALL') {
        if (getPeerBranch(p) !== branchFilter) return false;
      }
      if (collegeFilter !== 'ALL' && (p.collegeId || '') !== collegeFilter) {
        return false;
      }
      if (q) {
        const branchName = getPeerBranch(p);
        const hay = [
          p.displayName,
          p.username,
          p.role,
          formatRoleLabel(p.role),
          p.collegeName || '',
          p.courseName || '',
          branchName,
          p.bio || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    otherUsers,
    roleFilter,
    courseFilter,
    branchFilter,
    collegeFilter,
    search,
    profile.courseId,
    courseById,
    courses,
  ]);

  const handleSend = async (target: PublicProfile) => {
    setBusyId(target.uid);
    try {
      const outcome = await sendConnectionRequest(profile, target);
      if (outcome === 'accepted') {
        onToast(`Connected with ${target.displayName} (mutual request accepted).`);
      } else if (outcome === 'exists') {
        onToast(`Connection with ${target.displayName} is already active or pending.`);
      } else {
        onToast(`Connection request sent to ${target.displayName}.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Request failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (conn: Connection, status: 'accepted' | 'rejected') => {
    setBusyId(conn.id);
    try {
      await respondToConnection(profile, conn, status);
      onToast(
        status === 'accepted'
          ? `Connected with ${conn.requesterName}.`
          : `Declined request from ${conn.requesterName}.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (connId: string, label = 'Connection removed.') => {
    setBusyId(connId);
    try {
      await removeConnection(connId);
      setConfirmRemoveId(null);
      onToast(label);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Remove failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenChat = async (peer: PublicProfile) => {
    setStartingChatUid(peer.uid);
    try {
      await onStartChat(peer);
    } finally {
      setStartingChatUid(null);
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedInvite(true);
      onToast('Campus invite link copied. Share it with classmates and faculty to sign in.');
      window.setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      onToast('Could not copy link automatically. Share your browser address bar URL.', 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingMember(true);
    try {
      const chosenCollege = colleges.find((c) => c.id === newCollegeId) || colleges[0];
      const chosenCourse = courses.find((c) => c.id === newCourseId);
      const created = await registerCampusMemberAdmin({
        displayName: newName,
        username: newUsername,
        role: newRole,
        collegeId: chosenCollege?.id || '',
        collegeName: chosenCollege?.name || '',
        courseId: chosenCourse?.id || '',
        courseName: chosenCourse?.name || '',
        bio: newBio,
      });
      onToast(
        `${created.displayName} added to the live campus directory as ${formatRoleLabel(created.role)}.`,
      );
      setNewName('');
      setNewUsername('');
      setNewRole('student');
      setNewCourseId('');
      setNewBio('');
      setAddMemberOpen(false);
      if (openChatAfterAdd) {
        setOpenChatAfterAdd(false);
        await onStartChat(created);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add campus member', 'error');
    } finally {
      setAddingMember(false);
    }
  };

  const hasActiveFilters =
    roleFilter !== 'all' ||
    courseFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    collegeFilter !== 'ALL' ||
    search.trim().length > 0;

  const resetFilters = () => {
    setRoleFilter('all');
    setCourseFilter('ALL');
    setBranchFilter('ALL');
    setCollegeFilter('ALL');
    setSearch('');
  };

  // Selected peer real activity data
  const selectedPeerMaterials = useMemo(
    () => (selectedPeer ? materials.filter((m) => m.authorId === selectedPeer.uid) : []),
    [selectedPeer, materials],
  );
  const selectedPeerVideos = useMemo(
    () => (selectedPeer ? approvedVideos.filter((v) => v.professorId === selectedPeer.uid) : []),
    [selectedPeer, approvedVideos],
  );
  const selectedPeerConn = selectedPeer ? connectionByPeer.get(selectedPeer.uid) : undefined;
  const selectedPeerBranch = selectedPeer ? getPeerBranch(selectedPeer) : '';

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Campus Connect</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Find real classmates and verified faculty across courses, inspect academic profiles,
            and start live 1-on-1 direct chats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'discover'
                ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Directory <span className="font-mono tabular-nums">({otherUsers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'incoming'
                ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Incoming{' '}
            <span className="font-mono tabular-nums">({incomingPending.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('sent')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'sent'
                ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Sent <span className="font-mono tabular-nums">({outgoingPending.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('connections')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'connections'
                ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Connected{' '}
            <span className="font-mono tabular-nums">({acceptedConnections.length})</span>
          </button>
        </div>
      </div>

      {/* Live Campus Directory KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Verified Campus Members</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {directory.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {otherUsers.length} peer{otherUsers.length === 1 ? '' : 's'} + your profile
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Classmates (Students)</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {roleCounts.student}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Live signed-in learners</p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Verified Faculty</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {roleCounts.professor}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {roleCounts.admin > 0
              ? `+ ${roleCounts.admin} campus admin${roleCounts.admin === 1 ? '' : 's'}`
              : 'Approved course instructors'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Your Network</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white tabular-nums mt-1">
            {acceptedConnections.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {incomingPending.length} incoming · {outgoingPending.length} sent
          </p>
        </div>
      </div>

      {/* DISCOVER DIRECTORY TAB */}
      {tab === 'discover' && (
        <div className="space-y-4">
          {/* Role + Course + Branch + Search Filter Card */}
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'All People', count: roleCounts.all },
                    { id: 'student', label: 'Classmates', count: roleCounts.student },
                    { id: 'professor', label: 'Faculty', count: roleCounts.professor },
                    { id: 'admin', label: 'Admins', count: roleCounts.admin },
                  ] as const
                ).map((item) => {
                  const active = roleFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRoleFilter(item.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {item.label}{' '}
                      <span className="font-mono tabular-nums opacity-80">({item.count})</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {profile.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewCollegeId(colleges[0]?.id || '');
                      setAddMemberOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Classmate / Faculty
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Invite Link Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Campus Invite Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, @username, course, branch, or college..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                aria-label="Filter by course"
                className="md:col-span-3 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">All Courses</option>
                {profile.courseId && (
                  <option value="MY_COURSE">
                    My Course ({profile.courseName || 'Current'})
                  </option>
                )}
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>

              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter by degree branch"
                className="md:col-span-2 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">All Branches</option>
                {DEGREE_BRANCHES.map((b) => (
                  <option key={b.id} value={b.code}>
                    {b.code}
                  </option>
                ))}
              </select>

              <select
                value={collegeFilter}
                onChange={(e) => setCollegeFilter(e.target.value)}
                aria-label="Filter by college"
                className="md:col-span-2 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">All Colleges</option>
                {colleges.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.code} · {col.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Empty States vs Live Peer Cards */}
          {otherUsers.length === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between">
                <div>
                  <Users className="w-8 h-8 text-teal-700 dark:text-teal-400 mb-3" />
                  <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-1.5">
                    Waiting for classmates and faculty to sign in
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                    Campus Connect only lists real, Google-verified StudySnap accounts—never
                    placeholder or demo users. As soon as another student or professor signs in,
                    their profile appears here automatically in real time so you can inspect
                    their courses, connect, and start a 1-on-1 direct chat.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {profile.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCollegeId(colleges[0]?.id || '');
                        setAddMemberOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add Classmate / Faculty
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg cursor-pointer ${
                      profile.role === 'admin'
                        ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60'
                        : 'text-white bg-teal-700 hover:bg-teal-800'
                    }`}
                  >
                    <Copy className="w-4 h-4" />
                    {copiedInvite ? 'Link Copied' : 'Copy Campus Invite Link'}
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateProfile}
                    className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                  >
                    Complete My Profile
                  </button>
                </div>
              </div>

              {/* Your Live Public Profile Preview */}
              <div className="lg:col-span-5 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Your Live Public Card
                  </p>
                  <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Discoverable
                  </span>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                    <RoleIcon role={profile.role} className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span className="font-medium text-teal-700 dark:text-teal-400">
                      {formatRoleLabel(profile.role)}
                    </span>
                    {profile.collegeName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{profile.collegeName}</span>
                      </>
                    )}
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                    {profile.displayName}
                  </h4>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">@{profile.username}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                    {profile.courseName || 'No course selected yet — set your course in Profile'}
                  </p>
                  {profile.bio && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">{profile.bio}</p>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>{profile.studyTokens} tokens</span>
                  <span>{profile.dailyStreak}d streak</span>
                </div>
              </div>
            </div>
          ) : filteredPeers.length === 0 ? (
            <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
                No matching classmates or faculty
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                Try clearing one of your role, course, branch, or search filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPeers.map((peer) => {
                const existingConn = connectionByPeer.get(peer.uid);
                const peerBranch = getPeerBranch(peer);
                const peerMatCount = materials.filter((m) => m.authorId === peer.uid).length;
                const peerVidCount = approvedVideos.filter((v) => v.professorId === peer.uid).length;
                const isIncomingFromPeer =
                  existingConn?.status === 'pending' &&
                  existingConn.recipientId === profile.uid;
                const isOutgoingToPeer =
                  existingConn?.status === 'pending' &&
                  existingConn.requesterId === profile.uid;

                return (
                  <article
                    key={peer.uid}
                    className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                          <RoleIcon role={peer.role} className="w-3.5 h-3.5" />
                          {formatRoleLabel(peer.role)}
                        </span>
                        {peerBranch && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{peerBranch}</span>
                          </>
                        )}
                        {peer.collegeName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{peer.collegeName}</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedPeerUid(peer.uid)}
                        className="text-left group cursor-pointer"
                      >
                        <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                          {peer.displayName}
                        </h3>
                      </button>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">@{peer.username}</p>

                      {peer.courseName && (
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mt-2">
                          {peer.courseName}
                        </p>
                      )}
                      {peer.bio && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                          {peer.bio}
                        </p>
                      )}

                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>{peer.studyTokens} tokens</span>
                        <span>{peer.dailyStreak}d streak</span>
                        {peerMatCount > 0 && (
                          <span>
                            {peerMatCount} note{peerMatCount === 1 ? '' : 's'}
                          </span>
                        )}
                        {peerVidCount > 0 && (
                          <span>
                            {peerVidCount} lecture{peerVidCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                      {!existingConn || existingConn.status === 'rejected' ? (
                        <button
                          type="button"
                          disabled={busyId === peer.uid}
                          onClick={() => handleSend(peer)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {busyId === peer.uid ? 'Sending...' : 'Connect'}
                        </button>
                      ) : existingConn.status === 'accepted' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <UserCheck className="w-3.5 h-3.5" />
                          Connected
                        </span>
                      ) : isIncomingFromPeer ? (
                        <button
                          type="button"
                          disabled={busyId === existingConn.id}
                          onClick={() => handleRespond(existingConn, 'accepted')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                      ) : isOutgoingToPeer ? (
                        <button
                          type="button"
                          disabled={busyId === existingConn.id}
                          onClick={() => handleRemove(existingConn.id, 'Connection request withdrawn.')}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:text-red-700 cursor-pointer"
                          title="Click to withdraw pending request"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Pending · Withdraw
                        </button>
                      ) : null}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPeerUid(peer.uid)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          disabled={startingChatUid === peer.uid}
                          onClick={() => handleOpenChat(peer)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {startingChatUid === peer.uid ? 'Opening...' : 'Chat'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INCOMING REQUESTS TAB */}
      {tab === 'incoming' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {incomingPending.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending incoming connection requests.
            </p>
          ) : (
            incomingPending.map((conn) => {
              const peerProfile = directory.find((d) => d.uid === conn.requesterId);
              return (
                <div
                  key={conn.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => peerProfile && setSelectedPeerUid(peerProfile.uid)}
                      className="text-sm font-semibold text-[#0B192C] dark:text-white hover:text-teal-700 dark:hover:text-teal-300 text-left cursor-pointer"
                    >
                      {peerProfile?.displayName || conn.requesterName}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {peerProfile ? formatRoleLabel(peerProfile.role) : 'Campus Member'}
                      {peerProfile?.courseName ? ` · ${peerProfile.courseName}` : ''}
                      {peerProfile?.collegeName ? ` · ${peerProfile.collegeName}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {peerProfile && (
                      <button
                        type="button"
                        onClick={() => setSelectedPeerUid(peerProfile.uid)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        Inspect
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === conn.id}
                      onClick={() => handleRespond(conn, 'accepted')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyId === conn.id}
                      onClick={() => handleRespond(conn, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SENT REQUESTS TAB */}
      {tab === 'sent' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {outgoingPending.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending outgoing connection requests.
            </p>
          ) : (
            outgoingPending.map((conn) => {
              const peerProfile = directory.find((d) => d.uid === conn.recipientId);
              return (
                <div
                  key={conn.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => peerProfile && setSelectedPeerUid(peerProfile.uid)}
                      className="text-sm font-semibold text-[#0B192C] dark:text-white hover:text-teal-700 dark:hover:text-teal-300 text-left cursor-pointer"
                    >
                      {peerProfile?.displayName || conn.recipientName}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {peerProfile ? formatRoleLabel(peerProfile.role) : 'Campus Member'}
                      {peerProfile?.courseName ? ` · ${peerProfile.courseName}` : ''}
                      {' · Sent '}
                      {formatTimestamp(conn.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {peerProfile && (
                      <button
                        type="button"
                        disabled={startingChatUid === peerProfile.uid}
                        onClick={() => handleOpenChat(peerProfile)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Chat
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === conn.id}
                      onClick={() => handleRemove(conn.id, 'Connection request withdrawn.')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-[#0F1B2D] border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Withdraw
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ACCEPTED CONNECTIONS TAB */}
      {tab === 'connections' && (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {acceptedConnections.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active connections yet. Browse the Directory tab to connect with classmates and
              faculty.
            </p>
          ) : (
            acceptedConnections.map((conn) => {
              const peerId = conn.requesterId === profile.uid ? conn.recipientId : conn.requesterId;
              const peerName =
                conn.requesterId === profile.uid ? conn.recipientName : conn.requesterName;
              const peerProfile = directory.find((d) => d.uid === peerId);

              return (
                <div
                  key={conn.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => peerProfile && setSelectedPeerUid(peerProfile.uid)}
                      className="text-sm font-semibold text-[#0B192C] dark:text-white hover:text-teal-700 dark:hover:text-teal-300 text-left cursor-pointer"
                    >
                      {peerProfile?.displayName || peerName}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {peerProfile ? formatRoleLabel(peerProfile.role) : 'Campus Peer'}
                      {peerProfile?.courseName ? ` · ${peerProfile.courseName}` : ''}
                      {peerProfile?.collegeName ? ` · ${peerProfile.collegeName}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {peerProfile && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedPeerUid(peerProfile.uid)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          disabled={startingChatUid === peerProfile.uid}
                          onClick={() => handleOpenChat(peerProfile)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Direct Chat
                        </button>
                      </>
                    )}
                    {confirmRemoveId === conn.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === conn.id}
                          onClick={() => handleRemove(conn.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                        >
                          Confirm Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === conn.id}
                        onClick={() => setConfirmRemoveId(conn.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-[#0F1B2D] border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Live Academic Profile Inspector Modal */}
      {selectedPeer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full p-6 my-8 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                    <RoleIcon role={selectedPeer.role} className="w-3.5 h-3.5" />
                    {formatRoleLabel(selectedPeer.role)}
                  </span>
                  {selectedPeerBranch && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedPeerBranch}</span>
                    </>
                  )}
                  {selectedPeer.collegeName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedPeer.collegeName}</span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-[#0B192C] dark:text-white mt-1">
                  {selectedPeer.displayName}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <span className="font-mono">@{selectedPeer.username}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Joined {formatTimestamp(selectedPeer.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPeerUid(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                aria-label="Close profile inspector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedPeer.courseName && (
              <div className="text-sm text-slate-800 dark:text-slate-100 font-medium">
                {selectedPeer.courseName}
              </div>
            )}
            {selectedPeer.bio && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{selectedPeer.bio}</p>
            )}

            {/* Real Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 text-center">
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                  <Coins className="w-3 h-3 text-teal-700 dark:text-teal-400" />
                  Tokens
                </p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {selectedPeer.studyTokens}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                  <Flame className="w-3 h-3 text-amber-600" />
                  Streak
                </p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {selectedPeer.dailyStreak}d
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                  <BookOpen className="w-3 h-3 text-slate-600 dark:text-slate-300" />
                  Materials
                </p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {selectedPeerMaterials.length}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                  <Video className="w-3 h-3 text-teal-700 dark:text-teal-400" />
                  Lectures
                </p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {selectedPeerVideos.length}
                </p>
              </div>
            </div>

            {/* Real Published Lectures */}
            {selectedPeerVideos.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Published Lectures ({selectedPeerVideos.length})
                </p>
                <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                  {selectedPeerVideos.slice(0, 4).map((vid) => (
                    <li
                      key={vid.id}
                      className="text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-800/80"
                    >
                      <span className="truncate font-medium">{vid.title}</span>
                      <span className="text-slate-500 dark:text-slate-400 shrink-0 font-mono">
                        {vid.branch || vid.durationLabel || 'Video'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Real Shared Study Materials */}
            {selectedPeerMaterials.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Shared Study Materials ({selectedPeerMaterials.length})
                </p>
                <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                  {selectedPeerMaterials.slice(0, 4).map((mat) => (
                    <li
                      key={mat.id}
                      className="text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-800/80"
                    >
                      <span className="truncate font-medium">{mat.title}</span>
                      <span className="text-slate-500 dark:text-slate-400 shrink-0 capitalize">
                        {mat.resourceType} · {mat.downloadsCount} dl
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Modal Action Footer */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                {selectedPeerConn?.status === 'accepted' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <UserCheck className="w-3.5 h-3.5" />
                    Connected on StudySnap
                  </span>
                )}
                {selectedPeerConn?.status === 'pending' &&
                  selectedPeerConn.requesterId === profile.uid && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                      <Clock className="w-3.5 h-3.5" />
                      Connection Request Sent
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(!selectedPeerConn || selectedPeerConn.status === 'rejected') && (
                  <button
                    type="button"
                    disabled={busyId === selectedPeer.uid}
                    onClick={() => handleSend(selectedPeer)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Connect
                  </button>
                )}

                {selectedPeerConn?.status === 'pending' &&
                  selectedPeerConn.recipientId === profile.uid && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === selectedPeerConn.id}
                        onClick={() => handleRespond(selectedPeerConn, 'accepted')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept Request
                      </button>
                      <button
                        type="button"
                        disabled={busyId === selectedPeerConn.id}
                        onClick={() => handleRespond(selectedPeerConn, 'rejected')}
                        className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  )}

                <button
                  type="button"
                  disabled={startingChatUid === selectedPeer.uid}
                  onClick={async () => {
                    const target = selectedPeer;
                    setSelectedPeerUid(null);
                    await handleOpenChat(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Start Direct Chat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin: Register Real Classmate or Faculty Member Modal */}
      {addMemberOpen && profile.role === 'admin' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 my-8 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
                  Add Classmate or Faculty Member
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Register a verified member directly in the live Firestore campus directory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={SCHEMA_LIMITS.displayNameMax}
                    placeholder="e.g., Dr. Ananya Rao"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Username (optional)
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    maxLength={SCHEMA_LIMITS.usernameMax}
                    placeholder="e.g., ananya.rao"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Campus Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewRole('student')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      newRole === 'student'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    Classmate (Student)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewRole('professor')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      newRole === 'professor'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Verified Faculty
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    College
                  </label>
                  <select
                    value={newCollegeId}
                    onChange={(e) => setNewCollegeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Campus Network</option>
                    {colleges.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.code} · {col.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Course
                  </label>
                  <select
                    value={newCourseId}
                    onChange={(e) => setNewCourseId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Select Course (optional)</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Academic Bio / Office Hours (optional)
                </label>
                <textarea
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  rows={2}
                  maxLength={SCHEMA_LIMITS.bioMax}
                  placeholder="e.g., Teaching Data Structures & Algorithms · Lab hours Tue/Thu 3-5 PM"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={openChatAfterAdd}
                  onChange={(e) => setOpenChatAfterAdd(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-teal-700 dark:text-teal-400 focus:ring-teal-600"
                />
                Open a 1-on-1 direct chat immediately after adding
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  {addingMember ? 'Adding...' : 'Add to Directory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
