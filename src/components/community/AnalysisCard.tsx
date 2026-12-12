import React, { useState } from 'react';
import {
  Ban,
  Flag,
  Globe,
  LineChart,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Rocket,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import type { Language, TradingAnalysisItem } from '../../types/market';
import { AccountAvatar } from '../modals/AccountProfileCard';
import { AnalysisChartPreview } from './AnalysisChartPreview';

interface AnalysisCardProps {
  item: TradingAnalysisItem;
  currentUid?: string;
  isAdmin?: boolean;
  isBoosted: boolean;
  isFollowingAuthor: boolean;
  onToggleBoost: (item: TradingAnalysisItem) => void;
  onOpenComments: (item: TradingAnalysisItem) => void;
  onOpenChart: (symbol: string, timeframe: TradingAnalysisItem['timeframe']) => void;
  onToggleFollow?: (item: TradingAnalysisItem) => void;
  onToggleVisibility?: (item: TradingAnalysisItem) => void;
  onDelete?: (item: TradingAnalysisItem) => void;
  onReport?: (item: TradingAnalysisItem) => void;
  onQuickBanAuthor?: (item: TradingAnalysisItem) => void;
  lang: Language;
}

function formatAnalysisDate(ts: number, lang: Language): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return lang === 'ar' ? 'الآن' : 'Just now';
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return lang === 'ar' ? `قبل ${mins} د` : `${mins}m ago`;
  }
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    return lang === 'ar' ? `قبل ${hrs} س` : `${hrs}h ago`;
  }
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export const AnalysisCard: React.FC<AnalysisCardProps> = ({
  item,
  currentUid,
  isAdmin,
  isBoosted,
  isFollowingAuthor,
  onToggleBoost,
  onOpenComments,
  onOpenChart,
  onToggleFollow,
  onToggleVisibility,
  onDelete,
  onReport,
  onQuickBanAuthor,
  lang,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const isOwner = Boolean(currentUid && item.authorId === currentUid);
  const isPrivate = item.visibility === 'private';

  return (
    <article className="bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] rounded-2xl p-4 space-y-3 shadow-xs">
      {/* Header Row matching Screenshot 2 / 4 / 5 */}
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
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {item.authorUsername ? item.authorUsername : item.authorName}
              </span>
              {item.isEditorsPick && (
                <span className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[9px] font-bold">
                  PRO
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatAnalysisDate(item.createdAt, lang)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isPrivate && (
            <span
              title={t(lang, 'postsPrivate')}
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1B2333] text-slate-700 dark:text-slate-200 flex items-center justify-center"
            >
              <Lock className="w-4 h-4" />
            </span>
          )}

          {!isOwner && !isPrivate && onToggleFollow && (
            <button
              type="button"
              onClick={() => onToggleFollow(item)}
              className={`h-8 px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                isFollowingAuthor
                  ? 'bg-slate-100 dark:bg-[#1E2638] text-slate-700 dark:text-slate-200'
                  : 'bg-[#2962FF]/10 text-[#2962FF] hover:bg-[#2962FF]/20'
              }`}
            >
              {isFollowingAuthor ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{t(lang, 'followingBtn')}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'followBtn')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Chart Thumbnail */}
      <AnalysisChartPreview
        symbol={item.symbol}
        timeframe={item.timeframe}
        direction={item.direction}
        chartBars={item.chartBars}
        onClick={() => onOpenChart(item.symbol, item.timeframe)}
      />

      {/* Title & Body */}
      <div className="space-y-1">
        <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
          {item.title}
        </h3>
        {item.body && (
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
            {item.body}
          </p>
        )}
      </div>

      {/* Footer Action Bar: Rocket Boost, Comments, More Menu */}
      <div className="pt-1 flex items-center justify-between gap-2 relative">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isPrivate}
            onClick={() => onToggleBoost(item)}
            className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              isPrivate
                ? 'opacity-50 border-slate-200 dark:border-[#1E2638] text-slate-400 cursor-default'
                : isBoosted
                  ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF] cursor-pointer'
                  : 'border-slate-200 dark:border-[#242F44] bg-white dark:bg-[#0E131D] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#172030] cursor-pointer'
            }`}
          >
            <Rocket className="w-4 h-4" />
            <span className="font-mono-tabular">{item.boostsCount}</span>
          </button>

          <button
            type="button"
            disabled={isPrivate}
            onClick={() => onOpenComments(item)}
            className={`h-9 px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isPrivate
                ? 'opacity-50 text-slate-400 cursor-default'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1B2333] cursor-pointer'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="font-mono-tabular">{item.commentsCount}</span>
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t(lang, 'moreOptions')}
            className="h-9 w-9 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1B2333] flex items-center justify-center cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                className="absolute bottom-10 left-0 rtl:left-0 ltr:right-0 z-30 min-w-44 rounded-xl border border-slate-200 dark:border-[#263047] bg-white dark:bg-[#151C2B] shadow-xl py-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenChart(item.symbol, item.timeframe);
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] flex items-center gap-2 cursor-pointer"
                >
                  <LineChart className="w-3.5 h-3.5 text-[#2962FF]" />
                  <span>{t(lang, 'openOnChartAction')}</span>
                </button>

                {isOwner && onToggleVisibility && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleVisibility(item);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] flex items-center gap-2 cursor-pointer"
                  >
                    {isPrivate ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{t(lang, 'makePublicAction')}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-500" />
                        <span>{t(lang, 'makePrivateAction')}</span>
                      </>
                    )}
                  </button>
                )}

                {!isOwner && !isPrivate && !item.isStarterPick && onReport && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onReport(item);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{t(lang, 'reportAction')}</span>
                  </button>
                )}

                {isAdmin && !isOwner && !item.isStarterPick && onQuickBanAuthor && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onQuickBanAuthor(item);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{t(lang, 'adminQuickBanBtn')}</span>
                  </button>
                )}

                {(isOwner || (isAdmin && !item.isStarterPick)) && onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(item);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isOwner ? t(lang, 'deleteAnalysisAction') : t(lang, 'adminQuickDeleteBtn')}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
};
