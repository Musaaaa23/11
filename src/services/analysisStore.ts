import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../firebase';
import type {
  AccountProfile,
  AnalysisCommentItem,
  AnalysisDirection,
  AnalysisVisibility,
  Candle,
  FollowRecord,
  Timeframe,
  TradingAnalysisItem,
} from '../types/market';
import { normalizeUsernameInput, sanitizeHttpsPhotoUrl } from './accountService';
import { sanitizeFirestoreId } from './indicatorStore';

const AUTHOR_MAX = 60;
const PHOTO_MAX = 500;
const SYMBOL_MAX = 24;
const TF_MAX = 8;
const TITLE_MAX = 140;
const BODY_MAX = 2000;
const COMMENT_MAX = 500;
const BARS_MAX = 240;

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.slice(0, max);
}

function toMillis(ts: Timestamp | number | undefined): number {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  return typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
}

export function extractCompactChartBars(candles: Candle[]): number[] {
  const slice = candles.slice(-45);
  const out: number[] = [];
  for (const c of slice) {
    if (
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close)
    ) {
      out.push(
        Number(c.open.toFixed(6)),
        Number(c.high.toFixed(6)),
        Number(c.low.toFixed(6)),
        Number(c.close.toFixed(6))
      );
    }
    if (out.length >= BARS_MAX) break;
  }
  if (out.length < 4) {
    return [100, 102, 99, 101];
  }
  return out.slice(0, BARS_MAX);
}

export function subscribePublicAnalyses(
  onData: (items: TradingAnalysisItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'community_analyses';
  const q = query(
    collection(db, 'community_analyses'),
    where('visibility', '==', 'public'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TradingAnalysisItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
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
          visibility: 'public',
          isEditorsPick: Boolean(data.isEditorsPick ?? false),
          chartBars: Array.isArray(data.chartBars)
            ? data.chartBars.map((n) => Number(n)).filter((n) => Number.isFinite(n))
            : [100, 102, 99, 101],
          boostsCount: Number(data.boostsCount ?? 0),
          commentsCount: Number(data.commentsCount ?? 0),
          lastCommentId: String(data.lastCommentId ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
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

export function subscribePrivateAnalyses(
  uid: string,
  profile: AccountProfile | null,
  onData: (items: TradingAnalysisItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid);
  const path = `users/${safeUid}/privateAnalyses`;
  const q = query(
    collection(db, 'users', safeUid, 'privateAnalyses'),
    where('ownerId', '==', safeUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TradingAnalysisItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          authorId: safeUid,
          authorName: profile?.displayName || 'Trader',
          authorUsername: profile?.username || '',
          authorPhotoURL: profile?.photoURL || '',
          authorAvatarPreset: profile?.avatarPreset || '',
          symbol: String(data.symbol ?? 'BTCUSDT'),
          timeframe: (String(data.timeframe ?? '1H') as Timeframe) || '1H',
          direction: (data.direction as AnalysisDirection) ?? 'long',
          title: String(data.title ?? ''),
          body: String(data.body ?? ''),
          visibility: 'private',
          chartBars: Array.isArray(data.chartBars)
            ? data.chartBars.map((n) => Number(n)).filter((n) => Number.isFinite(n))
            : [100, 102, 99, 101],
          boostsCount: 0,
          commentsCount: 0,
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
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

export async function fetchUserBoostedAnalysisIds(uid: string): Promise<string[]> {
  const safeUid = sanitizeFirestoreId(uid);
  const path = `users/${safeUid}/boostedAnalyses`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'boostedAnalyses'),
      where('userId', '==', safeUid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    if (isFirestoreOfflineError(error)) return [];
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUserFollowing(
  uid: string,
  onData: (items: FollowRecord[]) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid);
  const q = query(
    collection(db, 'users', safeUid, 'following'),
    where('followerId', '==', safeUid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            followerId: String(data.followerId ?? safeUid),
            targetId: String(data.targetId ?? d.id),
            targetName: String(data.targetName ?? 'Trader'),
            targetUsername: String(data.targetUsername ?? ''),
            createdAt: toMillis(data.createdAt as Timestamp | undefined),
          };
        })
      );
    },
    () => {}
  );
}

export function subscribeUserFollowers(
  uid: string,
  onData: (items: FollowRecord[]) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid);
  const q = query(
    collection(db, 'users', safeUid, 'followers'),
    where('targetId', '==', safeUid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            followerId: String(data.followerId ?? d.id),
            targetId: String(data.targetId ?? safeUid),
            targetName: String(data.targetName ?? 'Trader'),
            targetUsername: String(data.targetUsername ?? ''),
            createdAt: toMillis(data.createdAt as Timestamp | undefined),
          };
        })
      );
    },
    () => {}
  );
}

export async function publishTradingAnalysis(params: {
  user: User;
  profile: AccountProfile | null;
  id?: string;
  symbol: string;
  timeframe: Timeframe;
  direction: AnalysisDirection;
  title: string;
  body: string;
  visibility: AnalysisVisibility;
  previousVisibility?: AnalysisVisibility;
  chartBars: number[];
}): Promise<TradingAnalysisItem> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const analysisId = sanitizeFirestoreId(params.id || `idea_${Date.now()}`);
  const safeName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const rawUsername = params.profile?.username
    ? normalizeUsernameInput(params.profile.username)
    : '';
  const safeUsername = rawUsername.length >= 3 && rawUsername.length <= 32 ? rawUsername : '';
  const safePhoto = sanitizeHttpsPhotoUrl(
    clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
  );
  const safePreset = clampStr(params.profile?.avatarPreset, 32, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSymbol = clampStr(params.symbol, SYMBOL_MAX, 'BTCUSDT');
  const safeTf = clampStr(params.timeframe, TF_MAX, '1H') as Timeframe;
  const safeTitle = clampStr(params.title, TITLE_MAX, safeSymbol);
  const safeBody = clampStr(params.body, BODY_MAX, '');
  const safeBars =
    params.chartBars.length >= 4 ? params.chartBars.slice(0, BARS_MAX) : [100, 102, 99, 101];

  const pubRef = doc(db, 'community_analyses', analysisId);
  const privRef = doc(db, 'users', uid, 'privateAnalyses', analysisId);

  try {
    if (params.visibility === 'public') {
      if (params.previousVisibility === 'private') {
        const privSnap = await getDoc(privRef);
        if (privSnap.exists() && privSnap.data().ownerId === uid) {
          await deleteDoc(privRef);
        }
      }
      const existingPub = await getDoc(pubRef);
      if (existingPub.exists() && existingPub.data().authorId === uid) {
        const batch = writeBatch(db);
        batch.update(pubRef, {
          authorName: safeName,
          authorUsername: safeUsername,
          authorPhotoURL: safePhoto,
          authorAvatarPreset: safePreset,
          symbol: safeSymbol,
          timeframe: safeTf,
          direction: params.direction,
          title: safeTitle,
          body: safeBody,
          chartBars: safeBars,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await setDoc(pubRef, {
          id: analysisId,
          authorId: uid,
          authorName: safeName,
          authorUsername: safeUsername,
          authorPhotoURL: safePhoto,
          authorAvatarPreset: safePreset,
          symbol: safeSymbol,
          timeframe: safeTf,
          direction: params.direction,
          title: safeTitle,
          body: safeBody,
          visibility: 'public',
          isEditorsPick: false,
          chartBars: safeBars,
          boostsCount: 0,
          commentsCount: 0,
          lastCommentId: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      if (params.previousVisibility === 'public') {
        const pubSnap = await getDoc(pubRef);
        if (pubSnap.exists() && pubSnap.data().authorId === uid) {
          await deleteDoc(pubRef);
        }
      }
      const existingPriv = await getDoc(privRef);
      if (existingPriv.exists() && existingPriv.data().ownerId === uid) {
        const batch = writeBatch(db);
        batch.update(privRef, {
          symbol: safeSymbol,
          timeframe: safeTf,
          direction: params.direction,
          title: safeTitle,
          body: safeBody,
          chartBars: safeBars,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await setDoc(privRef, {
          id: analysisId,
          ownerId: uid,
          symbol: safeSymbol,
          timeframe: safeTf,
          direction: params.direction,
          title: safeTitle,
          body: safeBody,
          visibility: 'private',
          chartBars: safeBars,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      params.visibility === 'public'
        ? `community_analyses/${analysisId}`
        : `users/${uid}/privateAnalyses/${analysisId}`
    );
  }

  return {
    id: analysisId,
    authorId: uid,
    authorName: safeName,
    authorUsername: safeUsername,
    authorPhotoURL: safePhoto,
    authorAvatarPreset: safePreset,
    symbol: safeSymbol,
    timeframe: safeTf,
    direction: params.direction,
    title: safeTitle,
    body: safeBody,
    visibility: params.visibility,
    isEditorsPick: false,
    chartBars: safeBars,
    boostsCount: 0,
    commentsCount: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function deleteTradingAnalysis(
  uid: string,
  item: TradingAnalysisItem
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid);
  const analysisId = sanitizeFirestoreId(item.id);
  if (item.visibility === 'private') {
    const ref = doc(db, 'users', safeUid, 'privateAnalyses', analysisId);
    try {
      await deleteDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/privateAnalyses/${analysisId}`);
    }
  } else {
    const ref = doc(db, 'community_analyses', analysisId);
    try {
      await deleteDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `community_analyses/${analysisId}`);
    }
  }
}

export async function toggleAnalysisBoost(
  uid: string,
  analysisId: string,
  currentlyBoosted: boolean
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid);
  const safeId = sanitizeFirestoreId(analysisId);
  const path = `community_analyses/${safeId}/boosts/${safeUid}`;
  const batch = writeBatch(db);
  const boostRef = doc(db, 'community_analyses', safeId, 'boosts', safeUid);
  const userBoostRef = doc(db, 'users', safeUid, 'boostedAnalyses', safeId);
  const pubRef = doc(db, 'community_analyses', safeId);

  try {
    if (currentlyBoosted) {
      batch.delete(boostRef);
      batch.delete(userBoostRef);
      batch.update(pubRef, {
        boostsCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(boostRef, {
        userId: safeUid,
        analysisId: safeId,
        createdAt: serverTimestamp(),
      });
      batch.set(userBoostRef, {
        userId: safeUid,
        analysisId: safeId,
        createdAt: serverTimestamp(),
      });
      batch.update(pubRef, {
        boostsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAnalysisComments(
  analysisId: string,
  onData: (comments: AnalysisCommentItem[]) => void
): () => void {
  const safeId = sanitizeFirestoreId(analysisId);
  const path = `community_analyses/${safeId}/comments`;
  const q = query(
    collection(db, 'community_analyses', safeId, 'comments'),
    where('analysisId', '==', safeId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AnalysisCommentItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          analysisId: String(data.analysisId ?? safeId),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Trader'),
          authorUsername: String(data.authorUsername ?? ''),
          authorPhotoURL: sanitizeHttpsPhotoUrl(String(data.authorPhotoURL ?? '')),
          authorAvatarPreset: String(data.authorAvatarPreset ?? ''),
          text: String(data.text ?? ''),
          createdAt: toMillis(data.createdAt as Timestamp | undefined),
        };
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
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

export async function addAnalysisComment(params: {
  user: User;
  profile: AccountProfile | null;
  analysisId: string;
  text: string;
}): Promise<void> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeAnalysisId = sanitizeFirestoreId(params.analysisId);
  const commentId = sanitizeFirestoreId(`cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const safeText = clampStr(params.text, COMMENT_MAX, '');
  if (!safeText) return;

  const safeName = clampStr(
    params.profile?.displayName || params.user.displayName || params.user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const rawUsername = params.profile?.username
    ? normalizeUsernameInput(params.profile.username)
    : '';
  const safeUsername = rawUsername.length >= 3 && rawUsername.length <= 32 ? rawUsername : '';
  const safePhoto = sanitizeHttpsPhotoUrl(
    clampStr(params.profile?.photoURL || params.user.photoURL || '', PHOTO_MAX)
  );
  const safePreset = clampStr(params.profile?.avatarPreset, 32, '').replace(/[^a-zA-Z0-9_-]/g, '');

  const batch = writeBatch(db);
  const commentRef = doc(db, 'community_analyses', safeAnalysisId, 'comments', commentId);
  const pubRef = doc(db, 'community_analyses', safeAnalysisId);

  batch.set(commentRef, {
    id: commentId,
    analysisId: safeAnalysisId,
    authorId: uid,
    authorName: safeName,
    authorUsername: safeUsername,
    authorPhotoURL: safePhoto,
    authorAvatarPreset: safePreset,
    text: safeText,
    createdAt: serverTimestamp(),
  });
  batch.update(pubRef, {
    commentsCount: increment(1),
    lastCommentId: commentId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `community_analyses/${safeAnalysisId}/comments/${commentId}`);
  }
}

export async function toggleFollowTrader(params: {
  user: User;
  targetId: string;
  targetName: string;
  targetUsername: string;
  currentlyFollowing: boolean;
}): Promise<void> {
  const followerId = sanitizeFirestoreId(params.user.uid);
  const targetId = sanitizeFirestoreId(params.targetId);
  if (followerId === targetId) return;

  const safeName = clampStr(params.targetName, AUTHOR_MAX, 'Trader');
  const safeUsername = params.targetUsername
    ? normalizeUsernameInput(params.targetUsername)
    : '';

  const batch = writeBatch(db);
  const followingRef = doc(db, 'users', followerId, 'following', targetId);
  const followerRef = doc(db, 'users', targetId, 'followers', followerId);

  if (params.currentlyFollowing) {
    batch.delete(followingRef);
    batch.delete(followerRef);
  } else {
    const payload = {
      followerId,
      targetId,
      targetName: safeName,
      targetUsername: safeUsername,
      createdAt: serverTimestamp(),
    };
    batch.set(followingRef, payload);
    batch.set(followerRef, payload);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${followerId}/following/${targetId}`);
  }
}
