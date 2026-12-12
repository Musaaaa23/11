import React, { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  Camera,
  Check,
  Edit3,
  Loader2,
  LogIn,
  LogOut,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import {
  AVATAR_PRESETS,
  compressImageToAvatarDataUrl,
  getRenderableAvatarSrc,
  isValidUsername,
  normalizeUsernameInput,
  sanitizeHttpsPhotoUrl,
  saveLocalAvatar,
} from '../../services/accountService';
import { checkUsernameAvailability } from '../../services/indicatorStore';
import type { AccountProfile, Language } from '../../types/market';

interface AccountAvatarProps {
  profile: Partial<AccountProfile> | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export const AccountAvatar: React.FC<AccountAvatarProps> = ({ profile, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = getRenderableAvatarSrc(profile);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeCls =
    size === 'lg'
      ? 'w-16 h-16 text-xl'
      : size === 'sm'
      ? 'w-9 h-9 text-xs'
      : 'w-12 h-12 text-base';

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={profile?.displayName || 'Account'}
        onError={() => setImgFailed(true)}
        className={`${sizeCls} rounded-full object-cover border border-slate-200 dark:border-[#263047] shrink-0`}
      />
    );
  }

  const preset = AVATAR_PRESETS.find((p) => p.id === profile?.avatarPreset);
  if (preset) {
    return (
      <div
        className={`${sizeCls} rounded-full bg-gradient-to-br ${preset.gradient} text-white font-bold flex items-center justify-center shrink-0 shadow-inner`}
      >
        <span>{preset.symbol}</span>
      </div>
    );
  }

  const label = (profile?.displayName || profile?.username || 'M').trim();
  const initial = label.charAt(0).toUpperCase();

  return (
    <div
      className={`${sizeCls} rounded-full bg-gradient-to-br from-[#2962FF] to-indigo-600 text-white font-bold flex items-center justify-center shrink-0`}
    >
      {label ? <span>{initial}</span> : <UserIcon className="w-5 h-5" />}
    </div>
  );
};

interface AccountProfileCardProps {
  profile: AccountProfile | null;
  onOpenAuthModal: () => void;
  onSaveProfile: (patch: {
    displayName: string;
    username: string;
    photoURL: string;
    avatarPreset: string;
    localAvatarDataUrl: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  lang: Language;
}

export const AccountProfileCard: React.FC<AccountProfileCardProps> = ({
  profile,
  onOpenAuthModal,
  onSaveProfile,
  onSignOut,
  lang,
}) => {
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [avatarPreset, setAvatarPreset] = useState('');
  const [localAvatarDataUrl, setLocalAvatarDataUrl] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'owned' | 'taken' | 'invalid'
  >('idle');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!profile) {
      setEditing(false);
      return;
    }
    setDisplayName(profile.displayName || '');
    setUsername(profile.username || '');
    setPhotoURL(profile.photoURL || '');
    setAvatarPreset(profile.avatarPreset || '');
    setLocalAvatarDataUrl(profile.localAvatarDataUrl || '');
    setUsernameStatus('idle');
    setFormError(null);
  }, [profile]);

  useEffect(() => {
    if (!editing || !profile) return;
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      return;
    }
    const normalized = normalizeUsernameInput(trimmed);
    if (!isValidUsername(normalized)) {
      setUsernameStatus('invalid');
      return;
    }
    if (normalized === profile.username) {
      setUsernameStatus('owned');
      return;
    }
    if (profile.provider !== 'google') {
      setUsernameStatus('available');
      return;
    }
    setUsernameStatus('checking');
    const timer = window.setTimeout(() => {
      checkUsernameAvailability(normalized, profile.uid)
        .then((res) => setUsernameStatus(res))
        .catch(() => setUsernameStatus('idle'));
    }, 320);
    return () => window.clearTimeout(timer);
  }, [editing, profile, username]);

  if (!profile) {
    return (
      <div className="border border-slate-200 dark:border-[#1E2638] rounded-2xl bg-gradient-to-br from-slate-50 to-white dark:from-[#121722] dark:to-[#0E131D] p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#2962FF]/10 text-[#2962FF] flex items-center justify-center shrink-0">
            <UserIcon className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {t(lang, 'signInCreateAccountBtn')}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {t(lang, 'signInCreateAccountSubtitle')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="w-full h-11 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>{t(lang, 'signInCreateAccountBtn')}</span>
        </button>
      </div>
    );
  }

  const previewProfile: Partial<AccountProfile> = {
    ...profile,
    displayName: displayName || profile.displayName,
    photoURL,
    avatarPreset,
    localAvatarDataUrl,
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImageToAvatarDataUrl(file);
      setLocalAvatarDataUrl(dataUrl);
      setAvatarPreset('');
    } catch {
      setFormError(t(lang, 'authFailedMsg'));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedUser = username.trim();
    const normalizedUser = trimmedUser ? normalizeUsernameInput(trimmedUser) : '';
    if (trimmedUser && !isValidUsername(normalizedUser)) {
      setFormError(t(lang, 'accountUsernameInvalid'));
      return;
    }
    if (usernameStatus === 'taken') {
      setFormError(t(lang, 'accountUsernameTaken'));
      return;
    }
    const trimmedUrl = photoURL.trim();
    const safeUrl = trimmedUrl ? sanitizeHttpsPhotoUrl(trimmedUrl) : '';
    if (trimmedUrl && !safeUrl) {
      setFormError(t(lang, 'photoUrlInvalid'));
      return;
    }

    setSaving(true);
    try {
      saveLocalAvatar(profile.uid, localAvatarDataUrl);
      await onSaveProfile({
        displayName: displayName.trim() || profile.displayName,
        username: normalizedUser,
        photoURL: safeUrl,
        avatarPreset,
        localAvatarDataUrl,
      });
      setEditing(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('USERNAME_TAKEN')) {
        setFormError(t(lang, 'accountUsernameTaken'));
      } else if (msg.includes('INVALID_USERNAME')) {
        setFormError(t(lang, 'accountUsernameInvalid'));
      } else {
        setFormError(t(lang, 'authFailedMsg'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-slate-200 dark:border-[#1E2638] rounded-2xl bg-slate-50/70 dark:bg-[#121722] overflow-hidden">
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AccountAvatar profile={editing ? previewProfile : profile} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {profile.displayName}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-[#1E2638] text-slate-600 dark:text-slate-300">
                {t(lang, 'signedInViaGoogle')}
              </span>
            </div>
            {profile.username ? (
              <div
                dir="ltr"
                className="text-xs font-medium text-[#2962FF] truncate mt-0.5 text-start"
              >
                @{profile.username}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="text-xs text-amber-600 dark:text-amber-400 hover:underline mt-0.5 cursor-pointer"
              >
                {t(lang, 'addUsernamePrompt')}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{t(lang, 'editAccountBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void onSignOut();
            }}
            aria-label={t(lang, 'signOutLabel')}
            title={t(lang, 'signOutLabel')}
            className="h-9 w-9 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-rose-500 flex items-center justify-center cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="border-t border-slate-200 dark:border-[#1E2638] p-4 space-y-4 bg-white/60 dark:bg-[#0E131D]"
        >
          {/* Profile Photo Section */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'accountPhotoLabel')}
            </label>
            <div className="flex items-center gap-3 flex-wrap">
              <AccountAvatar profile={previewProfile} size="lg" />
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t(lang, 'uploadPhotoBtn')}</span>
                </button>
                {(localAvatarDataUrl || photoURL || avatarPreset) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalAvatarDataUrl('');
                      setPhotoURL('');
                      setAvatarPreset('');
                    }}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-rose-500 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'removePhotoBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {t(lang, 'avatarPresetsLabel')}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatarPreset === preset.id && !localAvatarDataUrl;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setAvatarPreset(preset.id);
                        setLocalAvatarDataUrl('');
                        setPhotoURL('');
                      }}
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${preset.gradient} text-white text-sm font-bold flex items-center justify-center transition-transform cursor-pointer ${
                        selected ? 'ring-2 ring-[#2962FF] ring-offset-2 dark:ring-offset-[#0E131D] scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {preset.symbol}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                {t(lang, 'photoUrlLabel')}
              </label>
              <input
                type="url"
                dir="ltr"
                maxLength={500}
                value={photoURL}
                onChange={(e) => {
                  setPhotoURL(e.target.value);
                  if (e.target.value.trim()) {
                    setLocalAvatarDataUrl('');
                    setAvatarPreset('');
                  }
                }}
                placeholder={t(lang, 'photoUrlPlaceholder')}
                className="w-full h-10 px-3 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
              />
            </div>
          </div>

          {/* Display Name */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'accountDisplayNameLabel')}
            </label>
            <input
              type="text"
              maxLength={60}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl text-sm bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
          </div>

          {/* @username */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'accountUsernameLabel')}
            </label>
            <div className="relative flex items-center" dir="ltr">
              <AtSign className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                maxLength={32}
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())
                }
                placeholder={t(lang, 'accountUsernamePlaceholder')}
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm font-mono bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                {t(lang, 'accountUsernameHint')}
              </span>
              {usernameStatus === 'checking' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2962FF] shrink-0" />
              )}
              {(usernameStatus === 'available' || usernameStatus === 'owned') && (
                <span className="text-emerald-500 font-semibold shrink-0">
                  {t(lang, 'accountUsernameAvailable')}
                </span>
              )}
              {usernameStatus === 'taken' && (
                <span className="text-rose-500 font-semibold shrink-0">
                  {t(lang, 'accountUsernameTaken')}
                </span>
              )}
              {usernameStatus === 'invalid' && (
                <span className="text-amber-500 font-semibold shrink-0">
                  {t(lang, 'accountUsernameInvalid')}
                </span>
              )}
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500">
              {formError}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving || usernameStatus === 'taken' || usernameStatus === 'invalid'}
              className="flex-1 h-10 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{t(lang, 'saveProfileBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t(lang, 'cancel')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
