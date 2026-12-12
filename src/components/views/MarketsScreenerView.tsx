import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Newspaper,
  Search,
  Star,
  Table2,
  X,
} from 'lucide-react';
import type {
  AssetCategory,
  Language,
  MarketInsight,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { ECONOMIC_EVENTS, MARKET_INSIGHTS } from '../../services/marketData';
import { t } from '../../i18n/translations';
import { formatPrice, formatVolume } from '../../utils/indicators';
import { InstrumentIcon, ProviderIcon } from '../common/MarketIcons';

interface MarketsScreenerViewProps {
  symbols: SymbolMeta[];
  quotes: Record<string, TickerQuote>;
  favorites: string[];
  onToggleFavorite: (symbol: string) => void;
  onOpenChart: (symbol: string) => void;
  onOpenSearch?: () => void;
  lang: Language;
}

type ExploreTab =
  | 'overview'
  | 'stocks'
  | 'etfs'
  | 'futures'
  | 'forex'
  | 'crypto'
  | 'indices'
  | 'bonds'
  | 'economy'
  | 'options'
  | 'commodities';

type StockRegion = 'all' | 'saudi' | 'us';
type SortKey = 'symbol' | 'price' | 'changePercent' | 'volume24h';

const SparklineMini: React.FC<{ values: number[]; isUp: boolean; id: string }> = ({
  values,
  isUp,
  id,
}) => {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1e-9);
  const w = 112;
  const h = 34;

  const pts = values.map((v, idx) => {
    const x = (idx / (values.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${pts.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
  const strokeCol = isUp ? '#089981' : '#F23645';
  const gradId = `spark-${id.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-9 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeCol} stopOpacity={0.28} />
          <stop offset="100%" stopColor={strokeCol} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeCol}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const MarketsScreenerView: React.FC<MarketsScreenerViewProps> = ({
  symbols,
  quotes,
  favorites,
  onToggleFavorite,
  onOpenChart,
  onOpenSearch,
  lang,
}) => {
  const isRtl = lang === 'ar';
  const [viewMode, setViewMode] = useState<'explore' | 'table'>('explore');
  const [activeMarketTab, setActiveMarketTab] = useState<ExploreTab>('overview');
  const [stockRegion, setStockRegion] = useState<StockRegion>('all');
  const [activeSheet, setActiveSheet] = useState<'calendar' | 'brokers' | 'allNews' | null>(null);
  const [selectedNews, setSelectedNews] = useState<MarketInsight | null>(null);

  // Screener Table state
  const [query, setQuery] = useState('');
  const [tableCategory, setTableCategory] = useState<'all' | 'fav' | AssetCategory>('all');
  const [sortKey, setSortKey] = useState<SortKey>('changePercent');
  const [sortAsc, setSortAsc] = useState(false);

  const marketTabs: { id: ExploreTab; label: string }[] = [
    { id: 'overview', label: t(lang, 'overviewTab') },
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

  const exploreCards = useMemo(() => {
    if (activeMarketTab === 'overview') {
      return symbols.slice(0, 10);
    }
    if (activeMarketTab === 'stocks') {
      return symbols.filter((s) => {
        if (s.category !== 'stocks') return false;
        if (stockRegion === 'saudi') return s.exchange === 'TADAWUL';
        if (stockRegion === 'us') return s.exchange === 'NASDAQ' || s.exchange === 'NYSE';
        return true;
      });
    }
    if (activeMarketTab === 'crypto') return symbols.filter((s) => s.category === 'crypto');
    if (activeMarketTab === 'futures') return symbols.filter((s) => s.category === 'futures');
    if (activeMarketTab === 'commodities') return symbols.filter((s) => s.category === 'commodities');
    if (activeMarketTab === 'forex') return symbols.filter((s) => s.category === 'forex');
    if (activeMarketTab === 'indices') return symbols.filter((s) => s.category === 'indices');
    if (activeMarketTab === 'bonds') return symbols.filter((s) => s.category === 'bonds');
    if (activeMarketTab === 'etfs') return symbols.filter((s) => s.category === 'etfs');
    if (activeMarketTab === 'options') return symbols.filter((s) => s.category === 'options');
    // economy
    return symbols.filter((s) => s.category === 'economy');
  }, [symbols, activeMarketTab, stockRegion]);

  // Table filter & sorting
  const tableCats: { id: 'all' | 'fav' | AssetCategory; label: string }[] = [
    { id: 'all', label: t(lang, 'allAssets') },
    { id: 'fav', label: t(lang, 'filterFavorites') },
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

  const rows = useMemo(() => {
    const raw = query.trim();
    const q = raw.toLowerCase();
    const list = symbols.filter((s) => {
      if (tableCategory === 'fav' && !favorites.includes(s.symbol)) return false;
      if (tableCategory !== 'all' && tableCategory !== 'fav' && s.category !== tableCategory)
        return false;
      if (!q) return true;
      const prov = (s.provider ?? s.exchange).toLowerCase();
      return (
        s.symbol.toLowerCase().includes(q) ||
        s.displaySymbol.toLowerCase().includes(q) ||
        s.nameAr.includes(raw) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.exchange.toLowerCase().includes(q) ||
        prov.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const qa = quotes[a.symbol];
      const qb = quotes[b.symbol];
      let cmp = 0;
      if (sortKey === 'symbol') cmp = a.displaySymbol.localeCompare(b.displaySymbol);
      else if (sortKey === 'price') cmp = (qa?.price ?? 0) - (qb?.price ?? 0);
      else if (sortKey === 'changePercent') cmp = (qa?.changePercent ?? 0) - (qb?.changePercent ?? 0);
      else if (sortKey === 'volume24h') cmp = (qa?.volume24h ?? 0) - (qb?.volume24h ?? 0);
      return sortAsc ? cmp : -cmp;
    });
  }, [symbols, quotes, tableCategory, favorites, query, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortAsc ? (
      <ArrowUp className="w-3 h-3 inline ms-1" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ms-1" />
    );
  };

  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="flex-1 overflow-y-auto bg-white dark:bg-[#0B0E14]">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-8 pt-3 pb-8 space-y-5">
        {/* Top Row: Search Trigger & View Switch */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (onOpenSearch) onOpenSearch();
              else setViewMode('table');
            }}
            aria-label={t(lang, 'searchSymbols')}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#121722] transition-colors cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'explore' ? 'table' : 'explore'))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#121722] hover:bg-slate-200/70 dark:hover:bg-[#1A2130] transition-colors cursor-pointer"
          >
            {viewMode === 'explore' ? (
              <>
                <Table2 className="w-4 h-4" />
                <span>{t(lang, 'tableViewLabel')}</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-4 h-4" />
                <span>{t(lang, 'cardsViewLabel')}</span>
              </>
            )}
          </button>
        </div>

        {viewMode === 'explore' ? (
          <>
            {/* 3 Quick Action Cards Row (News, Calendar, Brokers) matching Screenshots 3-5 */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              <button
                type="button"
                onClick={() => setActiveSheet('allNews')}
                className="flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-2xl bg-slate-100/90 dark:bg-[#121722] hover:bg-slate-200/70 dark:hover:bg-[#1A2130] transition-colors cursor-pointer"
              >
                <Newspaper className="w-5 h-5 text-slate-800 dark:text-slate-100" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {t(lang, 'newsBtn')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('calendar')}
                className="flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-2xl bg-slate-100/90 dark:bg-[#121722] hover:bg-slate-200/70 dark:hover:bg-[#1A2130] transition-colors cursor-pointer"
              >
                <Calendar className="w-5 h-5 text-slate-800 dark:text-slate-100" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {t(lang, 'calendarBtn')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('brokers')}
                className="flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-2xl bg-slate-100/90 dark:bg-[#121722] hover:bg-slate-200/70 dark:hover:bg-[#1A2130] transition-colors cursor-pointer"
              >
                <Briefcase className="w-5 h-5 text-slate-800 dark:text-slate-100" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {t(lang, 'brokersBtn')}
                </span>
              </button>
            </div>

            {/* Horizontal Market Category Tabs matching Screenshots 3-5 */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {marketTabs.map((tab) => {
                  const isActive = activeMarketTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveMarketTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-slate-100 dark:bg-[#1E2638] text-slate-900 dark:text-slate-100'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.id === 'stocks' && isActive && (
                        <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Stocks Region Switcher (All / Saudi / US) matching Screenshot 4 */}
              {activeMarketTab === 'stocks' && (
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: t(lang, 'allStocksOpt') },
                      { id: 'saudi', label: `🇸🇦 ${t(lang, 'saudiStocksOpt')}` },
                      { id: 'us', label: `🇺🇸 ${t(lang, 'usStocksOpt')}` },
                    ] as { id: StockRegion; label: string }[]
                  ).map((reg) => (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => setStockRegion(reg.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        stockRegion === reg.id
                          ? 'bg-[#2962FF]/12 text-[#2962FF]'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#121722]'
                      }`}
                    >
                      {reg.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2-Row Horizontal Scrollable Market Asset Cards (Desktop: Multi-Column Grid) */}
            {exploreCards.length === 0 ? (
              <div className="py-10 px-4 rounded-2xl bg-slate-50 dark:bg-[#121722] border border-slate-200/75 dark:border-[#1E2638] text-center text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'noResults')}
              </div>
            ) : (
            <div className="grid grid-rows-2 grid-flow-col auto-cols-[176px] sm:auto-cols-[192px] lg:grid-flow-row lg:grid-rows-none lg:grid-cols-4 xl:grid-cols-5 gap-3 overflow-x-auto lg:overflow-visible pb-2">
              {exploreCards.map((item) => {
                const q = quotes[item.symbol];
                const isUp = (q?.changePercent ?? 0) >= 0;
                const showSpark =
                  activeMarketTab === 'overview' ||
                  activeMarketTab === 'stocks' ||
                  activeMarketTab === 'economy' ||
                  activeMarketTab === 'etfs' ||
                  activeMarketTab === 'indices';
                const providerName = item.provider ?? item.exchange;

                return (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => onOpenChart(item.symbol)}
                    className="text-start p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121722] border border-slate-200/75 dark:border-[#1E2638] hover:border-[#2962FF]/50 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer"
                  >
                    {/* Top: Badge + Symbol/Name + Liquidity Provider underneath */}
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex items-center gap-2 min-w-0">
                        <InstrumentIcon
                          symbol={item.symbol}
                          displaySymbol={item.displaySymbol}
                          badgeColor={item.badgeColor}
                          sizeClass="w-8 h-8"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.displaySymbol}
                          </div>
                          <div dir="ltr" className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                            <ProviderIcon provider={providerName} sizeClass="w-3.5 h-3.5" />
                            <span>{providerName}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-amber-500/90 shrink-0">
                        {q?.isLiveApi ? '' : 'D'}
                      </span>
                    </div>

                    {/* Price + Daily Change */}
                    <div className="space-y-0.5 w-full">
                      <div dir="ltr" className="flex items-baseline gap-1 flex-wrap">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {item.currency}
                        </span>
                        <span className="font-mono tabular-nums text-[15px] font-bold text-slate-900 dark:text-slate-100">
                          {q ? formatPrice(q.price, item.precision) : formatPrice(item.basePrice, item.precision)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-xs">
                        <span
                          dir="ltr"
                          className={`font-mono tabular-nums font-semibold ${
                            isUp ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {q ? `${isUp ? '+' : ''}${q.changePercent.toFixed(2)}%` : '+0.00%'}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {t(lang, 'todayLabel')}
                        </span>
                      </div>
                    </div>

                    {showSpark && q?.sparkline && (
                      <div className="w-full pt-1">
                        <SparklineMini values={q.sparkline} isUp={isUp} id={item.symbol} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            )}

            {/* News Flow ("موجز الأخبار >") matching Screenshots 3, 4, 5 */}
            <section className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => setActiveSheet('allNews')}
                className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-slate-100 hover:text-[#2962FF] transition-colors cursor-pointer"
              >
                <span>{t(lang, 'newsFlowTitle')}</span>
                <ForwardChevron className="w-5 h-5" />
              </button>

              <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                {MARKET_INSIGHTS.length === 0 ? (
                  <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t(lang, 'noResults')}
                  </div>
                ) : (
                  MARKET_INSIGHTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedNews(item)}
                      className="w-full py-3.5 text-start hover:bg-slate-50/80 dark:hover:bg-[#121722]/60 rounded-xl px-1 transition-colors space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{item.publishedAt}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {item.source ?? (lang === 'ar' ? item.categoryAr : item.categoryEn)}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </h3>
                    </button>
                  ))
                )}
              </div>
            </section>
          </>
        ) : (
          /* Full Sortable Screener Table Mode */
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'screenerTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t(lang, 'screenerSubtitle')}
                </p>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(lang, 'searchPlaceholder')}
                  className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2962FF]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {tableCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTableCategory(c.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tableCategory === c.id
                      ? 'bg-[#2962FF] text-white'
                      : 'bg-slate-100 dark:bg-[#121722] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl overflow-hidden bg-white dark:bg-[#121722]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0F141E] text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 text-start w-10"></th>
                      <th
                        onClick={() => handleSort('symbol')}
                        className="py-3 px-4 text-start cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        {t(lang, 'symbol')}
                        {renderSortIcon('symbol')}
                      </th>
                      <th className="py-3 px-4 text-start whitespace-nowrap">
                        {t(lang, 'assetName')}
                      </th>
                      <th
                        onClick={() => handleSort('price')}
                        className="py-3 px-4 text-end cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        {t(lang, 'lastPrice')}
                        {renderSortIcon('price')}
                      </th>
                      <th
                        onClick={() => handleSort('changePercent')}
                        className="py-3 px-4 text-end cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        {t(lang, 'change24h')}
                        {renderSortIcon('changePercent')}
                      </th>
                      <th
                        onClick={() => handleSort('volume24h')}
                        className="py-3 px-4 text-end cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        {t(lang, 'volume')}
                        {renderSortIcon('volume24h')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                    {rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                        >
                          {t(lang, 'noResults')}
                        </td>
                      </tr>
                    ) : (
                      rows.map((item) => {
                        const q = quotes[item.symbol];
                        const isUp = (q?.changePercent ?? 0) >= 0;
                        const isFav = favorites.includes(item.symbol);
                        return (
                          <tr
                            key={item.symbol}
                            onClick={() => onOpenChart(item.symbol)}
                            className="h-11 hover:bg-slate-50 dark:hover:bg-[#18202F] transition-colors cursor-pointer"
                          >
                            <td
                              className="px-4"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(item.symbol);
                              }}
                            >
                              <button
                                type="button"
                                aria-label="Favorite"
                                className={`p-1 rounded cursor-pointer ${
                                  isFav
                                    ? 'text-amber-500'
                                    : 'text-slate-300 dark:text-slate-600 hover:text-slate-500'
                                }`}
                              >
                                <Star
                                  className="w-3.5 h-3.5"
                                  fill={isFav ? 'currentColor' : 'none'}
                                />
                              </button>
                            </td>
                            <td className="px-4 py-2 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <InstrumentIcon
                                  symbol={item.symbol}
                                  displaySymbol={item.displaySymbol}
                                  badgeColor={item.badgeColor}
                                  sizeClass="w-7 h-7"
                                />
                                <div>
                                  <div
                                    dir="ltr"
                                    className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                                  >
                                    {item.displaySymbol}
                                  </div>
                                  <div dir="ltr" className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <ProviderIcon provider={item.provider ?? item.exchange} sizeClass="w-3.5 h-3.5" />
                                    <span>{item.provider ?? item.exchange}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {lang === 'ar' ? item.nameAr : item.nameEn}
                            </td>
                            <td
                              dir="ltr"
                              className="px-4 text-end font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                            >
                              {q ? formatPrice(q.price, item.precision) : '—'}
                            </td>
                            <td
                              dir="ltr"
                              className={`px-4 text-end font-mono tabular-nums font-semibold whitespace-nowrap ${
                                isUp ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {q ? `${isUp ? '+' : ''}${q.changePercent.toFixed(2)}%` : '—'}
                            </td>
                            <td
                              dir="ltr"
                              className="px-4 text-end font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap"
                            >
                              {q ? formatVolume(q.volume24h) : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* News Detail Modal */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
          onClick={() => setSelectedNews(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{selectedNews.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {selectedNews.source ?? (lang === 'ar' ? selectedNews.categoryAr : selectedNews.categoryEn)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {lang === 'ar' ? selectedNews.titleAr : selectedNews.titleEn}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar' ? selectedNews.summaryAr : selectedNews.summaryEn}
            </p>
            <button
              type="button"
              onClick={() => {
                const sym = selectedNews.symbol;
                setSelectedNews(null);
                onOpenChart(sym);
              }}
              className="w-full py-2.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold cursor-pointer"
            >
              {t(lang, 'openOnChartBtn')} · {selectedNews.symbol}
            </button>
          </div>
        </div>
      )}

      {/* Quick Action Sheets: Calendar / Brokers / All News */}
      {activeSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[82vh] bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeSheet === 'calendar'
                  ? t(lang, 'economicCalendar')
                  : activeSheet === 'brokers'
                    ? t(lang, 'brokersSheetTitle')
                    : t(lang, 'newsFlowTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {activeSheet === 'calendar' && (
                <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                  {ECONOMIC_EVENTS.map((ev) => (
                    <div key={ev.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-slate-500">
                          <span dir="ltr" className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                            {ev.time}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ev.currency}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              ev.impact === 'high'
                                ? 'text-[#F23645] font-semibold'
                                : ev.impact === 'medium'
                                  ? 'text-amber-500 font-semibold'
                                  : 'text-slate-400'
                            }
                          >
                            {ev.impact === 'high'
                              ? t(lang, 'impactHigh')
                              : ev.impact === 'medium'
                                ? t(lang, 'impactMedium')
                                : t(lang, 'impactLow')}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {lang === 'ar' ? ev.titleAr : ev.titleEn}
                        </div>
                      </div>
                      <div dir="ltr" className="text-end shrink-0 font-mono tabular-nums">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {ev.actual}
                        </div>
                        <div className="text-[11px] text-slate-400">{ev.forecast}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeSheet === 'brokers' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t(lang, 'brokersSheetDesc')}
                  </p>
                  {symbols.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      {t(lang, 'noResults')}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                      {symbols.slice(0, 6).map((item) => (
                        <div key={item.symbol} className="py-3 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {item.provider ?? item.exchange}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {item.displaySymbol} · {lang === 'ar' ? item.nameAr : item.nameEn}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSheet(null);
                              onOpenChart(item.symbol);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#2962FF]/10 text-[#2962FF] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            {t(lang, 'openOnChartBtn')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeSheet === 'allNews' && (
                <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                  {MARKET_INSIGHTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSheet(null);
                        setSelectedNews(item);
                      }}
                      className="w-full py-3.5 text-start hover:bg-slate-50 dark:hover:bg-[#1A2130] rounded-xl px-2 space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{item.publishedAt}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.source ?? item.symbol}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {lang === 'ar' ? item.summaryAr : item.summaryEn}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
