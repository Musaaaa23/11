import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../firebase';
import type {
  AccountProfile,
  BannedUserItem,
  ContentReportItem,
  ReportReason,
  ReportStatus,
  ReportTargetDraft,
  ReportTargetType,
} from '../types/market';
import { normalizeUsernameInput } from './accountService';
import { sanitizeFirestoreId } from './indicatorStore';

export const PLATFORM_ADMIN_EMAIL = 'maslam332211332211@gmail.com';

const NAME_MAX = 60;
const USERNAME_MAX = 32;
const TITLE_MAX = 140;
const EXCERPT_MAX = 500;
const DETAILS_MAX = 500;
const REASON_MAX = 400;
const NOTE_MAX = 400;

export function isPlatformAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
}

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.slice(0, max);
}

function toMillis(ts: Timestamp | number | undefined): number {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  return typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
}

export function subscribeMyBanStatus(
  uid: string,
  onData: (ban: BannedUserItem | null) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid);
  const path = `banned_users/${safeUid}`;
  const ref = doc(db, 'banned_users', safeUid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        userId: String(data.userId ?? safeUid),
        displayName: String(data.displayName ?? ''),
        username: String(data.username ?? ''),
        reason: String(data.reason ?? ''),
        bannedBy: String(data.bannedBy ?? ''),
        bannedAt: toMillis(data.bannedAt as Timestamp | undefined),
      });
    },
    (error) => {
      if (isFirestoreOfflineError(error)) return;
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // handled cleanly
      }
    }
  );
}

export function subscribeAllReports(
  onData: (items: ContentReportItem[]) => void
): () => void {
  const path = 'reports';
  const q = query(
    collection(db, 'reports'),
    where('status', 'in', ['pending', 'resolved', 'dismissed']),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ContentReportItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          targetType: (data.targetType as ReportTargetType) ?? 'analysis',
          targetId: String(data.targetId ?? ''),
          parentGroupId: String(data.parentGroupId ?? ''),
          parentAnalysisId: String(data.parentAnalysisId ?? ''),
          targetAuthorId: String(data.targetAuthorId ?? ''),
          targetAuthorName: String(data.targetAuthorName ?? 'Trader'),
          targetAuthorUsername: String(data.targetAuthorUsername ?? ''),
          targetTitle: String(data.targetTitle ?? ''),
          targetExcerpt: String(data.targetExcerpt ?? ''),
          reason: (data.reason as ReportReason) ?? 'other',
          details: String(data.details ?? ''),
          reporterId: String(data.reporterId ?? ''),
          reporterName: String(data.reporterName ?? 'Trader'),
          status: (data.status as ReportStatus) ?? 'pending',
          adminNote: String(data.adminNote ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return b.createdAt - a.createdAt;
      });
      onData(items);
    },
    (error) => {
      if (isFirestoreOfflineError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // handled cleanly
      }
    }
  );
}

export function subscribeBannedUsers(
  onData: (items: BannedUserItem[]) => void
): () => void {
  const path = 'banned_users';
  const q = query(collection(db, 'banned_users'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BannedUserItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          userId: String(data.userId ?? d.id),
          displayName: String(data.displayName ?? ''),
          username: String(data.username ?? ''),
          reason: String(data.reason ?? ''),
          bannedBy: String(data.bannedBy ?? ''),
          bannedAt: toMillis(data.bannedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => b.bannedAt - a.bannedAt);
      onData(items);
    },
    (error) => {
      if (isFirestoreOfflineError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // handled cleanly
      }
    }
  );
}

export async function submitContentReport(params: {
  user: User;
  profile: AccountProfile | null;
  target: ReportTargetDraft;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const reporterId = sanitizeFirestoreId(params.user.uid);
  const targetAuthorId = sanitizeFirestoreId(params.target.targetAuthorId);
  if (reporterId === targetAuthorId) {
    throw new Error('CANNOT_REPORT_SELF');
  }

  const reportId = sanitizeFirestoreId(
    `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const targetId = sanitizeFirestoreId(params.target.targetId);
  const parentGroupId = params.target.parentGroupId
    ? sanitizeFirestoreId(params.target.parentGroupId)
    : '';
  const parentAnalysisId = params.target.parentAnalysisId
    ? sanitizeFirestoreId(params.target.parentAnalysisId)
    : '';

  const targetAuthorName = clampStr(params.target.targetAuthorName, NAME_MAX, 'Trader');
  const rawUsername = params.target.targetAuthorUsername
    ? normalizeUsernameInput(params.target.targetAuthorUsername)
    : '';
  const targetAuthorUsername = clampStr(rawUsername, USERNAME_MAX, '');
  const targetTitle = clampStr(params.target.targetTitle, TITLE_MAX, '');
  const targetExcerpt = clampStr(params.target.targetExcerpt, EXCERPT_MAX, '');
  const details = clampStr(params.details, DETAILS_MAX, '');
  const reporterName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    NAME_MAX,
    'Trader'
  );

  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      targetType: params.target.targetType,
      targetId,
      parentGroupId,
      parentAnalysisId,
      targetAuthorId,
      targetAuthorName,
      targetAuthorUsername,
      targetTitle,
      targetExcerpt,
      reason: params.reason,
      details,
      reporterId,
      reporterName,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReportStatus(params: {
  reportId: string;
  status: ReportStatus;
  adminNote?: string;
}): Promise<void> {
  const safeId = sanitizeFirestoreId(params.reportId);
  const path = `reports/${safeId}`;
  try {
    await updateDoc(doc(db, 'reports', safeId), {
      status: params.status,
      adminNote: clampStr(params.adminNote, NOTE_MAX, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReportRecord(reportId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(reportId);
  const path = `reports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'reports', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function banUserAccount(params: {
  adminUser: User;
  targetUid: string;
  displayName?: string;
  username?: string;
  reason: string;
}): Promise<void> {
  const adminUid = sanitizeFirestoreId(params.adminUser.uid);
  const targetUid = sanitizeFirestoreId(params.targetUid);
  if (adminUid === targetUid) {
    throw new Error('CANNOT_BAN_SELF');
  }
  const safeReason = clampStr(params.reason, REASON_MAX, '');
  if (!safeReason) {
    throw new Error('BAN_REASON_REQUIRED');
  }

  let resolvedName = clampStr(params.displayName, NAME_MAX, '');
  let resolvedUsername = params.username
    ? clampStr(normalizeUsernameInput(params.username), USERNAME_MAX, '')
    : '';

  if (!resolvedName || !resolvedUsername) {
    try {
      const userSnap = await getDoc(doc(db, 'users', targetUid));
      if (userSnap.exists()) {
        const d = userSnap.data();
        if (!resolvedName) resolvedName = clampStr(String(d.displayName ?? ''), NAME_MAX, '');
        if (!resolvedUsername) resolvedUsername = clampStr(String(d.username ?? ''), USERNAME_MAX, '');
      }
    } catch {
      // fallback to provided values
    }
  }

  const path = `banned_users/${targetUid}`;
  try {
    await setDoc(doc(db, 'banned_users', targetUid), {
      userId: targetUid,
      displayName: resolvedName || 'Trader',
      username: resolvedUsername,
      reason: safeReason,
      bannedBy: adminUid,
      bannedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function banUserByIdentifier(params: {
  adminUser: User;
  identifier: string;
  reason: string;
}): Promise<{ userId: string; displayName: string; username: string }> {
  const raw = params.identifier.trim();
  if (!raw) throw new Error('USER_NOT_FOUND');

  let targetUid = '';
  let displayName = '';
  let username = '';

  const normalizedHandle = normalizeUsernameInput(raw);
  const looksLikeHandle = raw.startsWith('@');

  if (!looksLikeHandle) {
    const cleanUid = raw.replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanUid.length >= 1 && cleanUid.length <= 128) {
      try {
        const userSnap = await getDoc(doc(db, 'users', cleanUid));
        if (userSnap.exists()) {
          const d = userSnap.data();
          targetUid = cleanUid;
          displayName = clampStr(String(d.displayName ?? ''), NAME_MAX, '');
          username = clampStr(String(d.username ?? ''), USERNAME_MAX, '');
        }
      } catch {
        // continue to username lookup
      }
    }
  }

  if (!targetUid && normalizedHandle.length >= 3 && normalizedHandle.length <= 32) {
    try {
      const usernameSnap = await getDoc(doc(db, 'usernames', normalizedHandle));
      if (usernameSnap.exists()) {
        const ownerId = String(usernameSnap.data().ownerId ?? '');
        if (ownerId) {
          targetUid = ownerId;
          username = normalizedHandle;
          const userSnap = await getDoc(doc(db, 'users', ownerId));
          if (userSnap.exists()) {
            displayName = clampStr(String(userSnap.data().displayName ?? ''), NAME_MAX, '');
          }
        }
      }
    } catch {
      // handled below
    }
  }

  if (!targetUid) {
    throw new Error('USER_NOT_FOUND');
  }

  await banUserAccount({
    adminUser: params.adminUser,
    targetUid,
    displayName: displayName || 'Trader',
    username,
    reason: params.reason,
  });

  return {
    userId: targetUid,
    displayName: displayName || 'Trader',
    username,
  };
}

export async function unbanUserAccount(targetUid: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(targetUid);
  const path = `banned_users/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'banned_users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteDirectContent(params: {
  targetType: ReportTargetType;
  targetId: string;
  parentGroupId?: string;
  parentAnalysisId?: string;
}): Promise<void> {
  const safeTargetId = sanitizeFirestoreId(params.targetId);

  if (params.targetType === 'analysis') {
    const path = `community_analyses/${safeTargetId}`;
    try {
      await deleteDoc(doc(db, 'community_analyses', safeTargetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  if (params.targetType === 'comment' && params.parentAnalysisId) {
    const safeAnalysisId = sanitizeFirestoreId(params.parentAnalysisId);
    const path = `community_analyses/${safeAnalysisId}/comments/${safeTargetId}`;
    try {
      await deleteDoc(doc(db, 'community_analyses', safeAnalysisId, 'comments', safeTargetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  if (params.targetType === 'indicator') {
    const path = `community_indicators/${safeTargetId}`;
    try {
      await deleteDoc(doc(db, 'community_indicators', safeTargetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  if (params.targetType === 'group_message' && params.parentGroupId) {
    const safeGroupId = sanitizeFirestoreId(params.parentGroupId);
    const path = `groups/${safeGroupId}/messages/${safeTargetId}`;
    try {
      await deleteDoc(doc(db, 'groups', safeGroupId, 'messages', safeTargetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  if (params.targetType === 'group_analysis' && params.parentGroupId) {
    const safeGroupId = sanitizeFirestoreId(params.parentGroupId);
    const analysisRef = doc(db, 'groups', safeGroupId, 'analyses', safeTargetId);
    const groupRef = doc(db, 'groups', safeGroupId);
    const path = `groups/${safeGroupId}/analyses/${safeTargetId}`;
    try {
      const [analysisSnap, groupSnap] = await Promise.all([
        getDoc(analysisRef),
        getDoc(groupRef),
      ]);
      if (!analysisSnap.exists() || !groupSnap.exists()) return;
      const analysesCount = Number(groupSnap.data().analysesCount ?? 0);
      if (analysesCount >= 1) {
        const batch = writeBatch(db);
        batch.delete(analysisRef);
        batch.update(groupRef, {
          analysesCount: increment(-1),
          lastAnalysisId: safeTargetId,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function adminDeleteReportedContent(report: ContentReportItem): Promise<void> {
  await adminDeleteDirectContent({
    targetType: report.targetType,
    targetId: report.targetId,
    parentGroupId: report.parentGroupId,
    parentAnalysisId: report.parentAnalysisId,
  });
}
