import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'professor' | 'admin';
export type ProfessorStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type VideoStatus = 'pending' | 'approved' | 'rejected';
export type MaterialType = 'notes' | 'slides' | 'paper' | 'guide';
export type QuizDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type TransactionType = 'checkin' | 'id_scan' | 'quiz' | 'upload' | 'bonus';
export type ConnectionStatus = 'pending' | 'accepted' | 'rejected';
export type NotificationType =
  | 'connection_request'
  | 'connection_accepted'
  | 'video_approved'
  | 'video_rejected'
  | 'announcement'
  | 'quiz_reward';

export type NavSection =
  | 'dashboard'
  | 'library'
  | 'videos'
  | 'quizzes'
  | 'connect'
  | 'groups'
  | 'messages'
  | 'tokens'
  | 'profile'
  | 'professor'
  | 'admin';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sistlasriram2005@gmail.com';

// Verbatim schema constraints synchronized with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  usernamePattern: /^[a-zA-Z0-9_.-]+$/,
  idMax: 128,
  usernameMin: 2,
  usernameMax: 40,
  displayNameMax: 80,
  collegeNameMax: 120,
  codeMax: 24,
  locationMax: 120,
  courseNameMax: 120,
  branchMax: 60,
  bioMax: 400,
  rollNumberMax: 40,
  titleMin: 3,
  titleMax: 140,
  materialDescMax: 500,
  materialContentMax: 12000,
  videoDescMax: 1000,
  quizDescMax: 400,
  urlMax: 500,
  reviewNoteMax: 300,
  groupNameMax: 100,
  groupDescMax: 400,
  messageMax: 2000,
  maxQuizQuestions: 10,
  maxTokenReward: 50,
} as const;

export const ASSETS = {
  heroLibrary: '/src/assets/images/hero_campus_study_1796734549965.jpg',
  lectureAlgorithms: '/src/assets/images/lecture_cs_algorithms_1796734551587.jpg',
  lectureCircuits: '/src/assets/images/lecture_circuits_lab_1796734551650.jpg',
  studyGroupCollab: '/src/assets/images/study_group_collab_1796734551740.jpg',
} as const;

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  role: UserRole;
  professorStatus: ProfessorStatus;
  collegeId?: string;
  collegeName?: string;
  courseId?: string;
  courseName?: string;
  bio?: string;
  studyTokens: number;
  dailyStreak: number;
  lastCheckinDate?: string;
  rollNumber?: string;
  scanCountToday?: number;
  lastScanDate?: string;
  lastScanAtMs?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface College {
  id: string;
  name: string;
  code: string;
  location: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  collegeId: string;
  collegeName: string;
  degreeCategory?: string;
  branch?: string;
  description?: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  content?: string;
  resourceUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  resourceType: MaterialType;
  collegeId: string;
  courseId: string;
  courseName: string;
  authorId: string;
  authorName: string;
  downloadsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LectureVideo {
  id: string;
  title: string;
  description: string;
  courseId: string;
  courseName: string;
  collegeId: string;
  degreeCategory?: string;
  branch?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  durationLabel?: string;
  professorId: string;
  professorName: string;
  status: VideoStatus;
  reviewNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  courseId: string;
  courseName: string;
  degreeCategory?: string;
  branch?: string;
  difficulty: QuizDifficulty;
  tokenReward: number;
  questions: QuizQuestion[];
  authorId: string;
  authorName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  branch?: string;
  userId: string;
  score: number;
  totalQuestions: number;
  tokensEarned: number;
  createdAt?: Timestamp;
}

export interface TokenTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  description: string;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  senderId: string;
  senderName: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface Connection {
  id: string;
  requesterId: string;
  requesterName: string;
  recipientId: string;
  recipientName: string;
  participants: string[];
  status: ConnectionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const STUDY_GROUP_PURPOSES = [
  'Exam Preparation',
  'Project Collaboration',
  'Doubt Solving & Q&A',
  'Placement & Interview Prep',
  'Lab & Assignment Help',
  'Research & Paper Reading',
  'Competitive Coding & Hackathons',
  'Semester Notes & Revision',
] as const;

export type StudyGroupPurpose = (typeof STUDY_GROUP_PURPOSES)[number];

export interface StudyGroup {
  id: string;
  name: string;
  description: string;
  studyPurpose?: string;
  maxMembers?: number;
  branch?: string;
  courseId?: string;
  courseName?: string;
  creatorId: string;
  creatorName: string;
  memberCount: number;
  isOpen: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GroupMember {
  id: string;
  userId: string;
  displayName: string;
  role: 'owner' | 'member';
  joinedAt?: Timestamp;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  text: string;
  resourceUrl?: string;
  fileName?: string;
  createdAt?: Timestamp;
}

export interface DirectThread {
  id: string;
  participants: string[];
  participantAName: string;
  participantBName: string;
  lastMessage: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  text: string;
  resourceUrl?: string;
  fileName?: string;
  createdAt?: Timestamp;
}

export function sanitizeSlugId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || `id_${Date.now()}`;
}

export function sanitizeUsername(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '_')
    .slice(0, SCHEMA_LIMITS.usernameMax);
  if (cleaned.length >= SCHEMA_LIMITS.usernameMin && SCHEMA_LIMITS.usernamePattern.test(cleaned)) {
    return cleaned;
  }
  return `scholar_${fallbackUid.slice(0, 8)}`;
}

export function formatDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimestamp(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
