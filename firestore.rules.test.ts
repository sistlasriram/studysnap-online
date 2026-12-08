/**
 * StudySnap Firestore Security Rules Verification Spec (Phase 0 TDD)
 * Defines the "Dirty Dozen" adversarial payloads and expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Assigned Admin Role on Profile Create',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'create',
    path: '/publicProfiles/student_a',
    payload: {
      uid: 'student_a',
      username: 'hacker_a',
      displayName: 'Student A',
      role: 'admin',
      professorStatus: 'approved',
      studyTokens: 0,
      dailyStreak: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'PII Snooping on Another Users Private Account Doc',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'get',
    path: '/users/student_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unverified Admin Email Spoof',
    actor: { uid: 'spoof_uid', email: 'sistlasriram2005@gmail.com', email_verified: false },
    operation: 'create',
    path: '/colleges/fake_college',
    payload: {
      name: 'Spoofed Institute',
      code: 'SPOOF',
      location: 'Unknown',
      createdBy: 'spoof_uid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Shadow Ghost Field Injection on Profile Update',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'update',
    path: '/publicProfiles/student_a',
    payload: {
      bio: 'Updated bio',
      isVerifiedAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Path Variable ID Poisoning',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'create',
    path: '/groups/bad$$id!@#',
    payload: {
      name: 'Bad ID Group',
      description: 'Injected ID',
      creatorId: 'student_a',
      creatorName: 'Student A',
      memberCount: 1,
      isOpen: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Professor Self-Approving Video Bypassing Admin Review',
    actor: { uid: 'prof_a', email: 'prof@campus.edu', email_verified: true },
    operation: 'create',
    path: '/videos/vid_bypass',
    payload: {
      title: 'Bypass Lecture',
      description: 'Auto approved attempt',
      courseId: 'cs101',
      courseName: 'Algorithms',
      collegeId: 'col1',
      videoUrl: 'https://example.com/v.mp4',
      professorId: 'prof_a',
      professorName: 'Prof A',
      status: 'approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Non-Member Writing to Study Group Messages',
    actor: { uid: 'outsider_u', email: 'out@campus.edu', email_verified: true },
    operation: 'create',
    path: '/groups/grp_cs101/messages/msg_1',
    payload: {
      groupId: 'grp_cs101',
      senderId: 'outsider_u',
      senderName: 'Outsider',
      text: 'Unauthorized message',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Third-Party Reading Direct Message Thread',
    actor: { uid: 'outsider_u', email: 'out@campus.edu', email_verified: true },
    operation: 'get',
    path: '/directThreads/student_a__student_b/messages/dm_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Backdated Client Timestamp Forgery on Study Material',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'create',
    path: '/materials/mat_forge',
    payload: {
      title: 'Forged Notes',
      description: 'Fake time',
      resourceType: 'notes',
      collegeId: 'col1',
      courseId: 'cs101',
      courseName: 'Algorithms',
      authorId: 'student_a',
      authorName: 'Student A',
      downloadsCount: 0,
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Arbitrary Token Balance Inflation',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'update',
    path: '/publicProfiles/student_a',
    payload: {
      studyTokens: 999999,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Re-Opening Terminal Rejected Connection Status',
    actor: { uid: 'student_a', email: 'a@campus.edu', email_verified: true },
    operation: 'update',
    path: '/connections/conn_1',
    payload: {
      status: 'accepted',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Oversized Payload / Invalid Description Value Poisoning',
    actor: { uid: 'prof_a', email: 'prof@campus.edu', email_verified: true },
    operation: 'create',
    path: '/quizzes/quiz_poison',
    payload: {
      title: 'Poison Quiz',
      description: 'A'.repeat(2000),
      courseId: 'cs101',
      courseName: 'Algorithms',
      difficulty: 'beginner',
      tokenReward: 99999,
      questions: [],
      authorId: 'prof_a',
      authorName: 'Prof A',
    },
    expected: 'PERMISSION_DENIED',
  },
];
