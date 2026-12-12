import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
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
  IndicatorScriptCategory,
  IndicatorVisibility,
  PineScriptItem,
} from '../types/market';
import {
  isValidUsername,
  loadLocalAvatar,
  normalizeUsernameInput,
  sanitizeHttpsPhotoUrl,
} from './accountService';
import { compilePineToProtectedOps } from '../utils/pineEngine';

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const NAME_MAX = 80;
const DESC_MAX = 400;
const CODE_MAX = 20000;
const AUTHOR_MAX = 60;
const PHOTO_MAX = 500;
const OPS_MAX = 250;
const OP_LEN_MAX = 500;

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 && VALID_ID_RE.test(cleaned) ? cleaned : `pine_${Date.now()}`;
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

export async function syncUserProfile(user: User): Promise<AccountProfile> {
  const uid = sanitizeFirestoreId(user.uid);
  const path = `users/${uid}`;
  const fallbackName = clampStr(
    user.displayName || user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const fallbackPhoto = user.photoURL ? sanitizeHttpsPhotoUrl(clampStr(user.photoURL, PHOTO_MAX)) : '';
  const defaultJoined =
    user.metadata?.creationTime
      ? new Date(user.metadata.creationTime).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  const localFallbackProfile: AccountProfile = {
    uid,
    provider: 'google',
    displayName: fallbackName,
    username: '',
    telegramUsername: '',
    avatarPreset: '',
    photoURL: fallbackPhoto,
    bio: '',
    joinedAt: defaultJoined,
    localAvatarDataUrl: loadLocalAvatar(uid),
  };

  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      try {
        await enableNetwork(db);
        await new Promise((resolve) => setTimeout(resolve, 900));
        snap = await getDoc(userRef);
      } catch (retryErr) {
        if (isFirestoreOfflineError(retryErr)) {
          return localFallbackProfile;
        }
        handleFirestoreError(retryErr, OperationType.GET, path);
      }
    } else {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid,
      provider: 'google',
      displayName: String(data.displayName || fallbackName),
      username: String(data.username || ''),
      telegramUsername: String(data.telegramUsername || ''),
      avatarPreset: String(data.avatarPreset || ''),
      photoURL: sanitizeHttpsPhotoUrl(String(data.photoURL || '')),
      bio: String(data.bio || ''),
      joinedAt: String(data.joinedAt || defaultJoined),
      localAvatarDataUrl: loadLocalAvatar(uid),
    };
  }

  const payload: Record<string, unknown> = {
    uid,
    displayName: fallbackName,
    joinedAt: defaultJoined,
    updatedAt: serverTimestamp(),
  };
  if (fallbackPhoto) payload.photoURL = fallbackPhoto;

  try {
    await setDoc(userRef, payload);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return localFallbackProfile;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return localFallbackProfile;
}

export async function checkUsernameAvailability(
  rawUsername: string,
  currentUid?: string
): Promise<'available' | 'owned' | 'taken' | 'invalid'> {
  const normalized = normalizeUsernameInput(rawUsername);
  if (!isValidUsername(normalized)) return 'invalid';
  const path = `usernames/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', normalized));
    if (!snap.exists()) return 'available';
    const ownerId = String(snap.data().ownerId || '');
    return currentUid && ownerId === sanitizeFirestoreId(currentUid) ? 'owned' : 'taken';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateFirebaseUserProfile(params: {
  user: User;
  displayName: string;
  username: string;
  previousUsername?: string;
  photoURL?: string;
  avatarPreset?: string;
  telegramUsername?: string;
  bio?: string;
  joinedAt?: string;
}): Promise<AccountProfile> {
  const uid = sanitizeFirestoreId(params.user.uid);
  const safeDisplay = clampStr(params.displayName, AUTHOR_MAX, 'Trader');
  const nextUsername = params.username.trim()
    ? normalizeUsernameInput(params.username)
    : '';
  const prevUsername = params.previousUsername
    ? normalizeUsernameInput(params.previousUsername)
    : '';

  if (nextUsername && !isValidUsername(nextUsername)) {
    throw new Error('INVALID_USERNAME');
  }

  const safePhoto = params.photoURL ? sanitizeHttpsPhotoUrl(clampStr(params.photoURL, PHOTO_MAX)) : '';
  const safePreset = clampStr(params.avatarPreset, 32, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeTg = clampStr(params.telegramUsername, 32, '').replace(/^@+/, '');
  const safeBio = clampStr(params.bio, 240, '');
  const safeJoined = clampStr(
    params.joinedAt ||
      (params.user.metadata?.creationTime
        ? new Date(params.user.metadata.creationTime).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10)),
    40
  );

  if (nextUsername && nextUsername !== prevUsername) {
    const status = await checkUsernameAvailability(nextUsername, uid);
    if (status === 'taken') {
      throw new Error('USERNAME_TAKEN');
    }
  }

  const userRef = doc(db, 'users', uid);
  const batch = writeBatch(db);

  if (prevUsername && prevUsername !== nextUsername) {
    batch.delete(doc(db, 'usernames', prevUsername));
  }
  if (nextUsername) {
    batch.set(doc(db, 'usernames', nextUsername), {
      username: nextUsername,
      ownerId: uid,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(
    userRef,
    {
      uid,
      displayName: safeDisplay,
      username: nextUsername,
      telegramUsername: safeTg,
      avatarPreset: safePreset,
      photoURL: safePhoto,
      bio: safeBio,
      joinedAt: safeJoined,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    uid,
    provider: 'google',
    displayName: safeDisplay,
    username: nextUsername,
    telegramUsername: safeTg,
    avatarPreset: safePreset,
    photoURL: safePhoto,
    bio: safeBio,
    joinedAt: safeJoined,
    localAvatarDataUrl: loadLocalAvatar(uid),
  };
}

export function subscribePrivateScripts(
  uid: string,
  onData: (scripts: PineScriptItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/privateScripts`;
  const q = query(
    collection(db, 'users', uid, 'privateScripts'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PineScriptItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? 'Untitled'),
          description: String(data.description ?? ''),
          code: String(data.code ?? ''),
          overlay: Boolean(data.overlay ?? true),
          enabled: Boolean(data.enabled ?? false),
          authorId: String(data.ownerId ?? uid),
          visibility: (data.visibility as IndicatorVisibility) ?? 'private',
          scriptCategory: (data.scriptCategory as IndicatorScriptCategory) ?? 'trend',
          publishedId: String(data.publishedId ?? ''),
          category: 'user',
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      if (isFirestoreOfflineError(error)) return;
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // surfaced to error boundary or caller
      }
    }
  );
}

export function subscribePublishedCommunityScripts(
  onData: (scripts: PineScriptItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'community_indicators';
  const q = query(
    collection(db, 'community_indicators'),
    where('visibility', 'in', ['public_open', 'public_protected']),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PineScriptItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? 'Community Indicator'),
          description: String(data.description ?? ''),
          code: String(data.code ?? ''),
          protectedOps: Array.isArray(data.protectedOps)
            ? data.protectedOps.map((op) => String(op))
            : [],
          overlay: Boolean(data.overlay ?? true),
          enabled: false,
          author: String(data.authorName ?? 'Community'),
          authorId: String(data.authorId ?? ''),
          visibility: (data.visibility as IndicatorVisibility) ?? 'public_open',
          scriptCategory: (data.scriptCategory as IndicatorScriptCategory) ?? 'trend',
          category: 'community_published',
          likes: Number(data.likesCount ?? 0),
          updatedAt: toMillis(data.updatedAt as Timestamp | undefined),
        };
      });
      items.sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0) || b.updatedAt - a.updatedAt);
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

export async function fetchUserLikedIndicatorIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/liked`;
  try {
    const q = query(
      collection(db, 'users', uid, 'liked'),
      where('userId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    if (isFirestoreOfflineError(error)) return [];
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAndPublishScript(params: {
  user: User;
  script: PineScriptItem;
  visibility: IndicatorVisibility;
  description: string;
  scriptCategory: IndicatorScriptCategory;
  authorName: string;
}): Promise<PineScriptItem> {
  const { user, script, visibility, description, scriptCategory, authorName } = params;
  const uid = sanitizeFirestoreId(user.uid);
  const scriptId = sanitizeFirestoreId(script.id);
  const safeName = clampStr(script.name, NAME_MAX, 'Untitled Script');
  const safeDesc = clampStr(description, DESC_MAX, '');
  const safeCode = clampStr(script.code, CODE_MAX, 'plot(close)');
  const safeAuthor = clampStr(
    authorName || user.displayName || user.email?.split('@')[0],
    AUTHOR_MAX,
    'Trader'
  );
  const publishedId = visibility === 'private' ? '' : scriptId;

  const privateRef = doc(db, 'users', uid, 'privateScripts', scriptId);
  const privatePath = `users/${uid}/privateScripts/${scriptId}`;

  try {
    const existingPrivate = await getDoc(privateRef);
    const privatePayload = {
      id: scriptId,
      ownerId: uid,
      name: safeName,
      description: safeDesc,
      code: safeCode,
      overlay: Boolean(script.overlay),
      enabled: Boolean(script.enabled),
      visibility,
      scriptCategory,
      publishedId,
      updatedAt: serverTimestamp(),
      ...(existingPrivate.exists() ? {} : { createdAt: serverTimestamp() }),
    };

    if (existingPrivate.exists()) {
      await updateDoc(privateRef, {
        name: safeName,
        description: safeDesc,
        code: safeCode,
        overlay: Boolean(script.overlay),
        enabled: Boolean(script.enabled),
        visibility,
        scriptCategory,
        publishedId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(privateRef, privatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  const commRef = doc(db, 'community_indicators', scriptId);
  const commPath = `community_indicators/${scriptId}`;

  try {
    if (visibility === 'private') {
      const existingComm = await getDoc(commRef);
      if (existingComm.exists() && existingComm.data().authorId === uid) {
        await deleteDoc(commRef);
      }
    } else {
      const protectedOps =
        visibility === 'public_protected'
          ? compilePineToProtectedOps(safeCode)
              .slice(0, OPS_MAX)
              .map((op) => op.slice(0, OP_LEN_MAX))
          : [];
      const publicCode = visibility === 'public_open' ? safeCode : '';

      const existingComm = await getDoc(commRef);
      if (existingComm.exists() && existingComm.data().authorId === uid) {
        await updateDoc(commRef, {
          authorName: safeAuthor,
          name: safeName,
          description: safeDesc,
          visibility,
          scriptCategory,
          overlay: Boolean(script.overlay),
          code: publicCode,
          protectedOps,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(commRef, {
          id: scriptId,
          authorId: uid,
          authorName: safeAuthor,
          name: safeName,
          description: safeDesc,
          visibility,
          scriptCategory,
          overlay: Boolean(script.overlay),
          code: publicCode,
          protectedOps,
          likesCount: 0,
          usesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, commPath);
  }

  return {
    ...script,
    id: scriptId,
    name: safeName,
    description: safeDesc,
    code: safeCode,
    visibility,
    scriptCategory,
    publishedId,
    author: safeAuthor,
    authorId: uid,
    category: 'user',
    updatedAt: Date.now(),
  };
}

export async function deleteScriptAndUnpublish(uid: string, script: PineScriptItem): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid);
  const scriptId = sanitizeFirestoreId(script.id);
  const privateRef = doc(db, 'users', safeUid, 'privateScripts', scriptId);
  try {
    await deleteDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/privateScripts/${scriptId}`);
  }

  const pubId = sanitizeFirestoreId(script.publishedId || scriptId);
  const commRef = doc(db, 'community_indicators', pubId);
  try {
    const snap = await getDoc(commRef);
    if (snap.exists() && snap.data().authorId === safeUid) {
      await deleteDoc(commRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `community_indicators/${pubId}`);
  }
}

export async function toggleCommunityIndicatorLike(
  uid: string,
  scriptId: string,
  currentlyLiked: boolean
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid);
  const safeScriptId = sanitizeFirestoreId(scriptId);
  const path = `community_indicators/${safeScriptId}/likes/${safeUid}`;
  const batch = writeBatch(db);
  const likeRef = doc(db, 'community_indicators', safeScriptId, 'likes', safeUid);
  const userLikedRef = doc(db, 'users', safeUid, 'liked', safeScriptId);
  const indRef = doc(db, 'community_indicators', safeScriptId);

  try {
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.delete(userLikedRef);
      batch.update(indRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId: safeUid,
        scriptId: safeScriptId,
        createdAt: serverTimestamp(),
      });
      batch.set(userLikedRef, {
        userId: safeUid,
        scriptId: safeScriptId,
        createdAt: serverTimestamp(),
      });
      batch.update(indRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
