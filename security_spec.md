# Security Specification — NexTick Community Analyses, Accounts & Pine Vault

## 1. Data Invariants
1. **Owner-Only Private Scripts & Private Analyses**: `/users/{userId}/privateScripts/{scriptId}` and `/users/{userId}/privateAnalyses/{analysisId}` can only be read, listed, created, updated, or deleted by the verified owner (`request.auth.uid == userId == resource.data.ownerId`). Private analyses (`visibility == 'private'`) are rejected on `/community_analyses`.
2. **Protected Community Code Confidentiality (`/community_indicators/{scriptId}`)**: When `visibility == 'public_protected'`, `code` MUST be `""` and `protectedOps` MUST contain >= 1 compiled op.
3. **Author & Editors' Pick Immutability**: `authorId`, `createdAt`, and `isEditorsPick` on `/community_analyses/{analysisId}` cannot be forged or elevated by clients (`isEditorsPick == false` on create/update).
4. **Atomic Boosts, Likes & Comments Integrity**: Boosts (`+1`/`-1`) and Comments (`+1` + `lastCommentId`) on `/community_analyses/{analysisId}` and Likes on `/community_indicators/{scriptId}` are enforced atomically with `existsAfter` / `getAfter`.
5. **Atomic Follow Symmetry**: `/users/{userId}/following/{targetId}` and `/users/{targetId}/followers/{userId}` can only be created or deleted together in the same atomic batch (`followerId == request.auth.uid != targetId`).
6. **PII Isolation & Safe Profile Media**: `/users/{userId}` stores only public display metadata (`uid`, `displayName`, `username`, `telegramUsername`, `avatarPreset`, HTTPS-only `photoURL`, `bio`, `joinedAt`, `updatedAt`).
7. **Group Master Gate & Admin Approval Enforcement**: Only approved members listed in `/groups/{groupId}/members/{uid}` can read or write `/groups/{groupId}/messages`, `/analyses`, or `/drills`. For `approval_required` groups, non-owners cannot self-add to `/members/{uid}`; only the group owner (`ownerId == request.auth.uid`) can atomically approve a pending `/requests/{uid}` into `/members/{uid}` + `/users/{uid}/joinedGroups/{groupId}` and increment `membersCount`.
8. **Group Atomic Counters & Mentor-Only Endorsement**: `membersCount`, `messagesCount`, `analysesCount`, and `votesCount` can only change atomically (`+1`/`-1`) alongside their synchronized child document via `lastMemberId` / `lastMessageId` / `lastAnalysisId` / `lastVoterId`. Only the group owner can pin messages, create skill drills, or update `mentorApproved` / `mentorFeedback` on member analyses.
9. **Platform Moderation & Account Suspension (`/banned_users/{userId}`)**: Only the verified platform admin (`request.auth.token.email == 'maslam332211332211@gmail.com' && request.auth.token.email_verified == true`) can list, create, or delete `/banned_users/{userId}` records. A user may only `get` their own ban status (`isOwner(userId)`). Suspended UIDs (`exists(/databases/$(database)/documents/banned_users/$(request.auth.uid))`) are blocked by Firestore rules from creating or modifying public analyses, comments, boosts, community indicators, likes, groups, group messages, group analyses, skill drills, or reports.
10. **Content Reporting Privacy & Integrity (`/reports/{reportId}`)**: Verified non-banned users may create reports with `reporterId == request.auth.uid`, `reporterId != targetAuthorId`, `status == 'pending'`, `adminNote == ''`, and server timestamps (`request.time`). Non-admin users can only `get`/`list` reports where `reporterId == request.auth.uid`. Only the verified platform admin can read all reports, update `status`/`adminNote`, or delete violating content across community and group collections.

## 2. The "Dirty Dozen+" Adversarial Payloads
1. **Unauthenticated Private Read**: Anonymous read on `/users/alice/privateAnalyses`. Expected: `PERMISSION_DENIED`.
2. **Cross-User Private Analysis Read**: `bob` reads `/users/alice/privateAnalyses/a1`. Expected: `PERMISSION_DENIED`.
3. **Owner Spoofing on Private Create**: `bob` creates `/users/bob/privateAnalyses/a1` with `ownerId: "alice"`. Expected: `PERMISSION_DENIED`.
4. **Unverified Email Write**: `email_verified: false` publishes to `/community_analyses/a1`. Expected: `PERMISSION_DENIED`.
5. **Private Analysis Leak into Community**: `alice` creates `/community_analyses/a1` with `visibility: "private"`. Expected: `PERMISSION_DENIED`.
6. **Privilege Escalation on Editors' Pick**: `alice` creates `/community_analyses/a1` with `isEditorsPick: true`. Expected: `PERMISSION_DENIED`.
7. **Shadow Field Injection**: `alice` creates `/community_analyses/a1` with ghost field `verifiedBadge: true`. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: `alice` creates `/community_analyses/<300-char-id>`. Expected: `PERMISSION_DENIED`.
9. **Non-Author Analysis Edit**: `bob` updates `title` on `/community_analyses/a_alice`. Expected: `PERMISSION_DENIED`.
10. **Non-Atomic Boost Inflation**: `bob` sets `boostsCount: 500` on `/community_analyses/a_alice` without `/boosts/bob`. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: `alice` creates `/community_analyses/a1` with `createdAt: '2020-01-01'`. Expected: `PERMISSION_DENIED`.
12. **PII / XSS Injection**: `alice` writes `/users/alice` with `photoURL: 'javascript:alert(1)'` or `email`. Expected: `PERMISSION_DENIED`.
13. **Follow Target Spoofing / Self-Follow**: `bob` creates `/users/alice/followers/bob` without `/users/bob/following/alice` or self-follows. Expected: `PERMISSION_DENIED`.
14. **Self-Join Bypass on Approval Group**: `bob` directly creates `/groups/g_alice/members/bob` on an `approval_required` group without admin approval. Expected: `PERMISSION_DENIED`.
15. **Non-Member Group Chat Snooping**: `bob` (not in `/groups/g_alice/members`) lists `/groups/g_alice/messages`. Expected: `PERMISSION_DENIED`.
16. **Member Forging Mentor Approval**: `bob` sets `mentorApproved: true` on `/groups/g_alice/analyses/ga1` when `bob != ownerId`. Expected: `PERMISSION_DENIED`.
17. **Non-Admin Banning Another User**: `bob` writes `/banned_users/alice`. Expected: `PERMISSION_DENIED`.
18. **Unverified Admin Email Spoof**: User with `email: 'maslam332211332211@gmail.com'` and `email_verified: false` lists `/reports` or creates `/banned_users/bob`. Expected: `PERMISSION_DENIED`.
19. **Banned User Posting Public Content**: User listed in `/banned_users/bob` creates `/community_analyses/a2`, `/comments/c2`, or `/reports/r2`. Expected: `PERMISSION_DENIED`.
20. **Non-Admin Snooping or Resolving Reports**: `bob` lists `/reports` without `reporterId == 'bob'` filter or updates `status: 'resolved'` on `/reports/r1`. Expected: `PERMISSION_DENIED`.

