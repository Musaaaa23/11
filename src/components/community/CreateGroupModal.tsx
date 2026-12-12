import React, { useEffect, useState } from 'react';
import { Globe, Loader2, Lock, LogIn, X } from 'lucide-react';
import { t } from '../../i18n/translations';
import type {
  GroupCategory,
  GroupEmblem,
  GroupJoinPolicy,
  Language,
  TradingGroupItem,
} from '../../types/market';
import {
  getGroupCategoryLabel,
  GROUP_ACCENTS,
  GROUP_CATEGORIES,
  GROUP_EMBLEMS,
  GroupEmblemBadge,
} from './GroupEmblemBadge';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingGroup?: TradingGroupItem | null;
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    category: GroupCategory;
    emblem: GroupEmblem;
    accentColor: string;
    joinPolicy: GroupJoinPolicy;
    pinnedNote: string;
  }) => Promise<void>;
  lang: Language;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  editingGroup,
  isAuthenticated,
  onRequireSignIn,
  onSubmit,
  lang,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GroupCategory>('smc');
  const [emblem, setEmblem] = useState<GroupEmblem>('compass');
  const [accentColor, setAccentColor] = useState('#2962FF');
  const [joinPolicy, setJoinPolicy] = useState<GroupJoinPolicy>('approval_required');
  const [pinnedNote, setPinnedNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingGroup) {
      setName(editingGroup.name);
      setDescription(editingGroup.description);
      setCategory(editingGroup.category);
      setEmblem(editingGroup.emblem);
      setAccentColor(editingGroup.accentColor);
      setJoinPolicy(editingGroup.joinPolicy);
      setPinnedNote(editingGroup.pinnedNote);
    } else {
      setName('');
      setDescription('');
      setCategory('smc');
      setEmblem('compass');
      setAccentColor('#2962FF');
      setJoinPolicy('approval_required');
      setPinnedNote('');
    }
    setErrorMsg(null);
  }, [isOpen, editingGroup]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    if (!name.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        category,
        emblem,
        accentColor,
        joinPolicy,
        pinnedNote: pinnedNote.trim(),
      });
      onClose();
    } catch {
      setErrorMsg(t(lang, 'authFailedMsg'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingGroup ? t(lang, 'editGroupTitle') : t(lang, 'createGroupTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {!isAuthenticated && (
            <div className="p-3.5 rounded-2xl border border-[#2962FF]/30 bg-[#2962FF]/5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {t(lang, 'signInCreateAccountSubtitle')}
              </span>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="h-10 px-3.5 rounded-xl bg-[#2962FF] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t(lang, 'signInCreateAccountBtn')}</span>
              </button>
            </div>
          )}

          {/* Emblem & Accent Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupEmblemLabel')}
            </label>
            <div className="flex items-center gap-3 flex-wrap">
              <GroupEmblemBadge emblem={emblem} accentColor={accentColor} size="lg" />
              <div className="space-y-2 flex-1 min-w-[200px]">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {GROUP_EMBLEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEmblem(item.id)}
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                        emblem === item.id
                          ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                          : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.icon}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {GROUP_ACCENTS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAccentColor(hex)}
                      aria-label={hex}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        accentColor === hex
                          ? 'ring-2 ring-offset-2 ring-[#2962FF] dark:ring-offset-[#121722] scale-110'
                          : 'opacity-80'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupNameLabel')}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(lang, 'groupNamePlaceholder')}
              className="w-full h-11 px-3 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupCategoryLabel')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GroupCategory)}
              className="w-full h-11 px-3 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            >
              {GROUP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {getGroupCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupDescLabel')}
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(lang, 'groupDescPlaceholder')}
              className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF] resize-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupPinnedNoteLabel')}
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={pinnedNote}
              onChange={(e) => setPinnedNote(e.target.value)}
              placeholder={t(lang, 'groupPinnedNotePlaceholder')}
              className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF] resize-none"
            />
          </div>

          {/* Join Policy */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'groupJoinPolicyLabel')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setJoinPolicy('approval_required')}
                className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                  joinPolicy === 'approval_required'
                    ? 'border-[#2962FF] bg-[#2962FF]/10'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Lock className="w-4 h-4 text-[#2962FF]" />
                  <span>{t(lang, 'groupPolicyApprovalTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(lang, 'groupPolicyApprovalDesc')}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setJoinPolicy('open')}
                className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                  joinPolicy === 'open'
                    ? 'border-[#089981] bg-[#089981]/10'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Globe className="w-4 h-4 text-[#089981]" />
                  <span>{t(lang, 'groupPolicyOpenTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(lang, 'groupPolicyOpenDesc')}
                </p>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="w-full h-11 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {editingGroup
                ? t(lang, 'saveGroupSettingsBtn')
                : t(lang, 'createGroupSubmit')}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
