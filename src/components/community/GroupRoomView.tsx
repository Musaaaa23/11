import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  LineChart,
  Loader2,
  LogOut,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import { extractCompactChartBars } from '../../services/analysisStore';
import {
  approveJoinRequest,
  createGroupSkillDrill,
  deleteGroupAnalysis,
  deleteGroupMessage,
  deleteGroupSkillDrill,
  deleteTradingGroup,
  fetchMyDrillSelections,
  publishGroupAnalysis,
  rejectJoinRequest,
  removeOrLeaveGroup,
  reviewGroupAnalysis,
  sendGroupMessage,
  subscribeGroupAnalyses,
  subscribeGroupDrills,
  subscribeGroupJoinRequests,
  subscribeGroupMembers,
  subscribeGroupMessages,
  togglePinGroupMessage,
  updateTradingGroupSettings,
  voteOnGroupSkillDrill,
} from '../../services/groupStore';
import { FALLBACK_SYMBOL_META, getInstantCandles, SYMBOLS_CATALOG } from '../../services/marketData';
import type {
  AccountProfile,
  AnalysisDirection,
  Candle,
  GroupAnalysisItem,
  GroupCategory,
  GroupEmblem,
  GroupJoinPolicy,
  GroupJoinRequestItem,
  GroupMemberItem,
  GroupMessageItem,
  GroupSkillDrillItem,
  Language,
  ReportTargetDraft,
  Timeframe,
  TradingGroupItem,
} from '../../types/market';
import { AccountAvatar } from '../modals/AccountProfileCard';
import { AnalysisChartPreview } from './AnalysisChartPreview';
import { CreateGroupModal } from './CreateGroupModal';
import { getGroupCategoryLabel, GroupEmblemBadge } from './GroupEmblemBadge';

type GroupRoomTab = 'chat' | 'analyses' | 'drills' | 'members';

interface GroupRoomViewProps {
  group: TradingGroupItem;
  currentUid: string;
  isPlatformAdmin?: boolean;
  profile: AccountProfile | null;
  getFirebaseUser: () => import('firebase/auth').User | null;
  activeSymbol: string;
  activeTimeframe: Timeframe;
  activeCandles: Candle[];
  onBack: () => void;
  onOpenChart: (symbol: string, timeframe?: Timeframe) => void;
  onRequireSignIn: () => void;
  onReportTarget?: (draft: ReportTargetDraft) => void;
  onNotify: (msg: string) => void;
  lang: Language;
}

const GROUP_TIMEFRAMES: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1H', '4H', '1D', '1W'];

const DISCIPLINE_RULES: { id: string; ar: string; en: string }[] = [
  {
    id: 'htf',
    ar: 'تحديد الاتجاه الرئيسي ومناطق السيولة على الفريم الأكبر قبل الدخول',
    en: 'Confirmed higher-timeframe structure and key liquidity zones before entry',
  },
  {
    id: 'invalidation',
    ar: 'تحديد مستوى وقف الخسارة (Invalidation) بدقة قبل فتح الصفقة',
    en: 'Defined exact Stop Loss / invalidation level before entering',
  },
  {
    id: 'rr',
    ar: 'نسبة العائد للمخاطرة (R:R) لا تقل عن 1 : 2 على الأقل',
    en: 'Risk-to-Reward ratio (R:R) is at least 1 : 2',
  },
  {
    id: 'risk',
    ar: 'حجم المخاطرة لا يتجاوز 1% – 2% من رأس المال',
    en: 'Position risk is capped at 1% – 2% of total equity',
  },
  {
    id: 'calm',
    ar: 'الدخول وفق الخطة بدون استعجال أو تداول انتقامي (No FOMO)',
    en: 'Executing strictly on plan with zero FOMO or revenge trading',
  },
];

function formatRoomTime(ts: number, lang: Language): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return lang === 'ar' ? 'الآن' : 'Now';
  if (diffSec < 3600) return lang === 'ar' ? `قبل ${Math.floor(diffSec / 60)} د` : `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return lang === 'ar' ? `قبل ${Math.floor(diffSec / 3600)} س` : `${Math.floor(diffSec / 3600)}h`;
  return new Date(ts).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function computeRiskReward(
  direction: AnalysisDirection,
  entryStr: string,
  slStr: string,
  tpStr: string
): string | null {
  if (direction === 'edu') return null;
  const entry = Number(entryStr.replace(/,/g, ''));
  const sl = Number(slStr.replace(/,/g, ''));
  const tp = Number(tpStr.replace(/,/g, ''));
  if (!Number.isFinite(entry) || !Number.isFinite(sl) || !Number.isFinite(tp)) return null;
  const risk = direction === 'long' ? entry - sl : sl - entry;
  const reward = direction === 'long' ? tp - entry : entry - tp;
  if (risk <= 0 || reward <= 0) return null;
  const ratio = reward / risk;
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  return `1 : ${ratio.toFixed(2)}`;
}

export const GroupRoomView: React.FC<GroupRoomViewProps> = ({
  group,
  currentUid,
  isPlatformAdmin,
  profile,
  getFirebaseUser,
  activeSymbol,
  activeTimeframe,
  activeCandles,
  onBack,
  onOpenChart,
  onRequireSignIn,
  onReportTarget,
  onNotify,
  lang,
}) => {
  const [roomTab, setRoomTab] = useState<GroupRoomTab>('chat');
  const [messages, setMessages] = useState<GroupMessageItem[]>([]);
  const [analyses, setAnalyses] = useState<GroupAnalysisItem[]>([]);
  const [drills, setDrills] = useState<GroupSkillDrillItem[]>([]);
  const [members, setMembers] = useState<GroupMemberItem[]>([]);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequestItem[]>([]);
  const [myDrillSelections, setMyDrillSelections] = useState<Record<string, number>>({});

  // Chat composer state
  const [chatText, setChatText] = useState('');
  const [attachChartTag, setAttachChartTag] = useState(false);
  const [tagSymbol, setTagSymbol] = useState(activeSymbol);
  const [tagTf, setTagTf] = useState<Timeframe>(activeTimeframe);
  const [tagDir, setTagDir] = useState<'' | AnalysisDirection>('long');
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Admin / Settings / Delete group
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Post Group Analysis Modal state
  const [postAnalysisOpen, setPostAnalysisOpen] = useState(false);
  const [gaSymbol, setGaSymbol] = useState(activeSymbol);
  const [gaTf, setGaTf] = useState<Timeframe>(activeTimeframe);
  const [gaDir, setGaDir] = useState<AnalysisDirection>('long');
  const [gaTitle, setGaTitle] = useState('');
  const [gaBody, setGaBody] = useState('');
  const [gaEntry, setGaEntry] = useState('');
  const [gaSl, setGaSl] = useState('');
  const [gaTp, setGaTp] = useState('');
  const [gaBusy, setGaBusy] = useState(false);

  // Mentor review inline modal
  const [reviewTarget, setReviewTarget] = useState<GroupAnalysisItem | null>(null);
  const [reviewApproved, setReviewApproved] = useState(true);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Create Skill Drill Modal state
  const [createDrillOpen, setCreateDrillOpen] = useState(false);
  const [drillSymbol, setDrillSymbol] = useState(activeSymbol);
  const [drillTf, setDrillTf] = useState<Timeframe>('4H');
  const [drillQuestion, setDrillQuestion] = useState('');
  const [drillOptions, setDrillOptions] = useState<string[]>(['', '', '']);
  const [drillCorrectIdx, setDrillCorrectIdx] = useState(0);
  const [drillExplanation, setDrillExplanation] = useState('');
  const [drillBusy, setDrillBusy] = useState(false);

  // Pre-Trade Discipline Checklist state (persisted per group in localStorage)
  const checklistStorageKey = `nextick_group_checklist_${group.id}`;
  const [checkedRules, setCheckedRules] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(checklistStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(checklistStorageKey);
      setCheckedRules(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setCheckedRules([]);
    }
  }, [checklistStorageKey]);

  const toggleRuleCheck = (ruleId: string) => {
    setCheckedRules((prev) => {
      const next = prev.includes(ruleId) ? prev.filter((id) => id !== ruleId) : [...prev, ruleId];
      try {
        localStorage.setItem(checklistStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const isOwner = Boolean(currentUid && group.ownerId === currentUid);

  useEffect(() => {
    const unsubMsgs = subscribeGroupMessages(group.id, setMessages);
    const unsubAnalyses = subscribeGroupAnalyses(group.id, setAnalyses);
    const unsubDrills = subscribeGroupDrills(group.id, setDrills);
    const unsubMembers = subscribeGroupMembers(group.id, setMembers);
    let unsubReqs: (() => void) | undefined;
    if (isOwner) {
      unsubReqs = subscribeGroupJoinRequests(group.id, setJoinRequests);
    } else {
      setJoinRequests([]);
    }
    return () => {
      unsubMsgs();
      unsubAnalyses();
      unsubDrills();
      unsubMembers();
      if (unsubReqs) unsubReqs();
    };
  }, [group.id, isOwner]);

  useEffect(() => {
    if (!currentUid || drills.length === 0) return;
    fetchMyDrillSelections(
      group.id,
      currentUid,
      drills.map((d) => d.id)
    ).then((map) => setMyDrillSelections(map));
  }, [group.id, currentUid, drills]);

  const pinnedMessages = useMemo(() => messages.filter((m) => m.isPinned), [messages]);

  const gaPreviewBars = useMemo(() => {
    if (gaSymbol === activeSymbol && gaTf === activeTimeframe && activeCandles.length >= 10) {
      return extractCompactChartBars(activeCandles);
    }
    const meta =
      SYMBOLS_CATALOG.find((s) => s.symbol === gaSymbol) ??
      SYMBOLS_CATALOG[0] ??
      FALLBACK_SYMBOL_META;
    return extractCompactChartBars(getInstantCandles(meta, gaTf, 60).candles);
  }, [gaSymbol, gaTf, activeSymbol, activeTimeframe, activeCandles]);

  const drillPreviewBars = useMemo(() => {
    if (drillSymbol === activeSymbol && drillTf === activeTimeframe && activeCandles.length >= 10) {
      return extractCompactChartBars(activeCandles);
    }
    const meta =
      SYMBOLS_CATALOG.find((s) => s.symbol === drillSymbol) ??
      SYMBOLS_CATALOG[0] ??
      FALLBACK_SYMBOL_META;
    return extractCompactChartBars(getInstantCandles(meta, drillTf, 60).candles);
  }, [drillSymbol, drillTf, activeSymbol, activeTimeframe, activeCandles]);

  const liveRrPreview = useMemo(
    () => computeRiskReward(gaDir, gaEntry, gaSl, gaTp),
    [gaDir, gaEntry, gaSl, gaTp]
  );

  const ensureAuthUser = () => {
    const u = getFirebaseUser();
    if (!u) {
      onRequireSignIn();
      return null;
    }
    return u;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = ensureAuthUser();
    if (!u || !chatText.trim()) return;
    setSendingMsg(true);
    try {
      await sendGroupMessage({
        user: u,
        profile,
        groupId: group.id,
        isGroupAdmin: isOwner,
        text: chatText.trim(),
        attachedSymbol: attachChartTag ? tagSymbol : '',
        attachedTimeframe: attachChartTag ? tagTf : '',
        attachedDirection: attachChartTag ? tagDir : '',
      });
      setChatText('');
      setAttachChartTag(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } finally {
      setSendingMsg(false);
    }
  };

  const handlePublishGroupAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = ensureAuthUser();
    if (!u || !gaTitle.trim()) return;
    setGaBusy(true);
    try {
      await publishGroupAnalysis({
        user: u,
        profile,
        groupId: group.id,
        symbol: gaSymbol,
        timeframe: gaTf,
        direction: gaDir,
        title: gaTitle.trim(),
        body: gaBody.trim(),
        entryPrice: gaEntry.trim(),
        stopLoss: gaSl.trim(),
        takeProfit: gaTp.trim(),
        chartBars: gaPreviewBars,
      });
      setPostAnalysisOpen(false);
      setGaTitle('');
      setGaBody('');
      setGaEntry('');
      setGaSl('');
      setGaTp('');
    } finally {
      setGaBusy(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewBusy(true);
    try {
      await reviewGroupAnalysis({
        groupId: group.id,
        analysisId: reviewTarget.id,
        mentorApproved: reviewApproved,
        mentorFeedback: reviewFeedback.trim(),
      });
      setReviewTarget(null);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleCreateDrill = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = ensureAuthUser();
    if (!u || !drillQuestion.trim()) return;
    const validOptions = drillOptions.map((o) => o.trim()).filter(Boolean);
    if (validOptions.length < 2) return;
    setDrillBusy(true);
    try {
      await createGroupSkillDrill({
        user: u,
        groupId: group.id,
        symbol: drillSymbol,
        timeframe: drillTf,
        chartBars: drillPreviewBars,
        question: drillQuestion.trim(),
        options: validOptions,
        correctIndex: Math.min(drillCorrectIdx, validOptions.length - 1),
        explanation: drillExplanation.trim(),
      });
      setCreateDrillOpen(false);
      setDrillQuestion('');
      setDrillOptions(['', '', '']);
      setDrillCorrectIdx(0);
      setDrillExplanation('');
    } finally {
      setDrillBusy(false);
    }
  };

  const handleVoteDrill = async (drill: GroupSkillDrillItem, selectedIndex: number) => {
    const u = ensureAuthUser();
    if (!u || myDrillSelections[drill.id] !== undefined) return;
    setMyDrillSelections((prev) => ({ ...prev, [drill.id]: selectedIndex }));
    try {
      await voteOnGroupSkillDrill({
        uid: u.uid,
        groupId: group.id,
        drillId: drill.id,
        selectedIndex,
      });
    } catch {
      setMyDrillSelections((prev) => {
        const next = { ...prev };
        delete next[drill.id];
        return next;
      });
    }
  };

  const handleApproveRequest = async (req: GroupJoinRequestItem) => {
    setBusyActionId(req.userId);
    try {
      await approveJoinRequest({ group, request: req });
      onNotify(t(lang, 'memberApprovedToast'));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRejectRequest = async (applicantId: string) => {
    setBusyActionId(applicantId);
    try {
      await rejectJoinRequest(group.id, applicantId);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleLeaveOrRemove = async (targetUid: string, leavingSelf: boolean) => {
    setBusyActionId(targetUid);
    try {
      await removeOrLeaveGroup(group.id, targetUid);
      if (leavingSelf) onBack();
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteGroup = async () => {
    if (!confirmDeleteGroup) {
      setConfirmDeleteGroup(true);
      setTimeout(() => setConfirmDeleteGroup(false), 4000);
      return;
    }
    const u = ensureAuthUser();
    if (!u) return;
    setBusyActionId(group.id);
    try {
      await deleteTradingGroup(u.uid, group.id);
      onBack();
    } finally {
      setBusyActionId(null);
    }
  };

  const handleUpdateGroup = async (payload: {
    name: string;
    description: string;
    category: GroupCategory;
    emblem: GroupEmblem;
    accentColor: string;
    joinPolicy: GroupJoinPolicy;
    pinnedNote: string;
  }) => {
    await updateTradingGroupSettings({
      groupId: group.id,
      ...payload,
    });
    onNotify(t(lang, 'saveGroupSettingsBtn'));
  };

  const checklistProgress = Math.round(
    (checkedRules.length / DISCIPLINE_RULES.length) * 100
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F8FAFC] dark:bg-[#0B0E14] overflow-hidden">
      {/* Room Sticky Header */}
      <div className="shrink-0 bg-white dark:bg-[#0B0E14] border-b border-slate-200/80 dark:border-[#1E2638] px-4 pt-3 pb-2.5 space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#151C2B] flex items-center justify-center shrink-0 cursor-pointer"
            >
              {lang === 'ar' ? (
                <ArrowRight className="w-4 h-4" />
              ) : (
                <ArrowLeft className="w-4 h-4" />
              )}
            </button>

            <GroupEmblemBadge
              emblem={group.emblem}
              accentColor={group.accentColor}
              size="sm"
            />

            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {group.name}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                <span>{getGroupCategoryLabel(group.category, lang)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {members.length || group.membersCount} {t(lang, 'groupMembersCount')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner ? (
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                aria-label={t(lang, 'editGroupTitle')}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#151C2B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">{t(lang, 'editGroupTitle')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busyActionId === currentUid}
                onClick={() => handleLeaveOrRemove(currentUid, true)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E2638] text-rose-500 hover:bg-rose-500/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">{t(lang, 'leaveGroupBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {group.pinnedNote && (
          <div className="rounded-xl bg-slate-100/90 dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] px-3 py-2 flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#2962FF] shrink-0 mt-0.5" />
            <div className="min-w-0 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white me-1.5">
                {t(lang, 'groupPinnedBannerLabel')}:
              </span>
              <span>{group.pinnedNote}</span>
            </div>
          </div>
        )}

        {/* Room Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              {
                id: 'chat' as GroupRoomTab,
                label: t(lang, 'groupTabChat'),
                icon: <MessageSquare className="w-3.5 h-3.5" />,
                badge: 0,
              },
              {
                id: 'analyses' as GroupRoomTab,
                label: t(lang, 'groupTabAnalyses'),
                icon: <LineChart className="w-3.5 h-3.5" />,
                badge: 0,
              },
              {
                id: 'drills' as GroupRoomTab,
                label: t(lang, 'groupTabDrills'),
                icon: <Sparkles className="w-3.5 h-3.5" />,
                badge: 0,
              },
              {
                id: 'members' as GroupRoomTab,
                label: t(lang, 'groupTabMembers'),
                icon: <Users className="w-3.5 h-3.5" />,
                badge: isOwner ? joinRequests.length : 0,
              },
            ] as const
          ).map((tab) => {
            const active = roomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoomTab(tab.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#151C2B]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono-tabular flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Room Tab Body */}
      {roomTab === 'chat' && (
        <div className="flex-1 flex flex-col min-h-0">
          {pinnedMessages.length > 0 && (
            <div className="shrink-0 bg-[#2962FF]/8 border-b border-[#2962FF]/20 px-4 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Pin className="w-3.5 h-3.5 text-[#2962FF] shrink-0" />
                <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {pinnedMessages[pinnedMessages.length - 1].text}
                </span>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() =>
                    togglePinGroupMessage(
                      group.id,
                      pinnedMessages[pinnedMessages.length - 1].id,
                      false
                    )
                  }
                  className="text-[11px] font-bold text-[#2962FF] shrink-0 cursor-pointer"
                >
                  {t(lang, 'unpinMsgAction')}
                </button>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            <div className="max-w-2xl mx-auto space-y-3">
              {messages.length === 0 ? (
                <div className="py-16 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
                  <p>{t(lang, 'noGroupMessagesYet')}</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.authorId === currentUid;
                  const canDelete = isMine || isOwner || Boolean(isPlatformAdmin);
                  return (
                    <div
                      key={msg.id}
                      className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <AccountAvatar
                            profile={{
                              displayName: msg.authorName,
                              username: msg.authorUsername,
                              photoURL: msg.authorPhotoURL,
                              avatarPreset: msg.authorAvatarPreset,
                            }}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {msg.authorUsername ? `@${msg.authorUsername}` : msg.authorName}
                              </span>
                              {msg.authorRole === 'admin' && (
                                <span className="text-[10px] font-bold text-[#2962FF]">
                                  · {t(lang, 'groupAdminBadge')}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400">
                                · {formatRoomTime(msg.createdAt, lang)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() =>
                                togglePinGroupMessage(group.id, msg.id, !msg.isPinned)
                              }
                              title={msg.isPinned ? t(lang, 'unpinMsgAction') : t(lang, 'pinMsgAction')}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                                msg.isPinned
                                  ? 'text-[#2962FF] bg-[#2962FF]/10'
                                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                              }`}
                            >
                              {msg.isPinned ? (
                                <PinOff className="w-3.5 h-3.5" />
                              ) : (
                                <Pin className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {!isMine && onReportTarget && (
                            <button
                              type="button"
                              onClick={() =>
                                onReportTarget({
                                  targetType: 'group_message',
                                  targetId: msg.id,
                                  parentGroupId: group.id,
                                  targetAuthorId: msg.authorId,
                                  targetAuthorName: msg.authorName,
                                  targetAuthorUsername: msg.authorUsername,
                                  targetTitle: group.name,
                                  targetExcerpt: msg.text,
                                })
                              }
                              title={t(lang, 'reportAction')}
                              className="w-8 h-8 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 flex items-center justify-center cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => deleteGroupMessage(group.id, msg.id)}
                              aria-label={t(lang, 'deleteAnalysisAction')}
                              className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </p>

                      {msg.attachedSymbol && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenChart(
                              msg.attachedSymbol,
                              (msg.attachedTimeframe as Timeframe) || activeTimeframe
                            )
                          }
                          dir="ltr"
                          className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242E42] text-xs font-mono-tabular font-bold text-[#2962FF] inline-flex items-center gap-1.5 hover:border-[#2962FF] cursor-pointer"
                        >
                          <LineChart className="w-3.5 h-3.5" />
                          <span>{msg.attachedSymbol}</span>
                          {msg.attachedTimeframe && <span>{msg.attachedTimeframe}</span>}
                          {msg.attachedDirection && (
                            <span
                              className={
                                msg.attachedDirection === 'long'
                                  ? 'text-[#089981]'
                                  : msg.attachedDirection === 'short'
                                    ? 'text-[#F23645]'
                                    : 'text-[#2962FF]'
                              }
                            >
                              {msg.attachedDirection.toUpperCase()}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={handleSendMessage}
            className="shrink-0 bg-white dark:bg-[#121722] border-t border-slate-200 dark:border-[#1E2638] p-3 space-y-2"
          >
            <div className="max-w-2xl mx-auto space-y-2">
              {attachChartTag && (
                <div className="flex items-center gap-2 flex-wrap bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-xl p-2">
                  <select
                    value={tagSymbol}
                    onChange={(e) => setTagSymbol(e.target.value)}
                    className="h-8 px-2 rounded-lg text-xs font-mono-tabular font-bold bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#232D42]"
                  >
                    {SYMBOLS_CATALOG.map((s) => (
                      <option key={s.symbol} value={s.symbol}>
                        {s.displaySymbol}
                      </option>
                    ))}
                  </select>
                  <select
                    value={tagTf}
                    onChange={(e) => setTagTf(e.target.value as Timeframe)}
                    className="h-8 px-2 rounded-lg text-xs font-mono-tabular font-bold bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#232D42]"
                  >
                    {GROUP_TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>
                        {tf}
                      </option>
                    ))}
                  </select>
                  <select
                    value={tagDir}
                    onChange={(e) => setTagDir(e.target.value as '' | AnalysisDirection)}
                    className="h-8 px-2 rounded-lg text-xs font-bold bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#232D42]"
                  >
                    <option value="long">{t(lang, 'dirLongLabel')}</option>
                    <option value="short">{t(lang, 'dirShortLabel')}</option>
                    <option value="edu">{t(lang, 'dirEduLabel')}</option>
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAttachChartTag((v) => !v)}
                  title={t(lang, 'attachChartSymbolBtn')}
                  className={`h-11 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    attachChartTag
                      ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                      : 'border-slate-200 dark:border-[#232D42] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <LineChart className="w-4 h-4" />
                  <span className="hidden sm:inline">{t(lang, 'attachChartSymbolBtn')}</span>
                </button>

                <input
                  type="text"
                  maxLength={1000}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={t(lang, 'groupChatPlaceholder')}
                  className="flex-1 h-11 px-3.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#232D42] text-slate-900 dark:text-white focus:outline-none focus:border-[#2962FF]"
                />

                <button
                  type="submit"
                  disabled={sendingMsg || !chatText.trim()}
                  className="h-11 px-4 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {sendingMsg ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">{t(lang, 'sendGroupMsgBtn')}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {roomTab === 'analyses' && (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="max-w-2xl mx-auto space-y-4 pb-8">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono-tabular">
                {analyses.length} {t(lang, 'groupAnalysesCount')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setGaSymbol(activeSymbol);
                  setGaTf(activeTimeframe);
                  setPostAnalysisOpen(true);
                }}
                className="h-10 px-4 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'shareGroupAnalysisBtn')}</span>
              </button>
            </div>

            {analyses.length === 0 ? (
              <div className="border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl p-10 text-center space-y-3 bg-white/60 dark:bg-[#121722]/60">
                <LineChart className="w-8 h-8 text-[#2962FF] mx-auto" />
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                  {t(lang, 'noGroupAnalysesYet')}
                </p>
              </div>
            ) : (
              analyses.map((item) => {
                const rr = computeRiskReward(
                  item.direction,
                  item.entryPrice,
                  item.stopLoss,
                  item.takeProfit
                );
                const canDelete = item.authorId === currentUid || isOwner || Boolean(isPlatformAdmin);
                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AccountAvatar
                          profile={{
                            displayName: item.authorName,
                            username: item.authorUsername,
                            photoURL: item.authorPhotoURL,
                            avatarPreset: item.authorAvatarPreset,
                          }}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {item.authorUsername ? `@${item.authorUsername}` : item.authorName}
                            </span>
                            {item.mentorApproved && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#089981]">
                                <Award className="w-3.5 h-3.5" />
                                <span>{t(lang, 'mentorApprovedBadge')}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatRoomTime(item.createdAt, lang)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget(item);
                              setReviewApproved(true);
                              setReviewFeedback(item.mentorFeedback || '');
                            }}
                            className="h-8 px-2.5 rounded-lg border border-[#2962FF]/40 text-[#2962FF] text-[11px] font-bold hover:bg-[#2962FF]/10 cursor-pointer"
                          >
                            {t(lang, 'mentorReviewBtn')}
                          </button>
                        )}
                        {item.authorId !== currentUid && onReportTarget && (
                          <button
                            type="button"
                            onClick={() =>
                              onReportTarget({
                                targetType: 'group_analysis',
                                targetId: item.id,
                                parentGroupId: group.id,
                                targetAuthorId: item.authorId,
                                targetAuthorName: item.authorName,
                                targetAuthorUsername: item.authorUsername,
                                targetTitle: item.title,
                                targetExcerpt: item.body || `${item.symbol} ${item.timeframe}`,
                              })
                            }
                            title={t(lang, 'reportAction')}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteGroupAnalysis(group.id, item.id)}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <AnalysisChartPreview
                      symbol={item.symbol}
                      timeframe={item.timeframe}
                      direction={item.direction}
                      chartBars={item.chartBars}
                      onClick={() => onOpenChart(item.symbol, item.timeframe)}
                    />

                    <div className="space-y-1">
                      <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      {item.body && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {item.body}
                        </p>
                      )}
                    </div>

                    {(item.entryPrice || item.stopLoss || item.takeProfit) && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] p-2.5 text-center font-mono-tabular">
                        <div>
                          <div className="text-[10px] text-slate-400">
                            {t(lang, 'groupAnalysisEntry')}
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.entryPrice || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-rose-500">
                            {t(lang, 'groupAnalysisSl')}
                          </div>
                          <div className="text-xs font-bold text-rose-500">
                            {item.stopLoss || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#089981]">
                            {t(lang, 'groupAnalysisTp')}
                          </div>
                          <div className="text-xs font-bold text-[#089981]">
                            {item.takeProfit || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#2962FF]">
                            {t(lang, 'riskRewardLabel')}
                          </div>
                          <div className="text-xs font-bold text-[#2962FF]">
                            {rr || '—'}
                          </div>
                        </div>
                      </div>
                    )}

                    {item.mentorFeedback && (
                      <div className="rounded-xl bg-[#089981]/8 border border-[#089981]/25 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        <span className="font-bold text-[#089981] me-1.5">
                          {t(lang, 'groupPinnedBannerLabel')}:
                        </span>
                        <span>{item.mentorFeedback}</span>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {roomTab === 'drills' && (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="max-w-2xl mx-auto space-y-5 pb-8">
            {/* Section 1: Interactive Chart Reading Drills */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-[#2962FF]" />
                    <span>{t(lang, 'groupDrillsTitle')}</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t(lang, 'groupDrillsSubtitle')}
                  </p>
                </div>

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrillSymbol(activeSymbol);
                      setDrillTf('4H');
                      setCreateDrillOpen(true);
                    }}
                    className="h-10 px-3.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t(lang, 'createDrillBtn')}</span>
                  </button>
                )}
              </div>

              {drills.length === 0 ? (
                <div className="border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-white/60 dark:bg-[#121722]/60">
                  {t(lang, 'noDrillsYet')}
                </div>
              ) : (
                drills.map((drill) => {
                  const chosenIdx = myDrillSelections[drill.id];
                  const answered = chosenIdx !== undefined;
                  const isCorrect = answered && chosenIdx === drill.correctIndex;

                  return (
                    <article
                      key={drill.id}
                      className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                          {drill.votesCount} {t(lang, 'drillVotesLabel')} ·{' '}
                          {formatRoomTime(drill.createdAt, lang)}
                        </span>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => deleteGroupSkillDrill(group.id, drill.id)}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <AnalysisChartPreview
                        symbol={drill.symbol}
                        timeframe={drill.timeframe}
                        direction="edu"
                        chartBars={drill.chartBars}
                        heightClass="h-40 sm:h-44"
                        onClick={() => onOpenChart(drill.symbol, drill.timeframe)}
                      />

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {drill.question}
                      </h3>

                      <div className="space-y-2">
                        {drill.options.map((opt, idx) => {
                          const isSelectedOpt = chosenIdx === idx;
                          const isAnswerOpt = drill.correctIndex === idx;
                          let cls =
                            'border-slate-200 dark:border-[#232D42] bg-slate-50 dark:bg-[#0B0E14] text-slate-800 dark:text-slate-200 hover:border-[#2962FF]';
                          if (answered) {
                            if (isAnswerOpt) {
                              cls =
                                'border-[#089981] bg-[#089981]/12 text-[#089981] font-bold';
                            } else if (isSelectedOpt) {
                              cls =
                                'border-rose-500 bg-rose-500/12 text-rose-500 font-bold';
                            } else {
                              cls =
                                'border-slate-200/70 dark:border-[#1E2638] bg-slate-50/60 dark:bg-[#0B0E14]/60 text-slate-400';
                            }
                          }
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={answered}
                              onClick={() => handleVoteDrill(drill, idx)}
                              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-start flex items-center justify-between gap-2 transition-colors ${
                                answered ? 'cursor-default' : 'cursor-pointer'
                              } ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isAnswerOpt && (
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {answered && (
                        <div
                          className={`rounded-xl border p-3 space-y-1 text-xs ${
                            isCorrect
                              ? 'border-[#089981]/30 bg-[#089981]/10 text-[#089981]'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          <div className="font-bold">
                            {isCorrect
                              ? t(lang, 'drillCorrectAnswerMsg')
                              : t(lang, 'drillTryReviewMsg')}
                          </div>
                          {drill.explanation && (
                            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                              {drill.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {/* Section 2: Interactive Pre-Trade Discipline Checklist */}
            <section className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-[#089981]" />
                    <span>{t(lang, 'checklistTitle')}</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t(lang, 'checklistSubtitle')}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-bold text-[#089981]">
                  {checklistProgress}%
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#0B0E14] overflow-hidden">
                <div
                  className="h-full bg-[#089981] transition-all duration-300"
                  style={{ width: `${checklistProgress}%` }}
                />
              </div>

              <div className="space-y-2">
                {DISCIPLINE_RULES.map((rule) => {
                  const checked = checkedRules.includes(rule.id);
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => toggleRuleCheck(rule.id)}
                      className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-start flex items-center gap-3 transition-colors cursor-pointer ${
                        checked
                          ? 'border-[#089981]/40 bg-[#089981]/8 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[#089981] border-[#089981] text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs leading-relaxed">
                        {lang === 'ar' ? rule.ar : rule.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {roomTab === 'members' && (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="max-w-2xl mx-auto space-y-5 pb-8">
            {/* Admin Approval Queue */}
            {isOwner && (
              <section className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#2962FF]" />
                    <span>{t(lang, 'pendingRequestsTitle')}</span>
                  </h2>
                  <span className="text-xs font-mono-tabular font-bold text-[#2962FF]">
                    {joinRequests.length}
                  </span>
                </div>

                {joinRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                    {t(lang, 'noPendingRequests')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {joinRequests.map((req) => {
                      const isBusy = busyActionId === req.userId;
                      return (
                        <div
                          key={req.userId}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <AccountAvatar
                              profile={{
                                displayName: req.displayName,
                                username: req.username,
                                photoURL: req.photoURL,
                                avatarPreset: req.avatarPreset,
                              }}
                              size="sm"
                            />
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {req.displayName}
                              </div>
                              {req.username && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  @{req.username}
                                </div>
                              )}
                              {req.note && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                                  “{req.note}”
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApproveRequest(req)}
                              className="h-9 px-3.5 rounded-xl bg-[#089981] hover:bg-[#07846F] text-white text-xs font-bold cursor-pointer"
                            >
                              {t(lang, 'approveMemberBtn')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRejectRequest(req.userId)}
                              className="h-9 px-3.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-bold cursor-pointer"
                            >
                              {t(lang, 'rejectMemberBtn')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Approved Members Directory */}
            <section className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t(lang, 'groupTabMembers')}
                </h2>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  {members.length}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                {members.map((member) => {
                  const isAdminMember = member.role === 'admin' || member.userId === group.ownerId;
                  return (
                    <div
                      key={member.userId}
                      className="py-2.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AccountAvatar
                          profile={{
                            displayName: member.displayName,
                            username: member.username,
                            photoURL: member.photoURL,
                            avatarPreset: member.avatarPreset,
                          }}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {member.displayName}
                            </span>
                            <span
                              className={`text-[10px] font-bold ${
                                isAdminMember ? 'text-[#2962FF]' : 'text-slate-400'
                              }`}
                            >
                              ·{' '}
                              {isAdminMember
                                ? t(lang, 'groupAdminBadge')
                                : t(lang, 'groupMemberBadge')}
                            </span>
                          </div>
                          {member.username && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              @{member.username}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {member.userId !== currentUid && onReportTarget && (
                          <button
                            type="button"
                            onClick={() =>
                              onReportTarget({
                                targetType: 'user',
                                targetId: member.userId,
                                parentGroupId: group.id,
                                targetAuthorId: member.userId,
                                targetAuthorName: member.displayName,
                                targetAuthorUsername: member.username,
                                targetTitle: group.name,
                                targetExcerpt: '',
                              })
                            }
                            title={t(lang, 'reportAction')}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isOwner && !isAdminMember && (
                          <button
                            type="button"
                            disabled={busyActionId === member.userId}
                            onClick={() => handleLeaveOrRemove(member.userId, false)}
                            className="h-8 px-2.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>{t(lang, 'removeMemberBtn')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Danger Zone for Group Admin */}
            {isOwner && (
              <button
                type="button"
                disabled={busyActionId === group.id}
                onClick={handleDeleteGroup}
                className={`w-full h-11 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  confirmDeleteGroup
                    ? 'bg-rose-500 border-rose-500 text-white'
                    : 'bg-white dark:bg-[#121722] border-rose-500/30 text-rose-500 hover:bg-rose-500/10'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {confirmDeleteGroup
                    ? t(lang, 'confirmDeleteGroup')
                    : t(lang, 'deleteGroupBtn')}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal: Post Group Analysis with Entry/SL/TP & R:R */}
      {postAnalysisOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPostAnalysisOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {t(lang, 'shareGroupAnalysisBtn')}
              </h2>
              <button
                type="button"
                onClick={() => setPostAnalysisOpen(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishGroupAnalysis} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <AnalysisChartPreview
                symbol={gaSymbol}
                timeframe={gaTf}
                direction={gaDir}
                chartBars={gaPreviewBars}
                heightClass="h-36 sm:h-40"
              />

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={gaSymbol}
                  onChange={(e) => setGaSymbol(e.target.value)}
                  className="h-10 px-2.5 rounded-xl text-xs font-mono-tabular font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                >
                  {SYMBOLS_CATALOG.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.displaySymbol}
                    </option>
                  ))}
                </select>
                <select
                  value={gaTf}
                  onChange={(e) => setGaTf(e.target.value as Timeframe)}
                  className="h-10 px-2.5 rounded-xl text-xs font-mono-tabular font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                >
                  {GROUP_TIMEFRAMES.map((tf) => (
                    <option key={tf} value={tf}>
                      {tf}
                    </option>
                  ))}
                </select>
                <select
                  value={gaDir}
                  onChange={(e) => setGaDir(e.target.value as AnalysisDirection)}
                  className="h-10 px-2.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                >
                  <option value="long">{t(lang, 'dirLongLabel')}</option>
                  <option value="short">{t(lang, 'dirShortLabel')}</option>
                  <option value="edu">{t(lang, 'dirEduLabel')}</option>
                </select>
              </div>

              <input
                type="text"
                required
                maxLength={140}
                value={gaTitle}
                onChange={(e) => setGaTitle(e.target.value)}
                placeholder={t(lang, 'analysisTitlePlaceholder')}
                className="w-full h-10 px-3 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={32}
                  value={gaEntry}
                  onChange={(e) => setGaEntry(e.target.value)}
                  placeholder={t(lang, 'groupAnalysisEntry')}
                  className="h-10 px-3 rounded-xl text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                />
                <input
                  type="text"
                  maxLength={32}
                  value={gaSl}
                  onChange={(e) => setGaSl(e.target.value)}
                  placeholder={t(lang, 'groupAnalysisSl')}
                  className="h-10 px-3 rounded-xl text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                />
                <input
                  type="text"
                  maxLength={32}
                  value={gaTp}
                  onChange={(e) => setGaTp(e.target.value)}
                  placeholder={t(lang, 'groupAnalysisTp')}
                  className="h-10 px-3 rounded-xl text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                />
              </div>

              {liveRrPreview && (
                <div className="text-xs font-mono-tabular font-bold text-[#2962FF]">
                  {t(lang, 'riskRewardLabel')}: {liveRrPreview}
                </div>
              )}

              <textarea
                rows={3}
                maxLength={2000}
                value={gaBody}
                onChange={(e) => setGaBody(e.target.value)}
                placeholder={t(lang, 'analysisBodyPlaceholder')}
                className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] resize-none"
              />

              <button
                type="submit"
                disabled={gaBusy || !gaTitle.trim()}
                className="w-full h-11 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {gaBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t(lang, 'shareGroupAnalysisBtn')}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Mentor Review & Endorse */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setReviewTarget(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t(lang, 'mentorReviewBtn')}
              </h3>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reviewApproved}
                  onChange={(e) => setReviewApproved(e.target.checked)}
                  className="w-4 h-4 accent-[#089981]"
                />
                <span>{t(lang, 'approveAnalysisCheck')}</span>
              </label>

              <textarea
                rows={3}
                maxLength={400}
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
                placeholder={t(lang, 'mentorFeedbackPlaceholder')}
                className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] resize-none"
              />

              <button
                type="submit"
                disabled={reviewBusy}
                className="w-full h-11 rounded-xl bg-[#089981] hover:bg-[#07846F] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {reviewBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t(lang, 'saveReviewBtn')}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Skill Drill (Group Admin) */}
      {createDrillOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setCreateDrillOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2638]">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t(lang, 'createDrillBtn')}
              </h3>
              <button
                type="button"
                onClick={() => setCreateDrillOpen(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDrill} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={drillSymbol}
                  onChange={(e) => setDrillSymbol(e.target.value)}
                  className="h-10 px-2.5 rounded-xl text-xs font-mono-tabular font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                >
                  {SYMBOLS_CATALOG.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.displaySymbol}
                    </option>
                  ))}
                </select>
                <select
                  value={drillTf}
                  onChange={(e) => setDrillTf(e.target.value as Timeframe)}
                  className="h-10 px-2.5 rounded-xl text-xs font-mono-tabular font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                >
                  {GROUP_TIMEFRAMES.map((tf) => (
                    <option key={tf} value={tf}>
                      {tf}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t(lang, 'drillQuestionLabel')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={drillQuestion}
                  onChange={(e) => setDrillQuestion(e.target.value)}
                  placeholder={t(lang, 'drillQuestionPlaceholder')}
                  className="w-full h-10 px-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                />
              </div>

              <div className="space-y-2">
                {drillOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctDrillOpt"
                      checked={drillCorrectIdx === idx}
                      onChange={() => setDrillCorrectIdx(idx)}
                      title={t(lang, 'drillCorrectLabel')}
                      className="w-4 h-4 accent-[#089981] shrink-0"
                    />
                    <input
                      type="text"
                      required={idx < 2}
                      maxLength={140}
                      value={opt}
                      onChange={(e) =>
                        setDrillOptions((prev) =>
                          prev.map((val, i) => (i === idx ? e.target.value : val))
                        )
                      }
                      placeholder={`${t(lang, 'drillOptionPlaceholder')} ${idx + 1}`}
                      className="flex-1 h-10 px-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t(lang, 'drillExplanationLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={drillExplanation}
                  onChange={(e) => setDrillExplanation(e.target.value)}
                  placeholder={t(lang, 'drillExplanationPlaceholder')}
                  className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={drillBusy || !drillQuestion.trim()}
                className="w-full h-11 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {drillBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t(lang, 'publishDrillSubmit')}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Group Settings Modal */}
      <CreateGroupModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editingGroup={group}
        isAuthenticated={Boolean(getFirebaseUser())}
        onRequireSignIn={onRequireSignIn}
        onSubmit={handleUpdateGroup}
        lang={lang}
      />
    </div>
  );
};
