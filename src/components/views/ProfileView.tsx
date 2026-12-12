import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Ban,
  Calendar,
  Camera,
  Check,
  Edit3,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import {
  AVATAR_PRESETS,
  compressImageToAvatarDataUrl,
  isValidUsername,
  normalizeUsernameInput,
  sanitizeHttpsPhotoUrl,
  saveLocalAvatar,
} from '../../services/accountService';
import { checkUsernameAvailability } from '../../services/indicatorStore';
import type {
  AccountProfile,
  BannedUserItem,
  FollowRecord,
  Language,
  Timeframe,
  TradingAnalysisItem,
} from '../../types/market';
import { AnalysisCard } from '../community/AnalysisCard';
import { AccountAvatar } from '../modals/AccountProfileCard';

interface ProfileViewProps {
  profile: AccountProfile;
  myPublicAnalyses: TradingAnalysisItem[];
  myPrivateAnalyses: TradingAnalysisItem[];
  followersList: FollowRecord[];
  followingList: FollowRecord[];
  boostedIds: string[];
  onBack: () => void;
  onOpenPublishModal: () => void;
  onSaveProfile: (patch: {
    displayName: string;
    username: string;
    photoURL: string;
    avatarPreset: string;
    localAvatarDataUrl: string;
    bio: string;
  }) => Promise<void>;
  onToggleBoost: (item: TradingAnalysisItem) => void;
  onOpenComments: (item: TradingAnalysisItem) => void;
  onToggleVisibility: (item: TradingAnalysisItem) => void;
  onDeleteAnalysis: (item: TradingAnalysisItem) => void;
  onOpenChart: (symbol: string, timeframe?: Timeframe) => void;
  banRecord?: BannedUserItem | null;
  lang: Language;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  myPublicAnalyses,
  myPrivateAnalyses,
  followersList,
  followingList,
  boostedIds,
  onBack,
  onOpenPublishModal,
  onSaveProfile,
  onToggleBoost,
  onOpenComments,
  onToggleVisibility,
  onDeleteAnalysis,
  onOpenChart,
  banRecord,
  lang,
}) => {
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('all');
  const [editing, setEditing] = useState(false);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [photoURL, setPhotoURL] = useState(profile.photoURL || '');
  const [avatarPreset, setAvatarPreset] = useState(profile.avatarPreset || '');
  const [localAvatarDataUrl, setLocalAvatarDataUrl] = useState(profile.localAvatarDataUrl || '');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'owned' | 'taken' | 'invalid'
  >('idle');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName || '');
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setPhotoURL(profile.photoURL || '');
    setAvatarPreset(profile.avatarPreset || '');
    setLocalAvatarDataUrl(profile.localAvatarDataUrl || '');
    setFormError(null);
  }, [profile]);

  useEffect(() => {
    if (!editing) return;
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
  }, [editing, profile.provider, profile.uid, profile.username, username]);

  const allPosts = useMemo(() => {
    const merged = [...myPrivateAnalyses, ...myPublicAnalyses];
    merged.sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'public') return merged.filter((p) => p.visibility === 'public');
    if (filter === 'private') return merged.filter((p) => p.visibility === 'private');
    return merged;
  }, [myPrivateAnalyses, myPublicAnalyses, filter]);

  const joinedLabel = useMemo(() => {
    const raw = profile.joinedAt || new Date().toISOString().slice(0, 10);
    try {
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(raw));
    } catch {
      return raw;
    }
  }, [profile.joinedAt, lang]);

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
        bio: bio.trim(),
      });
      setEditing(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('USERNAME_TAKEN')) setFormError(t(lang, 'accountUsernameTaken'));
      else if (msg.includes('INVALID_USERNAME')) setFormError(t(lang, 'accountUsernameInvalid'));
      else setFormError(t(lang, 'authFailedMsg'));
    } finally {
      setSaving(false);
    }
  };

  const previewProfile: AccountProfile = {
    ...profile,
    displayName: displayName || profile.displayName,
    photoURL,
    avatarPreset,
    localAvatarDataUrl,
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#0B0E14] overflow-hidden">
      {/* Header Bar matching Screenshot 2 */}
      <div className="shrink-0 h-14 px-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between bg-white dark:bg-[#0B0E14]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full flex items-center justify-center text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
        >
          {lang === 'ar' ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
        </button>

        <h1 className="text-base font-extrabold text-slate-900 dark:text-white">
          {t(lang, 'profileTitle')}
        </h1>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          aria-label={t(lang, 'editAccountBtn')}
          className="w-10 h-10 rounded-full flex items-center justify-center text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
        >
          <Edit3 className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-2xl mx-auto space-y-5 pb-8">
          {banRecord && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/35 p-4 flex items-start gap-3 text-rose-500">
              <Ban className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-extrabold">
                  {t(lang, 'bannedAccountBannerTitle')}
                </div>
                <p className="text-xs text-rose-600 dark:text-rose-300 leading-relaxed">
                  {t(lang, 'bannedAccountBannerDesc')}
                </p>
                <div className="text-xs font-semibold text-rose-500">
                  {t(lang, 'bannedReasonPrefix')}: {banRecord.reason}
                </div>
              </div>
            </div>
          )}
          {/* Profile Identity & Stats Hero (Screenshot 2) */}
          <div className="bg-slate-50/70 dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="relative shrink-0">
                <AccountAvatar profile={editing ? previewProfile : profile} size="lg" />
                <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#089981] ring-2 ring-white dark:ring-[#121722]" />
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                      {profile.username ? profile.username : profile.displayName}
                    </h2>
                    {profile.username && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {profile.displayName}
                      </div>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-md border border-dashed border-slate-400 dark:border-slate-600 text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wider">
                    {t(lang, 'planBadgeBasic')}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {followersList.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'followersLabel')}
                    </div>
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {followingList.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'followingLabel')}
                    </div>
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {myPublicAnalyses.length + myPrivateAnalyses.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t(lang, 'analysesCountLabel')}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {profile.bio && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {profile.bio}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {t(lang, 'joinedPrefix')} {joinedLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenPublishModal}
                className="h-9 px-4 rounded-full bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'publishAnalysisBtn')}</span>
              </button>
            </div>
          </div>

          {/* Inline Edit Profile Drawer */}
          {editing && (
            <form
              onSubmit={handleSave}
              className="border border-slate-200 dark:border-[#1E2638] rounded-2xl p-4 space-y-4 bg-slate-50/70 dark:bg-[#121722]"
            >
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t(lang, 'accountPhotoLabel')}
                </label>
                <div className="flex items-center gap-3 flex-wrap">
                  <AccountAvatar profile={previewProfile} size="md" />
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
                    className="h-9 px-3 rounded-xl bg-[#2962FF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setAvatarPreset(preset.id);
                        setLocalAvatarDataUrl('');
                        setPhotoURL('');
                      }}
                      className={`w-8 h-8 rounded-full bg-gradient-to-br ${preset.gradient} text-white text-xs font-bold flex items-center justify-center cursor-pointer ${
                        avatarPreset === preset.id && !localAvatarDataUrl
                          ? 'ring-2 ring-[#2962FF] ring-offset-2 dark:ring-offset-[#121722]'
                          : 'opacity-80'
                      }`}
                    >
                      {preset.symbol}
                    </button>
                  ))}
                </div>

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
                  className="w-full h-9 px-3 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100"
                />
              </div>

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
                  className="w-full h-10 px-3 rounded-xl text-sm bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100"
                />
              </div>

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
                      setUsername(
                        e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase()
                      )
                    }
                    placeholder={t(lang, 'accountUsernamePlaceholder')}
                    className="w-full h-10 pl-9 pr-3 rounded-xl text-sm font-mono bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{t(lang, 'accountUsernameHint')}</span>
                  {usernameStatus === 'checking' && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2962FF]" />}
                  {(usernameStatus === 'available' || usernameStatus === 'owned') && (
                    <span className="text-emerald-500 font-semibold">{t(lang, 'accountUsernameAvailable')}</span>
                  )}
                  {usernameStatus === 'taken' && (
                    <span className="text-rose-500 font-semibold">{t(lang, 'accountUsernameTaken')}</span>
                  )}
                  {usernameStatus === 'invalid' && (
                    <span className="text-amber-500 font-semibold">{t(lang, 'accountUsernameInvalid')}</span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t(lang, 'bioLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t(lang, 'bioPlaceholder')}
                  className="w-full p-2.5 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500">
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                  className="flex-1 h-10 rounded-xl bg-[#2962FF] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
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

          {/* Posts Section Header + Filter Pills */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t(lang, 'postsSectionTitle')}
            </h2>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all' as const, label: t(lang, 'postsAll') },
                  { id: 'public' as const, label: t(lang, 'postsPublic') },
                  { id: 'private' as const, label: t(lang, 'postsPrivate') },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`h-8 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    filter === pill.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-[#151C2B] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {allPosts.length === 0 ? (
            <div className="border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl p-8 text-center space-y-3">
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'noAnalysesYet')}
              </p>
              <button
                type="button"
                onClick={onOpenPublishModal}
                className="h-10 px-5 rounded-xl bg-[#2962FF] text-white text-xs font-bold cursor-pointer"
              >
                {t(lang, 'publishAnalysisBtn')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {allPosts.map((item) => (
                <AnalysisCard
                  key={item.id}
                  item={item}
                  currentUid={profile.uid}
                  isBoosted={boostedIds.includes(item.id)}
                  isFollowingAuthor={false}
                  onToggleBoost={onToggleBoost}
                  onOpenComments={onOpenComments}
                  onOpenChart={(sym, tf) => onOpenChart(sym, tf)}
                  onToggleVisibility={onToggleVisibility}
                  onDelete={onDeleteAnalysis}
                  lang={lang}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
