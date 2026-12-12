import React, { useMemo, useState } from 'react';
import { BellPlus, Star } from 'lucide-react';
import type {
  AssetCategory,
  Candle,
  Language,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { t } from '../../i18n/translations';
import { calculateEMA, calculateRSI, formatPrice } from '../../utils/indicators';
import { InstrumentIcon, ProviderIcon } from '../common/MarketIcons';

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
  lang: Language;
}

const SparklineSvg: React.FC<{ values: number[]; positive: boolean }> = ({
  values,
  positive,
}) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1e-9);
  const w = 48;
  const h = 18;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0">
      <polyline
        fill="none"
        stroke={positive ? '#089981' : '#F23645'}
        strokeWidth="1.5"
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
  lang,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | 'fav' | AssetCategory>('all');

  const filteredSymbols = useMemo(() => {
    return symbols.filter((s) => {
      if (filterCat === 'all') return true;
      if (filterCat === 'fav') return favorites.includes(s.symbol);
      return s.category === filterCat;
    });
  }, [symbols, filterCat, favorites]);

  const activeMeta = symbols.find((s) => s.symbol === activeSymbol) ?? symbols[0] ?? null;
  const activeQuote = activeMeta ? quotes[activeMeta.symbol] : undefined;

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
    { id: 'all', label: t(lang, 'allAssets') },
    { id: 'stocks', label: t(lang, 'stocks') },
    { id: 'etfs', label: t(lang, 'etfsTab') },
    { id: 'futures', label: t(lang, 'futuresTab') },
    { id: 'forex', label: t(lang, 'forex') },
    { id: 'crypto', label: t(lang, 'crypto') },
    { id: 'indices', label: t(lang, 'indices') },
    { id: 'bonds', label: t(lang, 'bondsTab') },
    { id: 'economy', label: t(lang, 'economyTab') },
    { id: 'options', label: t(lang, 'optionsTab') },
    { id: 'commodities', label: t(lang, 'commodities') },
  ];

  return (
    <aside
      className={
        embedded
          ? 'w-full flex-1 min-h-0 bg-white dark:bg-[#121722] flex flex-col overflow-hidden'
          : 'w-full flex-1 min-h-0 md:w-[310px] shrink-0 border-t md:border-t-0 md:border-s border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] flex flex-col overflow-hidden'
      }
    >
      {/* Watchlist Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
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

      {/* Category Filter Strip */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {cats.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterCat === c.id
                ? 'bg-slate-900 text-white dark:bg-[#2962FF] dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Watchlist Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2638]/70 min-h-[200px]">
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
                    ? 'bg-[#2962FF]/10'
                    : 'hover:bg-slate-50 dark:hover:bg-[#18202F]'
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

      {/* Selected Asset Inspector */}
      {activeMeta && (
      <div className="border-t border-slate-200 dark:border-[#1E2638] p-4 space-y-3.5 bg-slate-50/60 dark:bg-[#0F141E]">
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

        {/* Day Range Bar */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
            <span>{t(lang, 'dayRange')}</span>
            <span dir="ltr" className="font-mono-tabular">
              {formatPrice(dayLow, activeMeta.precision)} – {formatPrice(dayHigh, activeMeta.precision)}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-200 dark:bg-[#1E2638] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2962FF] rounded-full transition-all duration-200"
              style={{ width: `${dayPct}%` }}
            />
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-1 border-t border-slate-200/70 dark:border-[#1E2638]">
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
});
