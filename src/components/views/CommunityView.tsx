import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Ban,
  ChevronDown,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import { extractCompactChartBars } from '../../services/analysisStore';
import {
  FALLBACK_SYMBOL_META,
  getInstantCandles,
  MARKET_INSIGHTS,
  SYMBOLS_CATALOG,
} from '../../services/marketData';
import type {
  AccountProfile,
  BannedUserItem,
  Candle,
  FollowRecord,
  GroupCategory,
  GroupEmblem,
  GroupJoinPolicy,
  JoinedGroupMembership,
  Language,
  ReportTargetDraft,
  Timeframe,
  TradingAnalysisItem,
  TradingGroupItem,
} from '../../types/market';
import { AccountAvatar } from '../modals/AccountProfileCard';
import { AnalysisCard } from '../community/AnalysisCard';
import { CreateGroupModal } from '../community/CreateGroupModal';
import { GroupRoomView } from '../community/GroupRoomView';
import { GroupsDirectoryView } from '../community/GroupsDirectoryView';

type CommunitySubTab = 'for_you' | 'editors' | 'following' | 'groups' | 'private';

interface CommunityViewProps {
  profile: AccountProfile | null;
  isFirebaseAuthenticated: boolean;
  getFirebaseUser: () => User | null;
  activeSymbol: string;
  activeTimeframe: Timeframe;
  activeCandles: Candle[];
  publicAnalyses: TradingAnalysisItem[];
  privateAnalyses: TradingAnalysisItem[];
  boostedIds: string[];
  followingList: FollowRecord[];
  groups: TradingGroupItem[];
  joinedGroups: JoinedGroupMembership[];
  onOpenProfile: () => void;
  onOpenAuthModal: () => void;
  onOpenPublishModal: () => void;
  onToggleBoost: (item: TradingAnalysisItem) => void;
  onOpenComments: (item: TradingAnalysisItem) => void;
  onToggleFollow: (item: TradingAnalysisItem) => void;
  onToggleVisibility: (item: TradingAnalysisItem) => void;
  onDeleteAnalysis: (item: TradingAnalysisItem) => void;
  onCreateGroup: (payload: {
    name: string;
    description: string;
    category: GroupCategory;
    emblem: GroupEmblem;
    accentColor: string;
    joinPolicy: GroupJoinPolicy;
    pinnedNote: string;
  }) => Promise<TradingGroupItem>;
  onRequestOrJoinGroup: (group: TradingGroupItem, note: string) => Promise<'joined' | 'requested'>;
  onCancelJoinRequest: (groupId: string) => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenChart: (symbol: string, timeframe?: Timeframe) => void;
  isAdmin?: boolean;
  pendingReportsCount?: number;
  banRecord?: BannedUserItem | null;
  onOpenModerationPanel?: () => void;
  onReportAnalysis?: (item: TradingAnalysisItem) => void;
  onQuickBanAuthor?: (item: TradingAnalysisItem) => void;
  onReportTarget?: (draft: ReportTargetDraft) => void;
  lang: Language;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  profile,
  isFirebaseAuthenticated,
  getFirebaseUser,
  activeSymbol,
  activeTimeframe,
  activeCandles,
  publicAnalyses,
  privateAnalyses,
  boostedIds,
  followingList,
  groups,
  joinedGroups,
  onOpenProfile,
  onOpenAuthModal,
  onOpenPublishModal,
  onToggleBoost,
  onOpenComments,
  onToggleFollow,
  onToggleVisibility,
  onDeleteAnalysis,
  onCreateGroup,
  onRequestOrJoinGroup,
  onCancelJoinRequest,
  onNotify,
  onOpenChart,
  isAdmin,
  pendingReportsCount = 0,
  banRecord,
  onOpenModerationPanel,
  onReportAnalysis,
  onQuickBanAuthor,
  onReportTarget,
  lang,
}) => {
  const [subTab, setSubTab] = useState<CommunitySubTab>('for_you');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [starterBoosts, setStarterBoosts] = useState<string[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);

  const activeGroup = useMemo(() => {
    if (!activeGroupId) return null;
    const found = groups.find((g) => g.id === activeGroupId);
    if (!found) return null;
    const isMember =
      found.ownerId === profile?.uid ||
      joinedGroups.some((j) => j.groupId === found.id);
    return isMember ? found : null;
  }, [activeGroupId, groups, joinedGroups, profile?.uid]);

  const followingIds = useMemo(
    () => new Set(followingList.map((f) => f.targetId)),
    [followingList]
  );

  // Market brief cards backed by real catalog symbols & instant candles
  const editorBriefs = useMemo<TradingAnalysisItem[]>(() => {
    return MARKET_INSIGHTS.map((insight, idx) => {
      const meta =
        SYMBOLS_CATALOG.find((s) => s.symbol === insight.symbol) ??
        SYMBOLS_CATALOG[0] ??
        FALLBACK_SYMBOL_META;
      const tf = (insight.timeframe as Timeframe) || '4H';
      const { candles } = getInstantCandles(meta, tf, 60);
      return {
        id: `brief_${insight.id}`,
        authorId: `editor_${insight.symbol}`,
        authorName: lang === 'ar' ? 'المحرر الفني' : 'Market Desk',
        authorUsername: '',
        authorPhotoURL: '',
        authorAvatarPreset: idx % 2 === 0 ? 'candle' : 'gold',
        symbol: insight.symbol,
        timeframe: tf,
        direction:
          insight.bias === 'bullish'
            ? 'long'
            : insight.bias === 'bearish'
              ? 'short'
              : 'edu',
        title: lang === 'ar' ? insight.titleAr : insight.titleEn,
        body: lang === 'ar' ? insight.summaryAr : insight.summaryEn,
        visibility: 'public',
        isEditorsPick: true,
        isStarterPick: true,
        chartBars: extractCompactChartBars(candles),
        boostsCount: (idx + 2) * 3 + (starterBoosts.includes(`brief_${insight.id}`) ? 1 : 0),
        commentsCount: idx % 3,
        createdAt: Date.now() - (idx + 1) * 3600 * 1000 * 5,
        updatedAt: Date.now() - (idx + 1) * 3600 * 1000 * 5,
      };
    });
  }, [lang, starterBoosts]);

  const combinedForYou = useMemo(() => {
    const merged = [...publicAnalyses, ...editorBriefs];
    if (sortBy === 'popular') {
      return [...merged].sort((a, b) => b.boostsCount - a.boostsCount || b.createdAt - a.createdAt);
    }
    return [...merged].sort((a, b) => b.createdAt - a.createdAt);
  }, [publicAnalyses, editorBriefs, sortBy]);

  const editorsList = useMemo(() => {
    const picks = [...publicAnalyses.filter((p) => p.isEditorsPick), ...editorBriefs];
    if (sortBy === 'popular') {
      return [...picks].sort((a, b) => b.boostsCount - a.boostsCount || b.createdAt - a.createdAt);
    }
    return [...picks].sort((a, b) => b.createdAt - a.createdAt);
  }, [publicAnalyses, editorBriefs, sortBy]);

  const followingFeed = useMemo(
    () =>
      publicAnalyses
        .filter((item) => followingIds.has(item.authorId))
        .sort((a, b) => b.createdAt - a.createdAt),
    [publicAnalyses, followingIds]
  );

  const activeList = useMemo(() => {
    let base: TradingAnalysisItem[] = [];
    if (subTab === 'for_you') base = combinedForYou;
    else if (subTab === 'editors') base = editorsList;
    else if (subTab === 'following') base = followingFeed;
    else if (subTab === 'private') base = privateAnalyses;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.symbol.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.authorUsername.toLowerCase().includes(q)
    );
  }, [subTab, combinedForYou, editorsList, followingFeed, privateAnalyses, searchQuery]);

  const handleCardBoost = (item: TradingAnalysisItem) => {
    if (item.isStarterPick) {
      setStarterBoosts((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
      );
      return;
    }
    onToggleBoost(item);
  };

  if (activeGroup && profile?.uid) {
    return (
      <GroupRoomView
        group={activeGroup}
        currentUid={profile.uid}
        isPlatformAdmin={isAdmin}
        profile={profile}
        getFirebaseUser={getFirebaseUser}
        activeSymbol={activeSymbol}
        activeTimeframe={activeTimeframe}
        activeCandles={activeCandles}
        onBack={() => setActiveGroupId(null)}
        onOpenChart={onOpenChart}
        onRequireSignIn={onOpenAuthModal}
        onReportTarget={onReportTarget}
        onNotify={onNotify}
        lang={lang}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F8FAFC] dark:bg-[#060A13] overflow-hidden">
      {/* Sticky Top Header */}
      <div className="shrink-0 bg-white dark:bg-[#060A13] border-b border-slate-200/80 dark:border-[#1B2845] px-4 pt-3 pb-2.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t(lang, 'communityTitle')}
          </h1>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={subTab === 'groups' ? () => setCreateGroupOpen(true) : onOpenPublishModal}
              className="h-9 px-3 rounded-full bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {subTab === 'groups' ? t(lang, 'createGroupBtn') : t(lang, 'publishAnalysisBtn')}
              </span>
            </button>

            {isAdmin && onOpenModerationPanel && (
              <button
                type="button"
                onClick={onOpenModerationPanel}
                title={t(lang, 'adminPanelTitle')}
                className="relative w-9 h-9 rounded-full bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center cursor-pointer"
              >
                <ShieldAlert className="w-4.5 h-4.5" />
                {pendingReportsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono-tabular font-bold flex items-center justify-center">
                    {pendingReportsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label={t(lang, 'searchSymbols')}
              className="w-9 h-9 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] flex items-center justify-center cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={profile ? onOpenProfile : onOpenAuthModal}
              aria-label={t(lang, 'profileTitle')}
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2962FF] cursor-pointer"
            >
              <AccountAvatar profile={profile} size="sm" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 ltr:left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                subTab === 'groups'
                  ? t(lang, 'groupsSearchPlaceholder')
                  : t(lang, 'searchCommunityPlaceholder')
              }
              className="w-full h-10 pr-9 pl-9 rounded-xl text-xs bg-slate-100 dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-white focus:outline-none focus:border-[#2962FF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 rtl:left-3 ltr:right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'for_you' as CommunitySubTab, label: t(lang, 'communityTabForYou') },
              { id: 'editors' as CommunitySubTab, label: t(lang, 'communityTabEditors') },
              { id: 'following' as CommunitySubTab, label: t(lang, 'communityTabFollowing') },
              { id: 'groups' as CommunitySubTab, label: t(lang, 'communityTabGroups') },
              ...(profile
                ? [{ id: 'private' as CommunitySubTab, label: t(lang, 'communityTabMyPrivate') }]
                : []),
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#151C2B]'
                }`}
              >
                {tab.id === 'groups' && <Users className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Feed / Groups Directory */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto space-y-4 pb-6">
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
          {subTab === 'groups' ? (
            <GroupsDirectoryView
              profile={profile}
              groups={groups}
              joinedGroups={joinedGroups}
              searchQuery={searchQuery}
              onOpenCreateGroup={() => setCreateGroupOpen(true)}
              onEnterGroup={(group) => setActiveGroupId(group.id)}
              onRequestOrJoinGroup={onRequestOrJoinGroup}
              onCancelJoinRequest={onCancelJoinRequest}
              onRequireSignIn={onOpenAuthModal}
              lang={lang}
            />
          ) : (
            <>
              {/* Sort bar on For You / Editors Picks */}
              {(subTab === 'for_you' || subTab === 'editors') && (
                <div className="flex items-center justify-end gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t(lang, 'sortByLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSortBy((s) => (s === 'newest' ? 'popular' : 'newest'))}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                  >
                    <span>
                      {sortBy === 'newest' ? t(lang, 'sortNewest') : t(lang, 'sortPopular')}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Empty state for Following */}
              {subTab === 'following' && activeList.length === 0 ? (
                <div className="py-16 px-6 text-center flex flex-col items-center justify-center space-y-4">
                  <div className="w-20 h-16 rounded-2xl border-2 border-slate-800 dark:border-slate-200 flex items-center justify-center gap-2 text-slate-800 dark:text-slate-200 relative">
                    <UserCheck className="w-7 h-7" />
                    <span className="text-2xl font-extrabold font-mono">0</span>
                  </div>
                  <div className="space-y-1.5 max-w-xs">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {t(lang, 'followingEmptyTitle')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      {t(lang, 'followingEmptyDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('editors')}
                    className="h-11 px-6 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {t(lang, 'viewEditorsPicksBtn')}
                  </button>
                </div>
              ) : subTab === 'private' && activeList.length === 0 ? (
                <div className="py-16 px-6 text-center flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <Lock className="w-7 h-7" />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xs">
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
                activeList.map((item) => (
                  <AnalysisCard
                    key={item.id}
                    item={item}
                    currentUid={profile?.uid}
                    isAdmin={isAdmin}
                    isBoosted={
                      item.isStarterPick
                        ? starterBoosts.includes(item.id)
                        : boostedIds.includes(item.id)
                    }
                    isFollowingAuthor={followingIds.has(item.authorId)}
                    onToggleBoost={handleCardBoost}
                    onOpenComments={onOpenComments}
                    onOpenChart={(sym, tf) => onOpenChart(sym, tf)}
                    onToggleFollow={item.isStarterPick ? undefined : onToggleFollow}
                    onToggleVisibility={item.isStarterPick ? undefined : onToggleVisibility}
                    onDelete={item.isStarterPick ? undefined : onDeleteAnalysis}
                    onReport={item.isStarterPick ? undefined : onReportAnalysis}
                    onQuickBanAuthor={item.isStarterPick ? undefined : onQuickBanAuthor}
                    lang={lang}
                  />
                ))
              )}
            </>
          )}
        </div>
      </div>

      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        isAuthenticated={isFirebaseAuthenticated}
        onRequireSignIn={onOpenAuthModal}
        onSubmit={async (payload) => {
          const created = await onCreateGroup(payload);
          setActiveGroupId(created.id);
        }}
        lang={lang}
      />
    </div>
  );
};

