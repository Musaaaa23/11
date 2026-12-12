import React, { useMemo, useState } from 'react';
import { Bell, BellPlus, Briefcase, Calendar, Newspaper, Search, Star } from 'lucide-react';
import type {
  AccountProfile,
  AssetCategory,
  Candle,
  Language,
  PaperPosition,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { t } from '../../i18n/translations';
import { calculateEMA, calculateRSI, formatPrice } from '../../utils/indicators';
import { InstrumentIcon, ProviderIcon } from '../common/MarketIcons';
import { M5_HERO_MARKETS_SRC, M5HeaderLockup } from '../common/M5BrandMark';
import { AccountAvatar } from '../modals/AccountProfileCard';

interface WatchlistSidebarProps {
  symbols: SymbolMeta[];
  quotes: Record<string, TickerQuote>;
  activeSymbol: string;
  activeCandles: Candle[];
  favorites: string[];
  onToggleFavorite: (symbol: string) => void;
  onSelectSymbol: (symbol: string) => void;
  onOpenAlertModal: () => void;
  embedded?: boolean;
  // M-5 Home Hub props (used when full-screen on mobile)
  paperBalance?: number;
  paperPositions?: PaperPosition[];
  activeAlertsCount?: number;
  profile?: AccountProfile | null;
  onOpenSearch?: () => void;
  onOpenAlertsTab?: () => void;
  onOpenProfileOrAuth?: () => void;
  onOpenBrokersModal?: () => void;
  onOpenCalendar?: () => void;
  onOpenNews?: () => void;
  onOpenPaperTrading?: () => void;
  lang: Language;
}

const SparklineSvg: React.FC<{ values: number[]; positive: boolean; strokeOverride?: string; width?: number; height?: number }> = ({
  values,
  positive,
  strokeOverride,
  width = 48,
  height = 18,
}) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1e-9);
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={strokeOverride ?? (positive ? '#089981' : '#F23645')}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

export const WatchlistSidebar: React.FC<WatchlistSidebarProps> = React.memo(({
  symbols,
  quotes,
  activeSymbol,
  activeCandles,
  favorites,
  onToggleFavorite,
  onSelectSymbol,
  onOpenAlertModal,
  embedded = false,
  paperBalance = 100000,
  paperPositions = [],
  activeAlertsCount = 0,
  profile,
  onOpenSearch,
  onOpenAlertsTab,
  onOpenProfileOrAuth,
  onOpenBrokersModal,
  onOpenCalendar,
  onOpenNews,
  onOpenPaperTrading,
  lang,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | 'fav' | AssetCategory>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredSymbols = useMemo(() => {
    return symbols.filter((s) => {
      if (filterCat === 'all') return true;
      if (filterCat === 'fav') return favorites.includes(s.symbol);
      return s.category === filterCat;
    });
  }, [symbols, filterCat, favorites]);

  const featuredTrio = useMemo(() => {
    const preferredOrder = ['XAUUSD', 'BTCUSDT', 'USOIL'];
    const picked: SymbolMeta[] = [];
    for (const sym of preferredOrder) {
      const found = symbols.find((s) => s.symbol === sym);
      if (found) picked.push(found);
    }
    for (const s of symbols) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.symbol === s.symbol)) picked.push(s);
    }
    return picked;
  }, [symbols]);

  const activeMeta = symbols.find((s) => s.symbol === activeSymbol) ?? symbols[0] ?? null;
  const activeQuote = activeMeta ? quotes[activeMeta.symbol] : undefined;

  const unrealizedPnl = useMemo(() => {
    return paperPositions.reduce((acc, pos) => {
      const cur = quotes[pos.symbol]?.price ?? pos.entryPrice;
      const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
      return acc + diff * pos.qty;
    }, 0);
  }, [paperPositions, quotes]);

  const totalEquity = paperBalance + unrealizedPnl;
  const equityPct = paperBalance > 0 ? (unrealizedPnl / paperBalance) * 100 : 0;

  const technicals = useMemo(() => {
    if (activeCandles.length < 30) {
      return { rsi: null, bias: 'neutral' as const };
    }
    const rsiArr = calculateRSI(activeCandles, 14);
    const ema20Arr = calculateEMA(activeCandles, 20);
    const ema50Arr = calculateEMA(activeCandles, 50);
    const lastRsi = rsiArr[rsiArr.length - 1];
    const lastClose = activeCandles[activeCandles.length - 1].close;
    const e20 = ema20Arr[ema20Arr.length - 1];
    const e50 = ema50Arr[ema50Arr.length - 1];

    let bias: 'bullish' | 'bearish' | 'neutral' = 'neutral';
    if (e20 !== null && e50 !== null) {
      if (lastClose > e20 && e20 > e50) bias = 'bullish';
      else if (lastClose < e20 && e20 < e50) bias = 'bearish';
    }
    return { rsi: lastRsi, bias };
  }, [activeCandles]);

  const dayLow = activeQuote?.low24h ?? (activeMeta ? activeMeta.basePrice * 0.985 : 0);
  const dayHigh = activeQuote?.high24h ?? (activeMeta ? activeMeta.basePrice * 1.015 : 0);
  const currentPrice = activeQuote?.price ?? activeMeta?.basePrice ?? 0;
  const dayPct = activeMeta
    ? Math.max(
        0,
        Math.min(100, ((currentPrice - dayLow) / Math.max(dayHigh - dayLow, 1e-9)) * 100)
      )
    : 0;

  const cats: { id: 'all' | 'fav' | AssetCategory; label: string }[] = [
    { id: 'all', label: t(lang, 'overviewTab') },
    { id: 'fav', label: t(lang, 'filterFavorites') },
    { id: 'commodities', label: t(lang, 'commodities') },
    { id: 'crypto', label: t(lang, 'crypto') },
    { id: 'forex', label: t(lang, 'forex') },
    { id: 'stocks', label: t(lang, 'stocks') },
    { id: 'indices', label: t(lang, 'indices') },
    { id: 'futures', label: t(lang, 'futuresTab') },
  ];

  // Compact Desktop Watchlist Sidebar Rail
  if (embedded) {
    return (
      <aside className="w-full flex-1 min-h-0 bg-white dark:bg-[#0A101E] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1B2845] flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-wide text-slate-700 dark:text-slate-100">
            {t(lang, 'watchlist')}
          </h2>
          <button
            type="button"
            onClick={() => setFilterCat((prev) => (prev === 'fav' ? 'all' : 'fav'))}
            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              filterCat === 'fav'
                ? 'bg-amber-500/15 text-amber-500'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={filterCat === 'fav' ? 'currentColor' : 'none'} />
            <span>{favorites.length}</span>
          </button>
        </div>

        <div className="px-3 py-2 border-b border-slate-200 dark:border-[#1B2845] flex items-center gap-1 overflow-x-auto no-scrollbar">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilterCat(c.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterCat === c.id
                  ? 'bg-slate-900 text-white dark:bg-[#2962FF] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#131D34]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1B2845]/70 min-h-[200px]">
          {filteredSymbols.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'noResults')}
            </div>
          ) : (
            filteredSymbols.map((item) => {
              const q = quotes[item.symbol];
              const isSelected = item.symbol === activeSymbol;
              const isFav = favorites.includes(item.symbol);
              const isUp = (q?.changePercent ?? 0) >= 0;
              const providerName = item.provider ?? item.exchange;
              return (
                <div
                  key={item.symbol}
                  onClick={() => onSelectSymbol(item.symbol)}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#2962FF]/12'
                      : 'hover:bg-slate-50 dark:hover:bg-[#111B30]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      aria-label="Favorite"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.symbol);
                      }}
                      className={`p-0.5 rounded transition-colors cursor-pointer ${
                        isFav
                          ? 'text-amber-500'
                          : 'text-slate-300 dark:text-slate-600 hover:text-slate-500'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                    <InstrumentIcon
                      symbol={item.symbol}
                      displaySymbol={item.displaySymbol}
                      badgeColor={item.badgeColor}
                      sizeClass="w-7 h-7"
                    />
                    <div className="min-w-0">
                      <div
                        dir="ltr"
                        className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
                      >
                        {item.displaySymbol}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[130px] sm:max-w-[170px]">
                        <ProviderIcon provider={providerName} sizeClass="w-3.5 h-3.5" />
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {providerName}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="truncate">{lang === 'ar' ? item.nameAr : item.nameEn}</span>
                      </div>
                    </div>
                  </div>

                  {q && <SparklineSvg values={q.sparkline} positive={isUp} />}

                  <div dir="ltr" className="text-right shrink-0">
                    <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {q ? formatPrice(q.price, item.precision) : '—'}
                    </div>
                    <div
                      className={`font-mono-tabular text-[11px] font-medium ${
                        isUp ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {q ? `${isUp ? '+' : ''}${q.changePercent.toFixed(2)}%` : '0.00%'}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {activeMeta && (
          <div className="border-t border-slate-200 dark:border-[#1B2845] p-4 space-y-3.5 bg-slate-50/70 dark:bg-[#070C17]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <InstrumentIcon
                  symbol={activeMeta.symbol}
                  displaySymbol={activeMeta.displaySymbol}
                  badgeColor={activeMeta.badgeColor}
                  sizeClass="w-8 h-8"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100"
                    >
                      {activeMeta.displaySymbol}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <ProviderIcon provider={activeMeta.provider ?? activeMeta.exchange} sizeClass="w-3.5 h-3.5" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {activeMeta.provider ?? activeMeta.exchange}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {lang === 'ar' ? activeMeta.nameAr : activeMeta.nameEn}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAlertModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2962FF] bg-[#2962FF]/10 hover:bg-[#2962FF]/20 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BellPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'createAlert')}</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>{t(lang, 'dayRange')}</span>
                <span dir="ltr" className="font-mono-tabular">
                  {formatPrice(dayLow, activeMeta.precision)} – {formatPrice(dayHigh, activeMeta.precision)}
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 dark:bg-[#1B2845] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2962FF] rounded-full transition-all duration-200"
                  style={{ width: `${dayPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-1 border-t border-slate-200/70 dark:border-[#1B2845]">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(lang, 'range52w')}
                </div>
                <div dir="ltr" className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {formatPrice(activeMeta.week52Low, activeMeta.precision)} –{' '}
                  {formatPrice(activeMeta.week52High, activeMeta.precision)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(lang, 'marketCapVol')}
                </div>
                <div dir="ltr" className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {activeMeta.marketCapOrVol}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(lang, 'rsiLabel')}
                </div>
                <div dir="ltr" className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                  {technicals.rsi !== null ? technicals.rsi.toFixed(1) : '—'}
                  {technicals.rsi !== null && (
                    <span className="text-[10px] font-normal text-slate-500 ml-1">
                      (
                      {technicals.rsi >= 70
                        ? t(lang, 'overbought')
                        : technicals.rsi <= 30
                          ? t(lang, 'oversold')
                          : t(lang, 'neutral')}
                      )
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(lang, 'trendLabel')}
                </div>
                <div
                  className={`font-semibold ${
                    technicals.bias === 'bullish'
                      ? 'text-[#089981]'
                      : technicals.bias === 'bearish'
                        ? 'text-[#F23645]'
                        : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(lang, technicals.bias)}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>
    );
  }

  // Full Mobile M-5 Home & Watchlist Hub
  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8FAFC] dark:bg-[#060A13] px-3.5 pt-3 pb-6">
      <div className="max-w-2xl mx-auto space-y-3.5">
        {/* M-5 Top Header Bar */}
        <div className="flex items-center justify-between gap-3">
          <M5HeaderLockup lang={lang} showSubtitle />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t(lang, 'searchSymbols')}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#111B30] transition-colors cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenAlertsTab ?? onOpenAlertModal}
              aria-label={t(lang, 'navAlerts')}
              className="relative min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#111B30] transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {activeAlertsCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#F23645]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfileOrAuth}
              aria-label={t(lang, 'profileTitle')}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer"
            >
              {profile ? (
                <AccountAvatar profile={profile} size="sm" />
              ) : (
                <span className="w-9 h-9 rounded-full m5-surface-blue flex items-center justify-center text-xs font-extrabold text-[#2962FF] dark:text-sky-400">
                  M5
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Total Capital / Paper Equity Card */}
        <button
          type="button"
          onClick={onOpenPaperTrading}
          className="w-full rounded-2xl m5-surface px-4 py-3.5 text-start transition-colors hover:border-[#2962FF]/50 cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t(lang, 'totalCapitalLabel')}
          </div>
          <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
            <span
              dir="ltr"
              className="text-2xl font-extrabold font-mono-tabular tracking-tight text-slate-900 dark:text-white"
            >
              ${totalEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span
              dir="ltr"
              className={`text-xs font-mono-tabular font-bold ${
                unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
              }`}
            >
              {unrealizedPnl >= 0 ? '+' : ''}
              {equityPct.toFixed(2)}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'todayChangeLabel')}
            </span>
          </div>
        </button>

        {/* 3 M-5 Action Tiles: Brokers (Gold) / Calendar (Cobalt) / Market News (Crimson) */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={onOpenBrokersModal}
            className="min-h-[82px] rounded-2xl m5-surface-gold p-3 flex flex-col items-center justify-center gap-2 text-center hover:brightness-110 transition-all cursor-pointer"
          >
            <Briefcase className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <span className="text-xs font-bold text-slate-900 dark:text-amber-100 whitespace-nowrap">
              {t(lang, 'brokersBtn')}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="min-h-[82px] rounded-2xl m5-surface-blue p-3 flex flex-col items-center justify-center gap-2 text-center hover:brightness-110 transition-all cursor-pointer"
          >
            <Calendar className="w-5 h-5 text-[#2962FF] dark:text-sky-400" />
            <span className="text-xs font-bold text-slate-900 dark:text-sky-100 whitespace-nowrap">
              {t(lang, 'calendarBtn')}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNews}
            className="min-h-[82px] rounded-2xl m5-surface-crimson p-3 flex flex-col items-center justify-center gap-2 text-center hover:brightness-110 transition-all cursor-pointer"
          >
            <Newspaper className="w-5 h-5 text-[#F23645] dark:text-rose-400" />
            <span className="text-xs font-bold text-slate-900 dark:text-rose-100 whitespace-nowrap">
              {t(lang, 'newsBtn')}
            </span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {cats.map((c) => {
            const isActive = filterCat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterCat(c.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#2962FF] text-white border-[#2962FF] shadow-sm'
                    : 'bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-[#1B2845] hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* M-5 Featured 3-Asset Showcase Hero Card (Dragon + Bull + Bear Backdrop) */}
        {featuredTrio.length > 0 && (
          <div className="relative rounded-2xl overflow-hidden border border-sky-400/30 bg-[#060A13] shadow-lg">
            {!heroImgFailed && (
              <img
                src={M5_HERO_MARKETS_SRC}
                alt="M-5 Markets"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#060A13]/55 via-[#070C18]/68 to-[#060A13]/92" />

            <div className="relative z-10 p-3.5 grid grid-cols-3 gap-2">
              {featuredTrio.map((item, idx) => {
                const q = quotes[item.symbol];
                const isUp = (q?.changePercent ?? 0) >= 0;
                const priceVal = q?.price ?? item.basePrice;
                const sparkCol = idx === 1 ? '#38BDF8' : isUp ? '#089981' : '#F23645';

                return (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => onSelectSymbol(item.symbol)}
                    className="rounded-xl bg-[#070C18]/75 hover:bg-[#0B1328]/90 border border-white/10 hover:border-sky-400/45 p-2.5 flex flex-col items-center text-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <InstrumentIcon
                      symbol={item.symbol}
                      displaySymbol={item.displaySymbol}
                      badgeColor={item.badgeColor}
                      sizeClass="w-8 h-8"
                    />
                    <div dir="ltr" className="font-mono-tabular text-[11px] font-bold text-slate-200 truncate max-w-full">
                      {item.displaySymbol}
                    </div>
                    <div dir="ltr" className="font-mono-tabular text-xs font-extrabold text-white truncate max-w-full">
                      ${formatPrice(priceVal, item.precision)}
                    </div>
                    <div
                      dir="ltr"
                      className={`font-mono-tabular text-[10px] font-bold ${
                        isUp ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {q ? `${isUp ? '+' : ''}${q.changePercent.toFixed(2)}%` : '+0.00%'}
                    </div>
                    {q?.sparkline && (
                      <div className="pt-0.5">
                        <SparklineSvg
                          values={q.sparkline}
                          positive={isUp}
                          strokeOverride={sparkCol}
                          width={64}
                          height={20}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Featured Watchlist List Section */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t(lang, 'favoriteWatchlistHeading')}
            </h2>
            <button
              type="button"
              onClick={onOpenSearch}
              className="text-xs font-semibold text-[#2962FF] dark:text-sky-400 hover:underline cursor-pointer"
            >
              {t(lang, 'editWatchlistBtn')}
            </button>
          </div>

          <div className="space-y-2">
            {filteredSymbols.length === 0 ? (
              <div className="rounded-2xl m5-surface py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'noResults')}
              </div>
            ) : (
              filteredSymbols.map((item) => {
                const q = quotes[item.symbol];
                const isSelected = item.symbol === activeSymbol;
                const isFav = favorites.includes(item.symbol);
                const isUp = (q?.changePercent ?? 0) >= 0;
                const providerName = item.provider ?? item.exchange;
                const sparkStroke = item.symbol === 'BTCUSDT' && isUp ? '#38BDF8' : undefined;

                return (
                  <div
                    key={item.symbol}
                    onClick={() => onSelectSymbol(item.symbol)}
                    className={`rounded-2xl m5-surface px-3.5 py-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'ring-1 ring-[#2962FF] dark:border-sky-400/50'
                        : 'hover:border-[#2962FF]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        aria-label="Favorite"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.symbol);
                        }}
                        className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                          isFav
                            ? 'text-amber-500'
                            : 'text-slate-300 dark:text-slate-600 hover:text-slate-500'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                      </button>

                      <InstrumentIcon
                        symbol={item.symbol}
                        displaySymbol={item.displaySymbol}
                        badgeColor={item.badgeColor}
                        sizeClass="w-9 h-9"
                      />

                      <div className="min-w-0">
                        <div
                          dir="ltr"
                          className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white truncate"
                        >
                          {item.displaySymbol}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          <span className="truncate">{lang === 'ar' ? item.nameAr : item.nameEn}</span>
                          <span aria-hidden="true">·</span>
                          <ProviderIcon provider={providerName} sizeClass="w-3 h-3" />
                          <span className="font-semibold text-slate-600 dark:text-slate-300">
                            {providerName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {q && (
                      <SparklineSvg
                        values={q.sparkline}
                        positive={isUp}
                        strokeOverride={sparkStroke}
                        width={60}
                        height={22}
                      />
                    )}

                    <div dir="ltr" className="text-right shrink-0">
                      <div className="font-mono-tabular text-sm font-extrabold text-slate-900 dark:text-white">
                        ${q ? formatPrice(q.price, item.precision) : formatPrice(item.basePrice, item.precision)}
                      </div>
                      <div
                        className={`font-mono-tabular text-xs font-bold ${
                          isUp ? 'text-[#089981]' : 'text-[#F23645]'
                        }`}
                      >
                        {q ? `${isUp ? '+' : ''}${q.changePercent.toFixed(2)}%` : '0.00%'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
});
