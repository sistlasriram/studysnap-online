import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import {
  auth,
  isEmailPasswordDisabledError,
  isUnauthorizedDomainError,
  mapFirebaseAuthError,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from './lib/firebase';
import {
  bootstrapCampusCollegesAndCourses,
  ensureDirectThread,
  ensureSavedNotesThread,
  ensureUserProfiles,
  listTokenTransactions,
  markNotificationRead,
  type SignupProfileDraft,
  subscribeAllVideosAdmin,
  subscribeApprovedVideos,
  subscribeColleges,
  subscribeCourses,
  subscribeDirectThreads,
  subscribeMaterials,
  subscribeMyConnections,
  subscribeMyQuizAttempts,
  subscribeNotifications,
  subscribeProfessorVideos,
  subscribePublicProfile,
  subscribePublicProfiles,
  subscribeQuizzes,
  subscribeStudyGroups,
} from './lib/studyService';
import type {
  AppNotification,
  College,
  Connection,
  Course,
  DirectThread,
  LectureVideo,
  NavSection,
  PublicProfile,
  Quiz,
  QuizAttempt,
  StudyGroup,
  StudyMaterial,
  TokenTransaction,
} from './types/studysnap';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { DashboardView } from './components/DashboardView';
import { LibraryView } from './components/LibraryView';
import { VideosView } from './components/VideosView';
import { QuizzesView } from './components/QuizzesView';
import { ConnectView } from './components/ConnectView';
import { GroupsView } from './components/GroupsView';
import { MessagesView } from './components/MessagesView';
import { TokenHistoryView } from './components/TokenHistoryView';
import { ProfileView } from './components/ProfileView';
import { ProfessorView } from './components/ProfessorView';
import { AdminView } from './components/AdminView';
import { StudySnapLogo } from './components/StudySnapLogo';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { ThemeProvider } from './lib/themeContext';

function StudySnapApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailPasswordDisabled, setEmailPasswordDisabled] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const pendingSignupDraftRef = useRef<SignupProfileDraft | null>(null);

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  // Domain datasets
  const [colleges, setColleges] = useState<College[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [approvedVideos, setApprovedVideos] = useState<LectureVideo[]>([]);
  const [myVideos, setMyVideos] = useState<LectureVideo[]>([]);
  const [allVideos, setAllVideos] = useState<LectureVideo[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [transactions, setTransactions] = useState<TokenTransaction[]>([]);
  const [directory, setDirectory] = useState<PublicProfile[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [threads, setThreads] = useState<DirectThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);

  const showToast = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4000);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const draft = pendingSignupDraftRef.current;
        pendingSignupDraftRef.current = null;
        try {
          let ensured: PublicProfile;
          try {
            ensured = await ensureUserProfiles(nextUser, draft);
          } catch {
            // Refresh Firebase ID token once in case a brand-new signup token wasn't propagated yet
            await nextUser.getIdToken(true);
            ensured = await ensureUserProfiles(nextUser, draft);
          }
          setProfile(ensured);
          setAuthError(null);
          setEmailPasswordDisabled(false);
          setUnauthorizedDomain(false);
          setAuthModalOpen(false);
        } catch (err) {
          console.error('Failed bootstrapping user profile:', err);
          setAuthError('Could not initialize your campus profile. Please sign in again.');
          await signOutUser().catch(() => {});
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid;
  const userRole = profile?.role;

  const catalogBootstrappedRef = useRef<string | null>(null);

  // Real-time listeners gated on authReady && uid
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubProfile = subscribePublicProfile(uid, (p) => {
      if (p) setProfile(p);
    });
    const unsubNotif = subscribeNotifications(uid, setNotifications);
    const unsubThreads = subscribeDirectThreads(uid, setThreads);
    const unsubColleges = subscribeColleges(setColleges);
    const unsubCourses = subscribeCourses(setCourses);
    const unsubMaterials = subscribeMaterials(setMaterials);
    const unsubApprovedVideos = subscribeApprovedVideos(setApprovedVideos);
    const unsubQuizzes = subscribeQuizzes(setQuizzes);
    const unsubQuizAttempts = subscribeMyQuizAttempts(uid, setQuizAttempts);
    const unsubGroups = subscribeStudyGroups(setGroups);
    const unsubDirectory = subscribePublicProfiles(setDirectory);
    const unsubConnections = subscribeMyConnections(uid, setConnections);
    return () => {
      unsubProfile();
      unsubNotif();
      unsubThreads();
      unsubColleges();
      unsubCourses();
      unsubMaterials();
      unsubApprovedVideos();
      unsubQuizzes();
      unsubQuizAttempts();
      unsubGroups();
      unsubDirectory();
      unsubConnections();
    };
  }, [authReady, uid]);

  // Auto-bootstrap default campus college & degree-branch courses once when signing in to an empty catalog
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    if (catalogBootstrappedRef.current === uid) return;
    catalogBootstrappedRef.current = uid;
    bootstrapCampusCollegesAndCourses(profile, { onlyIfEmpty: true }).catch((err) => {
      console.error('Campus catalog auto-bootstrap skipped:', err);
    });
  }, [authReady, uid, profile]);

  // Role-gated real-time lecture moderation & professor submission listeners
  useEffect(() => {
    if (!authReady || !uid || !userRole) return;
    const unsubs: Array<() => void> = [];
    if (userRole === 'professor' || userRole === 'admin') {
      unsubs.push(subscribeProfessorVideos(uid, setMyVideos));
    } else {
      setMyVideos([]);
    }
    if (userRole === 'admin') {
      unsubs.push(subscribeAllVideosAdmin(setAllVideos));
    } else {
      setAllVideos([]);
    }
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, userRole]);

  const loadWorkspaceData = useCallback(async () => {
    if (!uid) return;
    try {
      const txs = await listTokenTransactions(uid);
      setTransactions(txs);
    } catch (err) {
      console.error('Error loading StudySnap token transactions:', err);
    }
  }, [uid]);

  useEffect(() => {
    if (authReady && uid && profile) {
      loadWorkspaceData();
    }
  }, [authReady, uid, userRole, loadWorkspaceData]);

  const openAuthModal = useCallback((mode: AuthModalMode) => {
    setAuthError(null);
    setEmailPasswordDisabled(false);
    setUnauthorizedDomain(false);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setEmailPasswordDisabled(false);
    setUnauthorizedDomain(false);
  }, []);

  const handleGoogleSignIn = async (draft?: SignupProfileDraft) => {
    setSigningIn(true);
    setAuthError(null);
    setEmailPasswordDisabled(false);
    setUnauthorizedDomain(false);
    if (draft) {
      pendingSignupDraftRef.current = draft;
    }
    try {
      await signInWithGoogle();
    } catch (err) {
      pendingSignupDraftRef.current = null;
      setUnauthorizedDomain(isUnauthorizedDomainError(err));
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    setEmailPasswordDisabled(false);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setEmailPasswordDisabled(isEmailPasswordDisabledError(err));
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignUp = async (
    email: string,
    password: string,
    draft: SignupProfileDraft,
  ) => {
    setSigningIn(true);
    setAuthError(null);
    setEmailPasswordDisabled(false);
    pendingSignupDraftRef.current = draft;
    try {
      await signUpWithEmail(email, password, draft.fullName);
      showToast('Account created! Welcome to StudySnap (+10 StudyTokens).');
    } catch (err) {
      pendingSignupDraftRef.current = null;
      setEmailPasswordDisabled(isEmailPasswordDisabledError(err));
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    try {
      await resetPasswordEmail(email);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveSection('dashboard');
    setProfile(null);
  };

  const handleStartDirectChat = async (peer: PublicProfile) => {
    if (!profile) return;
    try {
      const thread = await ensureDirectThread(profile, peer);
      setThreads((prev) => (prev.some((t) => t.id === thread.id) ? prev : [thread, ...prev]));
      setSelectedThreadId(thread.id);
      setActiveSection('messages');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open conversation', 'error');
    }
  };

  const handleOpenSavedNotesChat = async () => {
    if (!profile) return;
    try {
      const thread = await ensureSavedNotesThread(profile);
      setThreads((prev) => (prev.some((t) => t.id === thread.id) ? prev : [thread, ...prev]));
      setSelectedThreadId(thread.id);
      setActiveSection('messages');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open Saved Notes chat', 'error');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#08101C] snap-canvas-grid flex items-center justify-center p-6">
        <div className="text-center space-y-3 flex flex-col items-center">
          <StudySnapLogo size="lg" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Connecting to your campus workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <>
        <LandingPage
          onOpenAuth={openAuthModal}
          onGoogleSignIn={() => handleGoogleSignIn()}
          signingIn={signingIn}
          authError={authError}
          unauthorizedDomain={unauthorizedDomain}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onPasswordReset={handlePasswordReset}
          busy={signingIn}
          externalError={authError}
          emailPasswordDisabled={emailPasswordDisabled}
          unauthorizedDomain={unauthorizedDomain}
          onClearExternalError={clearAuthError}
        />
      </>
    );
  }

  return (
    <>
      <WorkspaceShell
        profile={profile}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        notifications={notifications}
        onMarkNotificationRead={(id) => markNotificationRead(profile.uid, id)}
        onSignOut={handleSignOut}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            profile={profile}
            transactions={transactions}
            onRefreshTransactions={loadWorkspaceData}
            onNavigate={setActiveSection}
            onToast={showToast}
          />
        )}

        {activeSection === 'library' && (
          <LibraryView
            profile={profile}
            colleges={colleges}
            courses={courses}
            materials={materials}
            onRefresh={loadWorkspaceData}
            onNavigateAdmin={profile.role === 'admin' ? () => setActiveSection('admin') : undefined}
            onToast={showToast}
          />
        )}

        {activeSection === 'videos' && (
          <VideosView
            profile={profile}
            videos={approvedVideos}
            courses={courses}
            onToast={showToast}
          />
        )}

        {activeSection === 'quizzes' && (
          <QuizzesView
            profile={profile}
            courses={courses}
            quizzes={quizzes}
            attempts={quizAttempts}
            onRefresh={loadWorkspaceData}
            onToast={showToast}
          />
        )}

        {activeSection === 'connect' && (
          <ConnectView
            profile={profile}
            directory={directory}
            courses={courses}
            colleges={colleges}
            connections={connections}
            materials={materials}
            approvedVideos={approvedVideos}
            onRefresh={loadWorkspaceData}
            onStartChat={handleStartDirectChat}
            onNavigateProfile={() => setActiveSection('profile')}
            onToast={showToast}
          />
        )}

        {activeSection === 'groups' && (
          <GroupsView
            profile={profile}
            courses={courses}
            groups={groups}
            onRefresh={loadWorkspaceData}
            onToast={showToast}
          />
        )}

        {activeSection === 'messages' && (
          <MessagesView
            profile={profile}
            directory={directory}
            courses={courses}
            colleges={colleges}
            threads={threads}
            selectedThreadId={selectedThreadId}
            onSelectThread={setSelectedThreadId}
            onStartChat={handleStartDirectChat}
            onOpenSavedNotes={handleOpenSavedNotesChat}
            onNavigateConnect={() => setActiveSection('connect')}
            onToast={showToast}
          />
        )}

        {activeSection === 'tokens' && (
          <TokenHistoryView profile={profile} transactions={transactions} />
        )}

        {activeSection === 'profile' && (
          <ProfileView
            profile={profile}
            userEmail={user.email}
            colleges={colleges}
            courses={courses}
            onToast={showToast}
          />
        )}

        {activeSection === 'professor' &&
          (profile.role === 'admin' ||
            (profile.role === 'professor' && profile.professorStatus === 'approved')) && (
            <ProfessorView
              profile={profile}
              courses={courses}
              myVideos={myVideos}
              quizzes={quizzes}
              onRefresh={loadWorkspaceData}
              onToast={showToast}
            />
          )}

        {activeSection === 'admin' && profile.role === 'admin' && (
          <AdminView
            profile={profile}
            directory={directory}
            colleges={colleges}
            courses={courses}
            allVideos={allVideos}
            onRefresh={loadWorkspaceData}
            onToast={showToast}
          />
        )}
      </WorkspaceShell>

      {/* Accessible Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2.5 text-sm font-medium ${
            toast.tone === 'error'
              ? 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100'
              : 'bg-white dark:bg-[#0F1B2D] border-slate-200 dark:border-slate-700 text-[#0B192C] dark:text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <StudySnapApp />
      </ThemeProvider>
    </ErrorBoundary>
  );
}
