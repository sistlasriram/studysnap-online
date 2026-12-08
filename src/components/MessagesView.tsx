import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  deleteDirectMessage,
  registerCampusMemberAdmin,
  sendDirectMessage,
  subscribeDirectMessages,
} from '../lib/studyService';
import { uploadChatAttachment } from '../lib/uploadService';
import {
  formatDateTime,
  formatTimestamp,
  SCHEMA_LIMITS,
  type College,
  type Course,
  type DirectMessage,
  type DirectThread,
  type PublicProfile,
  type UserRole,
} from '../types/studysnap';

interface MessagesViewProps {
  profile: PublicProfile;
  directory: PublicProfile[];
  courses: Course[];
  colleges: College[];
  threads: DirectThread[];
  selectedThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  onStartChat: (peer: PublicProfile) => Promise<void> | void;
  onOpenSavedNotes: () => Promise<void> | void;
  onNavigateConnect: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

function isImageUrl(url?: string): boolean {
  return Boolean(url && /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url));
}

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

export function MessagesView({
  profile,
  directory,
  courses,
  colleges,
  threads,
  selectedThreadId,
  onSelectThread,
  onStartChat,
  onOpenSavedNotes,
  onNavigateConnect,
  onToast,
}: MessagesViewProps) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [threadSearch, setThreadSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [attachName, setAttachName] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [sending, setSending] = useState(false);
  const [openingSavedNotes, setOpeningSavedNotes] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // New chat peer picker + quick admin register modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatMode, setNewChatMode] = useState<'pick' | 'register'>('pick');
  const [peerPickerQuery, setPeerPickerQuery] = useState('');
  const [startingUid, setStartingUid] = useState<string | null>(null);

  // Inline Admin Register Member form inside New Direct Chat modal
  const [regName, setRegName] = useState('');
  const [regRole, setRegRole] = useState<'student' | 'professor'>('student');
  const [regCourseId, setRegCourseId] = useState('');
  const [regBio, setRegBio] = useState('');
  const [registering, setRegistering] = useState(false);

  // Compact live peer profile modal
  const [inspectPeerUid, setInspectPeerUid] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selfThreadId = `dm_self_${profile.uid}`;
  const isSelfThread = (thread: DirectThread) =>
    thread.id === selfThreadId ||
    (thread.participants[0] === profile.uid && thread.participants[1] === profile.uid);

  const profileByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    directory.forEach((p) => map.set(p.uid, p));
    return map;
  }, [directory]);

  const otherPeers = useMemo(
    () => directory.filter((p) => p.uid !== profile.uid),
    [directory, profile.uid],
  );

  const getOtherUid = (thread: DirectThread) =>
    thread.participants.find((id) => id !== profile.uid) || thread.participants[0];

  const getOtherProfile = (thread: DirectThread): PublicProfile | undefined => {
    if (isSelfThread(thread)) return undefined;
    return profileByUid.get(getOtherUid(thread));
  };

  const getOtherName = (thread: DirectThread) => {
    if (isSelfThread(thread)) return 'Saved Notes (You)';
    const livePeer = getOtherProfile(thread);
    if (livePeer) return livePeer.displayName;
    return thread.participants[0] === profile.uid
      ? thread.participantBName
      : thread.participantAName;
  };

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => {
      const peer = getOtherProfile(t);
      const hay = [
        getOtherName(t),
        peer?.username || '',
        peer?.courseName || '',
        t.lastMessage,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [threads, threadSearch, profileByUid, profile.uid]);

  const activeThread =
    threads.find((t) => t.id === selectedThreadId) || filteredThreads[0] || threads[0] || null;
  const activeIsSelf = activeThread ? isSelfThread(activeThread) : false;
  const activePeer = activeThread ? getOtherProfile(activeThread) : undefined;

  const pickerPeers = useMemo(() => {
    const q = peerPickerQuery.trim().toLowerCase();
    if (!q) return otherPeers;
    return otherPeers.filter((p) => {
      const hay = [
        p.displayName,
        p.username,
        p.role,
        formatRoleLabel(p.role),
        p.courseName || '',
        p.collegeName || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [otherPeers, peerPickerQuery]);

  const inspectedPeer = inspectPeerUid ? profileByUid.get(inspectPeerUid) ?? null : null;
  const inspectedBranch = useMemo(() => {
    if (!inspectedPeer?.courseId) return '';
    return courses.find((c) => c.id === inspectedPeer.courseId)?.branch || '';
  }, [inspectedPeer, courses]);

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }
    const unsub = subscribeDirectMessages(activeThread.id, (list) => {
      setMessages(list);
    });
    return unsub;
  }, [activeThread?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeThread?.id]);

  const handleStartWithPeer = async (peer: PublicProfile) => {
    setStartingUid(peer.uid);
    try {
      await onStartChat(peer);
      setNewChatOpen(false);
      setPeerPickerQuery('');
    } finally {
      setStartingUid(null);
    }
  };

  const handleOpenSaved = async () => {
    setOpeningSavedNotes(true);
    try {
      await onOpenSavedNotes();
      setNewChatOpen(false);
    } finally {
      setOpeningSavedNotes(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedInvite(true);
      onToast('Campus invite link copied. Share it with classmates or faculty to sign in and chat live.');
      window.setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      onToast('Could not copy link automatically. Share your browser address bar URL.', 'error');
    }
  };

  const handleQuickRegisterAndChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistering(true);
    try {
      const chosenCollege = colleges[0];
      const chosenCourse = courses.find((c) => c.id === regCourseId);
      const created = await registerCampusMemberAdmin({
        displayName: regName,
        username: regName,
        role: regRole,
        collegeId: chosenCollege?.id || '',
        collegeName: chosenCollege?.name || '',
        courseId: chosenCourse?.id || '',
        courseName: chosenCourse?.name || '',
        bio: regBio,
      });
      setRegName('');
      setRegCourseId('');
      setRegBio('');
      setNewChatMode('pick');
      setNewChatOpen(false);
      onToast(`${created.displayName} added to Campus Connect. Opening direct chat...`);
      await onStartChat(created);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not register member', 'error');
    } finally {
      setRegistering(false);
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadChatAttachment(file);
      setAttachUrl(uploaded.url);
      setAttachName(uploaded.fileName);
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
    if (!activeThread || (!draft.trim() && !attachUrl)) return;
    setSending(true);
    try {
      await sendDirectMessage(profile, activeThread.id, draft, attachUrl, attachName);
      setDraft('');
      setAttachUrl('');
      setAttachName('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Message failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!activeThread) return;
    try {
      await deleteDirectMessage(activeThread.id, msgId);
      onToast('Message deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete message', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Direct Messages</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Private real-time 1-on-1 chats, Saved Notes vault, and study file sharing with
            classmates and faculty.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={openingSavedNotes}
            onClick={handleOpenSaved}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            {openingSavedNotes ? 'Opening...' : 'Saved Notes (You)'}
          </button>
          <button
            type="button"
            onClick={() => {
              setNewChatMode('pick');
              setNewChatOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Direct Chat
          </button>
        </div>
      </div>

      {threads.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-5">
          <div>
            <MessageSquare className="w-8 h-8 text-teal-700 dark:text-teal-400 mx-auto mb-3" />
            <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-1">
              Start your first real-time conversation
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
              {otherPeers.length > 0
                ? `Pick any of the ${otherPeers.length} verified classmates and faculty members to start a 1-on-1 chat, or open Saved Notes to store study files right now.`
                : 'Open your private Saved Notes thread to save study notes and files immediately, add classmates or faculty to your campus directory, or share your invite link so peers can sign in and chat live.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {otherPeers.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setNewChatMode('pick');
                  setNewChatOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Chat with Classmate / Faculty
              </button>
            ) : profile.role === 'admin' ? (
              <button
                type="button"
                onClick={() => {
                  setNewChatMode('register');
                  setNewChatOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Classmate / Faculty & Chat
              </button>
            ) : null}

            <button
              type="button"
              disabled={openingSavedNotes}
              onClick={handleOpenSaved}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Open Saved Notes (You)
            </button>

            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  Invite Link Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Campus Invite Link
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNavigateConnect}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Open Campus Connect
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden min-h-[560px]">
          {/* Thread List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-[560px]">
            <div className="p-3 border-b border-slate-100 dark:border-slate-800/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Filter conversations..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto flex-1">
              {filteredThreads.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No conversations match "{threadSearch}".
                </p>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = activeThread?.id === thread.id;
                  const self = isSelfThread(thread);
                  const peer = getOtherProfile(thread);
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => onSelectThread(thread.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50 dark:bg-teal-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-sm font-semibold text-[#0B192C] dark:text-white truncate inline-flex items-center gap-1.5">
                          {self && <Bookmark className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />}
                          {getOtherName(thread)}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {formatDateTime(thread.updatedAt)}
                        </span>
                      </div>
                      {self ? (
                        <p className="text-[11px] text-teal-700 dark:text-teal-400 truncate mb-0.5">
                          Private Study Notes & File Vault
                        </p>
                      ) : peer ? (
                        <p className="text-[11px] text-teal-700 dark:text-teal-400 truncate mb-0.5">
                          {formatRoleLabel(peer.role)}
                          {peer.courseName ? ` · ${peer.courseName}` : ''}
                        </p>
                      ) : null}
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{thread.lastMessage}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Conversation */}
          <div className="lg:col-span-8 flex flex-col h-[560px]">
            {activeThread && (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-[#0B192C] dark:text-white truncate inline-flex items-center gap-1.5">
                      {activeIsSelf && <Bookmark className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />}
                      {getOtherName(activeThread)}
                    </p>
                    {activeIsSelf ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Private cloud thread synced to your account — save formulas, links, and
                        study files.
                      </p>
                    ) : activePeer ? (
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                          <RoleIcon role={activePeer.role} className="w-3 h-3" />
                          {formatRoleLabel(activePeer.role)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">@{activePeer.username}</span>
                        {activePeer.courseName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{activePeer.courseName}</span>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {activePeer && (
                    <button
                      type="button"
                      onClick={() => setInspectPeerUid(activePeer.uid)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View Profile
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40 dark:bg-[#0A1322]">
                  {messages.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                      {activeIsSelf
                        ? 'Save your first note, link, or PDF/image study attachment below.'
                        : `Say hello to ${getOtherName(activeThread)} to start collaborating in real time.`}
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.senderId === profile.uid;
                      return (
                        <div
                          key={m.id}
                          className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[11px] text-slate-400">
                              {formatDateTime(m.createdAt)}
                            </span>
                            {(mine || profile.role === 'admin') && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.id)}
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-700 transition-opacity cursor-pointer"
                                title="Delete message"
                                aria-label="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <div
                            className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm space-y-2 ${
                              mine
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
                                  className="max-h-52 rounded-lg border border-black/10 object-contain"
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
                                  mine ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                                }`}
                              >
                                <Paperclip className="w-3 h-3" />
                                {m.fileName || 'Attached File'}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1B2D] space-y-2"
                >
                  {attachName && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/70 rounded-lg text-xs text-teal-900 dark:text-teal-100">
                      <span className="inline-flex items-center gap-1.5 truncate font-mono">
                        <Paperclip className="w-3.5 h-3.5 shrink-0" />
                        {attachName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachUrl('');
                          setAttachName('');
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
                      title="Attach file"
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
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={
                        uploadingFile
                          ? 'Uploading attachment...'
                          : activeIsSelf
                            ? 'Write a private study note or attach a file...'
                            : `Message ${getOtherName(activeThread)}...`
                      }
                      maxLength={SCHEMA_LIMITS.messageMax}
                      className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="submit"
                      disabled={sending || uploadingFile || (!draft.trim() && !attachUrl)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Send
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* New Direct Chat / Quick Add Member Modal */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 my-8 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                  {newChatMode === 'register'
                    ? 'Add Classmate / Faculty & Chat'
                    : 'Start New Direct Chat'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {newChatMode === 'register'
                    ? 'Register a real campus member in Firestore and open a live chat.'
                    : 'Choose a classmate, faculty member, or your Saved Notes vault.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewChatOpen(false);
                  setPeerPickerQuery('');
                  setNewChatMode('pick');
                }}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profile.role === 'admin' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg">
                <button
                  type="button"
                  onClick={() => setNewChatMode('pick')}
                  className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    newChatMode === 'pick'
                      ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
                  }`}
                >
                  Directory ({otherPeers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNewChatMode('register')}
                  className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    newChatMode === 'register'
                      ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
                  }`}
                >
                  + Add Member
                </button>
              </div>
            )}

            {newChatMode === 'register' && profile.role === 'admin' ? (
              <form onSubmit={handleQuickRegisterAndChat} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={SCHEMA_LIMITS.displayNameMax}
                    placeholder="e.g., Prof. Vikram Menon"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegRole('student')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      regRole === 'student'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    Classmate (Student)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegRole('professor')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      regRole === 'professor'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    Verified Faculty
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Course (optional)
                  </label>
                  <select
                    value={regCourseId}
                    onChange={(e) => setRegCourseId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Bio / Office Hours (optional)
                  </label>
                  <input
                    type="text"
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    maxLength={SCHEMA_LIMITS.bioMax}
                    placeholder="e.g., CSE Algorithms Lab Coordinator"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewChatMode('pick')}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={registering}
                    className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    {registering ? 'Creating...' : 'Add & Start Chat'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={peerPickerQuery}
                    onChange={(e) => setPeerPickerQuery(e.target.value)}
                    placeholder="Search by name, @username, role, or course..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {/* Always-available Saved Notes private thread */}
                  <button
                    type="button"
                    disabled={openingSavedNotes}
                    onClick={handleOpenSaved}
                    className="w-full text-left px-3.5 py-3 hover:bg-teal-50/50 dark:hover:bg-teal-950/40 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0B192C] dark:text-white inline-flex items-center gap-1.5">
                        <Bookmark className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                        Saved Notes (You)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Private cloud notes & study file storage
                      </p>
                    </div>
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400 shrink-0">Open</span>
                  </button>

                  {pickerPeers.length === 0 ? (
                    <div className="p-5 text-center space-y-2.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {otherPeers.length === 0
                          ? 'No other classmates or faculty have signed in yet.'
                          : 'No matching classmates or faculty found.'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {profile.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setNewChatMode('register')}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                          >
                            + Add Classmate / Faculty
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleCopyInvite}
                          className="px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg cursor-pointer"
                        >
                          Copy Invite Link
                        </button>
                      </div>
                    </div>
                  ) : (
                    pickerPeers.map((peer) => (
                      <button
                        key={peer.uid}
                        type="button"
                        disabled={startingUid === peer.uid}
                        onClick={() => handleStartWithPeer(peer)}
                        className="w-full text-left px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3 disabled:opacity-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0B192C] dark:text-white truncate">
                            {peer.displayName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            <span className="text-teal-700 dark:text-teal-400 font-medium">
                              {formatRoleLabel(peer.role)}
                            </span>
                            {peer.courseName ? ` · ${peer.courseName}` : ''}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400 shrink-0">
                          {startingUid === peer.uid ? 'Opening...' : 'Message'}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Live Peer Profile Quick Inspector Modal */}
      {inspectedPeer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-teal-700 dark:text-teal-400 font-medium inline-flex items-center gap-1">
                  <RoleIcon role={inspectedPeer.role} className="w-3.5 h-3.5" />
                  {formatRoleLabel(inspectedPeer.role)}
                  {inspectedBranch && (
                    <span className="text-slate-500 dark:text-slate-400 font-normal"> · {inspectedBranch}</span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white mt-0.5">
                  {inspectedPeer.displayName}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  @{inspectedPeer.username} · Joined {formatTimestamp(inspectedPeer.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectPeerUid(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectedPeer.collegeName && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{inspectedPeer.collegeName}</p>
            )}
            {inspectedPeer.courseName && (
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{inspectedPeer.courseName}</p>
            )}
            {inspectedPeer.bio && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{inspectedPeer.bio}</p>
            )}

            <div className="grid grid-cols-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg divide-x divide-slate-200 dark:divide-slate-800 text-center">
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">StudyTokens</p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {inspectedPeer.studyTokens}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Daily Streak</p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C] dark:text-white mt-0.5">
                  {inspectedPeer.dailyStreak}d
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
