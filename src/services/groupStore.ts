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
  AnalysisDirection,
  GroupAnalysisItem,
  GroupCategory,
  GroupEmblem,
  GroupJoinPolicy,
  GroupJoinRequestItem,
  GroupMemberItem,
  GroupMessageItem,
  GroupSkillDrillItem,
  JoinedGroupMembership,
  Timeframe,
  TradingGroupItem,
} from '../types/market';
import { normalizeUsernameInput, sanitizeHttpsPhotoUrl } from './accountService';
import { sanitizeFirestoreId } from './indicatorStore';

const AUTHOR_MAX = 60;
const PHOTO_MAX = 500;
const NAME_MAX = 80;
const DESC_MAX = 500;
const PINNED_MAX = 400;
const NOTE_MAX = 240;
const MSG_MAX = 1000;
const SYMBOL_MAX = 24;
const TF_MAX = 8;
const TITLE_MAX = 140;
const BODY_MAX = 2000;
const PRICE_MAX = 32;
const FEEDBACK_MAX = 400;
const QUESTION_MAX = 240;
const OPTION_MAX = 140;
const EXPLANATION_MAX = 600;
const BARS_MAX = 240;

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.slice(0, max);
}

function safeAuthorUsername(raw?: string): string {
  const normalized = raw ? normalizeUsernameInput(raw) : '';
  return normalized.length >= 3 && normalized.length <= 32 ? normalized : '';
}

function safeAvatarPreset(raw?: string): string {
  return clampStr(raw, 32, '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function toMillis(ts: Timestamp | number | undefined): number {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  return typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
}

export function subscribePublicGroups(
  onData: (groups: TradingGroupItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'groups';
  const q = query(
    collection(db, 'groups'),
    where('joinPolicy', 'in', ['approval_required', 'open']),
    limit(80)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: TradingGroupItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? 'Group'),
          description: String(data.description ?? ''),
          category: (data.category as GroupCategory) ?? 'education',
          emblem: (data.emblem as GroupEmblem) ?? 'compass',
          accentColor: String(data.accentColor ?? '#2962FF'),
          joinPolicy: (data.joinPolicy as GroupJoinPolicy) ?? 'approval_required',
          ownerId: String(data.ownerId ?? ''),
          ownerName: String(data.ownerName ?? 'Mentor'),
          ownerUsername: String(data.ownerUsername ?? ''),
          ownerPhotoURL: sanitizeHttpsPhotoUrl(String(data.ownerPhotoURL ?? '')),
          pinnedNote: String(data.pinnedNote ?? ''),
          membersCount: Number(data.membersCount ?? 1),
          analysesCount: Number(data.analysesCount ?? 0),
          messagesCount: Number(data.messagesCount ?? 0),
          lastMemberId: String(data.lastMemberId ?? ''),
          lastMessageId: String(data.lastMessageId ?? ''),
          lastAnalysisId: String(data.lastAnalysisId ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      if (isFirestoreOfflineError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // handled cleanly
      }
    }
  );
}

export function subscribeUserJoinedGroups(
  uid: string,
  onData: (memberships: JoinedGroupMembership[]) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid);
  const path = `users/${safeUid}/joinedGroups`;
  const q = query(
    collection(db, 'users', safeUid, 'joinedGroups'),
    where('userId', '==', safeUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            groupId: String(data.groupId ?? d.id),
            userId: String(data.userId ?? safeUid),
            groupName: String(data.groupName ?? ''),
            role: data.role === 'admin' ? 'admin' : 'member',
            joinedAt: toMillis(data.joinedAt as Timestamp | undefined),
          };
        })
      );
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

export async function createTradingGroup(params: {
  user: User;
  profile: AccountProfile | null;
  name: string;
  description: string;
  category: GroupCategory;
  emblem: GroupEmblem;
  accentColor: string;
  joinPolicy: GroupJoinPolicy;
  pinnedNote: string;
}): Promise<TradingGroupItem> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const groupId = sanitizeFirestoreId(`grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  const safeName = clampStr(params.name, NAME_MAX, 'Trading Group');
  const safeDesc = clampStr(params.description, DESC_MAX, '');
  const safePinned = clampStr(params.pinnedNote, PINNED_MAX, '');
  const safeColor = clampStr(params.accentColor, 24, '#2962FF');

  const ownerName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    AUTHOR_MAX,
    'Mentor'
  );
  const ownerUsername = safeAuthorUsername(params.profile?.username);
  const ownerPhotoURL = sanitizeHttpsPhotoUrl(
    clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
  );
  const ownerPreset = safeAvatarPreset(params.profile?.avatarPreset);

  const batch = writeBatch(db);
  const groupRef = doc(db, 'groups', groupId);
  const memberRef = doc(db, 'groups', groupId, 'members', uid);
  const joinedRef = doc(db, 'users', uid, 'joinedGroups', groupId);

  batch.set(groupRef, {
    id: groupId,
    name: safeName,
    description: safeDesc,
    category: params.category,
    emblem: params.emblem,
    accentColor: safeColor,
    joinPolicy: params.joinPolicy,
    ownerId: uid,
    ownerName,
    ownerUsername,
    ownerPhotoURL,
    pinnedNote: safePinned,
    membersCount: 1,
    analysesCount: 0,
    messagesCount: 0,
    lastMemberId: uid,
    lastMessageId: '',
    lastAnalysisId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    groupId,
    userId: uid,
    displayName: ownerName,
    username: ownerUsername,
    photoURL: ownerPhotoURL,
    avatarPreset: ownerPreset,
    role: 'admin',
    joinedAt: serverTimestamp(),
  });

  batch.set(joinedRef, {
    groupId,
    userId: uid,
    groupName: safeName,
    role: 'admin',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
  }

  return {
    id: groupId,
    name: safeName,
    description: safeDesc,
    category: params.category,
    emblem: params.emblem,
    accentColor: safeColor,
    joinPolicy: params.joinPolicy,
    ownerId: uid,
    ownerName,
    ownerUsername,
    ownerPhotoURL,
    pinnedNote: safePinned,
    membersCount: 1,
    analysesCount: 0,
    messagesCount: 0,
    lastMemberId: uid,
    lastMessageId: '',
    lastAnalysisId: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function updateTradingGroupSettings(params: {
  groupId: string;
  name: string;
  description: string;
  category: GroupCategory;
  emblem: GroupEmblem;
  accentColor: string;
  joinPolicy: GroupJoinPolicy;
  pinnedNote: string;
}): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const groupRef = doc(db, 'groups', safeGroupId);
  try {
    await updateDoc(groupRef, {
      name: clampStr(params.name, NAME_MAX, 'Trading Group'),
      description: clampStr(params.description, DESC_MAX, ''),
      category: params.category,
      emblem: params.emblem,
      accentColor: clampStr(params.accentColor, 24, '#2962FF'),
      joinPolicy: params.joinPolicy,
      pinnedNote: clampStr(params.pinnedNote, PINNED_MAX, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${safeGroupId}`);
  }
}

export async function deleteTradingGroup(uid: string, groupId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid);
  const safeGroupId = sanitizeFirestoreId(groupId);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', safeGroupId));
  batch.delete(doc(db, 'users', safeUid, 'joinedGroups', safeGroupId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}`);
  }
}

export async function requestOrJoinGroup(params: {
  user: User;
  profile: AccountProfile | null;
  group: TradingGroupItem;
  note: string;
}): Promise<'joined' | 'requested'> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeGroupId = sanitizeFirestoreId(params.group.id);
  const displayName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const username = safeAuthorUsername(params.profile?.username);
  const photoURL = sanitizeHttpsPhotoUrl(
    clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
  );
  const avatarPreset = safeAvatarPreset(params.profile?.avatarPreset);

  if (params.group.joinPolicy === 'open') {
    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', safeGroupId, 'members', uid), {
      groupId: safeGroupId,
      userId: uid,
      displayName,
      username,
      photoURL,
      avatarPreset,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'joinedGroups', safeGroupId), {
      groupId: safeGroupId,
      userId: uid,
      groupName: clampStr(params.group.name, NAME_MAX, 'Group'),
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'groups', safeGroupId), {
      membersCount: increment(1),
      lastMemberId: uid,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return 'joined';
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/members/${uid}`);
    }
  }

  const reqRef = doc(db, 'groups', safeGroupId, 'requests', uid);
  try {
    await setDoc(reqRef, {
      groupId: safeGroupId,
      userId: uid,
      displayName,
      username,
      photoURL,
      avatarPreset,
      note: clampStr(params.note, NOTE_MAX, ''),
      createdAt: serverTimestamp(),
    });
    return 'requested';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/requests/${uid}`);
  }
}

export async function checkHasPendingRequest(groupId: string, uid: string): Promise<boolean> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeUid = sanitizeFirestoreId(uid);
  try {
    const snap = await getDoc(doc(db, 'groups', safeGroupId, 'requests', safeUid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function cancelGroupJoinRequest(groupId: string, uid: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeUid = sanitizeFirestoreId(uid);
  try {
    await deleteDoc(doc(db, 'groups', safeGroupId, 'requests', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/requests/${safeUid}`);
  }
}

export function subscribeGroupMembers(
  groupId: string,
  onData: (members: GroupMemberItem[]) => void
): () => void {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const q = query(
    collection(db, 'groups', safeGroupId, 'members'),
    where('groupId', '==', safeGroupId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupMemberItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          groupId: String(data.groupId ?? safeGroupId),
          userId: String(data.userId ?? d.id),
          displayName: String(data.displayName ?? 'Trader'),
          username: String(data.username ?? ''),
          photoURL: sanitizeHttpsPhotoUrl(String(data.photoURL ?? '')),
          avatarPreset: String(data.avatarPreset ?? ''),
          role: data.role === 'admin' ? 'admin' : 'member',
          joinedAt: toMillis(data.joinedAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => (a.role === b.role ? a.joinedAt - b.joinedAt : a.role === 'admin' ? -1 : 1));
      onData(list);
    },
    () => {}
  );
}

export function subscribeGroupJoinRequests(
  groupId: string,
  onData: (requests: GroupJoinRequestItem[]) => void
): () => void {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const q = query(
    collection(db, 'groups', safeGroupId, 'requests'),
    where('groupId', '==', safeGroupId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupJoinRequestItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          groupId: String(data.groupId ?? safeGroupId),
          userId: String(data.userId ?? d.id),
          displayName: String(data.displayName ?? 'Trader'),
          username: String(data.username ?? ''),
          photoURL: sanitizeHttpsPhotoUrl(String(data.photoURL ?? '')),
          avatarPreset: String(data.avatarPreset ?? ''),
          note: String(data.note ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
    },
    () => {}
  );
}

export async function approveJoinRequest(params: {
  group: TradingGroupItem;
  request: GroupJoinRequestItem;
}): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(params.group.id);
  const applicantId = sanitizeFirestoreId(params.request.userId);

  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', safeGroupId, 'requests', applicantId));
  batch.set(doc(db, 'groups', safeGroupId, 'members', applicantId), {
    groupId: safeGroupId,
    userId: applicantId,
    displayName: clampStr(params.request.displayName, AUTHOR_MAX, 'Trader'),
    username: safeAuthorUsername(params.request.username),
    photoURL: sanitizeHttpsPhotoUrl(clampStr(params.request.photoURL, PHOTO_MAX)),
    avatarPreset: safeAvatarPreset(params.request.avatarPreset),
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', applicantId, 'joinedGroups', safeGroupId), {
    groupId: safeGroupId,
    userId: applicantId,
    groupName: clampStr(params.group.name, NAME_MAX, 'Group'),
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', safeGroupId), {
    membersCount: increment(1),
    lastMemberId: applicantId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/members/${applicantId}`);
  }
}

export async function rejectJoinRequest(groupId: string, applicantId: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeApplicant = sanitizeFirestoreId(applicantId);
  try {
    await deleteDoc(doc(db, 'groups', safeGroupId, 'requests', safeApplicant));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/requests/${safeApplicant}`);
  }
}

export async function removeOrLeaveGroup(groupId: string, targetUserId: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeTarget = sanitizeFirestoreId(targetUserId);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', safeGroupId, 'members', safeTarget));
  batch.delete(doc(db, 'users', safeTarget, 'joinedGroups', safeGroupId));
  batch.update(doc(db, 'groups', safeGroupId), {
    membersCount: increment(-1),
    lastMemberId: safeTarget,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/members/${safeTarget}`);
  }
}

export function subscribeGroupMessages(
  groupId: string,
  onData: (messages: GroupMessageItem[]) => void
): () => void {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const q = query(
    collection(db, 'groups', safeGroupId, 'messages'),
    where('groupId', '==', safeGroupId),
    limit(120)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupMessageItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          groupId: String(data.groupId ?? safeGroupId),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Trader'),
          authorUsername: String(data.authorUsername ?? ''),
          authorPhotoURL: sanitizeHttpsPhotoUrl(String(data.authorPhotoURL ?? '')),
          authorAvatarPreset: String(data.authorAvatarPreset ?? ''),
          authorRole: data.authorRole === 'admin' ? 'admin' : 'member',
          text: String(data.text ?? ''),
          attachedSymbol: String(data.attachedSymbol ?? ''),
          attachedTimeframe: String(data.attachedTimeframe ?? ''),
          attachedDirection: (data.attachedDirection as '' | AnalysisDirection) ?? '',
          isPinned: Boolean(data.isPinned ?? false),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
    },
    () => {}
  );
}

export async function sendGroupMessage(params: {
  user: User;
  profile: AccountProfile | null;
  groupId: string;
  isGroupAdmin: boolean;
  text: string;
  attachedSymbol?: string;
  attachedTimeframe?: string;
  attachedDirection?: '' | AnalysisDirection;
}): Promise<void> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const messageId = sanitizeFirestoreId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const safeText = clampStr(params.text, MSG_MAX, '');
  if (!safeText) return;

  const authorName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const authorUsername = safeAuthorUsername(params.profile?.username);
  const authorPhotoURL = sanitizeHttpsPhotoUrl(
    clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
  );
  const authorAvatarPreset = safeAvatarPreset(params.profile?.avatarPreset);

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', safeGroupId, 'messages', messageId), {
    id: messageId,
    groupId: safeGroupId,
    authorId: uid,
    authorName,
    authorUsername,
    authorPhotoURL,
    authorAvatarPreset,
    authorRole: params.isGroupAdmin ? 'admin' : 'member',
    text: safeText,
    attachedSymbol: clampStr(params.attachedSymbol, SYMBOL_MAX, ''),
    attachedTimeframe: clampStr(params.attachedTimeframe, TF_MAX, ''),
    attachedDirection: params.attachedDirection ?? '',
    isPinned: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', safeGroupId), {
    messagesCount: increment(1),
    lastMessageId: messageId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/messages/${messageId}`);
  }
}

export async function togglePinGroupMessage(
  groupId: string,
  messageId: string,
  nextPinned: boolean
): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeMsgId = sanitizeFirestoreId(messageId);
  try {
    await updateDoc(doc(db, 'groups', safeGroupId, 'messages', safeMsgId), {
      isPinned: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${safeGroupId}/messages/${safeMsgId}`);
  }
}

export async function deleteGroupMessage(groupId: string, messageId: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeMsgId = sanitizeFirestoreId(messageId);
  try {
    await deleteDoc(doc(db, 'groups', safeGroupId, 'messages', safeMsgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/messages/${safeMsgId}`);
  }
}

export function subscribeGroupAnalyses(
  groupId: string,
  onData: (items: GroupAnalysisItem[]) => void
): () => void {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const q = query(
    collection(db, 'groups', safeGroupId, 'analyses'),
    where('groupId', '==', safeGroupId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupAnalysisItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          groupId: String(data.groupId ?? safeGroupId),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Trader'),
          authorUsername: String(data.authorUsername ?? ''),
          authorPhotoURL: sanitizeHttpsPhotoUrl(String(data.authorPhotoURL ?? '')),
          authorAvatarPreset: String(data.authorAvatarPreset ?? ''),
          symbol: String(data.symbol ?? 'BTCUSDT'),
          timeframe: (String(data.timeframe ?? '1H') as Timeframe) || '1H',
          direction: (data.direction as AnalysisDirection) ?? 'long',
          title: String(data.title ?? ''),
          body: String(data.body ?? ''),
          entryPrice: String(data.entryPrice ?? ''),
          stopLoss: String(data.stopLoss ?? ''),
          takeProfit: String(data.takeProfit ?? ''),
          chartBars: Array.isArray(data.chartBars)
            ? data.chartBars.map((n) => Number(n)).filter((n) => Number.isFinite(n))
            : [100, 102, 99, 101],
          mentorApproved: Boolean(data.mentorApproved ?? false),
          mentorFeedback: String(data.mentorFeedback ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => b.createdAt - a.createdAt);
      onData(list);
    },
    () => {}
  );
}

export async function publishGroupAnalysis(params: {
  user: User;
  profile: AccountProfile | null;
  groupId: string;
  symbol: string;
  timeframe: Timeframe;
  direction: AnalysisDirection;
  title: string;
  body: string;
  entryPrice: string;
  stopLoss: string;
  takeProfit: string;
  chartBars: number[];
}): Promise<void> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const analysisId = sanitizeFirestoreId(`ga_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  const safeSymbol = clampStr(params.symbol, SYMBOL_MAX, 'BTCUSDT');
  const safeTf = clampStr(params.timeframe, TF_MAX, '1H') as Timeframe;
  const safeTitle = clampStr(params.title, TITLE_MAX, safeSymbol);
  const safeBody = clampStr(params.body, BODY_MAX, '');
  const safeBars =
    params.chartBars.length >= 4 ? params.chartBars.slice(0, BARS_MAX) : [100, 102, 99, 101];

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', safeGroupId, 'analyses', analysisId), {
    id: analysisId,
    groupId: safeGroupId,
    authorId: uid,
    authorName: clampStr(
      params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
      AUTHOR_MAX,
      'Trader'
    ),
    authorUsername: safeAuthorUsername(params.profile?.username),
    authorPhotoURL: sanitizeHttpsPhotoUrl(
      clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
    ),
    authorAvatarPreset: safeAvatarPreset(params.profile?.avatarPreset),
    symbol: safeSymbol,
    timeframe: safeTf,
    direction: params.direction,
    title: safeTitle,
    body: safeBody,
    entryPrice: clampStr(params.entryPrice, PRICE_MAX, ''),
    stopLoss: clampStr(params.stopLoss, PRICE_MAX, ''),
    takeProfit: clampStr(params.takeProfit, PRICE_MAX, ''),
    chartBars: safeBars,
    mentorApproved: false,
    mentorFeedback: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', safeGroupId), {
    analysesCount: increment(1),
    lastAnalysisId: analysisId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/analyses/${analysisId}`);
  }
}

export async function reviewGroupAnalysis(params: {
  groupId: string;
  analysisId: string;
  mentorApproved: boolean;
  mentorFeedback: string;
}): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const safeId = sanitizeFirestoreId(params.analysisId);
  try {
    await updateDoc(doc(db, 'groups', safeGroupId, 'analyses', safeId), {
      mentorApproved: params.mentorApproved,
      mentorFeedback: clampStr(params.mentorFeedback, FEEDBACK_MAX, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${safeGroupId}/analyses/${safeId}`);
  }
}

export async function deleteGroupAnalysis(groupId: string, analysisId: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeId = sanitizeFirestoreId(analysisId);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', safeGroupId, 'analyses', safeId));
  batch.update(doc(db, 'groups', safeGroupId), {
    analysesCount: increment(-1),
    lastAnalysisId: safeId,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/analyses/${safeId}`);
  }
}

export function subscribeGroupDrills(
  groupId: string,
  onData: (drills: GroupSkillDrillItem[]) => void
): () => void {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const q = query(
    collection(db, 'groups', safeGroupId, 'drills'),
    where('groupId', '==', safeGroupId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GroupSkillDrillItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawOptions = Array.isArray(data.options)
          ? data.options.map((o) => String(o).slice(0, OPTION_MAX)).filter(Boolean)
          : [];
        return {
          id: String(data.id ?? d.id),
          groupId: String(data.groupId ?? safeGroupId),
          authorId: String(data.authorId ?? ''),
          symbol: String(data.symbol ?? 'BTCUSDT'),
          timeframe: (String(data.timeframe ?? '4H') as Timeframe) || '4H',
          chartBars: Array.isArray(data.chartBars)
            ? data.chartBars.map((n) => Number(n)).filter((n) => Number.isFinite(n))
            : [100, 102, 99, 101],
          question: String(data.question ?? ''),
          options: rawOptions.length >= 2 ? rawOptions.slice(0, 4) : ['Option A', 'Option B'],
          correctIndex: Number(data.correctIndex ?? 0),
          explanation: String(data.explanation ?? ''),
          votesCount: Number(data.votesCount ?? 0),
          lastVoterId: String(data.lastVoterId ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => b.createdAt - a.createdAt);
      onData(list);
    },
    () => {}
  );
}

export async function fetchMyDrillSelections(
  groupId: string,
  uid: string,
  drillIds: string[]
): Promise<Record<string, number>> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeUid = sanitizeFirestoreId(uid);
  const out: Record<string, number> = {};
  await Promise.all(
    drillIds.slice(0, 15).map(async (drillId) => {
      try {
        const safeDrill = sanitizeFirestoreId(drillId);
        const snap = await getDoc(
          doc(db, 'groups', safeGroupId, 'drills', safeDrill, 'votes', safeUid)
        );
        if (snap.exists()) {
          out[safeDrill] = Number(snap.data().selectedIndex ?? 0);
        }
      } catch {
        // ignore single vote read failure
      }
    })
  );
  return out;
}

export async function createGroupSkillDrill(params: {
  user: User;
  groupId: string;
  symbol: string;
  timeframe: Timeframe;
  chartBars: number[];
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}): Promise<void> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const drillId = sanitizeFirestoreId(`drill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanOptions = params.options
    .map((o) => clampStr(o, OPTION_MAX, ''))
    .filter(Boolean)
    .slice(0, 4);
  if (cleanOptions.length < 2) return;
  const safeCorrect = Math.max(0, Math.min(cleanOptions.length - 1, params.correctIndex));
  const safeBars =
    params.chartBars.length >= 4 ? params.chartBars.slice(0, BARS_MAX) : [100, 102, 99, 101];

  try {
    await setDoc(doc(db, 'groups', safeGroupId, 'drills', drillId), {
      id: drillId,
      groupId: safeGroupId,
      authorId: uid,
      symbol: clampStr(params.symbol, SYMBOL_MAX, 'BTCUSDT'),
      timeframe: clampStr(params.timeframe, TF_MAX, '4H'),
      chartBars: safeBars,
      question: clampStr(params.question, QUESTION_MAX, 'Chart analysis setup?'),
      options: cleanOptions,
      correctIndex: safeCorrect,
      explanation: clampStr(params.explanation, EXPLANATION_MAX, ''),
      votesCount: 0,
      lastVoterId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${safeGroupId}/drills/${drillId}`);
  }
}

export async function voteOnGroupSkillDrill(params: {
  uid: string;
  groupId: string;
  drillId: string;
  selectedIndex: number;
}): Promise<void> {
  const safeUid = sanitizeFirestoreId(params.uid);
  const safeGroupId = sanitizeFirestoreId(params.groupId);
  const safeDrillId = sanitizeFirestoreId(params.drillId);
  const idx = Math.max(0, Math.min(3, Math.floor(params.selectedIndex)));

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', safeGroupId, 'drills', safeDrillId, 'votes', safeUid), {
    userId: safeUid,
    drillId: safeDrillId,
    selectedIndex: idx,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', safeGroupId, 'drills', safeDrillId), {
    votesCount: increment(1),
    lastVoterId: safeUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `groups/${safeGroupId}/drills/${safeDrillId}/votes/${safeUid}`
    );
  }
}

export async function deleteGroupSkillDrill(groupId: string, drillId: string): Promise<void> {
  const safeGroupId = sanitizeFirestoreId(groupId);
  const safeDrillId = sanitizeFirestoreId(drillId);
  try {
    await deleteDoc(doc(db, 'groups', safeGroupId, 'drills', safeDrillId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${safeGroupId}/drills/${safeDrillId}`);
  }
}
