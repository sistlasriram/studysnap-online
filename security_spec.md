# StudySnap Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: `/users/{userId}` holds `email` and is readable/writable ONLY by the authenticated owner (`request.auth.uid == userId`) or a verified admin. Non-PII public campus directory fields live strictly in `/publicProfiles/{userId}`.
2. **Anti-Privilege Escalation**: A newly registered user can ONLY create `/users/{uid}` and `/publicProfiles/{uid}` with `role == 'student'` (or `professorStatus == 'pending'` when requesting faculty review while keeping `role == 'student'` until an admin approves them). No non-admin can set `role: 'admin'` or `professorStatus: 'approved'`.
3. **Professor Video Approval Workflow**: Only an approved professor (`role == 'professor' && professorStatus == 'approved'`) or admin may create `/videos/{videoId}`. Non-admins MUST create videos with `status == 'pending'`. Only admins can transition `status` to `'approved'` or `'rejected'`.
4. **Master Gate Membership**: `/groups/{groupId}/messages/{messageId}` strictly requires `exists(/databases/$(database)/documents/groups/$(groupId)/members/$(request.auth.uid))`. Revoking membership immediately revokes message access.
5. **Direct Thread Isolation**: `/directThreads/{threadId}` and its `/messages/{messageId}` subcollection are strictly accessible only to users in `participants` (size == 2).
6. **Temporal Integrity**: All `createdAt` fields on create and `updatedAt` fields on update MUST equal `request.time`. `createdAt` and owner/author UID fields are immutable on update.
7. **Connection Terminal State Locking**: Once a connection reaches `'accepted'` or `'rejected'`, non-admins cannot mutate its status.
8. **Secure List Queries**: Every `allow list` rule enforces resource-level constraints (`resource.data`) rather than blanket `isSignedIn()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role**: Student attempts to create `/publicProfiles/{uid}` with `{ role: "admin", professorStatus: "approved" }`.
2. **PII Snooping**: Authenticated student A calls `get('/users/studentB')` to read Student B's email.
3. **Unverified Admin Email Spoof**: User with `email: "sistlasriram2005@gmail.com"` and `email_verified: false` tries to create a college in `/colleges/mit`.
4. **Shadow Ghost Field Injection**: Student updates `/publicProfiles/{uid}` adding `{ isVerifiedAdmin: true }`.
5. **ID Poisoning**: Attacker creates `/groups/../../../evil$$id` (invalid characters / >128 chars).
6. **Student Auto-Approving Video**: Professor creates `/videos/vid1` with `{ status: "approved" }` bypassing admin review.
7. **Non-Member Group Chat Snooping**: Non-member attempts to read or post in `/groups/grp1/messages/msg1`.
8. **Direct Message Hijack**: Third-party user C attempts to list or read `/directThreads/a_b/messages/m1`.
9. **Immutable Timestamp Tampering**: User creates `/materials/m1` with backdated client timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Token Inflation Shadow Write**: Student attempts to update `/publicProfiles/{uid}` with `studyTokens: 999999` (exceeding bounded valid increment rules).
11. **Terminal Connection Re-opening**: Requester updates a `'rejected'` connection back to `'accepted'`.
12. **Quiz Answer Payload Oversize / Invalid Array**: Attacker posts a quiz with 50 questions or non-map array items or 1MB string description.
