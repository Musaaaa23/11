import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  BarChart2,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Flag,
  Flame,
  Globe,
  Heart,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Search,
  Shield,
  Star,
  Trash2,
  TrendingUp,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import type {
  Candle,
  IndicatorConfig,
  IndicatorScriptCategory,
  Language,
  PineScriptItem,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { t } from '../../i18n/translations';
import { COMMUNITY_SCRIPTS } from '../../utils/pineEngine';
import { calculateATR, calculateRSI, formatPrice, formatVolume } from '../../utils/indicators';

interface IndicatorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  indicators: IndicatorConfig;
  favoriteIndicators: string[];
  userScripts: PineScriptItem[];
  publishedCommunityScripts: PineScriptItem[];
  likedScriptIds: string[];
  activeCommunityIds: string[];
  activeMeta: SymbolMeta;
  activeQuote?: TickerQuote;
  candles: Candle[];
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleIndicator: (key: keyof IndicatorConfig) => void;
  onApplyTemplate: (preset: IndicatorConfig) => void;
  onToggleFavoriteIndicator: (id: string) => void;
  onToggleScriptEnabled: (script: PineScriptItem) => void;
  onToggleLikeScript: (script: PineScriptItem) => Promise<void>;
  onOpenPineEditor: (script?: PineScriptItem) => void;
  isAdmin?: boolean;
  onReportScript?: (script: PineScriptItem) => void;
  onAdminDeleteScript?: (script: PineScriptItem) => Promise<void>;
  initialCategory?: ModalCategory;
  lang: Language;
}

type ModalCategory =
  | 'root'
  | 'favorites'
  | 'myScripts'
  | 'technicals'
  | 'financials'
  | 'communityPublished'
  | 'editors'
  | 'top'
  | 'trending';

interface BuiltinIndicatorDef {
  id: string;
  key: keyof IndicatorConfig;
  labelEn: string;
  labelAr: string;
  group: 'overlay' | 'oscillator';
  color: string;
}

const BUILTIN_INDICATORS: BuiltinIndicatorDef[] = [
  { id: 'ind:sma20', key: 'sma20', labelEn: 'SMA (20) — Simple Moving Average', labelAr: 'المتوسط البسيط SMA (20)', group: 'overlay', color: '#F59E0B' },
  { id: 'ind:ema50', key: 'ema50', labelEn: 'EMA (50) — Exponential Moving Average', labelAr: 'المتوسط الأسي EMA (50)', group: 'overlay', color: '#38BDF8' },
  { id: 'ind:ema200', key: 'ema200', labelEn: 'EMA (200) — Long-Term Trend', labelAr: 'المتوسط الأسي EMA (200)', group: 'overlay', color: '#A855F7' },
  { id: 'ind:bollinger', key: 'bollinger', labelEn: 'Bollinger Bands (20, 2)', labelAr: 'نطاقات بولينجر (20, 2)', group: 'overlay', color: '#38BDF8' },
  { id: 'ind:vwap', key: 'vwap', labelEn: 'VWAP — Volume Weighted Average Price', labelAr: 'متوسط السعر المرجح بالحجم VWAP', group: 'overlay', color: '#EC4899' },
  { id: 'ind:supertrend', key: 'supertrend', labelEn: 'Supertrend (10, 3)', labelAr: 'سوبرترند Supertrend (10, 3)', group: 'overlay', color: '#089981' },
  { id: 'ind:volume', key: 'volume', labelEn: 'Volume Histogram', labelAr: 'أعمدة حجم التداول', group: 'overlay', color: '#089981' },
  { id: 'ind:rsi', key: 'rsi', labelEn: 'RSI (14) — Relative Strength Index', labelAr: 'مؤشر القوة النسبية RSI (14)', group: 'oscillator', color: '#A855F7' },
  { id: 'ind:macd', key: 'macd', labelEn: 'MACD (12, 26, 9)', labelAr: 'الماكد MACD (12, 26, 9)', group: 'oscillator', color: '#2962FF' },
  { id: 'ind:stochRsi', key: 'stochRsi', labelEn: 'Stochastic RSI (14, 3, 3)', labelAr: 'ستوكاستيك RSI (14, 3, 3)', group: 'oscillator', color: '#38BDF8' },
  { id: 'ind:atr', key: 'atr', labelEn: 'ATR (14) — Average True Range', labelAr: 'متوسط المدى الحقيقي ATR (14)', group: 'oscillator', color: '#14B8A6' },
];

export const IndicatorsModal: React.FC<IndicatorsModalProps> = ({
  isOpen,
  onClose,
  indicators,
  favoriteIndicators,
  userScripts,
  publishedCommunityScripts,
  likedScriptIds,
  activeCommunityIds,
  activeMeta,
  activeQuote,
  candles,
  user,
  onSignIn,
  onSignOut,
  onToggleIndicator,
  onApplyTemplate,
  onToggleFavoriteIndicator,
  onToggleScriptEnabled,
  onToggleLikeScript,
  onOpenPineEditor,
  isAdmin,
  onReportScript,
  onAdminDeleteScript,
  initialCategory = 'root',
  lang,
}) => {
  const [category, setCategory] = useState<ModalCategory>(initialCategory);
  const [query, setQuery] = useState('');
  const [visFilter, setVisFilter] = useState<'all' | 'public_open' | 'public_protected'>('all');
  const [catFilter, setCatFilter] = useState<'all' | IndicatorScriptCategory>('all');
  const [protectedInfoScript, setProtectedInfoScript] = useState<PineScriptItem | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory);
      setQuery('');
      setVisFilter('all');
      setCatFilter('all');
      setProtectedInfoScript(null);
    }
  }, [isOpen, initialCategory]);

  const allScripts = useMemo(
    () => [...userScripts, ...publishedCommunityScripts, ...COMMUNITY_SCRIPTS],
    [userScripts, publishedCommunityScripts]
  );

  const fundamentals = useMemo(() => {
    const rsiArr = calculateRSI(candles, 14);
    const atrArr = calculateATR(candles, 14);
    const lastRsi = rsiArr[rsiArr.length - 1];
    const lastAtr = atrArr[atrArr.length - 1];
    const lastPrice = activeQuote?.price ?? candles[candles.length - 1]?.close ?? activeMeta.basePrice;
    const atrPct = lastAtr !== null && lastPrice > 0 ? (lastAtr / lastPrice) * 100 : null;
    return { lastRsi, lastAtr, atrPct };
  }, [candles, activeQuote?.price, activeMeta.basePrice]);

  if (!isOpen) return null;

  const isRtl = lang === 'ar';
  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;
  const BackChevron = isRtl ? ChevronRight : ChevronLeft;

  const trimmedQuery = query.trim().toLowerCase();

  const isScriptActive = (s: PineScriptItem) =>
    s.category === 'user' || !s.category ? s.enabled : activeCommunityIds.includes(s.id);

  const renderVisibilityBadge = (script: PineScriptItem) => {
    if (script.visibility === 'public_protected') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-semibold shrink-0">
          <Shield className="w-2.5 h-2.5" />
          <span>{t(lang, 'protectedSourceBadge')}</span>
        </span>
      );
    }
    if (script.visibility === 'public_open') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#089981]/15 text-[#089981] text-[10px] font-semibold shrink-0">
          <Globe className="w-2.5 h-2.5" />
          <span>{t(lang, 'openSourceBadge')}</span>
        </span>
      );
    }
    if (script.category === 'user' || !script.category) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-[#1E2638] text-slate-600 dark:text-slate-300 text-[10px] font-semibold shrink-0">
          <Lock className="w-2.5 h-2.5" />
          <span>{t(lang, 'privateVaultBadge')}</span>
        </span>
      );
    }
    return null;
  };

  const renderBuiltinRow = (ind: BuiltinIndicatorDef) => {
    const active = indicators[ind.key];
    const isFav = favoriteIndicators.includes(ind.id);
    return (
      <div
        key={ind.id}
        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
          active
            ? 'border-[#2962FF] bg-[#2962FF]/10'
            : 'border-slate-200/80 dark:border-[#1E2638] hover:bg-slate-50 dark:hover:bg-[#171E2C]'
        }`}
      >
        <button
          type="button"
          onClick={() => onToggleIndicator(ind.key)}
          className="flex-1 flex items-center gap-2.5 text-start cursor-pointer min-w-0"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: ind.color }}
          />
          <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
            {isRtl ? ind.labelAr : ind.labelEn}
          </span>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {active && <Check className="w-4 h-4 text-[#2962FF]" />}
          <button
            type="button"
            onClick={() => onToggleFavoriteIndicator(ind.id)}
            className={`p-1 rounded-md cursor-pointer ${
              isFav ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
          </button>
        </div>
      </div>
    );
  };

  const renderScriptRow = (script: PineScriptItem) => {
    const active = isScriptActive(script);
    const favKey = `script:${script.id}`;
    const isFav = favoriteIndicators.includes(favKey);
    const isPublishedDoc = script.category === 'community_published';
    const isOwner = Boolean(user && script.authorId && script.authorId === user.uid);
    const isProtectedClosed =
      isPublishedDoc && script.visibility === 'public_protected' && !isOwner;
    const isLiked = likedScriptIds.includes(script.id);

    return (
      <div
        key={`${script.category ?? 'user'}-${script.id}`}
        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
          active
            ? 'border-[#2962FF] bg-[#2962FF]/10'
            : 'border-slate-200/80 dark:border-[#1E2638] hover:bg-slate-50 dark:hover:bg-[#171E2C]'
        }`}
      >
        <button
          type="button"
          onClick={() => onToggleScriptEnabled(script)}
          className="flex-1 flex flex-col items-start text-start min-w-0 cursor-pointer"
        >
          <div className="flex items-center gap-1.5 flex-wrap w-full">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {script.name}
            </span>
            {renderVisibilityBadge(script)}
            {active && (
              <span className="text-[10px] font-bold text-[#2962FF] shrink-0">
                ✓
              </span>
            )}
          </div>
          {script.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {script.description}
            </p>
          )}
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            <span>{script.author ?? (isRtl ? 'نصي البرمجي' : 'Custom')}</span>
            {!isPublishedDoc && script.likes ? (
              <span dir="ltr" className="font-mono-tabular">
                ♥ {script.likes.toLocaleString('en-US')}
              </span>
            ) : null}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isPublishedDoc && (
            <button
              type="button"
              onClick={() => void onToggleLikeScript(script)}
              className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-mono-tabular cursor-pointer ${
                isLiked
                  ? 'text-[#F23645] bg-red-500/10'
                  : 'text-slate-400 hover:text-[#F23645]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#F23645]' : ''}`} />
              <span>{script.likes ?? 0}</span>
            </button>
          )}

          {isProtectedClosed ? (
            <button
              type="button"
              title={t(lang, 'protectedSourceBadge')}
              onClick={() => setProtectedInfoScript(script)}
              className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              title={isOwner || script.category === 'user' ? t(lang, 'editScript') : t(lang, 'cloneAndCustomize')}
              onClick={() => {
                const targetScript =
                  isPublishedDoc && isOwner
                    ? userScripts.find((u) => u.id === script.id) ?? script
                    : script;
                onClose();
                onOpenPineEditor(targetScript);
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#2962FF] hover:bg-[#2962FF]/10 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleFavoriteIndicator(favKey)}
            className={`p-1.5 rounded-lg cursor-pointer ${
              isFav ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
          </button>

          {isPublishedDoc && !isOwner && script.authorId && onReportScript && (
            <button
              type="button"
              title={t(lang, 'reportAction')}
              onClick={() => onReportScript(script)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}

          {isPublishedDoc && isAdmin && onAdminDeleteScript && (
            <button
              type="button"
              title={t(lang, 'adminQuickDeleteBtn')}
              onClick={() => void onAdminDeleteScript(script)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const categoryTitleMap: Record<ModalCategory, string> = {
    root: t(lang, 'indicatorsModalTitle'),
    favorites: t(lang, 'catFavorites'),
    myScripts: t(lang, 'myScripts'),
    technicals: t(lang, 'catTechnicals'),
    financials: t(lang, 'catFinancials'),
    communityPublished: t(lang, 'catCommunityPublished'),
    editors: t(lang, 'catEditorsPicks'),
    top: t(lang, 'catTopScripts'),
    trending: t(lang, 'catTrendingScripts'),
  };

  const matchingBuiltins = BUILTIN_INDICATORS.filter(
    (b) =>
      b.labelAr.toLowerCase().includes(trimmedQuery) ||
      b.labelEn.toLowerCase().includes(trimmedQuery)
  );
  const matchingScripts = allScripts.filter(
    (s) =>
      s.name.toLowerCase().includes(trimmedQuery) ||
      (s.author ?? '').toLowerCase().includes(trimmedQuery) ||
      (s.description ?? '').toLowerCase().includes(trimmedQuery)
  );

  const filteredPublishedScripts = publishedCommunityScripts.filter((s) => {
    if (visFilter !== 'all' && s.visibility !== visFilter) return false;
    if (catFilter !== 'all' && s.scriptCategory !== catFilter) return false;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="relative w-full sm:max-w-lg bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#1E2638] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {category !== 'root' && !trimmedQuery && (
              <button
                type="button"
                onClick={() => setCategory('root')}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
              >
                <BackChevron className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {categoryTitleMap[category]}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                title={t(lang, 'signOutLabel')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#171E2C] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="max-w-[90px] truncate">{user.displayName ?? 'Trader'}</span>
                <LogOut className="w-3 h-3 text-slate-400" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2962FF]/10 text-[#2962FF] text-[11px] font-bold cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                <span>{isRtl ? 'دخول' : 'Sign in'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, 'searchIndicators')}
              className="w-full ps-9 pe-3 py-2 rounded-xl text-sm bg-slate-100/80 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2962FF]"
            />
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {trimmedQuery ? (
            <div className="space-y-2 pt-1">
              {matchingBuiltins.map(renderBuiltinRow)}
              {matchingScripts.map(renderScriptRow)}
              {matchingBuiltins.length === 0 && matchingScripts.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400">
                  {t(lang, 'noResults')}
                </div>
              )}
            </div>
          ) : category === 'root' ? (
            <div className="space-y-1 pt-1">
              {/* Favorites */}
              <button
                type="button"
                onClick={() => setCategory('favorites')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Star className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catFavorites')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {favoriteIndicators.length > 0 && (
                    <span dir="ltr" className="text-xs font-mono-tabular text-slate-400">
                      {favoriteIndicators.length}
                    </span>
                  )}
                  <ForwardChevron className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              {/* My Scripts */}
              <button
                type="button"
                onClick={() => setCategory('myScripts')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <UserIcon className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'myScripts')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="text-xs font-mono-tabular text-slate-400">
                    {userScripts.length}
                  </span>
                  <ForwardChevron className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              {/* Built-in Section */}
              <div className="pt-3 pb-1 px-3 text-xs font-medium text-slate-400">
                {t(lang, 'sectionBuiltIn')}
              </div>

              <button
                type="button"
                onClick={() => setCategory('technicals')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Activity className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catTechnicals')}
                  </span>
                </div>
                <ForwardChevron className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setCategory('financials')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <BarChart2 className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catFinancials')}
                  </span>
                </div>
                <ForwardChevron className="w-4 h-4 text-slate-400" />
              </button>

              {/* Community Section */}
              <div className="pt-3 pb-1 px-3 text-xs font-medium text-slate-400">
                {t(lang, 'sectionCommunity')}
              </div>

              {/* Live Published Community Scripts */}
              <button
                type="button"
                onClick={() => setCategory('communityPublished')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-[#2962FF]" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catCommunityPublished')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="text-xs font-mono-tabular text-[#2962FF] font-semibold">
                    {publishedCommunityScripts.length}
                  </span>
                  <ForwardChevron className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setCategory('editors')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Bookmark className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catEditorsPicks')}
                  </span>
                </div>
                <ForwardChevron className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setCategory('top')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catTopScripts')}
                  </span>
                </div>
                <ForwardChevron className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setCategory('trending')}
                className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#171E2C] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Flame className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t(lang, 'catTrendingScripts')}
                  </span>
                </div>
                <ForwardChevron className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          ) : category === 'favorites' ? (
            <div className="space-y-2 pt-1">
              {BUILTIN_INDICATORS.filter((b) => favoriteIndicators.includes(b.id)).map(renderBuiltinRow)}
              {allScripts
                .filter((s) => favoriteIndicators.includes(`script:${s.id}`))
                .map(renderScriptRow)}
              {favoriteIndicators.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400">
                  {t(lang, 'noFavoriteIndicators')}
                </div>
              )}
            </div>
          ) : category === 'myScripts' ? (
            <div className="space-y-2.5 pt-1">
              {!user && (
                <div className="p-3 rounded-xl border border-[#2962FF]/25 bg-[#2962FF]/5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t(lang, 'signInToPublishHint')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2962FF] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {isRtl ? 'دخول Google' : 'Google Sign in'}
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPineEditor();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'newScript')}</span>
              </button>
              {userScripts.map(renderScriptRow)}
              {userScripts.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  {t(lang, 'noScriptsYet')}
                </div>
              )}
            </div>
          ) : category === 'communityPublished' ? (
            <div className="space-y-2.5 pt-1">
              {/* Visibility & Category Filter Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: t(lang, 'allFilter') },
                    { id: 'public_open', label: t(lang, 'openSourceBadge') },
                    { id: 'public_protected', label: t(lang, 'protectedSourceBadge') },
                  ] as const
                ).map((vf) => (
                  <button
                    key={vf.id}
                    type="button"
                    onClick={() => setVisFilter(vf.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap cursor-pointer shrink-0 ${
                      visFilter === vf.id
                        ? 'bg-[#2962FF] border-[#2962FF] text-white'
                        : 'bg-slate-50 dark:bg-[#0B0E14] border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {vf.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: t(lang, 'allFilter') },
                    { id: 'trend', label: t(lang, 'catTrendOpt') },
                    { id: 'momentum', label: t(lang, 'catMomentumOpt') },
                    { id: 'volatility', label: t(lang, 'catVolatilityOpt') },
                    { id: 'volume', label: t(lang, 'catVolumeOpt') },
                    { id: 'strategy', label: t(lang, 'catStrategyOpt') },
                  ] as const
                ).map((cf) => (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => setCatFilter(cf.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border whitespace-nowrap cursor-pointer shrink-0 ${
                      catFilter === cf.id
                        ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                        : 'border-slate-200 dark:border-[#1E2638] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {cf.label}
                  </button>
                ))}
              </div>

              {filteredPublishedScripts.map(renderScriptRow)}
              {filteredPublishedScripts.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400 px-4">
                  {t(lang, 'noCommunityPublishedYet')}
                </div>
              )}
            </div>
          ) : category === 'technicals' ? (
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {t(lang, 'overlayIndicators')}
                </div>
                <div className="space-y-1.5">
                  {BUILTIN_INDICATORS.filter((b) => b.group === 'overlay').map(renderBuiltinRow)}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {t(lang, 'oscillators')}
                </div>
                <div className="space-y-1.5">
                  {BUILTIN_INDICATORS.filter((b) => b.group === 'oscillator').map(renderBuiltinRow)}
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-[#1E2638]">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {t(lang, 'indicatorTemplates')}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    {
                      label: t(lang, 'templateSwing'),
                      preset: { sma20: false, ema50: true, ema200: true, bollinger: false, vwap: false, supertrend: true, volume: true, rsi: true, macd: false, stochRsi: false, atr: false },
                    },
                    {
                      label: t(lang, 'templateMomentum'),
                      preset: { sma20: true, ema50: false, ema200: false, bollinger: false, vwap: true, supertrend: false, volume: true, rsi: false, macd: true, stochRsi: true, atr: false },
                    },
                    {
                      label: t(lang, 'templateBollinger'),
                      preset: { sma20: false, ema50: false, ema200: false, bollinger: true, vwap: false, supertrend: false, volume: true, rsi: true, macd: false, stochRsi: false, atr: true },
                    },
                    {
                      label: t(lang, 'templateClean'),
                      preset: { sma20: false, ema50: false, ema200: false, bollinger: false, vwap: false, supertrend: false, volume: false, rsi: false, macd: false, stochRsi: false, atr: false },
                    },
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        onApplyTemplate(tpl.preset);
                        onClose();
                      }}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] hover:border-[#2962FF] text-xs font-semibold text-start text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : category === 'financials' ? (
            <div className="space-y-3 pt-1">
              <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
                {t(lang, 'fundamentalsHint')}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                  <div className="text-[11px] text-slate-500">{t(lang, 'marketCapVol')}</div>
                  <div dir="ltr" className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {activeMeta.marketCapOrVol}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                  <div className="text-[11px] text-slate-500">{t(lang, 'volume')} (24h)</div>
                  <div dir="ltr" className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {activeQuote ? formatVolume(activeQuote.volume24h) : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                  <div className="text-[11px] text-slate-500">ATR (14)</div>
                  <div dir="ltr" className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {fundamentals.lastAtr !== null
                      ? `${formatPrice(fundamentals.lastAtr, activeMeta.precision)} (${fundamentals.atrPct?.toFixed(2) ?? '0'}%)`
                      : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                  <div className="text-[11px] text-slate-500">RSI (14)</div>
                  <div dir="ltr" className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {fundamentals.lastRsi !== null ? fundamentals.lastRsi.toFixed(1) : '—'}
                  </div>
                </div>
                <div className="col-span-2 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                  <div className="text-[11px] text-slate-500">{t(lang, 'range52w')}</div>
                  <div dir="ltr" className="text-sm font-mono-tabular font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {formatPrice(activeMeta.week52Low, activeMeta.precision)} — {formatPrice(activeMeta.week52High, activeMeta.precision)}
                  </div>
                </div>
              </div>
              {renderBuiltinRow(BUILTIN_INDICATORS.find((b) => b.key === 'volume')!)}
              {renderBuiltinRow(BUILTIN_INDICATORS.find((b) => b.key === 'vwap')!)}
              {renderBuiltinRow(BUILTIN_INDICATORS.find((b) => b.key === 'atr')!)}
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {COMMUNITY_SCRIPTS.filter((s) => s.category === category).map(renderScriptRow)}
            </div>
          )}
        </div>

        {/* Protected Script Info Modal Overlay */}
        {protectedInfoScript && (
          <div
            className="absolute inset-0 z-20 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setProtectedInfoScript(null)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] p-4 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-500">
                  <Shield className="w-5 h-5" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t(lang, 'protectedSourceNoticeTitle')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setProtectedInfoScript(null)}
                  className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {protectedInfoScript.name} — <span className="text-slate-400 font-normal">{protectedInfoScript.author}</span>
              </div>
              {protectedInfoScript.description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {protectedInfoScript.description}
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-xl p-2.5">
                {t(lang, 'protectedSourceNoticeBody')}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!isScriptActive(protectedInfoScript)) {
                    onToggleScriptEnabled(protectedInfoScript);
                  }
                  setProtectedInfoScript(null);
                }}
                className="w-full py-2.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer"
              >
                {isScriptActive(protectedInfoScript)
                  ? t(lang, 'activeOnChart')
                  : t(lang, 'addToChart')}
              </button>
            </div>
          </div>
        )}

        {/* Sticky Footer launching Pine Script Editor */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#0B0E14] shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPineEditor();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#2962FF]/40 bg-[#2962FF]/10 hover:bg-[#2962FF] text-[#2962FF] hover:text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Code2 className="w-4 h-4" />
            <span>{t(lang, 'openPineEditor')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
