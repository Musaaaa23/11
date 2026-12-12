import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Lock,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import { checkHasPendingRequest } from '../../services/groupStore';
import type {
  AccountProfile,
  GroupCategory,
  JoinedGroupMembership,
  Language,
  TradingGroupItem,
} from '../../types/market';
import {
  getGroupCategoryLabel,
  GROUP_CATEGORIES,
  GroupEmblemBadge,
} from './GroupEmblemBadge';

interface GroupsDirectoryViewProps {
  profile: AccountProfile | null;
  groups: TradingGroupItem[];
  joinedGroups: JoinedGroupMembership[];
  searchQuery: string;
  onOpenCreateGroup: () => void;
  onEnterGroup: (group: TradingGroupItem) => void;
  onRequestOrJoinGroup: (group: TradingGroupItem, note: string) => Promise<'joined' | 'requested'>;
  onCancelJoinRequest: (groupId: string) => Promise<void>;
  onRequireSignIn: () => void;
  lang: Language;
}

export const GroupsDirectoryView: React.FC<GroupsDirectoryViewProps> = ({
  profile,
  groups,
  joinedGroups,
  searchQuery,
  onOpenCreateGroup,
  onEnterGroup,
  onRequestOrJoinGroup,
  onCancelJoinRequest,
  onRequireSignIn,
  lang,
}) => {
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [catFilter, setCatFilter] = useState<'all' | GroupCategory>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [pendingMap, setPendingMap] = useState<Record<string, boolean>>({});
  const [requestTarget, setRequestTarget] = useState<TradingGroupItem | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);

  const joinedMap = useMemo(() => {
    const map = new Map<string, JoinedGroupMembership>();
    for (const j of joinedGroups) {
      map.set(j.groupId, j);
    }
    return map;
  }, [joinedGroups]);

  // Check pending request docs cleanly for visible non-joined approval groups when signed in
  useEffect(() => {
    if (!profile?.uid) {
      setPendingMap({});
      return;
    }
    const candidates = groups
      .filter((g) => !joinedMap.has(g.id) && g.joinPolicy === 'approval_required')
      .slice(0, 20);
    if (candidates.length === 0) return;

    let cancelled = false;
    Promise.all(
      candidates.map(async (g) => {
        const pending = await checkHasPendingRequest(g.id, profile.uid);
        return [g.id, pending] as const;
      })
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, boolean> = {};
      for (const [id, val] of pairs) {
        if (val) next[id] = true;
      }
      setPendingMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [profile?.uid, groups, joinedMap]);

  const filteredGroups = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return groups.filter((g) => {
      if (scope === 'mine' && !joinedMap.has(g.id) && g.ownerId !== profile?.uid) return false;
      if (catFilter !== 'all' && g.category !== catFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.ownerName.toLowerCase().includes(q) ||
        g.ownerUsername.toLowerCase().includes(q)
      );
    });
  }, [groups, scope, catFilter, localSearch, searchQuery, joinedMap, profile?.uid]);

  const handleActionClick = async (group: TradingGroupItem) => {
    const isMember = joinedMap.has(group.id) || group.ownerId === profile?.uid;
    if (isMember) {
      onEnterGroup(group);
      return;
    }
    if (!profile) {
      onRequireSignIn();
      return;
    }
    if (pendingMap[group.id]) {
      setBusyGroupId(group.id);
      try {
        await onCancelJoinRequest(group.id);
        setPendingMap((prev) => {
          const next = { ...prev };
          delete next[group.id];
          return next;
        });
      } finally {
        setBusyGroupId(null);
      }
      return;
    }
    if (group.joinPolicy === 'approval_required') {
      setRequestTarget(group);
      setRequestNote('');
      return;
    }
    setBusyGroupId(group.id);
    try {
      const res = await onRequestOrJoinGroup(group, '');
      if (res === 'joined') {
        onEnterGroup(group);
      }
    } finally {
      setBusyGroupId(null);
    }
  };

  const handleConfirmRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget) return;
    setBusyGroupId(requestTarget.id);
    try {
      const res = await onRequestOrJoinGroup(requestTarget, requestNote.trim());
      if (res === 'requested') {
        setPendingMap((prev) => ({ ...prev, [requestTarget.id]: true }));
      } else {
        onEnterGroup(requestTarget);
      }
      setRequestTarget(null);
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#121722] p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t(lang, 'groupsFilterAll')}
          </button>
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              scope === 'mine'
                ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t(lang, 'groupsFilterMine')}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateGroup}
          className="h-10 px-4 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'createGroupBtn')}</span>
        </button>
      </div>

      {/* Category Scroller + Inline Search */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 ltr:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder={t(lang, 'groupsSearchPlaceholder')}
            className="w-full h-10 pr-9 pl-9 rounded-xl text-xs bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-white focus:outline-none focus:border-[#2962FF]"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              className="absolute left-3 rtl:left-3 ltr:right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`h-10 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === 'all'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
            }`}
          >
            {t(lang, 'allFilter')}
          </button>
          {GROUP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`h-10 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === cat
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
              }`}
            >
              {getGroupCategoryLabel(cat, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Groups Grid */}
      {filteredGroups.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl p-10 text-center space-y-3 bg-white/60 dark:bg-[#121722]/60">
          <div className="w-12 h-12 rounded-2xl bg-[#2962FF]/10 text-[#2962FF] mx-auto flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
            {t(lang, 'noGroupsYet')}
          </p>
          <button
            type="button"
            onClick={onOpenCreateGroup}
            className="h-10 px-5 rounded-xl bg-[#2962FF] text-white text-xs font-bold cursor-pointer"
          >
            {t(lang, 'createGroupBtn')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredGroups.map((group) => {
            const isOwner = Boolean(profile?.uid && group.ownerId === profile.uid);
            const membership = joinedMap.get(group.id);
            const isMember = Boolean(membership || isOwner);
            const isPending = Boolean(pendingMap[group.id]);
            const isBusy = busyGroupId === group.id;

            return (
              <article
                key={group.id}
                className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <GroupEmblemBadge emblem={group.emblem} accentColor={group.accentColor} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {group.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span>{getGroupCategoryLabel(group.category, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {group.ownerUsername
                            ? `@${group.ownerUsername}`
                            : group.ownerName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {group.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {group.description}
                    </p>
                  )}

                  {/* Clean unboxed tabular stats */}
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular flex-wrap">
                    <span>
                      {group.membersCount} {t(lang, 'groupMembersCount')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {group.analysesCount} {t(lang, 'groupAnalysesCount')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      {group.joinPolicy === 'approval_required' ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>{t(lang, 'groupApprovalRequiredBadge')}</span>
                        </>
                      ) : (
                        <span>{t(lang, 'groupOpenBadge')}</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-[#1E2638] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {isOwner
                      ? t(lang, 'groupAdminBadge')
                      : isMember
                        ? t(lang, 'groupMemberBadge')
                        : ''}
                  </span>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleActionClick(group)}
                    className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      isMember
                        ? 'bg-[#2962FF] hover:bg-[#1E53E5] text-white'
                        : isPending
                          ? 'bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    }`}
                  >
                    {isMember ? (
                      <>
                        <span>{t(lang, 'enterGroupBtn')}</span>
                        {lang === 'ar' ? (
                          <ArrowLeft className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5" />
                        )}
                      </>
                    ) : isPending ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t(lang, 'pendingApprovalBtn')}</span>
                      </>
                    ) : group.joinPolicy === 'approval_required' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t(lang, 'requestJoinBtn')}</span>
                      </>
                    ) : (
                      <span>{t(lang, 'joinNowBtn')}</span>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Join Request Modal (for Approval-Required Groups) */}
      {requestTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setRequestTarget(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <GroupEmblemBadge
                  emblem={requestTarget.emblem}
                  accentColor={requestTarget.accentColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {t(lang, 'joinRequestModalTitle')}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {requestTarget.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(lang, 'groupLockedPreviewHint')}
            </p>

            <form onSubmit={handleConfirmRequest} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t(lang, 'joinRequestNoteLabel')}
                </label>
                <textarea
                  rows={3}
                  maxLength={240}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder={t(lang, 'joinRequestNotePlaceholder')}
                  className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={busyGroupId === requestTarget.id}
                className="w-full h-11 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t(lang, 'sendJoinRequestSubmit')}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
