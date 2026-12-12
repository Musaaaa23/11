import type { AccountProfile } from '../types/market';

export const USERNAME_RE = /^[a-z0-9_]{3,32}$/;

export interface AvatarPresetDef {
  id: string;
  gradient: string;
  symbol: string;
}

export const AVATAR_PRESETS: AvatarPresetDef[] = [
  { id: 'bull', gradient: 'from-emerald-500 to-teal-700', symbol: '▲' },
  { id: 'candle', gradient: 'from-blue-500 to-indigo-700', symbol: '┃' },
  { id: 'gold', gradient: 'from-amber-400 to-orange-600', symbol: '◈' },
  { id: 'wave', gradient: 'from-cyan-500 to-sky-700', symbol: '≈' },
  { id: 'crown', gradient: 'from-violet-500 to-purple-700', symbol: '♛' },
  { id: 'pulse', gradient: 'from-rose-500 to-pink-700', symbol: '⚡' },
];

export function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase().slice(0, 32);
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(normalizeUsernameInput(raw));
}

export function sanitizeHttpsPhotoUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return '';
    return u.toString().slice(0, 500);
  } catch {
    return '';
  }
}

export function getRenderableAvatarSrc(profile: Partial<AccountProfile> | null | undefined): string {
  if (!profile) return '';
  const local = profile.localAvatarDataUrl || '';
  if (local.startsWith('data:image/jpeg;base64,') || local.startsWith('data:image/webp;base64,') || local.startsWith('data:image/png;base64,')) {
    return local;
  }
  const remote = profile.photoURL ? sanitizeHttpsPhotoUrl(profile.photoURL) : '';
  return remote;
}

const LOCAL_AVATAR_PREFIX = 'nextick_local_avatar_v1_';

export function loadLocalAvatar(uid: string): string {
  if (!uid) return '';
  try {
    const val = localStorage.getItem(`${LOCAL_AVATAR_PREFIX}${uid}`) || '';
    if (
      val.startsWith('data:image/jpeg;base64,') ||
      val.startsWith('data:image/webp;base64,') ||
      val.startsWith('data:image/png;base64,')
    ) {
      return val;
    }
    return '';
  } catch {
    return '';
  }
}

export function saveLocalAvatar(uid: string, dataUrl: string): void {
  if (!uid) return;
  try {
    if (!dataUrl) {
      localStorage.removeItem(`${LOCAL_AVATAR_PREFIX}${uid}`);
    } else {
      localStorage.setItem(`${LOCAL_AVATAR_PREFIX}${uid}`, dataUrl);
    }
  } catch {
    // ignore storage limits
  }
}

export async function compressImageToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('IMAGE_TOO_LARGE');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      el.src = objectUrl;
    });
    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - minSide) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - minSide) / 2);
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    const out = canvas.toDataURL('image/jpeg', 0.84);
    if (!out.startsWith('data:image/jpeg;base64,')) {
      throw new Error('AVATAR_EXPORT_FAILED');
    }
    return out;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

