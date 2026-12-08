import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CURATED_BRANCH_COURSES,
  CURATED_REAL_LECTURES,
  DEFAULT_CAMPUS_COLLEGE,
} from './degreeCatalog';
import { CURATED_BRANCH_QUIZZES } from './branchQuizzes';
import {
  ASSETS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  formatDateKey,
  sanitizeSlugId,
  sanitizeUsername,
  SCHEMA_LIMITS,
  type AppNotification,
  type College,
  type Connection,
  type Course,
  type DirectMessage,
  type DirectThread,
  type GroupMember,
  type GroupMessage,
  type LectureVideo,
  type MaterialType,
  type NotificationType,
  type PublicProfile,
  type Quiz,
  type QuizAttempt,
  type QuizDifficulty,
  type QuizQuestion,
  type StudyGroup,
  type StudyMaterial,
  type TokenTransaction,
  type TransactionType,
  type UserRole,
  type VideoStatus,
} from '../types/studysnap';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
}

async function fetchFreshProfile(uid: string): Promise<PublicProfile> {
  const snap = await getDoc(doc(db, 'publicProfiles', uid));
  if (!snap.exists()) {
    throw new Error('Your campus profile could not be found. Please refresh and sign in again.');
  }
  return snap.data() as PublicProfile;
}

// =============================================================================
// ACCOUNT BOOTSTRAPPING & PROFILE
// =============================================================================

export interface SignupProfileDraft {
  fullName: string;
  username?: string;
  accountType: 'student' | 'professor';
  collegeName?: string;
  courseId?: string;
  courseName?: string;
  rollNumber?: string;
  bio?: string;
}

export async function ensureUserProfiles(
  user: User,
  signupDraft?: SignupProfileDraft | null,
): Promise<PublicProfile> {
  const uid = user.uid;
  const pubRef = doc(db, 'publicProfiles', uid);
  const privRef = doc(db, 'users', uid);

  try {
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      return pubSnap.data() as PublicProfile;
    }

    const isAdminUser = isBootstrappedAdminEmail(user.email) && user.emailVerified;
    const defaultRole: UserRole = isAdminUser ? 'admin' : 'student';
    const defaultProfStatus = isAdminUser
      ? 'approved'
      : signupDraft?.accountType === 'professor'
        ? 'pending'
        : 'none';
    const rawName = (
      signupDraft?.fullName?.trim() ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Scholar'
    ).slice(0, SCHEMA_LIMITS.displayNameMax);
    const username = sanitizeUsername(
      signupDraft?.username?.trim() || user.email?.split('@')[0] || rawName,
      uid,
    );
    const collegeName = (signupDraft?.collegeName || DEFAULT_CAMPUS_COLLEGE.name)
      .trim()
      .slice(0, SCHEMA_LIMITS.collegeNameMax);
    const collegeId =
      collegeName === DEFAULT_CAMPUS_COLLEGE.name ? DEFAULT_CAMPUS_COLLEGE.id : '';
    const courseId = (signupDraft?.courseId || '').trim().slice(0, SCHEMA_LIMITS.idMax);
    const courseName = (signupDraft?.courseName || '').trim().slice(0, SCHEMA_LIMITS.courseNameMax);
    const rollNumber = (signupDraft?.rollNumber || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, '')
      .slice(0, SCHEMA_LIMITS.rollNumberMax);
    const bio = (signupDraft?.bio || '').trim().slice(0, SCHEMA_LIMITS.bioMax);

    const batch = writeBatch(db);
    batch.set(privRef, {
      uid,
      email: (user.email || 'user@campus.edu').slice(0, 160),
      role: defaultRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(pubRef, {
      uid,
      username,
      displayName: rawName,
      role: defaultRole,
      professorStatus: defaultProfStatus,
      collegeId,
      collegeName,
      courseId,
      courseName,
      bio,
      studyTokens: 10,
      dailyStreak: 0,
      lastCheckinDate: '',
      rollNumber,
      scanCountToday: 0,
      lastScanDate: '',
      lastScanAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const welcomeTxRef = doc(db, 'users', uid, 'transactions', makeDocId('tx'));
    batch.set(welcomeTxRef, {
      userId: uid,
      type: 'bonus',
      amount: 10,
      description: 'Welcome bonus for joining StudySnap',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    const created = await getDoc(pubRef);
    return created.data() as PublicProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

export function subscribePublicProfile(
  uid: string,
  onData: (profile: PublicProfile | null) => void,
): Unsubscribe {
  const ref = doc(db, 'publicProfiles', uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as PublicProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
    },
  );
}

export async function updateAcademicProfile(
  uid: string,
  updates: {
    username: string;
    displayName: string;
    collegeId: string;
    collegeName: string;
    courseId: string;
    courseName: string;
    bio: string;
  },
): Promise<void> {
  const cleanUsername = sanitizeUsername(updates.username, uid);
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      username: cleanUsername,
      displayName: updates.displayName.trim().slice(0, SCHEMA_LIMITS.displayNameMax) || 'Scholar',
      collegeId: updates.collegeId.slice(0, SCHEMA_LIMITS.idMax),
      collegeName: updates.collegeName.slice(0, SCHEMA_LIMITS.collegeNameMax),
      courseId: updates.courseId.slice(0, SCHEMA_LIMITS.idMax),
      courseName: updates.courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
      bio: updates.bio.trim().slice(0, SCHEMA_LIMITS.bioMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyForProfessorStatus(
  uid: string,
  collegeId: string,
  collegeName: string,
  courseId: string,
  courseName: string,
): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      professorStatus: 'pending',
      collegeId: collegeId.slice(0, SCHEMA_LIMITS.idMax),
      collegeName: collegeName.slice(0, SCHEMA_LIMITS.collegeNameMax),
      courseId: courseId.slice(0, SCHEMA_LIMITS.idMax),
      courseName: courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// DAILY CHECK-IN & CAMPUS ID SCAN (FRESH SERVER STATE READ + ATOMIC BATCH)
// =============================================================================

export async function performDailyCheckin(uid: string): Promise<{
  tokensAwarded: number;
  newStreak: number;
}> {
  const fresh = await fetchFreshProfile(uid);
  const today = formatDateKey(new Date());
  if (fresh.lastCheckinDate === today) {
    throw new Error('You have already checked in today. Come back tomorrow to continue your streak.');
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = formatDateKey(yesterdayDate);
  const newStreak = fresh.lastCheckinDate === yesterday ? fresh.dailyStreak + 1 : 1;
  const tokensAwarded = 5;

  const batch = writeBatch(db);
  batch.update(doc(db, 'publicProfiles', fresh.uid), {
    studyTokens: fresh.studyTokens + tokensAwarded,
    dailyStreak: newStreak,
    lastCheckinDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', fresh.uid, 'transactions', makeDocId('tx')), {
    userId: fresh.uid,
    type: 'checkin' as TransactionType,
    amount: tokensAwarded,
    description: `Daily check-in reward (Day ${newStreak} streak)`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { tokensAwarded, newStreak };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${fresh.uid}`);
  }
}

export async function performCampusIdScan(
  uid: string,
  rollInput: string,
): Promise<{ tokensAwarded: number; rollNumber: string }> {
  const fresh = await fetchFreshProfile(uid);
  const normalizedRoll = rollInput.trim().toUpperCase().slice(0, SCHEMA_LIMITS.rollNumberMax);
  if (normalizedRoll.length < 4) {
    throw new Error('Scan or enter a valid campus roll number / barcode ID (at least 4 characters).');
  }
  if (fresh.rollNumber && fresh.rollNumber !== '' && fresh.rollNumber !== normalizedRoll) {
    throw new Error(
      `Roll number mismatch. Your account is locked to ID ${fresh.rollNumber}. You must always scan the same ID.`,
    );
  }

  const today = formatDateKey(new Date());
  const nowMs = Date.now();
  const isSameDay = fresh.lastScanDate === today;
  const currentScans = isSameDay ? fresh.scanCountToday || 0 : 0;

  if (currentScans >= 2) {
    throw new Error('Daily scan limit reached (maximum 2 campus ID scans per day).');
  }

  let tokensAwarded = 5;
  if (isSameDay && fresh.lastScanAtMs) {
    const hoursElapsed = (nowMs - fresh.lastScanAtMs) / (1000 * 60 * 60);
    if (hoursElapsed < 3) {
      const minsLeft = Math.ceil((3 - hoursElapsed) * 60);
      throw new Error(`Please wait at least 3 hours between scans (${minsLeft} min remaining).`);
    }
    tokensAwarded = hoursElapsed >= 6 ? 5 : 2.5;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'publicProfiles', fresh.uid), {
    studyTokens: fresh.studyTokens + tokensAwarded,
    rollNumber: normalizedRoll,
    scanCountToday: currentScans + 1,
    lastScanDate: today,
    lastScanAtMs: nowMs,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', fresh.uid, 'transactions', makeDocId('tx')), {
    userId: fresh.uid,
    type: 'id_scan' as TransactionType,
    amount: tokensAwarded,
    description: `Campus ID scan verified (${normalizedRoll})`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { tokensAwarded, rollNumber: normalizedRoll };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${fresh.uid}`);
  }
}

// =============================================================================
// TRANSACTIONS & NOTIFICATIONS
// =============================================================================

export async function listTokenTransactions(uid: string): Promise<TokenTransaction[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TokenTransaction, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void,
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await updateDoc(doc(db, path), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendNotification(params: {
  targetUserId: string;
  type: NotificationType;
  message: string;
  senderId: string;
  senderName: string;
}): Promise<void> {
  const notifId = makeDocId('ntf');
  const path = `users/${params.targetUserId}/notifications/${notifId}`;
  try {
    await setDoc(doc(db, path), {
      userId: params.targetUserId,
      type: params.type,
      message: params.message.trim().slice(0, 300),
      senderId: params.senderId,
      senderName: params.senderName.trim().slice(0, SCHEMA_LIMITS.displayNameMax),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =============================================================================
// COLLEGES & COURSES (FULL CRUD)
// =============================================================================

export async function listColleges(): Promise<College[]> {
  try {
    const q = query(collection(db, 'colleges'), where('code', '>', ''), orderBy('code'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<College, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'colleges');
  }
}

export function subscribeColleges(onData: (items: College[]) => void): Unsubscribe {
  const q = query(collection(db, 'colleges'), where('code', '>', ''), orderBy('code'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<College, 'id'>) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'colleges');
    },
  );
}

export function subscribeCourses(onData: (items: Course[]) => void): Unsubscribe {
  const q = query(collection(db, 'courses'), where('code', '>', ''), orderBy('code'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'courses');
    },
  );
}

export async function listCourses(): Promise<Course[]> {
  try {
    const q = query(collection(db, 'courses'), where('code', '>', ''), orderBy('code'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'courses');
  }
}

export async function createCollege(
  uid: string,
  payload: { name: string; code: string; location: string },
): Promise<void> {
  const id = sanitizeSlugId(`col_${payload.code}_${Date.now().toString(36)}`);
  const cleanCode = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '').slice(0, SCHEMA_LIMITS.codeMax);
  if (cleanCode.length < 2) {
    throw new Error('College code must contain at least 2 alphanumeric characters.');
  }
  try {
    await setDoc(doc(db, 'colleges', id), {
      name: payload.name.trim().slice(0, SCHEMA_LIMITS.collegeNameMax),
      code: cleanCode,
      location: payload.location.trim().slice(0, SCHEMA_LIMITS.locationMax),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `colleges/${id}`);
  }
}

export async function updateCollege(
  collegeId: string,
  payload: { name: string; code: string; location: string },
): Promise<void> {
  const cleanCode = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '').slice(0, SCHEMA_LIMITS.codeMax);
  if (cleanCode.length < 2) {
    throw new Error('College code must contain at least 2 alphanumeric characters.');
  }
  try {
    await updateDoc(doc(db, 'colleges', collegeId), {
      name: payload.name.trim().slice(0, SCHEMA_LIMITS.collegeNameMax),
      code: cleanCode,
      location: payload.location.trim().slice(0, SCHEMA_LIMITS.locationMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `colleges/${collegeId}`);
  }
}

export async function deleteCollege(collegeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'colleges', collegeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `colleges/${collegeId}`);
  }
}

export async function createCourse(
  uid: string,
  payload: {
    name: string;
    code: string;
    collegeId: string;
    collegeName: string;
    degreeCategory?: string;
    branch?: string;
    description: string;
  },
): Promise<void> {
  const id = sanitizeSlugId(`crs_${payload.code}_${Date.now().toString(36)}`);
  const cleanCode = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '').slice(0, SCHEMA_LIMITS.codeMax);
  if (cleanCode.length < 2) {
    throw new Error('Course code must contain at least 2 alphanumeric characters.');
  }
  try {
    await setDoc(doc(db, 'courses', id), {
      name: payload.name.trim().slice(0, SCHEMA_LIMITS.courseNameMax),
      code: cleanCode,
      collegeId: payload.collegeId,
      collegeName: payload.collegeName.trim().slice(0, SCHEMA_LIMITS.collegeNameMax),
      degreeCategory: (payload.degreeCategory || 'B.Tech / B.E').trim().slice(0, SCHEMA_LIMITS.branchMax),
      branch: (payload.branch || 'CSE').trim().slice(0, SCHEMA_LIMITS.branchMax),
      description: payload.description.trim().slice(0, 500),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `courses/${id}`);
  }
}

export async function updateCourse(
  courseId: string,
  payload: {
    name: string;
    code: string;
    collegeId: string;
    collegeName: string;
    degreeCategory?: string;
    branch?: string;
    description: string;
  },
): Promise<void> {
  const cleanCode = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, '').slice(0, SCHEMA_LIMITS.codeMax);
  if (cleanCode.length < 2) {
    throw new Error('Course code must contain at least 2 alphanumeric characters.');
  }
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      name: payload.name.trim().slice(0, SCHEMA_LIMITS.courseNameMax),
      code: cleanCode,
      collegeId: payload.collegeId,
      collegeName: payload.collegeName.trim().slice(0, SCHEMA_LIMITS.collegeNameMax),
      degreeCategory: (payload.degreeCategory || 'B.Tech / B.E').trim().slice(0, SCHEMA_LIMITS.branchMax),
      branch: (payload.branch || 'CSE').trim().slice(0, SCHEMA_LIMITS.branchMax),
      description: payload.description.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `courses/${courseId}`);
  }
}

export async function deleteCourse(courseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
  }
}

export async function bootstrapCampusCollegesAndCourses(
  userProfile: PublicProfile,
  options?: { onlyIfEmpty?: boolean },
): Promise<{ collegeCreated: boolean; coursesAdded: number }> {
  const [existingColSnap, existingCourses] = await Promise.all([
    getDoc(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id)),
    listCourses(),
  ]);

  if (options?.onlyIfEmpty && existingCourses.length > 0) {
    return { collegeCreated: false, coursesAdded: 0 };
  }

  const existingCourseIds = new Set(existingCourses.map((c) => c.id));
  const batch = writeBatch(db);
  let writes = 0;
  let collegeCreated = false;
  let coursesAdded = 0;

  if (!existingColSnap.exists()) {
    batch.set(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id), {
      name: DEFAULT_CAMPUS_COLLEGE.name,
      code: DEFAULT_CAMPUS_COLLEGE.code,
      location: DEFAULT_CAMPUS_COLLEGE.location,
      createdBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    collegeCreated = true;
    writes += 1;
  }

  for (const crs of CURATED_BRANCH_COURSES) {
    if (existingCourseIds.has(crs.id)) continue;
    batch.set(doc(db, 'courses', crs.id), {
      name: crs.name.slice(0, SCHEMA_LIMITS.courseNameMax),
      code: crs.code.slice(0, SCHEMA_LIMITS.codeMax),
      collegeId: DEFAULT_CAMPUS_COLLEGE.id,
      collegeName: DEFAULT_CAMPUS_COLLEGE.name,
      degreeCategory: crs.degreeCategory.slice(0, SCHEMA_LIMITS.branchMax),
      branch: crs.branch.slice(0, SCHEMA_LIMITS.branchMax),
      description: crs.description.slice(0, 500),
      createdBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    coursesAdded += 1;
    writes += 1;
  }

  if (writes === 0) {
    return { collegeCreated: false, coursesAdded: 0 };
  }

  try {
    await batch.commit();
    return { collegeCreated, coursesAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses/bootstrap_catalog');
  }
}

// =============================================================================
// STUDY MATERIALS LIBRARY (FULL CRUD + REAL UPLOADED FILE METADATA)
// =============================================================================

export function subscribeMaterials(onData: (items: StudyMaterial[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'materials'),
    where('courseId', '>', ''),
    orderBy('courseId'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyMaterial, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'materials');
    },
  );
}

export async function listMaterials(): Promise<StudyMaterial[]> {
  try {
    const q = query(
      collection(db, 'materials'),
      where('courseId', '>', ''),
      orderBy('courseId'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyMaterial, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'materials');
  }
}

export async function uploadStudyMaterial(
  uid: string,
  payload: {
    title: string;
    description: string;
    content: string;
    resourceUrl: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    resourceType: MaterialType;
    collegeId: string;
    courseId: string;
    courseName: string;
  },
): Promise<void> {
  const fresh = await fetchFreshProfile(uid);
  const id = makeDocId('mat');
  const reward = 5;
  const batch = writeBatch(db);

  batch.set(doc(db, 'materials', id), {
    title: payload.title.trim().slice(0, SCHEMA_LIMITS.titleMax),
    description: payload.description.trim().slice(0, SCHEMA_LIMITS.materialDescMax),
    content: payload.content.trim().slice(0, SCHEMA_LIMITS.materialContentMax),
    resourceUrl: payload.resourceUrl.trim().slice(0, SCHEMA_LIMITS.urlMax),
    fileName: (payload.fileName || '').slice(0, 160),
    mimeType: (payload.mimeType || '').slice(0, 120),
    fileSize: payload.fileSize || 0,
    resourceType: payload.resourceType,
    collegeId: payload.collegeId,
    courseId: payload.courseId,
    courseName: payload.courseName.trim().slice(0, SCHEMA_LIMITS.courseNameMax),
    authorId: fresh.uid,
    authorName: fresh.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
    downloadsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'publicProfiles', fresh.uid), {
    studyTokens: fresh.studyTokens + reward,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', fresh.uid, 'transactions', makeDocId('tx')), {
    userId: fresh.uid,
    type: 'upload' as TransactionType,
    amount: reward,
    description: `Shared study material: ${payload.title.trim().slice(0, 120)}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `materials/${id}`);
  }
}

export async function updateStudyMaterial(
  materialId: string,
  payload: {
    title: string;
    description: string;
    content: string;
    resourceUrl: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    resourceType: MaterialType;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'materials', materialId), {
      title: payload.title.trim().slice(0, SCHEMA_LIMITS.titleMax),
      description: payload.description.trim().slice(0, SCHEMA_LIMITS.materialDescMax),
      content: payload.content.trim().slice(0, SCHEMA_LIMITS.materialContentMax),
      resourceUrl: payload.resourceUrl.trim().slice(0, SCHEMA_LIMITS.urlMax),
      fileName: (payload.fileName || '').slice(0, 160),
      mimeType: (payload.mimeType || '').slice(0, 120),
      fileSize: payload.fileSize || 0,
      resourceType: payload.resourceType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `materials/${materialId}`);
  }
}

export async function recordMaterialDownload(material: StudyMaterial): Promise<void> {
  try {
    const snap = await getDoc(doc(db, 'materials', material.id));
    if (!snap.exists()) return;
    const current = (snap.data() as StudyMaterial).downloadsCount || 0;
    await updateDoc(doc(db, 'materials', material.id), {
      downloadsCount: current + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `materials/${material.id}`);
  }
}

export async function deleteStudyMaterial(materialId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'materials', materialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `materials/${materialId}`);
  }
}

// =============================================================================
// LECTURE VIDEOS (FULL WORKFLOW + DELETE)
// =============================================================================

export function subscribeApprovedVideos(onData: (items: LectureVideo[]) => void): Unsubscribe {
  const q = query(collection(db, 'videos'), where('status', '==', 'approved'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'videos');
    },
  );
}

export function subscribeProfessorVideos(
  professorId: string,
  onData: (items: LectureVideo[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'videos'), where('professorId', '==', professorId), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'videos');
    },
  );
}

export function subscribeAllVideosAdmin(onData: (items: LectureVideo[]) => void): Unsubscribe {
  const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'videos');
    },
  );
}

export async function listApprovedVideos(): Promise<LectureVideo[]> {
  try {
    const q = query(collection(db, 'videos'), where('status', '==', 'approved'), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function listProfessorVideos(professorId: string): Promise<LectureVideo[]> {
  try {
    const q = query(collection(db, 'videos'), where('professorId', '==', professorId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function listAllVideosAdmin(): Promise<LectureVideo[]> {
  try {
    const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LectureVideo, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function submitLectureVideo(
  profile: PublicProfile,
  payload: {
    title: string;
    description: string;
    courseId: string;
    courseName: string;
    collegeId: string;
    degreeCategory?: string;
    branch?: string;
    videoUrl: string;
    durationLabel: string;
    thumbnailUrl?: string;
    instructorOverride?: string;
  },
): Promise<void> {
  const id = makeDocId('vid');
  const status: VideoStatus = profile.role === 'admin' ? 'approved' : 'pending';
  try {
    await setDoc(doc(db, 'videos', id), {
      title: payload.title.trim().slice(0, SCHEMA_LIMITS.titleMax),
      description: payload.description.trim().slice(0, SCHEMA_LIMITS.videoDescMax),
      courseId: payload.courseId,
      courseName: payload.courseName.trim().slice(0, SCHEMA_LIMITS.courseNameMax),
      collegeId: payload.collegeId,
      degreeCategory: (payload.degreeCategory || 'B.Tech / B.E').trim().slice(0, SCHEMA_LIMITS.branchMax),
      branch: (payload.branch || 'CSE').trim().slice(0, SCHEMA_LIMITS.branchMax),
      videoUrl: payload.videoUrl.trim().slice(0, SCHEMA_LIMITS.urlMax),
      thumbnailUrl: (payload.thumbnailUrl || ASSETS.lectureAlgorithms).slice(0, SCHEMA_LIMITS.urlMax),
      durationLabel: (payload.durationLabel || '24 min').trim().slice(0, 24),
      professorId: profile.uid,
      professorName: (payload.instructorOverride || profile.displayName)
        .trim()
        .slice(0, SCHEMA_LIMITS.displayNameMax),
      status,
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `videos/${id}`);
  }
}

export async function importDegreeCatalogToFirestore(
  adminProfile: PublicProfile,
  branchFilter?: string,
): Promise<{ coursesAdded: number; videosAdded: number }> {
  const targetCourses = branchFilter
    ? CURATED_BRANCH_COURSES.filter((c) => c.branch === branchFilter)
    : CURATED_BRANCH_COURSES;
  const targetLectures = branchFilter
    ? CURATED_REAL_LECTURES.filter((v) => v.branch === branchFilter)
    : CURATED_REAL_LECTURES;

  const [existingColSnap, existingCourses, existingVideos] = await Promise.all([
    getDoc(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id)),
    listCourses(),
    listAllVideosAdmin(),
  ]);

  const existingCourseIds = new Set(existingCourses.map((c) => c.id));
  const existingVideoIds = new Set(existingVideos.map((v) => v.id));

  const batch = writeBatch(db);
  let writes = 0;
  let coursesAdded = 0;
  let videosAdded = 0;

  if (!existingColSnap.exists()) {
    batch.set(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id), {
      name: DEFAULT_CAMPUS_COLLEGE.name,
      code: DEFAULT_CAMPUS_COLLEGE.code,
      location: DEFAULT_CAMPUS_COLLEGE.location,
      createdBy: adminProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    writes += 1;
  }

  for (const crs of targetCourses) {
    if (existingCourseIds.has(crs.id)) continue;
    batch.set(doc(db, 'courses', crs.id), {
      name: crs.name.slice(0, SCHEMA_LIMITS.courseNameMax),
      code: crs.code.slice(0, SCHEMA_LIMITS.codeMax),
      collegeId: DEFAULT_CAMPUS_COLLEGE.id,
      collegeName: DEFAULT_CAMPUS_COLLEGE.name,
      degreeCategory: crs.degreeCategory.slice(0, SCHEMA_LIMITS.branchMax),
      branch: crs.branch.slice(0, SCHEMA_LIMITS.branchMax),
      description: crs.description.slice(0, 500),
      createdBy: adminProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    coursesAdded += 1;
    writes += 1;
  }

  for (const vid of targetLectures) {
    if (existingVideoIds.has(vid.id)) continue;
    batch.set(doc(db, 'videos', vid.id), {
      title: vid.title.slice(0, SCHEMA_LIMITS.titleMax),
      description: vid.description.slice(0, SCHEMA_LIMITS.videoDescMax),
      courseId: vid.courseId,
      courseName: vid.courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
      collegeId: DEFAULT_CAMPUS_COLLEGE.id,
      degreeCategory: vid.degreeCategory.slice(0, SCHEMA_LIMITS.branchMax),
      branch: vid.branch.slice(0, SCHEMA_LIMITS.branchMax),
      videoUrl: vid.videoUrl.slice(0, SCHEMA_LIMITS.urlMax),
      thumbnailUrl: vid.thumbnailUrl.slice(0, SCHEMA_LIMITS.urlMax),
      durationLabel: vid.durationLabel.slice(0, 24),
      professorId: adminProfile.uid,
      professorName: vid.instructorName.slice(0, SCHEMA_LIMITS.displayNameMax),
      status: 'approved',
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    videosAdded += 1;
    writes += 1;
  }

  if (writes === 0) {
    return { coursesAdded: 0, videosAdded: 0 };
  }

  try {
    await batch.commit();
    return { coursesAdded, videosAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'videos/import_catalog');
  }
}

export async function deleteLectureVideo(videoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `videos/${videoId}`);
  }
}

export async function reviewLectureVideo(
  adminProfile: PublicProfile,
  video: LectureVideo,
  status: 'approved' | 'rejected',
  reviewNote: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'videos', video.id), {
      status,
      reviewNote: reviewNote.trim().slice(0, SCHEMA_LIMITS.reviewNoteMax),
      updatedAt: serverTimestamp(),
    });

    await sendNotification({
      targetUserId: video.professorId,
      type: status === 'approved' ? 'video_approved' : 'video_rejected',
      message:
        status === 'approved'
          ? `Your lecture "${video.title}" was approved and is now live for students.`
          : `Your lecture "${video.title}" was rejected.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
      senderId: adminProfile.uid,
      senderName: adminProfile.displayName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `videos/${video.id}`);
  }
}

// =============================================================================
// QUIZZES & ATTEMPTS (REAL-TIME + EXACT CORRECT-ANSWER TOKEN GENERATION)
// =============================================================================

export function subscribeQuizzes(onData: (items: Quiz[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'quizzes'),
    where('courseId', '>', ''),
    orderBy('courseId'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quizzes');
    },
  );
}

export function subscribeMyQuizAttempts(
  uid: string,
  onData: (items: QuizAttempt[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'quizAttempts'), where('userId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quizAttempts');
    },
  );
}

export async function listQuizzes(): Promise<Quiz[]> {
  try {
    const q = query(
      collection(db, 'quizzes'),
      where('courseId', '>', ''),
      orderBy('courseId'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function listMyQuizAttempts(uid: string): Promise<QuizAttempt[]> {
  try {
    const q = query(collection(db, 'quizAttempts'), where('userId', '==', uid), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizAttempts');
  }
}

export async function createQuiz(
  profile: PublicProfile,
  payload: {
    title: string;
    description: string;
    courseId: string;
    courseName: string;
    degreeCategory?: string;
    branch?: string;
    difficulty: QuizDifficulty;
    tokenReward: number;
    questions: QuizQuestion[];
  },
): Promise<void> {
  const id = makeDocId('qz');
  const clampedReward = Math.max(1, Math.min(SCHEMA_LIMITS.maxTokenReward, Math.round(payload.tokenReward)));
  try {
    await setDoc(doc(db, 'quizzes', id), {
      title: payload.title.trim().slice(0, SCHEMA_LIMITS.titleMax),
      description: payload.description.trim().slice(0, SCHEMA_LIMITS.quizDescMax),
      courseId: payload.courseId,
      courseName: payload.courseName.trim().slice(0, SCHEMA_LIMITS.courseNameMax),
      degreeCategory: (payload.degreeCategory || 'B.Tech / B.E').trim().slice(0, SCHEMA_LIMITS.branchMax),
      branch: (payload.branch || 'CSE').trim().slice(0, SCHEMA_LIMITS.branchMax),
      difficulty: payload.difficulty,
      tokenReward: clampedReward,
      questions: payload.questions.slice(0, SCHEMA_LIMITS.maxQuizQuestions),
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizzes/${id}`);
  }
}

export async function importBranchQuizzesToFirestore(
  adminProfile: PublicProfile,
): Promise<{ coursesAdded: number; quizzesAdded: number }> {
  const [existingColSnap, existingCourses, existingQuizzes] = await Promise.all([
    getDoc(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id)),
    listCourses(),
    listQuizzes(),
  ]);

  const existingCourseIds = new Set(existingCourses.map((c) => c.id));
  const existingQuizIds = new Set(existingQuizzes.map((q) => q.id));

  const batch = writeBatch(db);
  let writes = 0;
  let coursesAdded = 0;
  let quizzesAdded = 0;

  if (!existingColSnap.exists()) {
    batch.set(doc(db, 'colleges', DEFAULT_CAMPUS_COLLEGE.id), {
      name: DEFAULT_CAMPUS_COLLEGE.name,
      code: DEFAULT_CAMPUS_COLLEGE.code,
      location: DEFAULT_CAMPUS_COLLEGE.location,
      createdBy: adminProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    writes += 1;
  }

  for (const crs of CURATED_BRANCH_COURSES) {
    if (existingCourseIds.has(crs.id)) continue;
    batch.set(doc(db, 'courses', crs.id), {
      name: crs.name.slice(0, SCHEMA_LIMITS.courseNameMax),
      code: crs.code.slice(0, SCHEMA_LIMITS.codeMax),
      collegeId: DEFAULT_CAMPUS_COLLEGE.id,
      collegeName: DEFAULT_CAMPUS_COLLEGE.name,
      degreeCategory: crs.degreeCategory.slice(0, SCHEMA_LIMITS.branchMax),
      branch: crs.branch.slice(0, SCHEMA_LIMITS.branchMax),
      description: crs.description.slice(0, 500),
      createdBy: adminProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    coursesAdded += 1;
    writes += 1;
  }

  for (const qz of CURATED_BRANCH_QUIZZES) {
    if (existingQuizIds.has(qz.id)) continue;
    batch.set(doc(db, 'quizzes', qz.id), {
      title: qz.title.slice(0, SCHEMA_LIMITS.titleMax),
      description: qz.description.slice(0, SCHEMA_LIMITS.quizDescMax),
      courseId: qz.courseId,
      courseName: qz.courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
      degreeCategory: qz.degreeCategory.slice(0, SCHEMA_LIMITS.branchMax),
      branch: qz.branch.slice(0, SCHEMA_LIMITS.branchMax),
      difficulty: qz.difficulty,
      tokenReward: Math.min(SCHEMA_LIMITS.maxTokenReward, qz.tokenReward),
      questions: qz.questions.slice(0, SCHEMA_LIMITS.maxQuizQuestions),
      authorId: adminProfile.uid,
      authorName: qz.authorName.slice(0, SCHEMA_LIMITS.displayNameMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    quizzesAdded += 1;
    writes += 1;
  }

  if (writes === 0) {
    return { coursesAdded: 0, quizzesAdded: 0 };
  }

  try {
    await batch.commit();
    return { coursesAdded, quizzesAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'quizzes/import_branch_quizzes');
  }
}

export async function deleteQuiz(quizId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
  }
}

export async function submitQuizAttempt(
  uid: string,
  quiz: Quiz,
  score: number,
  previousTotalTokensEarned = 0,
): Promise<{ tokensEarned: number; earnedForScore: number; percentage: number }> {
  const fresh = await fetchFreshProfile(uid);
  const totalQuestions = quiz.questions.length;
  const clampedScore = Math.max(0, Math.min(totalQuestions, Math.round(score)));
  const percentage = totalQuestions > 0 ? Math.round((clampedScore / totalQuestions) * 100) : 0;

  // Exact StudyToken generation proportional strictly to correct answers (0 correct = 0 tokens)
  const earnedForScore =
    totalQuestions > 0 && clampedScore > 0
      ? Math.min(
          SCHEMA_LIMITS.maxTokenReward,
          Math.round((quiz.tokenReward * clampedScore) / totalQuestions),
        )
      : 0;

  // Award full tokens on first attempt, or the improvement delta if student beats their prior best
  const tokensEarned = Math.max(
    0,
    Math.min(SCHEMA_LIMITS.maxTokenReward, earnedForScore - Math.max(0, previousTotalTokensEarned)),
  );
  const attemptId = makeDocId('att');

  const batch = writeBatch(db);
  batch.set(doc(db, 'quizAttempts', attemptId), {
    quizId: quiz.id,
    quizTitle: quiz.title.slice(0, SCHEMA_LIMITS.titleMax),
    branch: (quiz.branch || '').slice(0, SCHEMA_LIMITS.branchMax),
    userId: fresh.uid,
    score: clampedScore,
    totalQuestions,
    tokensEarned,
    createdAt: serverTimestamp(),
  });

  if (tokensEarned > 0) {
    batch.update(doc(db, 'publicProfiles', fresh.uid), {
      studyTokens: fresh.studyTokens + tokensEarned,
      updatedAt: serverTimestamp(),
    });
    const branchLabel = quiz.branch ? `[${quiz.branch}] ` : '';
    batch.set(doc(db, 'users', fresh.uid, 'transactions', makeDocId('tx')), {
      userId: fresh.uid,
      type: 'quiz' as TransactionType,
      amount: tokensEarned,
      description: `${branchLabel}${quiz.title} (${clampedScore}/${totalQuestions} correct · ${percentage}%)`.slice(
        0,
        240,
      ),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { tokensEarned, earnedForScore, percentage };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizAttempts/${attemptId}`);
  }
}

// =============================================================================
// DIRECTORY & CONNECTIONS (REAL-TIME SYNC)
// =============================================================================

export async function listPublicProfiles(): Promise<PublicProfile[]> {
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('uid', '>', ''),
      orderBy('uid'),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PublicProfile)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
  }
}

export function subscribePublicProfiles(
  onData: (profiles: PublicProfile[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'publicProfiles'),
    where('uid', '>', ''),
    orderBy('uid'),
    limit(120),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PublicProfile)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
    },
  );
}

export async function listMyConnections(uid: string): Promise<Connection[]> {
  try {
    const q = query(
      collection(db, 'connections'),
      where('participants', 'array-contains', uid),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Connection, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'connections');
  }
}

export function subscribeMyConnections(
  uid: string,
  onData: (connections: Connection[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'connections'),
    where('participants', 'array-contains', uid),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Connection, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'connections');
    },
  );
}

export async function sendConnectionRequest(
  me: PublicProfile,
  target: PublicProfile,
): Promise<'sent' | 'accepted' | 'exists'> {
  if (me.uid === target.uid) {
    throw new Error('You cannot send a connection request to yourself.');
  }
  const sorted = [me.uid, target.uid].sort();
  const id = `conn_${sorted[0]}_${sorted[1]}`.slice(0, SCHEMA_LIMITS.idMax);
  const ref = doc(db, 'connections', id);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existing = { id: existingSnap.id, ...(existingSnap.data() as Omit<Connection, 'id'>) };
      if (existing.status === 'accepted') return 'exists';
      if (existing.status === 'pending') {
        if (existing.recipientId === me.uid) {
          // Mutual interest: auto-accept their incoming request
          await respondToConnection(me, existing, 'accepted');
          return 'accepted';
        }
        return 'exists';
      }
      if (existing.status === 'rejected') {
        // Clear declined record before creating a fresh request
        await deleteDoc(ref);
      }
    }

    await setDoc(ref, {
      requesterId: me.uid,
      requesterName: me.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
      recipientId: target.uid,
      recipientName: target.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
      participants: sorted,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await sendNotification({
      targetUserId: target.uid,
      type: 'connection_request',
      message: `${me.displayName} (@${me.username}) sent you a campus connection request.`,
      senderId: me.uid,
      senderName: me.displayName,
    });
    return 'sent';
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `connections/${id}`);
  }
}

export async function respondToConnection(
  me: PublicProfile,
  conn: Connection,
  status: 'accepted' | 'rejected',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'connections', conn.id), {
      status,
      updatedAt: serverTimestamp(),
    });

    if (status === 'accepted') {
      await sendNotification({
        targetUserId: conn.requesterId,
        type: 'connection_accepted',
        message: `${me.displayName} accepted your connection request.`,
        senderId: me.uid,
        senderName: me.displayName,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `connections/${conn.id}`);
  }
}

export async function removeConnection(connectionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'connections', connectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `connections/${connectionId}`);
  }
}

// =============================================================================
// STUDY GROUPS (REAL-TIME SYNC + CAPACITY ENFORCEMENT + ATTACHMENTS)
// =============================================================================

export async function listStudyGroups(): Promise<StudyGroup[]> {
  try {
    const q = query(collection(db, 'groups'), where('isOpen', '==', true), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyGroup, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'groups');
  }
}

export function subscribeStudyGroups(
  onData: (groups: StudyGroup[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'groups'), where('isOpen', '==', true), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyGroup, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'groups');
    },
  );
}

export async function listGroupMembers(groupId: string): Promise<GroupMember[]> {
  const path = `groups/${groupId}/members`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '>', ''),
      orderBy('userId'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupMember, 'id'>) }))
      .sort((a, b) => {
        if (a.role === 'owner' && b.role !== 'owner') return -1;
        if (b.role === 'owner' && a.role !== 'owner') return 1;
        return a.displayName.localeCompare(b.displayName);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeGroupMembers(
  groupId: string,
  onData: (members: GroupMember[]) => void,
): Unsubscribe {
  const path = `groups/${groupId}/members`;
  const q = query(
    collection(db, path),
    where('userId', '>', ''),
    orderBy('userId'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupMember, 'id'>) }))
        .sort((a, b) => {
          if (a.role === 'owner' && b.role !== 'owner') return -1;
          if (b.role === 'owner' && a.role !== 'owner') return 1;
          return a.displayName.localeCompare(b.displayName);
        });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createStudyGroup(
  profile: PublicProfile,
  payload: {
    name: string;
    description: string;
    studyPurpose: string;
    maxMembers: number;
    branch?: string;
    courseId: string;
    courseName: string;
  },
): Promise<string> {
  const trimmedName = payload.name.trim().slice(0, SCHEMA_LIMITS.groupNameMax);
  const trimmedDesc = payload.description.trim().slice(0, SCHEMA_LIMITS.groupDescMax);
  const trimmedPurpose = payload.studyPurpose.trim().slice(0, 60) || 'Exam Preparation';
  const clampedMax = Math.min(500, Math.max(2, Math.floor(Number(payload.maxMembers) || 10)));
  const trimmedBranch = (payload.branch || '').trim().slice(0, SCHEMA_LIMITS.branchMax);

  if (trimmedName.length < 3) {
    throw new Error('Group name must be at least 3 characters.');
  }
  if (!trimmedDesc) {
    throw new Error('Please provide a short study group description.');
  }

  const groupId = makeDocId('grp');
  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId), {
    name: trimmedName,
    description: trimmedDesc,
    studyPurpose: trimmedPurpose,
    maxMembers: clampedMax,
    branch: trimmedBranch,
    courseId: payload.courseId.slice(0, SCHEMA_LIMITS.idMax),
    courseName: payload.courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
    creatorId: profile.uid,
    creatorName: profile.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
    memberCount: 1,
    isOpen: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'groups', groupId, 'members', profile.uid), {
    userId: profile.uid,
    displayName: profile.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return groupId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
  }
}

export async function updateStudyGroup(
  groupId: string,
  payload: {
    name: string;
    description: string;
    studyPurpose: string;
    maxMembers: number;
    branch?: string;
  },
): Promise<void> {
  const trimmedName = payload.name.trim().slice(0, SCHEMA_LIMITS.groupNameMax);
  const trimmedDesc = payload.description.trim().slice(0, SCHEMA_LIMITS.groupDescMax);
  const trimmedPurpose = payload.studyPurpose.trim().slice(0, 60) || 'Exam Preparation';
  const clampedMax = Math.min(500, Math.max(2, Math.floor(Number(payload.maxMembers) || 10)));
  const trimmedBranch = (payload.branch || '').trim().slice(0, SCHEMA_LIMITS.branchMax);

  if (trimmedName.length < 3) {
    throw new Error('Group name must be at least 3 characters.');
  }
  if (!trimmedDesc) {
    throw new Error('Please provide a short study group description.');
  }

  const snap = await getDoc(doc(db, 'groups', groupId));
  if (!snap.exists()) {
    throw new Error('Study group no longer exists.');
  }
  const existing = snap.data() as StudyGroup;
  if (clampedMax < (existing.memberCount || 1)) {
    throw new Error(
      `Cannot set capacity to ${clampedMax} persons while ${existing.memberCount} members are already in this group.`,
    );
  }

  try {
    await updateDoc(doc(db, 'groups', groupId), {
      name: trimmedName,
      description: trimmedDesc,
      studyPurpose: trimmedPurpose,
      maxMembers: clampedMax,
      branch: trimmedBranch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function deleteStudyGroup(groupId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}`);
  }
}

export async function joinStudyGroup(profile: PublicProfile, group: StudyGroup): Promise<void> {
  const [groupSnap, memberSnap] = await Promise.all([
    getDoc(doc(db, 'groups', group.id)),
    getDoc(doc(db, 'groups', group.id, 'members', profile.uid)),
  ]);
  if (!groupSnap.exists()) throw new Error('Study group no longer exists.');
  if (memberSnap.exists()) return;

  const data = groupSnap.data() as StudyGroup;
  const currentCount = data.memberCount || 0;
  const maxLimit = data.maxMembers;
  if (typeof maxLimit === 'number' && currentCount >= maxLimit) {
    throw new Error(
      `This study group has reached its limit of ${maxLimit} persons.`,
    );
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', group.id, 'members', profile.uid), {
    userId: profile.uid,
    displayName: profile.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', group.id), {
    memberCount: currentCount + 1,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${group.id}/members/${profile.uid}`);
  }
}

export async function leaveStudyGroup(profile: PublicProfile, group: StudyGroup): Promise<void> {
  const [groupSnap, memberSnap] = await Promise.all([
    getDoc(doc(db, 'groups', group.id)),
    getDoc(doc(db, 'groups', group.id, 'members', profile.uid)),
  ]);
  if (!groupSnap.exists() || !memberSnap.exists()) return;
  const currentCount = (groupSnap.data() as StudyGroup).memberCount || 1;

  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', group.id, 'members', profile.uid));
  batch.update(doc(db, 'groups', group.id), {
    memberCount: Math.max(0, currentCount - 1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${group.id}/members/${profile.uid}`);
  }
}

export function subscribeGroupMessages(
  groupId: string,
  onData: (messages: GroupMessage[]) => void,
): Unsubscribe {
  const path = `groups/${groupId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GroupMessage, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function postGroupMessage(
  profile: PublicProfile,
  groupId: string,
  text: string,
  resourceUrl = '',
  fileName = '',
): Promise<void> {
  const msgId = makeDocId('gmsg');
  const path = `groups/${groupId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, path), {
      groupId,
      senderId: profile.uid,
      senderName: profile.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
      text: text.trim().slice(0, SCHEMA_LIMITS.messageMax),
      resourceUrl: resourceUrl.trim().slice(0, SCHEMA_LIMITS.urlMax),
      fileName: fileName.trim().slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =============================================================================
// DIRECT MESSAGES (1-ON-1 + REAL ATTACHMENTS)
// =============================================================================

export function buildThreadId(uidA: string, uidB: string): string {
  const sorted = [uidA, uidB].sort();
  return `dm_${sorted[0]}_${sorted[1]}`.slice(0, SCHEMA_LIMITS.idMax);
}

export async function ensureDirectThread(
  me: PublicProfile,
  other: PublicProfile,
): Promise<DirectThread> {
  if (me.uid === other.uid) {
    throw new Error('Select a classmate or faculty member to start a direct chat.');
  }
  const sorted = [me.uid, other.uid].sort();
  const threadId = buildThreadId(me.uid, other.uid);
  const ref = doc(db, 'directThreads', threadId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<DirectThread, 'id'>) };
    }
    const isMeFirst = sorted[0] === me.uid;
    await setDoc(ref, {
      participants: sorted,
      participantAName: (isMeFirst ? me.displayName : other.displayName).slice(
        0,
        SCHEMA_LIMITS.displayNameMax,
      ),
      participantBName: (isMeFirst ? other.displayName : me.displayName).slice(
        0,
        SCHEMA_LIMITS.displayNameMax,
      ),
      lastMessage: 'Conversation started',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return { id: created.id, ...(created.data() as Omit<DirectThread, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directThreads/${threadId}`);
  }
}

export async function ensureSavedNotesThread(me: PublicProfile): Promise<DirectThread> {
  const threadId = `dm_self_${me.uid}`.slice(0, SCHEMA_LIMITS.idMax);
  const ref = doc(db, 'directThreads', threadId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<DirectThread, 'id'>) };
    }
    await setDoc(ref, {
      participants: [me.uid, me.uid],
      participantAName: me.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
      participantBName: 'Saved Notes (You)',
      lastMessage: 'Private study notes & file vault',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return { id: created.id, ...(created.data() as Omit<DirectThread, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directThreads/${threadId}`);
  }
}

export function subscribeDirectThreads(
  uid: string,
  onData: (threads: DirectThread[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'directThreads'),
    where('participants', 'array-contains', uid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DirectThread, 'id'>),
      }));
      list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'directThreads');
    },
  );
}

export function subscribeDirectMessages(
  threadId: string,
  onData: (messages: DirectMessage[]) => void,
): Unsubscribe {
  const path = `directThreads/${threadId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectMessage, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendDirectMessage(
  me: PublicProfile,
  threadId: string,
  text: string,
  resourceUrl = '',
  fileName = '',
): Promise<void> {
  const trimmed = text.trim().slice(0, SCHEMA_LIMITS.messageMax);
  if (!trimmed && !resourceUrl) return;
  const finalText = trimmed || `Shared file: ${fileName || 'Attachment'}`;
  const msgId = makeDocId('dmsg');
  const batch = writeBatch(db);
  batch.set(doc(db, 'directThreads', threadId, 'messages', msgId), {
    threadId,
    senderId: me.uid,
    senderName: me.displayName.slice(0, SCHEMA_LIMITS.displayNameMax),
    text: finalText,
    resourceUrl: resourceUrl.trim().slice(0, SCHEMA_LIMITS.urlMax),
    fileName: fileName.trim().slice(0, 160),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'directThreads', threadId), {
    lastMessage: finalText.slice(0, 300),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directThreads/${threadId}/messages/${msgId}`);
  }
}

export async function deleteDirectMessage(
  threadId: string,
  messageId: string,
): Promise<void> {
  const path = `directThreads/${threadId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// ADMIN ROLE MANAGEMENT & MODERATION
// =============================================================================

export async function registerCampusMemberAdmin(payload: {
  displayName: string;
  username: string;
  role: 'student' | 'professor';
  collegeId: string;
  collegeName: string;
  courseId: string;
  courseName: string;
  bio: string;
}): Promise<PublicProfile> {
  const trimmedName = payload.displayName.trim().slice(0, SCHEMA_LIMITS.displayNameMax);
  if (trimmedName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  const memberUid = makeDocId(payload.role === 'professor' ? 'fac' : 'stu');
  const cleanUsername = sanitizeUsername(payload.username || trimmedName, memberUid);
  const ref = doc(db, 'publicProfiles', memberUid);

  try {
    await setDoc(ref, {
      uid: memberUid,
      username: cleanUsername,
      displayName: trimmedName,
      role: payload.role,
      professorStatus: payload.role === 'professor' ? 'approved' : 'none',
      collegeId: payload.collegeId.slice(0, SCHEMA_LIMITS.idMax),
      collegeName: payload.collegeName.slice(0, SCHEMA_LIMITS.collegeNameMax),
      courseId: payload.courseId.slice(0, SCHEMA_LIMITS.idMax),
      courseName: payload.courseName.slice(0, SCHEMA_LIMITS.courseNameMax),
      bio: payload.bio.trim().slice(0, SCHEMA_LIMITS.bioMax),
      studyTokens: 10,
      dailyStreak: 0,
      lastCheckinDate: '',
      rollNumber: '',
      scanCountToday: 0,
      lastScanDate: '',
      lastScanAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return created.data() as PublicProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `publicProfiles/${memberUid}`);
  }
}

export async function approveOrRejectProfessor(
  adminProfile: PublicProfile,
  target: PublicProfile,
  approve: boolean,
): Promise<void> {
  const nextRole: UserRole = approve ? 'professor' : 'student';
  const batch = writeBatch(db);
  batch.update(doc(db, 'publicProfiles', target.uid), {
    role: nextRole,
    professorStatus: approve ? 'approved' : 'rejected',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', target.uid), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await sendNotification({
      targetUserId: target.uid,
      type: 'announcement',
      message: approve
        ? 'Your professor verification has been approved. You can now upload lectures and author quizzes.'
        : 'Your professor verification request was not approved at this time.',
      senderId: adminProfile.uid,
      senderName: adminProfile.displayName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${target.uid}`);
  }
}

export async function updateUserRoleAdmin(
  adminProfile: PublicProfile,
  target: PublicProfile,
  nextRole: UserRole,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'publicProfiles', target.uid), {
    role: nextRole,
    professorStatus: nextRole === 'student' ? 'none' : 'approved',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', target.uid), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });
  if (nextRole === 'admin') {
    batch.set(doc(db, 'admins', target.uid), {
      uid: target.uid,
      grantedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    if (nextRole !== 'admin') {
      await deleteDoc(doc(db, 'admins', target.uid)).catch(() => {});
    }
    await sendNotification({
      targetUserId: target.uid,
      type: 'announcement',
      message: `Your StudySnap account role has been updated to ${nextRole}.`,
      senderId: adminProfile.uid,
      senderName: adminProfile.displayName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${target.uid}`);
  }
}
