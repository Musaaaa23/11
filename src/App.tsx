import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Activity,
  ArrowLeftToLine,
  Ban,
  Bell,
  BellPlus,
  Bookmark,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  Columns2,
  Compass,
  Copy,
  Crosshair,
  Dices,
  Download,
  Eye,
  EyeOff,
  Flag,
  Globe,
  GraduationCap,
  Grid2x2,
  GripVertical,
  HelpCircle,
  History,
  Info,
  Keyboard,
  Layers,
  LayoutGrid,
  LineChart,
  Lock,
  LogOut,
  Magnet,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Moon,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  Pin,
  Play,
  PlusCircle,
  Redo2,
  Rewind,
  RotateCcw,
  Rows2,
  Scissors,
  Settings,
  Share,
  ShieldAlert,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  StepForward,
  Sun,
  Trash2,
  Type,
  Undo2,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ChartCanvas,
  DEFAULT_CHART_SETTINGS,
  type ChartCanvasHandle,
} from './components/chart/ChartCanvas';
import { ChartHubSheet } from './components/chart/ChartHubSheet';
import { ChartIndicatorLegend } from './components/chart/ChartIndicatorLegend';
import { ChartSettingsModal } from './components/chart/ChartSettingsModal';
import { DrawingSettingsModal } from './components/chart/DrawingSettingsModal';
import { DRAWING_TOOL_ITEMS, DrawingsSheet, type ActiveStampConfig } from './components/chart/DrawingsSheet';
import { IndicatorsModal } from './components/chart/IndicatorsModal';
import {
  IndicatorSettingsModal,
  type IndicatorSettingsTarget,
} from './components/chart/IndicatorSettingsModal';
import { MobileWheelPicker } from './components/chart/MobileWheelPicker';
import { ObjectTreeModal } from './components/chart/ObjectTreeModal';
import { OrderBookPanel } from './components/chart/OrderBookPanel';
import { PineEditorModal } from './components/chart/PineEditorModal';
import {
  TimeframePickerModal,
  type DateRangePresetId,
} from './components/chart/TimeframePickerModal';
import { TradingColorPicker } from './components/chart/TradingColorPicker';
import { TopHeader } from './components/layout/TopHeader';
import { AnalysisCommentsModal } from './components/community/AnalysisCommentsModal';
import { PublishAnalysisModal } from './components/community/PublishAnalysisModal';
import { AccountAuthModal } from './components/modals/AccountAuthModal';
import { AccountAvatar, AccountProfileCard } from './components/modals/AccountProfileCard';
import { AlertModal } from './components/modals/AlertModal';
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { ModerationPanelModal } from './components/modals/ModerationPanelModal';
import { ReportContentModal } from './components/modals/ReportContentModal';
import { SymbolInfoModal } from './components/modals/SymbolInfoModal';
import { SymbolSearchModal } from './components/modals/SymbolSearchModal';
import { VerifiedBrokersModal } from './components/modals/VerifiedBrokersModal';
import { BottomTradingDrawer } from './components/trading/BottomTradingDrawer';
import { BullBearQuickTradeBar } from './components/trading/BullBearQuickTradeBar';
import { PaperTradingPanel } from './components/trading/PaperTradingPanel';
import { AlertsView } from './components/views/AlertsView';
import { CommunityView } from './components/views/CommunityView';
import { InsightsView } from './components/views/InsightsView';
import { MarketsScreenerView } from './components/views/MarketsScreenerView';
import { ProfileView } from './components/views/ProfileView';
import { WatchlistSidebar } from './components/watchlist/WatchlistSidebar';
import {
  M5BrandMark,
  M5HeaderLockup,
  M5_DRAGON_WATERMARK_SRC,
} from './components/common/M5BrandMark';
import { InstrumentIcon } from './components/common/MarketIcons';
import { PWAInstallButton } from './components/pwa/PWAInstallButton';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { formatTimeframeShort, t } from './i18n/translations';
import {
  FALLBACK_SYMBOL_META,
  SYMBOLS_CATALOG,
  buildInitialQuotes,
  fetchLiveOilQuoteClient,
  fetchLiveXauQuoteClient,
  fetchSymbolCandles,
  getHistoryLimitForTimeframe,
  getInstantCandles,
  getTimeframeSeconds,
  mergeCandleTail,
  refreshLiveCryptoQuotes,
  subscribeLiveCryptoWebSocket,
} from './services/marketData';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { enableNetwork } from 'firebase/firestore';
import { auth, db, signInWithGoogle, signOutAccount } from './firebase';
import {
  addAnalysisComment,
  deleteTradingAnalysis,
  fetchUserBoostedAnalysisIds,
  publishTradingAnalysis,
  subscribePrivateAnalyses,
  subscribePublicAnalyses,
  subscribeUserFollowers,
  subscribeUserFollowing,
  toggleAnalysisBoost,
  toggleFollowTrader,
} from './services/analysisStore';
import {
  cancelGroupJoinRequest,
  createTradingGroup,
  requestOrJoinGroup,
  subscribePublicGroups,
  subscribeUserJoinedGroups,
} from './services/groupStore';
import {
  deleteScriptAndUnpublish,
  fetchUserLikedIndicatorIds,
  saveAndPublishScript,
  subscribePrivateScripts,
  subscribePublishedCommunityScripts,
  syncUserProfile,
  toggleCommunityIndicatorLike,
  updateFirebaseUserProfile,
} from './services/indicatorStore';
import {
  adminDeleteDirectContent,
  adminDeleteReportedContent,
  banUserAccount,
  banUserByIdentifier,
  deleteReportRecord,
  isPlatformAdminUser,
  submitContentReport,
  subscribeAllReports,
  subscribeBannedUsers,
  subscribeMyBanStatus,
  unbanUserAccount,
  updateReportStatus,
} from './services/moderationStore';
import type {
  AccountProfile,
  AnalysisDirection,
  AnalysisVisibility,
  BannedUserItem,
  Candle,
  ChartPaneState,
  ChartSettings,
  ChartType,
  ContentReportItem,
  DrawingObject,
  DrawingTemplate,
  DrawingTool,
  FollowRecord,
  GroupCategory,
  GroupEmblem,
  GroupJoinPolicy,
  IndicatorConfig,
  IndicatorParams,
  IndicatorScriptCategory,
  IndicatorVisibility,
  JoinedGroupMembership,
  Language,
  LayoutMode,
  LineDashStyle,
  MagnetMode,
  PaperPosition,
  PaperTradeHistory,
  PineScriptItem,
  PriceAlert,
  ReportTargetDraft,
  TickerQuote,
  Timeframe,
  TradingAnalysisItem,
  TradingGroupItem,
  WorkspaceTab,
} from './types/market';
import { DEFAULT_INDICATOR_PARAMS, type EvaluatedPineScript } from './types/market';
import {
  DEFAULT_RESET_TEMPLATE,
  applyTemplateToDrawing,
  loadDrawingTemplates,
  saveDrawingTemplates,
  templateFromDrawing,
} from './utils/drawingTemplates';
import { getRequiredPointsForTool, isSingleClickTool } from './utils/drawingDefaults';
import { formatPrice, formatVolume } from './utils/indicators';
import { COMMUNITY_SCRIPTS, compileAndRunPineScriptAsync } from './utils/pineEngine';
import {
  EMPTY_EVALUATED_SCRIPTS,
  useEvaluatedPaneScripts,
} from './hooks/useEvaluatedPaneScripts';

const EMPTY_CANDLES: Candle[] = [];
const EMPTY_DRAWINGS: DrawingObject[] = [];
const noopSubscribe = () => () => {};
const noopGetHover = (): Candle | null => null;
const noopHoverCandle = () => {};
const noopPendingStep = () => {};

const LiveClock: React.FC = React.memo(() => {
  const formatClock = () => {
    const now = new Date();
    const offsetHours = -now.getTimezoneOffset() / 60;
    const sign = offsetHours >= 0 ? '+' : '-';
    const absH = Math.abs(offsetHours);
    const tzLabel = Number.isInteger(absH) ? `UTC${sign}${absH}` : `UTC${sign}${absH.toFixed(1)}`;
    return `${tzLabel} ${now.toTimeString().slice(0, 8)}`;
  };
  const [clockNow, setClockNow] = useState<string>(formatClock);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockNow(formatClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <span>{clockNow}</span>;
});

interface MobileStatusOhlcvBarProps {
  showStatusLine: boolean;
  showLastDayChange: boolean;
  latestCandle: Candle | null;
  activeQuote?: TickerQuote;
  precision: number;
  providerOrExchange: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  subscribeHover: (fn: () => void) => () => void;
  getHoverCandle: () => Candle | null;
}

const MobileStatusOhlcvBar: React.FC<MobileStatusOhlcvBarProps> = React.memo(({
  showStatusLine,
  showLastDayChange,
  latestCandle,
  activeQuote,
  precision,
  providerOrExchange,
  collapsed,
  onToggleCollapse,
  subscribeHover,
  getHoverCandle,
}) => {
  const hovered = useSyncExternalStore(subscribeHover, getHoverCandle);
  const legendCandle = hovered ?? latestCandle;
  const isQuoteUp = (activeQuote?.changePercent ?? 0) >= 0;

  if (showStatusLine && legendCandle) {
    const isBarUp = legendCandle.close >= legendCandle.open;
    const barCol = isBarUp ? 'text-[#089981]' : 'text-[#F23645]';
    const barDiff = legendCandle.close - legendCandle.open;
    const barPct = (barDiff / Math.max(legendCandle.open, 1e-9)) * 100;
    return (
      <div className="mt-0.5 flex items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[10.5px] font-medium flex-wrap leading-tight">
        <span className="text-slate-500 dark:text-slate-400">
          O<span className={barCol}>{formatPrice(legendCandle.open, precision)}</span>
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          H<span className={barCol}>{formatPrice(legendCandle.high, precision)}</span>
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          L<span className={barCol}>{formatPrice(legendCandle.low, precision)}</span>
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          C<span className={barCol}>{formatPrice(legendCandle.close, precision)}</span>
        </span>
        {!collapsed && (
          <>
            <span className={barCol}>
              {barDiff >= 0 ? '+' : ''}
              {formatPrice(barDiff, precision)} ({barPct >= 0 ? '+' : ''}
              {barPct.toFixed(2)}%)
            </span>
            {activeQuote && showLastDayChange && (
              <span className={isQuoteUp ? 'text-[#089981]' : 'text-[#F23645]'}>
                {isQuoteUp ? '+' : ''}
                {formatPrice(activeQuote.change, precision)} ({isQuoteUp ? '+' : ''}
                {activeQuote.changePercent.toFixed(2)}%)
              </span>
            )}
          </>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center justify-center w-5 h-4 rounded border border-slate-200/80 dark:border-[#1E2638] bg-white/70 dark:bg-[#0B0E14]/70 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          aria-label="Toggle OHLC details"
        >
          {collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>
      </div>
    );
  }

  if (activeQuote) {
    return (
      <div className="mt-0.5 flex items-center gap-2 font-mono-tabular text-[11px] font-semibold flex-wrap">
        {showLastDayChange && (
          <span className={isQuoteUp ? 'text-[#089981]' : 'text-[#F23645]'}>
            {isQuoteUp ? '+' : ''}
            {formatPrice(activeQuote.change, precision)} (
            {isQuoteUp ? '+' : ''}
            {activeQuote.changePercent.toFixed(2)}%)
          </span>
        )}
        <span className={`text-xs font-bold ${isQuoteUp ? 'text-[#089981]' : 'text-[#F23645]'}`}>
          {formatPrice(activeQuote.price, precision)}
        </span>
        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
          {providerOrExchange}
        </span>
      </div>
    );
  }

  return null;
});

interface DesktopPaneOhlcvBarProps {
  paneLast: Candle | null;
  precision: number;
  showStatusBg: boolean;
  showBarChange: boolean;
  showVolumeInStatus: boolean;
  isSingleLayout: boolean;
  subscribeHover: (fn: () => void) => () => void;
  getHoverCandle: () => Candle | null;
}

const DesktopPaneOhlcvBar: React.FC<DesktopPaneOhlcvBarProps> = React.memo(({
  paneLast,
  precision,
  showStatusBg,
  showBarChange,
  showVolumeInStatus,
  isSingleLayout,
  subscribeHover,
  getHoverCandle,
}) => {
  const hovered = useSyncExternalStore(subscribeHover, getHoverCandle);
  const paneLegend = hovered ?? paneLast;
  if (!paneLegend) return null;

  const isBarUp = paneLegend.close >= paneLegend.open;
  const barCol = isBarUp ? 'text-[#089981]' : 'text-[#F23645]';

  return (
    <div
      dir="ltr"
      className={`flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] rounded ${
        showStatusBg
          ? 'px-1.5 py-0.5 bg-white/90 dark:bg-[#0B0E14]/90'
          : 'bg-transparent'
      }`}
    >
      <span className="text-slate-500">
        O <span className={barCol}>{formatPrice(paneLegend.open, precision)}</span>
      </span>
      <span className="text-slate-500">
        H <span className={barCol}>{formatPrice(paneLegend.high, precision)}</span>
      </span>
      <span className="text-slate-500">
        L <span className={barCol}>{formatPrice(paneLegend.low, precision)}</span>
      </span>
      <span className="text-slate-500">
        C <span className={barCol}>{formatPrice(paneLegend.close, precision)}</span>
      </span>
      {showBarChange && (
        <span className={barCol}>
          {isBarUp ? '+' : ''}
          {(((paneLegend.close - paneLegend.open) / Math.max(paneLegend.open, 1e-9)) * 100).toFixed(2)}%
        </span>
      )}
      {isSingleLayout && showVolumeInStatus && (
        <span className="text-slate-500">
          Vol{' '}
          <span className="text-slate-700 dark:text-slate-300">
            {formatVolume(paneLegend.volume)}
          </span>
        </span>
      )}
    </div>
  );
});

const DEFAULT_FAV_TIMEFRAMES: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1H', '4H', '1D', '1W'];
const DEFAULT_FAVORITES: string[] = ['XAUUSD', 'BTCUSDT', 'USOIL'];
const DEFAULT_FAV_TOOLS: DrawingTool[] = [
  'trendline',
  'hline',
  'vline',
  'fibonacci',
  'longpos',
  'rect',
];

const INITIAL_INDICATORS: IndicatorConfig = {
  sma20: true,
  ema50: true,
  ema200: false,
  bollinger: false,
  vwap: false,
  supertrend: false,
  volume: true,
  rsi: false,
  macd: false,
  stochRsi: false,
  atr: false,
};

const INITIAL_PANES: ChartPaneState[] = [
  {
    id: 'pane-1',
    symbol: 'XAUUSD',
    timeframe: '15m',
    chartType: 'candles',
    indicators: { ...INITIAL_INDICATORS },
    autoScale: true,
    logScale: false,
    percentScale: false,
  },
  {
    id: 'pane-2',
    symbol: 'BTCUSDT',
    timeframe: '1H',
    chartType: 'candles',
    indicators: { ...INITIAL_INDICATORS },
    autoScale: true,
    logScale: false,
    percentScale: false,
  },
  {
    id: 'pane-3',
    symbol: 'XAUUSD',
    timeframe: '1D',
    chartType: 'candles',
    indicators: { ...INITIAL_INDICATORS },
    autoScale: true,
    logScale: false,
    percentScale: false,
  },
  {
    id: 'pane-4',
    symbol: 'BTCUSDT',
    timeframe: '4H',
    chartType: 'candles',
    indicators: { ...INITIAL_INDICATORS },
    autoScale: true,
    logScale: false,
    percentScale: false,
  },
];

function loadSavedLayoutState(): {
  layoutMode: LayoutMode;
  panes: ChartPaneState[];
  activePaneId: string;
} {
  const validSymbols = new Set(SYMBOLS_CATALOG.map((s) => s.symbol));
  const fallbackSym = SYMBOLS_CATALOG[0]?.symbol ?? '';
  try {
    const raw = localStorage.getItem('nextick_layout_v1');
    if (!raw) return { layoutMode: 'single', panes: INITIAL_PANES, activePaneId: 'pane-1' };
    const parsed = JSON.parse(raw) as {
      layoutMode?: LayoutMode;
      panes?: ChartPaneState[];
      activePaneId?: string;
    };
    const safePanes =
      Array.isArray(parsed.panes) && parsed.panes.length >= 4
        ? parsed.panes.map((p, idx) => ({
            ...(INITIAL_PANES[idx] ?? INITIAL_PANES[0]),
            ...p,
            symbol: validSymbols.has(p.symbol) ? p.symbol : fallbackSym,
            compareSymbol:
              p.compareSymbol && validSymbols.has(p.compareSymbol) ? p.compareSymbol : null,
            indicators: { ...INITIAL_INDICATORS, ...(p.indicators ?? {}) },
          }))
        : INITIAL_PANES;
    return {
      layoutMode: parsed.layoutMode ?? 'single',
      panes: safePanes,
      activePaneId: parsed.activePaneId ?? 'pane-1',
    };
  } catch {
    return { layoutMode: 'single', panes: INITIAL_PANES, activePaneId: 'pane-1' };
  }
}

export default function App() {
  const savedLayout = useMemo(() => loadSavedLayoutState(), []);
  const [lang, setLang] = useState<Language>('ar');
  const [isDark, setIsDark] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('charts');

  // Multi-chart layout state
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(savedLayout.layoutMode);
  const [panes, setPanes] = useState<ChartPaneState[]>(savedLayout.panes);
  const [activePaneId, setActivePaneId] = useState<string>(savedLayout.activePaneId);

  const [activeTool, setActiveTool] = useState<DrawingTool>('crosshair');
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);

  const [favoriteTools, setFavoriteTools] = useState<DrawingTool[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_fav_tools');
      return saved ? (JSON.parse(saved) as DrawingTool[]) : DEFAULT_FAV_TOOLS;
    } catch {
      return DEFAULT_FAV_TOOLS;
    }
  });
  const [showFavoritesBar, setShowFavoritesBar] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('nextick_show_fav_bar_v1');
      return saved ? saved === '1' : false;
    } catch {
      return false;
    }
  });
  const [magnetMode, setMagnetMode] = useState<MagnetMode>('off');
  const [magnetMenuOpen, setMagnetMenuOpen] = useState<'mobile' | 'desktop' | null>(null);
  const [lastUsedTool, setLastUsedTool] = useState<DrawingTool>('trendline');
  const [stayInDrawing, setStayInDrawing] = useState<boolean>(false);
  const [lockDrawings, setLockDrawings] = useState<boolean>(false);
  const [hideDrawings, setHideDrawings] = useState<boolean>(false);

  const [drawingsBySymbol, setDrawingsBySymbol] = useState<Record<string, DrawingObject[]>>(() => {
    try {
      const saved = localStorage.getItem('nextick_drawings_v1');
      return saved ? (JSON.parse(saved) as Record<string, DrawingObject[]>) : {};
    } catch {
      return {};
    }
  });
  const [redoBySymbol, setRedoBySymbol] = useState<Record<string, DrawingObject[]>>({});

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const validSymbols = new Set(SYMBOLS_CATALOG.map((s) => s.symbol));
      const saved = localStorage.getItem('nextick_favorites_v2');
      if (!saved) return DEFAULT_FAVORITES.filter((sym) => validSymbols.has(sym));
      return (JSON.parse(saved) as string[]).filter((sym) => validSymbols.has(sym));
    } catch {
      return DEFAULT_FAVORITES;
    }
  });
  const [favoriteTimeframes, setFavoriteTimeframes] = useState<Timeframe[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_fav_timeframes_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Timeframe[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return DEFAULT_FAV_TIMEFRAMES;
    } catch {
      return DEFAULT_FAV_TIMEFRAMES;
    }
  });
  const [customTimeframes, setCustomTimeframes] = useState<Timeframe[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_custom_timeframes_v1');
      return saved ? (JSON.parse(saved) as Timeframe[]) : [];
    } catch {
      return [];
    }
  });

  const [alerts, setAlerts] = useState<PriceAlert[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_alerts');
      return saved ? (JSON.parse(saved) as PriceAlert[]) : [];
    } catch {
      return [];
    }
  });

  // Paper Trading State
  const [paperBalance, setPaperBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('nextick_paper_balance');
      return saved ? Number(saved) : 100000;
    } catch {
      return 100000;
    }
  });
  const [paperPositions, setPaperPositions] = useState<PaperPosition[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_paper_positions');
      return saved ? (JSON.parse(saved) as PaperPosition[]) : [];
    } catch {
      return [];
    }
  });
  const [paperHistory, setPaperHistory] = useState<PaperTradeHistory[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_paper_history');
      return saved ? (JSON.parse(saved) as PaperTradeHistory[]) : [];
    } catch {
      return [];
    }
  });
  const [paperPanelOpen, setPaperPanelOpen] = useState<boolean>(false);

  // Market quotes & per-pane candle data
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>(() =>
    buildInitialQuotes()
  );
  const [candlesByPane, setCandlesByPane] = useState<Record<string, Candle[]>>(() => {
    const initial: Record<string, Candle[]> = {};
    for (const p of INITIAL_PANES) {
      const m =
        SYMBOLS_CATALOG.find((s) => s.symbol === p.symbol) ??
        SYMBOLS_CATALOG[0] ??
        FALLBACK_SYMBOL_META;
      initial[p.id] = getInstantCandles(m, p.timeframe, 240).candles;
    }
    return initial;
  });
  const [compareCandlesByKey, setCompareCandlesByKey] = useState<Record<string, Candle[]>>({});
  const [liveFeedByPane, setLiveFeedByPane] = useState<Record<string, boolean>>({});
  const [isStreaming, setIsStreaming] = useState<boolean>(true);

  // Chart Settings & Drawing Styling Modals
  const [chartSettings, setChartSettings] = useState<ChartSettings>(() => {
    try {
      const saved = localStorage.getItem('nextick_chart_settings');
      return saved ? { ...DEFAULT_CHART_SETTINGS, ...(JSON.parse(saved) as Partial<ChartSettings>) } : DEFAULT_CHART_SETTINGS;
    } catch {
      return DEFAULT_CHART_SETTINGS;
    }
  });
  const [chartSettingsOpen, setChartSettingsOpen] = useState<boolean>(false);
  const [objectTreeOpen, setObjectTreeOpen] = useState<boolean>(false);
  const [drawingModalState, setDrawingModalState] = useState<{
    id: string;
    tab: 'inputs' | 'style' | 'text' | 'coords' | 'visibility';
  } | null>(null);
  const [drawingBarPopover, setDrawingBarPopover] = useState<'color' | 'width' | 'style' | 'templates' | null>(null);
  const [drawingTemplates, setDrawingTemplates] = useState<DrawingTemplate[]>(() => loadDrawingTemplates());
  const [showSaveTemplateInput, setShowSaveTemplateInput] = useState<boolean>(false);
  const [templateNameDraft, setTemplateNameDraft] = useState<string>('');
  const [pendingStepCount, setPendingStepCount] = useState<number>(0);
  const [searchMode, setSearchMode] = useState<'symbol' | 'compare'>('symbol');

  // Bar Replay State (TradingView-accurate Scissor Cut + Speeds + Paper Trading)
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);
  const [replaySelectingBar, setReplaySelectingBar] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<number>(1);
  const [replayShowTradingBtns, setReplayShowTradingBtns] = useState<boolean>(true);
  const [replayTradeQty, setReplayTradeQty] = useState<string>('1');
  const [replayMenuOpen, setReplayMenuOpen] = useState<boolean>(false);
  const [replaySpeedMenuOpen, setReplaySpeedMenuOpen] = useState<boolean>(false);
  const [replayDatePickerOpen, setReplayDatePickerOpen] = useState<boolean>(false);
  const [replayDateInput, setReplayDateInput] = useState<string>('');
  const [mobileOhlcCollapsed, setMobileOhlcCollapsed] = useState<boolean>(false);
  const [historicalWindowByPane, setHistoricalWindowByPane] = useState<Record<string, number | null>>({});

  const replayIndexRef = useRef<number | null>(null);
  replayIndexRef.current = replayIndex;
  const replayAnchorRef = useRef<number | null>(null);
  const pendingReplayAlignRef = useRef<{
    paneId: string;
    timeframe: Timeframe;
    anchorSec: number;
  } | null>(null);
  const replayContextRef = useRef<{ paneId: string; symbol: string; timeframe: Timeframe } | null>(null);

  const hoveredCandleRef = useRef<Candle | null>(null);
  const hoverListenersRef = useRef<Set<() => void>>(new Set());
  const subscribeHoverCandle = useCallback((fn: () => void) => {
    hoverListenersRef.current.add(fn);
    return () => {
      hoverListenersRef.current.delete(fn);
    };
  }, []);
  const getHoverCandle = useCallback(() => hoveredCandleRef.current, []);
  const handleHoverCandle = useCallback((c: Candle | null) => {
    hoveredCandleRef.current = c;
    for (const fn of hoverListenersRef.current) fn();
  }, []);
  const chartInteractingRef = useRef<boolean>(false);
  const chartInteractionCooldownUntilRef = useRef<number>(0);
  const activeToolRef = useRef<DrawingTool>(activeTool);
  activeToolRef.current = activeTool;
  const pendingStepCountRef = useRef<number>(pendingStepCount);
  pendingStepCountRef.current = pendingStepCount;
  const isChartBusyForTicks = useCallback(
    () =>
      chartInteractingRef.current ||
      activeToolRef.current !== 'crosshair' ||
      pendingStepCountRef.current > 0 ||
      Date.now() < chartInteractionCooldownUntilRef.current,
    []
  );
  const handleChartInteractingChange = useCallback((interacting: boolean) => {
    chartInteractingRef.current = interacting;
    if (!interacting) {
      chartInteractionCooldownUntilRef.current = Date.now() + 1100;
    }
  }, []);
  const [showWatchlist, setShowWatchlist] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('nextick_show_watchlist_v1');
      if (saved !== null) return saved === '1';
    } catch {
      // ignore storage errors
    }
    return typeof window !== 'undefined' ? window.innerWidth >= 1200 : true;
  });
  const [sidebarMode, setSidebarMode] = useState<'watchlist' | 'orderbook'>('watchlist');
  const [showIndicatorsMenu, setShowIndicatorsMenu] = useState<boolean>(false);
  const [showChartTypeMenu, setShowChartTypeMenu] = useState<boolean>(false);
  const [showLayoutMenu, setShowLayoutMenu] = useState<boolean>(false);
  const [drawingsSheetOpen, setDrawingsSheetOpen] = useState<boolean>(false);
  const [activeStamp, setActiveStamp] = useState<ActiveStampConfig>({
    kind: 'emoji',
    value: '🎯',
    color: '#2962FF',
  });
  const [timeframeModalOpen, setTimeframeModalOpen] = useState<boolean>(false);
  const [timeframeInitialGoTo, setTimeframeInitialGoTo] = useState<boolean>(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [symbolInitialQuery, setSymbolInitialQuery] = useState<string>('');
  const [quickIntervalOpen, setQuickIntervalOpen] = useState<boolean>(false);
  const [quickIntervalText, setQuickIntervalText] = useState<string>('');
  const copiedDrawingRef = useRef<DrawingObject | null>(null);
  const [alertModalOpen, setAlertModalOpen] = useState<boolean>(false);
  const [alertDefaultPrice, setAlertDefaultPrice] = useState<number | null>(null);
  const [symbolInfoOpen, setSymbolInfoOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [isChartFullscreen, setIsChartFullscreen] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [indicatorsModalOpen, setIndicatorsModalOpen] = useState<boolean>(false);
  const [indicatorsInitialCategory, setIndicatorsInitialCategory] = useState<'root' | 'technicals'>('root');

  useEffect(() => {
    if (activeTool !== 'crosshair') {
      setLastUsedTool(activeTool);
    }
  }, [activeTool]);

  useEffect(() => {
    try {
      localStorage.setItem('nextick_show_watchlist_v1', showWatchlist ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [showWatchlist]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const syncDesktopTab = (matches: boolean) => {
      if (!matches) return;
      setActiveTab((prev) => {
        if (prev === 'watchlist') {
          setShowWatchlist(true);
          setSidebarMode('watchlist');
          return 'charts';
        }
        if (prev === 'menu' || prev === 'profile') {
          return 'charts';
        }
        return prev;
      });
    };
    syncDesktopTab(mq.matches);
    const handler = (e: MediaQueryListEvent) => syncDesktopTab(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  const [indicatorParams, setIndicatorParams] = useState<IndicatorParams>(() => {
    try {
      const saved = localStorage.getItem('nextick_indicator_params_v1');
      if (!saved) return DEFAULT_INDICATOR_PARAMS;
      const parsed = JSON.parse(saved) as Partial<IndicatorParams>;
      return {
        sma20: { ...DEFAULT_INDICATOR_PARAMS.sma20, ...(parsed.sma20 ?? {}) },
        ema50: { ...DEFAULT_INDICATOR_PARAMS.ema50, ...(parsed.ema50 ?? {}) },
        ema200: { ...DEFAULT_INDICATOR_PARAMS.ema200, ...(parsed.ema200 ?? {}) },
        bollinger: { ...DEFAULT_INDICATOR_PARAMS.bollinger, ...(parsed.bollinger ?? {}) },
        vwap: { ...DEFAULT_INDICATOR_PARAMS.vwap, ...(parsed.vwap ?? {}) },
        supertrend: { ...DEFAULT_INDICATOR_PARAMS.supertrend, ...(parsed.supertrend ?? {}) },
        volume: { ...DEFAULT_INDICATOR_PARAMS.volume, ...(parsed.volume ?? {}) },
        rsi: { ...DEFAULT_INDICATOR_PARAMS.rsi, ...(parsed.rsi ?? {}) },
        macd: { ...DEFAULT_INDICATOR_PARAMS.macd, ...(parsed.macd ?? {}) },
        stochRsi: { ...DEFAULT_INDICATOR_PARAMS.stochRsi, ...(parsed.stochRsi ?? {}) },
        atr: { ...DEFAULT_INDICATOR_PARAMS.atr, ...(parsed.atr ?? {}) },
      };
    } catch {
      return DEFAULT_INDICATOR_PARAMS;
    }
  });
  const [scriptInputOverrides, setScriptInputOverrides] = useState<
    Record<string, Record<string, number | boolean | string>>
  >(() => {
    try {
      const saved = localStorage.getItem('nextick_script_inputs_v1');
      return saved ? (JSON.parse(saved) as Record<string, Record<string, number | boolean | string>>) : {};
    } catch {
      return {};
    }
  });
  const [indicatorSettingsTarget, setIndicatorSettingsTarget] = useState<IndicatorSettingsTarget | null>(null);
  const [pineEditorOpen, setPineEditorOpen] = useState<boolean>(false);
  const [editingPineScript, setEditingPineScript] = useState<PineScriptItem | null>(null);
  const [userPineScripts, setUserPineScripts] = useState<PineScriptItem[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_pine_scripts_v1');
      return saved ? (JSON.parse(saved) as PineScriptItem[]) : [];
    } catch {
      return [];
    }
  });
  const [activeCommunityIds, setActiveCommunityIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_comm_scripts_v1');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [favoriteIndicators, setFavoriteIndicators] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_fav_indicators_v1');
      return saved ? (JSON.parse(saved) as string[]) : ['ind:ema50', 'ind:rsi'];
    } catch {
      return ['ind:ema50', 'ind:rsi'];
    }
  });
  const [hiddenIndicatorIds, setHiddenIndicatorIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nextick_hidden_indicators_v1');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [publishedCommunityScripts, setPublishedCommunityScripts] = useState<PineScriptItem[]>([]);
  const [likedScriptIds, setLikedScriptIds] = useState<string[]>([]);
  const [publicAnalyses, setPublicAnalyses] = useState<TradingAnalysisItem[]>([]);
  const [privateAnalyses, setPrivateAnalyses] = useState<TradingAnalysisItem[]>([]);
  const [boostedAnalysisIds, setBoostedAnalysisIds] = useState<string[]>([]);
  const [followingList, setFollowingList] = useState<FollowRecord[]>([]);
  const [followersList, setFollowersList] = useState<FollowRecord[]>([]);
  const [publicGroups, setPublicGroups] = useState<TradingGroupItem[]>([]);
  const [joinedGroups, setJoinedGroups] = useState<JoinedGroupMembership[]>([]);
  const [publishAnalysisOpen, setPublishAnalysisOpen] = useState<boolean>(false);
  const [commentingAnalysis, setCommentingAnalysis] = useState<TradingAnalysisItem | null>(null);
  const [myBanRecord, setMyBanRecord] = useState<BannedUserItem | null>(null);
  const [adminReports, setAdminReports] = useState<ContentReportItem[]>([]);
  const [adminBannedUsers, setAdminBannedUsers] = useState<BannedUserItem[]>([]);
  const [reportDraft, setReportDraft] = useState<ReportTargetDraft | null>(null);
  const [moderationPanelOpen, setModerationPanelOpen] = useState<boolean>(false);
  const [menuSettingsOpen, setMenuSettingsOpen] = useState<boolean>(false);
  const [brokersModalOpen, setBrokersModalOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isPlatformAdmin = useMemo(
    () => isPlatformAdminUser(firebaseUser),
    [firebaseUser]
  );
  const pendingReportsCount = useMemo(
    () => adminReports.filter((r) => r.status === 'pending').length,
    [adminReports]
  );

  const chartRefs = useRef<Record<string, ChartCanvasHandle | null>>({});
  const chartGridRef = useRef<HTMLDivElement | null>(null);
  const favStripRef = useRef<HTMLDivElement | null>(null);
  const drawBarRef = useRef<HTMLDivElement | null>(null);
  const [favStripPos, setFavStripPos] = useState<{ x: number; y: number } | null>(null);
  const [drawBarPos, setDrawBarPos] = useState<{ x: number; y: number } | null>(null);
  const [showDrawMorePopover, setShowDrawMorePopover] = useState<boolean>(false);
  const indicatorsRef = useRef<HTMLDivElement | null>(null);
  const chartTypeRef = useRef<HTMLDivElement | null>(null);
  const layoutMenuRef = useRef<HTMLDivElement | null>(null);

  const startFloatingDrag = useCallback(
    (
      e: React.PointerEvent<HTMLDivElement>,
      barEl: HTMLDivElement | null,
      setPos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>
    ) => {
      const container = chartGridRef.current;
      if (!container || !barEl) return;
      e.preventDefault();
      e.stopPropagation();
      const cRect = container.getBoundingClientRect();
      const bRect = barEl.getBoundingClientRect();
      const offsetX = e.clientX - bRect.left;
      const offsetY = e.clientY - bRect.top;

      const onMove = (ev: PointerEvent) => {
        const nextX = Math.max(
          4,
          Math.min(cRect.width - bRect.width - 4, ev.clientX - cRect.left - offsetX)
        );
        const nextY = Math.max(
          4,
          Math.min(cRect.height - bRect.height - 4, ev.clientY - cRect.top - offsetY)
        );
        setPos({ x: nextX, y: nextY });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    []
  );

  const visiblePanes = useMemo(() => {
    if (layoutMode === 'single') return panes.slice(0, 1);
    if (layoutMode === 'split-h' || layoutMode === 'split-v') return panes.slice(0, 2);
    return panes.slice(0, 4);
  }, [layoutMode, panes]);

  const activePane = useMemo(
    () => visiblePanes.find((p) => p.id === activePaneId) ?? visiblePanes[0],
    [visiblePanes, activePaneId]
  );

  const activeSymbol = activePane.symbol;
  const timeframe = activePane.timeframe;
  const chartType = activePane.chartType;
  const indicators = activePane.indicators;

  const updateActivePane = useCallback(
    (updater: (pane: ChartPaneState) => ChartPaneState) => {
      setPanes((prev) =>
        prev.map((p) => (p.id === activePane.id ? updater(p) : p))
      );
    },
    [activePane.id]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem('nextick_favorites_v2', JSON.stringify(favorites));
      localStorage.setItem('nextick_fav_timeframes_v1', JSON.stringify(favoriteTimeframes));
      localStorage.setItem('nextick_custom_timeframes_v1', JSON.stringify(customTimeframes));
      localStorage.setItem('nextick_fav_tools', JSON.stringify(favoriteTools));
      localStorage.setItem('nextick_fav_indicators_v1', JSON.stringify(favoriteIndicators));
      localStorage.setItem('nextick_hidden_indicators_v1', JSON.stringify(hiddenIndicatorIds));
      localStorage.setItem('nextick_show_fav_bar_v1', showFavoritesBar ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [
    favorites,
    favoriteTimeframes,
    customTimeframes,
    favoriteTools,
    favoriteIndicators,
    hiddenIndicatorIds,
    showFavoritesBar,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('nextick_alerts', JSON.stringify(alerts));
        localStorage.setItem('nextick_paper_balance', String(paperBalance));
        localStorage.setItem('nextick_paper_positions', JSON.stringify(paperPositions));
        localStorage.setItem('nextick_comm_scripts_v1', JSON.stringify(activeCommunityIds));
        localStorage.setItem('nextick_chart_settings', JSON.stringify(chartSettings));
        localStorage.setItem(
          'nextick_layout_v1',
          JSON.stringify({ layoutMode, panes, activePaneId })
        );
      } catch {
        // ignore storage errors
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [
    alerts,
    paperBalance,
    paperPositions,
    activeCommunityIds,
    chartSettings,
    layoutMode,
    panes,
    activePaneId,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('nextick_drawings_v1', JSON.stringify(drawingsBySymbol));
        localStorage.setItem('nextick_pine_scripts_v1', JSON.stringify(userPineScripts));
        localStorage.setItem('nextick_paper_history', JSON.stringify(paperHistory));
      } catch {
        // ignore storage errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [drawingsBySymbol, userPineScripts, paperHistory]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void syncUserProfile(user)
          .then((profile) => setAccountProfile(profile))
          .catch(() => {});
      } else {
        setLikedScriptIds([]);
        setAccountProfile(null);
      }
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      void enableNetwork(db).catch(() => {});
      if (firebaseUser) {
        void syncUserProfile(firebaseUser)
          .then((profile) => setAccountProfile(profile))
          .catch(() => {});
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [firebaseUser]);

  const handleSaveAccountProfile = useCallback(
    async (patch: {
      displayName: string;
      username: string;
      photoURL: string;
      avatarPreset: string;
      localAvatarDataUrl: string;
      bio?: string;
    }) => {
      if (!accountProfile || !firebaseUser) return;
      const updated = await updateFirebaseUserProfile({
        user: firebaseUser,
        displayName: patch.displayName,
        username: patch.username,
        previousUsername: accountProfile.username,
        photoURL: patch.photoURL,
        avatarPreset: patch.avatarPreset,
        telegramUsername: accountProfile.telegramUsername,
        bio: patch.bio ?? accountProfile.bio,
        joinedAt: accountProfile.joinedAt,
      });
      setAccountProfile({ ...updated, localAvatarDataUrl: patch.localAvatarDataUrl });
      setToastMsg(t(lang, 'profileSavedToast'));
    },
    [accountProfile, firebaseUser, lang]
  );

  const handleSignOutUnified = useCallback(async () => {
    if (firebaseUser) {
      await signOutAccount();
    }
    setAccountProfile(null);
    setPrivateAnalyses([]);
    setFollowingList([]);
    setFollowersList([]);
    setBoostedAnalysisIds([]);
    setJoinedGroups([]);
    setMyBanRecord(null);
    setAdminReports([]);
    setAdminBannedUsers([]);
    setModerationPanelOpen(false);
    setReportDraft(null);
    if (activeTab === 'profile') setActiveTab('menu');
  }, [firebaseUser, activeTab]);

  // Subscribe to published community indicators, public analyses, and trading groups
  useEffect(() => {
    const unsubComm = subscribePublishedCommunityScripts((items) => {
      setPublishedCommunityScripts(items);
    });
    const unsubAnalyses = subscribePublicAnalyses((items) => {
      setPublicAnalyses(items);
    });
    const unsubGroups = subscribePublicGroups((items) => {
      setPublicGroups(items);
    });
    return () => {
      unsubComm();
      unsubAnalyses();
      unsubGroups();
    };
  }, []);

  // Subscribe to signed-in user's private protected scripts, private analyses, likes, boosts, follows, and joined groups
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) {
      setJoinedGroups([]);
      return;
    }
    const uid = firebaseUser.uid;
    const unsubPriv = subscribePrivateScripts(uid, (cloudScripts) => {
      setUserPineScripts((localPrev) => {
        const cloudIds = new Set(cloudScripts.map((s) => s.id));
        const unsyncedLocal = localPrev.filter((s) => !cloudIds.has(s.id) && !s.authorId);
        return [...cloudScripts, ...unsyncedLocal];
      });
    });
    const unsubPrivAnalyses = subscribePrivateAnalyses(uid, accountProfile, (items) => {
      setPrivateAnalyses(items);
    });
    const unsubFollowing = subscribeUserFollowing(uid, (items) => {
      setFollowingList(items);
    });
    const unsubFollowers = subscribeUserFollowers(uid, (items) => {
      setFollowersList(items);
    });
    const unsubJoinedGroups = subscribeUserJoinedGroups(uid, (items) => {
      setJoinedGroups(items);
    });
    const unsubMyBan = subscribeMyBanStatus(uid, (ban) => {
      setMyBanRecord(ban);
    });
    let unsubAdminReports: (() => void) | undefined;
    let unsubAdminBanned: (() => void) | undefined;
    if (isPlatformAdmin) {
      unsubAdminReports = subscribeAllReports((items) => setAdminReports(items));
      unsubAdminBanned = subscribeBannedUsers((items) => setAdminBannedUsers(items));
    } else {
      setAdminReports([]);
      setAdminBannedUsers([]);
    }
    fetchUserLikedIndicatorIds(uid)
      .then((ids) => setLikedScriptIds(ids))
      .catch(() => {});
    fetchUserBoostedAnalysisIds(uid)
      .then((ids) => setBoostedAnalysisIds(ids))
      .catch(() => {});
    return () => {
      unsubPriv();
      unsubPrivAnalyses();
      unsubFollowing();
      unsubFollowers();
      unsubJoinedGroups();
      unsubMyBan();
      if (unsubAdminReports) unsubAdminReports();
      if (unsubAdminBanned) unsubAdminBanned();
    };
  }, [authReady, firebaseUser?.uid, isPlatformAdmin, accountProfile?.displayName, accountProfile?.username]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (indicatorsRef.current && !indicatorsRef.current.contains(e.target as Node)) {
        setShowIndicatorsMenu(false);
      }
      if (chartTypeRef.current && !chartTypeRef.current.contains(e.target as Node)) {
        setShowChartTypeMenu(false);
      }
      if (layoutMenuRef.current && !layoutMenuRef.current.contains(e.target as Node)) {
        setShowLayoutMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nextick_indicator_params_v1', JSON.stringify(indicatorParams));
    } catch {
      // ignore quota errors
    }
  }, [indicatorParams]);

  useEffect(() => {
    try {
      localStorage.setItem('nextick_script_inputs_v1', JSON.stringify(scriptInputOverrides));
    } catch {
      // ignore quota errors
    }
  }, [scriptInputOverrides]);

  useEffect(() => {
    saveDrawingTemplates(drawingTemplates);
  }, [drawingTemplates]);

  const activeMeta = useMemo(
    () =>
      SYMBOLS_CATALOG.find((s) => s.symbol === activeSymbol) ??
      SYMBOLS_CATALOG[0] ??
      FALLBACK_SYMBOL_META,
    [activeSymbol]
  );

  const findCutIndexForAnchor = useCallback((bars: Candle[], anchorSec: number) => {
    if (bars.length === 0) return 0;
    let lastValidIdx = 0;
    for (let i = 0; i < bars.length; i++) {
      if (bars[i].time <= anchorSec) {
        lastValidIdx = i;
      } else {
        break;
      }
    }
    return Math.max(2, Math.min(bars.length, lastValidIdx + 1));
  }, []);

  // Instant 0ms candle loading + non-blocking live API background refresh (preserves Bar Replay anchor across timeframe changes)
  const paneKeys = visiblePanes
    .map((p) => `${p.id}:${p.symbol}:${p.timeframe}:${p.compareSymbol ?? ''}`)
    .join('|');
  useEffect(() => {
    let cancelled = false;
    const prevCtx = replayContextRef.current;
    const sameSymbolAndPane =
      !prevCtx || (prevCtx.paneId === activePane.id && prevCtx.symbol === activeSymbol);
    const activeTfChanged =
      Boolean(prevCtx) &&
      sameSymbolAndPane &&
      prevCtx!.timeframe !== timeframe;

    if (!sameSymbolAndPane) {
      replayAnchorRef.current = null;
      pendingReplayAlignRef.current = null;
    } else if (
      activeTfChanged &&
      replayIndexRef.current !== null &&
      replayAnchorRef.current !== null
    ) {
      setReplayPlaying(false);
      pendingReplayAlignRef.current = {
        paneId: activePane.id,
        timeframe,
        anchorSec: replayAnchorRef.current,
      };
    }
    replayContextRef.current = { paneId: activePane.id, symbol: activeSymbol, timeframe };

    visiblePanes.forEach((pane) => {
      const meta =
        SYMBOLS_CATALOG.find((s) => s.symbol === pane.symbol) ??
        SYMBOLS_CATALOG[0] ??
        FALLBACK_SYMBOL_META;
      const historyLimit = getHistoryLimitForTimeframe(pane.timeframe);
      const isReplayTargetPane =
        sameSymbolAndPane &&
        pane.id === activePane.id &&
        replayIndexRef.current !== null &&
        replayAnchorRef.current !== null;
      const replayAnchor = isReplayTargetPane ? replayAnchorRef.current : null;
      const histAnchor = replayAnchor ?? (sameSymbolAndPane ? historicalWindowByPane[pane.id] ?? null : null);
      const tfSec = getTimeframeSeconds(pane.timeframe);
      const needsHistoricalWindow =
        histAnchor !== null &&
        (meta.liveSource === 'xauusd_oanda' || meta.liveSource === 'usoil_direct') &&
        tfSec < 86400;
      const fetchOpts = needsHistoricalWindow
        ? {
            endTime: histAnchor as number,
            windowForwardSec: Math.max(tfSec * 600, 21600),
          }
        : undefined;

      const instant = getInstantCandles(meta, pane.timeframe, historyLimit);
      const instantCoversAnchor =
        instant.candles.length > 0 &&
        (histAnchor === null ||
          !needsHistoricalWindow ||
          (instant.candles[0].time <= histAnchor &&
            instant.candles[instant.candles.length - 1].time >= histAnchor));

      if (instantCoversAnchor || (!meta.binanceSymbol && !meta.liveSource)) {
        setCandlesByPane((prev) => ({ ...prev, [pane.id]: instant.candles }));
        setLiveFeedByPane((prev) => ({ ...prev, [pane.id]: instant.isLiveApi }));
        if (isReplayTargetPane && replayAnchor !== null) {
          const cutCount = findCutIndexForAnchor(instant.candles, replayAnchor);
          setReplayIndex(cutCount);
          if (pendingReplayAlignRef.current?.paneId === pane.id) {
            pendingReplayAlignRef.current = null;
          }
          setTimeout(() => {
            chartRefs.current[pane.id]?.jumpToLatest();
          }, 50);
        }
      } else {
        setLiveFeedByPane((prev) => ({ ...prev, [pane.id]: false }));
      }

      if (meta.binanceSymbol || meta.liveSource) {
        fetchSymbolCandles(
          meta,
          pane.timeframe,
          needsHistoricalWindow ? Math.min(3600, historyLimit) : historyLimit,
          !needsHistoricalWindow && (meta.liveSource === 'xauusd_oanda' || meta.liveSource === 'usoil_direct'),
          fetchOpts
        ).then((res) => {
          if (cancelled) return;
          if (res.candles.length > 0) {
            setCandlesByPane((prev) => ({ ...prev, [pane.id]: res.candles }));
            setLiveFeedByPane((prev) => ({ ...prev, [pane.id]: res.isLiveApi }));
            setHistoricalWindowByPane((prev) => ({
              ...prev,
              [pane.id]: res.isHistoricalBridge && histAnchor !== null ? histAnchor : null,
            }));

            if (
              pane.id === activePane.id &&
              replayIndexRef.current !== null &&
              replayAnchorRef.current !== null
            ) {
              const cutCount = findCutIndexForAnchor(res.candles, replayAnchorRef.current);
              setReplayIndex(cutCount);
              if (pendingReplayAlignRef.current?.paneId === pane.id) {
                pendingReplayAlignRef.current = null;
              }
              setTimeout(() => {
                chartRefs.current[pane.id]?.jumpToLatest();
              }, 60);
            }
          }
        });
      }

      if (pane.compareSymbol) {
        const cmpMeta = SYMBOLS_CATALOG.find((s) => s.symbol === pane.compareSymbol);
        if (cmpMeta) {
          const cmpKey = `${cmpMeta.symbol}:${pane.timeframe}`;
          const cmpInstant = getInstantCandles(cmpMeta, pane.timeframe, 400);
          setCompareCandlesByKey((prev) => ({ ...prev, [cmpKey]: cmpInstant.candles }));
          if (cmpMeta.binanceSymbol || cmpMeta.liveSource) {
            fetchSymbolCandles(cmpMeta, pane.timeframe, 400).then((res) => {
              if (cancelled) return;
              setCompareCandlesByKey((prev) => ({ ...prev, [cmpKey]: res.candles }));
            });
          }
        }
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paneKeys]);

  // Reset replay ONLY when switching active symbol or pane (NOT when switching timeframe!)
  useEffect(() => {
    setReplayIndex(null);
    replayAnchorRef.current = null;
    pendingReplayAlignRef.current = null;
    setReplayPlaying(false);
    setReplaySelectingBar(false);
    setReplayMenuOpen(false);
    setReplaySpeedMenuOpen(false);
    setReplayDatePickerOpen(false);
    setSelectedDrawingId(null);
  }, [activeSymbol, activePane.id]);

  // Initial live crypto quote refresh
  useEffect(() => {
    refreshLiveCryptoQuotes(buildInitialQuotes()).then((updated) => {
      setQuotes(updated);
    });
  }, []);

  // Bar Replay Auto-Play Timer with TradingView speeds (10x -> 0.1x)
  useEffect(() => {
    if (!replayPlaying || replayIndex === null || replaySelectingBar || pendingReplayAlignRef.current) return;
    const allBars = candlesByPane[activePane.id] ?? [];
    const total = allBars.length;
    if (total === 0) return;
    if (replayIndex >= total) {
      setReplayPlaying(false);
      return;
    }
    const speedMsMap: Record<number, number> = {
      10: 100,
      7: 145,
      5: 200,
      3: 330,
      1: 950,
      0.5: 1800,
      0.3: 2600,
      0.2: 3800,
      0.1: 5500,
    };
    const intervalMs = speedMsMap[replaySpeed] ?? 950;
    const timer = setInterval(() => {
      setReplayIndex((prev) => {
        if (prev === null || pendingReplayAlignRef.current) return prev;
        if (prev >= total) {
          setReplayPlaying(false);
          return prev;
        }
        const next = prev + 1;
        const bar = allBars[next - 1];
        if (bar) {
          replayAnchorRef.current = bar.time + getTimeframeSeconds(timeframe) - 1;
        }
        return next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [replayPlaying, replayIndex, replaySelectingBar, replaySpeed, candlesByPane, activePane.id, timeframe]);

  const checkAlertsAndPositions = useCallback(
    (nextQuotes: Record<string, TickerQuote>) => {
      setAlerts((prevAlerts) => {
        let changed = false;
        const nextAlerts = prevAlerts.map((al) => {
          if (!al.active || al.triggeredAt) return al;
          const q = nextQuotes[al.symbol];
          if (!q) return al;
          const hit =
            (al.condition === 'above' && q.price >= al.targetPrice) ||
            (al.condition === 'below' && q.price <= al.targetPrice);
          if (hit) {
            changed = true;
            const meta = SYMBOLS_CATALOG.find((s) => s.symbol === al.symbol);
            setToastMsg(
              `${t(lang, 'alertTriggeredToast')}: ${
                meta?.displaySymbol ?? al.symbol
              } @ ${formatPrice(q.price, meta?.precision ?? 2)}`
            );
            return { ...al, active: false, triggeredAt: Date.now() };
          }
          return al;
        });
        return changed ? nextAlerts : prevAlerts;
      });

      // Check Stop Loss / Take Profit on open Paper Positions
      setPaperPositions((prevPos) => {
        const remaining: PaperPosition[] = [];
        const closed: PaperTradeHistory[] = [];
        for (const pos of prevPos) {
          const cur = nextQuotes[pos.symbol]?.price;
          if (!cur) {
            remaining.push(pos);
            continue;
          }
          const hitTp =
            pos.takeProfit !== undefined &&
            ((pos.side === 'long' && cur >= pos.takeProfit) ||
              (pos.side === 'short' && cur <= pos.takeProfit));
          const hitSl =
            pos.stopLoss !== undefined &&
            ((pos.side === 'long' && cur <= pos.stopLoss) ||
              (pos.side === 'short' && cur >= pos.stopLoss));

          if (hitTp || hitSl) {
            const exitPrice = hitTp ? (pos.takeProfit as number) : (pos.stopLoss as number);
            const diff = pos.side === 'long' ? exitPrice - pos.entryPrice : pos.entryPrice - exitPrice;
            const pnl = diff * pos.qty;
            closed.push({
              id: `hist-${Date.now()}-${pos.id}`,
              symbol: pos.symbol,
              side: pos.side,
              qty: pos.qty,
              entryPrice: pos.entryPrice,
              exitPrice,
              pnl,
              closedAt: Date.now(),
            });
            setPaperBalance((b) => b + pnl);
            setToastMsg(`${pos.symbol} ${hitTp ? 'TP' : 'SL'} ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}`);
          } else {
            remaining.push(pos);
          }
        }
        if (closed.length > 0) {
          setPaperHistory((h) => [...closed, ...h]);
          return remaining;
        }
        return prevPos;
      });
    },
    [lang]
  );

  // Real-time Binance WebSocket stream for Crypto + simulated tick engine for non-crypto assets
  useEffect(() => {
    if (!isStreaming || replayIndex !== null) return;

    const pendingWsTicks = new Map<
      string,
      { price: number; changePercent: number; high: number; low: number }
    >();

    const unsubWs = subscribeLiveCryptoWebSocket((binanceSym, price, changePercent, high, low) => {
      pendingWsTicks.set(binanceSym, { price, changePercent, high, low });
    });

    // Flush live WebSocket updates smoothly (~1x/sec) so the chart remains responsive during drawing/pinch/pan
    const wsFlushInterval = setInterval(() => {
      if (isChartBusyForTicks() || pendingWsTicks.size === 0) return;
      const snapshot = new Map(pendingWsTicks);
      pendingWsTicks.clear();

      setQuotes((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [binanceSym, tick] of snapshot.entries()) {
          const cur = next[binanceSym];
          if (!cur) continue;
          changed = true;
          const change = tick.price - cur.prevClose;
          next[binanceSym] = {
            ...cur,
            price: tick.price,
            change,
            changePercent: tick.changePercent,
            high24h: Math.max(cur.high24h, tick.high),
            low24h: Math.min(cur.low24h, tick.low),
            sparkline: [...cur.sparkline.slice(1), tick.price],
            isLiveApi: true,
          };
        }
        if (!changed) return prev;
        checkAlertsAndPositions(next);
        return next;
      });

      setCandlesByPane((prevMap) => {
        let mutated = false;
        const nextMap = { ...prevMap };
        const nowSec = Math.floor(Date.now() / 1000);
        for (const pane of visiblePanes) {
          const tick = snapshot.get(pane.symbol);
          if (!tick) continue;
          const list = nextMap[pane.id];
          if (!list || list.length === 0) continue;
          const step = getTimeframeSeconds(pane.timeframe);
          const last = list[list.length - 1];
          mutated = true;
          if (nowSec - last.time >= step) {
            nextMap[pane.id] = [
              ...list.slice(1),
              {
                time: last.time + step,
                open: last.close,
                high: Math.max(last.close, tick.price),
                low: Math.min(last.close, tick.price),
                close: tick.price,
                volume: Math.round(last.volume * 0.25),
              },
            ];
          } else {
            nextMap[pane.id] = [
              ...list.slice(0, -1),
              {
                ...last,
                close: tick.price,
                high: Math.max(last.high, tick.price),
                low: Math.min(last.low, tick.price),
              },
            ];
          }
        }
        return mutated ? nextMap : prevMap;
      });
    }, 950);

    // Live OANDA:XAUUSD sub-second quote polling + periodic/bar-close OANDA candle sync
    const xauMeta = SYMBOLS_CATALOG.find((s) => s.liveSource === 'xauusd_oanda');
    let xauInFlight = false;
    let xauBarsSyncInFlight = false;
    let lastXauCandleSyncAt = Date.now();

    const syncVisibleXauCandles = async () => {
      if (!xauMeta || xauBarsSyncInFlight || isChartBusyForTicks()) return;
      const xauPanes = visiblePanes.filter(
        (p) => p.symbol === xauMeta.symbol && !historicalWindowByPane[p.id]
      );
      if (xauPanes.length === 0) return;
      xauBarsSyncInFlight = true;
      lastXauCandleSyncAt = Date.now();
      try {
        await Promise.all(
          xauPanes.map(async (pane) => {
            const res = await fetchSymbolCandles(xauMeta, pane.timeframe, 240, true);
            if (res.isLiveApi && res.candles.length > 0 && !isChartBusyForTicks()) {
              setCandlesByPane((prev) => {
                const curList = prev[pane.id] ?? [];
                const merged = mergeCandleTail(curList, res.candles);
                return { ...prev, [pane.id]: merged };
              });
              setLiveFeedByPane((prev) => ({ ...prev, [pane.id]: true }));
            }
          })
        );
      } finally {
        xauBarsSyncInFlight = false;
      }
    };

    const xauInterval = xauMeta
      ? setInterval(async () => {
          if (xauInFlight || isChartBusyForTicks()) return;
          xauInFlight = true;
          try {
            const xau = await fetchLiveXauQuoteClient();
            if (!xau || isChartBusyForTicks()) return;

            setQuotes((prev) => {
              const cur = prev.XAUUSD;
              if (!cur) return prev;
              const next: Record<string, TickerQuote> = {
                ...prev,
                XAUUSD: {
                  ...cur,
                  price: xau.price,
                  bid: xau.bid,
                  ask: xau.ask,
                  prevClose: xau.prevClose || xau.open || cur.prevClose,
                  change: xau.change,
                  changePercent: xau.changePercent,
                  high24h: xau.high24h || Math.max(cur.high24h, xau.price),
                  low24h: xau.low24h || Math.min(cur.low24h, xau.price),
                  sparkline: [...cur.sparkline.slice(1), xau.price],
                  isLiveApi: true,
                },
              };
              checkAlertsAndPositions(next);
              return next;
            });

            let barRolledOver = false;
            setCandlesByPane((prevMap) => {
              let mutated = false;
              const nextMap = { ...prevMap };
              const nowSec = Math.floor(Date.now() / 1000);
              for (const pane of visiblePanes) {
                if (pane.symbol !== 'XAUUSD' || historicalWindowByPane[pane.id]) continue;
                const list = nextMap[pane.id];
                if (!list || list.length === 0) continue;
                const step = getTimeframeSeconds(pane.timeframe);
                const detectedStep =
                  list.length >= 2 ? list[list.length - 1].time - list[list.length - 2].time : step;
                const barStep = step < 60 && detectedStep >= 60 ? detectedStep : step;
                const last = list[list.length - 1];
                mutated = true;
                if (nowSec - last.time >= barStep) {
                  barRolledOver = true;
                  const stepsElapsed = Math.max(1, Math.floor((nowSec - last.time) / barStep));
                  const nextTime = last.time + stepsElapsed * barStep;
                  nextMap[pane.id] = [
                    ...list.slice(1),
                    {
                      time: nextTime,
                      open: last.close,
                      high: Math.max(last.close, xau.price),
                      low: Math.min(last.close, xau.price),
                      close: xau.price,
                      volume: Math.max(1, Math.round(last.volume * 0.1)),
                    },
                  ];
                } else {
                  nextMap[pane.id] = [
                    ...list.slice(0, -1),
                    {
                      ...last,
                      close: xau.price,
                      high: Math.max(last.high, xau.price),
                      low: Math.min(last.low, xau.price),
                    },
                  ];
                }
              }
              return mutated ? nextMap : prevMap;
            });

            if (barRolledOver || Date.now() - lastXauCandleSyncAt >= 5000) {
              void syncVisibleXauCandles();
            }
          } finally {
            xauInFlight = false;
          }
        }, 750)
      : null;

    // Live NYMEX:CL=F (USOIL) quote polling + candle sync
    const oilMeta = SYMBOLS_CATALOG.find((s) => s.liveSource === 'usoil_direct');
    let oilInFlight = false;
    let oilBarsSyncInFlight = false;
    let lastOilCandleSyncAt = Date.now();

    const syncVisibleOilCandles = async () => {
      if (!oilMeta || oilBarsSyncInFlight || isChartBusyForTicks()) return;
      const oilPanes = visiblePanes.filter(
        (p) => p.symbol === oilMeta.symbol && !historicalWindowByPane[p.id]
      );
      if (oilPanes.length === 0) return;
      oilBarsSyncInFlight = true;
      lastOilCandleSyncAt = Date.now();
      try {
        await Promise.all(
          oilPanes.map(async (pane) => {
            const res = await fetchSymbolCandles(oilMeta, pane.timeframe, 240, true);
            if (res.isLiveApi && res.candles.length > 0 && !isChartBusyForTicks()) {
              setCandlesByPane((prev) => {
                const curList = prev[pane.id] ?? [];
                const merged = mergeCandleTail(curList, res.candles);
                return { ...prev, [pane.id]: merged };
              });
              setLiveFeedByPane((prev) => ({ ...prev, [pane.id]: true }));
            }
          })
        );
      } finally {
        oilBarsSyncInFlight = false;
      }
    };

    const oilInterval = oilMeta
      ? setInterval(async () => {
          if (oilInFlight || isChartBusyForTicks()) return;
          oilInFlight = true;
          try {
            const oil = await fetchLiveOilQuoteClient();
            if (!oil || isChartBusyForTicks()) return;

            setQuotes((prev) => {
              const cur = prev.USOIL;
              if (!cur) return prev;
              const next: Record<string, TickerQuote> = {
                ...prev,
                USOIL: {
                  ...cur,
                  price: oil.price,
                  bid: oil.bid,
                  ask: oil.ask,
                  prevClose: oil.prevClose || oil.open || cur.prevClose,
                  change: oil.change,
                  changePercent: oil.changePercent,
                  high24h: oil.high24h || Math.max(cur.high24h, oil.price),
                  low24h: oil.low24h || Math.min(cur.low24h, oil.price),
                  sparkline: [...cur.sparkline.slice(1), oil.price],
                  isLiveApi: true,
                },
              };
              checkAlertsAndPositions(next);
              return next;
            });

            let barRolledOver = false;
            setCandlesByPane((prevMap) => {
              let mutated = false;
              const nextMap = { ...prevMap };
              const nowSec = Math.floor(Date.now() / 1000);
              for (const pane of visiblePanes) {
                if (pane.symbol !== 'USOIL' || historicalWindowByPane[pane.id]) continue;
                const list = nextMap[pane.id];
                if (!list || list.length === 0) continue;
                const step = getTimeframeSeconds(pane.timeframe);
                const detectedStep =
                  list.length >= 2 ? list[list.length - 1].time - list[list.length - 2].time : step;
                const barStep = step < 60 && detectedStep >= 60 ? detectedStep : step;
                const last = list[list.length - 1];
                mutated = true;
                if (nowSec - last.time >= barStep) {
                  barRolledOver = true;
                  const stepsElapsed = Math.max(1, Math.floor((nowSec - last.time) / barStep));
                  const nextTime = last.time + stepsElapsed * barStep;
                  nextMap[pane.id] = [
                    ...list.slice(1),
                    {
                      time: nextTime,
                      open: last.close,
                      high: Math.max(last.close, oil.price),
                      low: Math.min(last.close, oil.price),
                      close: oil.price,
                      volume: Math.max(1, Math.round(last.volume * 0.1)),
                    },
                  ];
                } else {
                  nextMap[pane.id] = [
                    ...list.slice(0, -1),
                    {
                      ...last,
                      close: oil.price,
                      high: Math.max(last.high, oil.price),
                      low: Math.min(last.low, oil.price),
                    },
                  ];
                }
              }
              return mutated ? nextMap : prevMap;
            });

            if (barRolledOver || Date.now() - lastOilCandleSyncAt >= 6000) {
              void syncVisibleOilCandles();
            }
          } finally {
            oilInFlight = false;
          }
        }, 1250)
      : null;

    const interval = setInterval(() => {
      if (isChartBusyForTicks()) return;
      setQuotes((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const meta of SYMBOLS_CATALOG) {
          if (meta.binanceSymbol || meta.liveSource) continue;
          const cur = next[meta.symbol];
          if (!cur) continue;
          changed = true;
          const drift = (Math.random() - 0.495) * meta.volatility * 0.25;
          const newPrice = Number(
            Math.max(0.0001, cur.price * (1 + drift)).toFixed(meta.precision)
          );
          const change = newPrice - cur.prevClose;
          const changePercent = (change / Math.max(cur.prevClose, 1e-9)) * 100;
          next[meta.symbol] = {
            ...cur,
            price: newPrice,
            change,
            changePercent,
            high24h: Math.max(cur.high24h, newPrice),
            low24h: Math.min(cur.low24h, newPrice),
            sparkline: [...cur.sparkline.slice(1), newPrice],
          };
        }
        if (!changed) return prev;
        checkAlertsAndPositions(next);
        return next;
      });

      setCandlesByPane((prevMap) => {
        let mutated = false;
        const nextMap = { ...prevMap };
        const nowSec = Math.floor(Date.now() / 1000);
        for (const pane of visiblePanes) {
          const list = nextMap[pane.id];
          if (!list || list.length === 0) continue;
          const meta =
            SYMBOLS_CATALOG.find((s) => s.symbol === pane.symbol) ??
            SYMBOLS_CATALOG[0] ??
            FALLBACK_SYMBOL_META;
          if (meta.symbol === FALLBACK_SYMBOL_META.symbol) continue;
          if (meta.binanceSymbol || meta.liveSource) continue;
          mutated = true;
          const step = getTimeframeSeconds(pane.timeframe);
          const last = list[list.length - 1];
          const drift = (Math.random() - 0.495) * meta.volatility * 0.25;
          const nextClose = Number(
            Math.max(0.0001, last.close * (1 + drift)).toFixed(meta.precision)
          );

          if (nowSec - last.time >= step) {
            nextMap[pane.id] = [
              ...list.slice(1),
              {
                time: last.time + step,
                open: last.close,
                high: Math.max(last.close, nextClose),
                low: Math.min(last.close, nextClose),
                close: nextClose,
                volume: Math.round(last.volume * (0.2 + Math.random() * 0.4)),
              },
            ];
          } else {
            nextMap[pane.id] = [
              ...list.slice(0, -1),
              {
                ...last,
                close: nextClose,
                high: Math.max(last.high, nextClose),
                low: Math.min(last.low, nextClose),
                volume: last.volume + Math.round(Math.random() * 25),
              },
            ];
          }
        }
        return mutated ? nextMap : prevMap;
      });
    }, 1400);

    return () => {
      unsubWs();
      clearInterval(wsFlushInterval);
      if (xauInterval) clearInterval(xauInterval);
      if (oilInterval) clearInterval(oilInterval);
      clearInterval(interval);
    };
  }, [isStreaming, replayIndex, visiblePanes, liveFeedByPane, historicalWindowByPane, checkAlertsAndPositions]);

  useEffect(() => {
    if (!toastMsg || chartSettings.autoHideToast === false) return;
    const timer = setTimeout(() => setToastMsg(null), 4800);
    return () => clearTimeout(timer);
  }, [toastMsg, chartSettings.autoHideToast]);

  const rawActiveCandles = candlesByPane[activePane.id] ?? [];
  const activeCandles = useMemo(() => {
    if (replayIndex === null) return rawActiveCandles;
    return rawActiveCandles.slice(0, Math.max(2, replayIndex));
  }, [rawActiveCandles, replayIndex]);

  const activeQuote = quotes[activeSymbol];
  const latestCandle = activeCandles[activeCandles.length - 1] ?? null;
  const activeDrawings = drawingsBySymbol[activeSymbol] ?? EMPTY_DRAWINGS;
  const activeRedo = redoBySymbol[activeSymbol] ?? EMPTY_DRAWINGS;
  const selectedDrawing = activeDrawings.find((d) => d.id === selectedDrawingId) ?? null;

  const activePaneScripts = useMemo(() => {
    const enabledUser = userPineScripts.filter((s) => s.enabled);
    const enabledIds = new Set(enabledUser.map((s) => s.id));
    const enabledCommunity = [
      ...publishedCommunityScripts,
      ...COMMUNITY_SCRIPTS,
    ].filter(
      (s) => activeCommunityIds.includes(s.id) && !enabledIds.has(s.id)
    );
    return [...enabledUser, ...enabledCommunity].map((sc) =>
      scriptInputOverrides[sc.id]
        ? { ...sc, inputValues: { ...(sc.inputValues ?? {}), ...scriptInputOverrides[sc.id] } }
        : sc
    );
  }, [userPineScripts, publishedCommunityScripts, activeCommunityIds, scriptInputOverrides]);

  const evaluatedByPane = useEvaluatedPaneScripts({
    visiblePanes,
    candlesByPane,
    activeScripts: activePaneScripts,
    hiddenIndicatorIds,
    activePaneId: activePane.id,
    replayIndex,
    replaySelectingBar,
  });

  const [hiddenScriptEval, setHiddenScriptEval] = useState<EvaluatedPineScript | undefined>(undefined);
  useEffect(() => {
    if (indicatorSettingsTarget?.kind !== 'pine') {
      setHiddenScriptEval(undefined);
      return;
    }
    const existing = (evaluatedByPane[activePane.id] ?? EMPTY_EVALUATED_SCRIPTS).find(
      (e) => e.id === indicatorSettingsTarget.script.id
    );
    if (existing) {
      setHiddenScriptEval(existing);
      return;
    }
    let cancelled = false;
    const sc = {
      ...indicatorSettingsTarget.script,
      inputValues:
        scriptInputOverrides[indicatorSettingsTarget.script.id] ??
        indicatorSettingsTarget.script.inputValues,
    };
    void compileAndRunPineScriptAsync(sc, activeCandles, activeSymbol, timeframe).then((res) => {
      if (!cancelled && res.ok) setHiddenScriptEval(res.evaluated);
    });
    return () => {
      cancelled = true;
    };
  }, [
    indicatorSettingsTarget,
    evaluatedByPane,
    activePane.id,
    activeCandles,
    activeSymbol,
    timeframe,
    scriptInputOverrides,
  ]);

  const visibleIndicatorsByPane = useMemo(() => {
    const out: Record<string, IndicatorConfig> = {};
    const hiddenSet = new Set(hiddenIndicatorIds);
    for (const pane of visiblePanes) {
      if (hiddenSet.size === 0) {
        out[pane.id] = pane.indicators;
      } else {
        out[pane.id] = {
          sma20: pane.indicators.sma20 && !hiddenSet.has('ind:sma20'),
          ema50: pane.indicators.ema50 && !hiddenSet.has('ind:ema50'),
          ema200: pane.indicators.ema200 && !hiddenSet.has('ind:ema200'),
          bollinger: pane.indicators.bollinger && !hiddenSet.has('ind:bollinger'),
          vwap: pane.indicators.vwap && !hiddenSet.has('ind:vwap'),
          supertrend: pane.indicators.supertrend && !hiddenSet.has('ind:supertrend'),
          volume: pane.indicators.volume && !hiddenSet.has('ind:volume'),
          rsi: pane.indicators.rsi && !hiddenSet.has('ind:rsi'),
          macd: pane.indicators.macd && !hiddenSet.has('ind:macd'),
          stochRsi: pane.indicators.stochRsi && !hiddenSet.has('ind:stochRsi'),
          atr: pane.indicators.atr && !hiddenSet.has('ind:atr'),
        };
      }
    }
    return out;
  }, [visiblePanes, hiddenIndicatorIds]);

  const handleToggleMobileOhlcCollapse = useCallback(() => {
    setMobileOhlcCollapsed((v) => !v);
  }, []);
  const handleLegendToggleHidden = useCallback((id: string) => {
    setHiddenIndicatorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);
  const handleLegendRemovePineScript = useCallback((script: PineScriptItem) => {
    if (script.category === 'user' || !script.category) {
      setUserPineScripts((prev) =>
        prev.map((s) => (s.id === script.id ? { ...s, enabled: false } : s))
      );
    } else {
      setActiveCommunityIds((prev) => prev.filter((id) => id !== script.id));
    }
    setHiddenIndicatorIds((prev) => prev.filter((item) => item !== `script:${script.id}`));
  }, []);
  const handleLegendEditPineScript = useCallback((script: PineScriptItem) => {
    setEditingPineScript(script);
    setPineEditorOpen(true);
  }, []);
  const handleLegendToggleFavorite = useCallback((id: string) => {
    setFavoriteIndicators((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);
  const handleLegendOpenObjectTree = useCallback(() => setObjectTreeOpen(true), []);
  const handleLegendHideAll = useCallback((ids: string[]) => {
    setHiddenIndicatorIds((prev) => Array.from(new Set([...prev, ...ids])));
  }, []);
  const handleLegendShowAll = useCallback(() => setHiddenIndicatorIds([]), []);
  const handleChartToolUsed = useCallback(() => setActiveTool('crosshair'), []);

  // Check Replay TP/SL and Alerts whenever replay bar advances
  useEffect(() => {
    if (replayIndex === null || !latestCandle) return;
    const baseQuote = quotes[activeSymbol];
    if (!baseQuote) return;
    checkAlertsAndPositions({
      ...quotes,
      [activeSymbol]: { ...baseQuote, price: latestCandle.close },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayIndex]);

  const currentPrices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const key of Object.keys(quotes)) {
      map[key] = quotes[key].price;
    }
    if (replayIndex !== null && latestCandle) {
      map[activeSymbol] = latestCandle.close;
    }
    return map;
  }, [quotes, replayIndex, latestCandle, activeSymbol]);

  const handleToggleFavorite = (symbol: string) => {
    setFavorites((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    );
  };

  const handleToggleFavoriteTool = (tool: DrawingTool) => {
    setFavoriteTools((prev) =>
      prev.includes(tool) ? prev.filter((item) => item !== tool) : [...prev, tool]
    );
  };

  const handleToggleFavoriteTimeframe = (tf: Timeframe) => {
    setFavoriteTimeframes((prev) =>
      prev.includes(tf) ? prev.filter((item) => item !== tf) : [...prev, tf]
    );
  };

  const handleAddCustomTimeframe = (tf: Timeframe) => {
    setCustomTimeframes((prev) => (prev.includes(tf) ? prev : [...prev, tf]));
    setFavoriteTimeframes((prev) => (prev.includes(tf) ? prev : [...prev, tf]));
  };

  const handleRemoveCustomTimeframe = (tf: Timeframe) => {
    setCustomTimeframes((prev) => prev.filter((item) => item !== tf));
    setFavoriteTimeframes((prev) => prev.filter((item) => item !== tf));
  };

  const handleReturnToLive = useCallback(async () => {
    setHistoricalWindowByPane((prev) => ({ ...prev, [activePane.id]: null }));
    if (activeMeta.liveSource || activeMeta.binanceSymbol) {
      const limit = getHistoryLimitForTimeframe(timeframe);
      const res = await fetchSymbolCandles(activeMeta, timeframe, limit, true);
      if (res.candles.length > 0) {
        setCandlesByPane((prev) => ({ ...prev, [activePane.id]: res.candles }));
        setLiveFeedByPane((prev) => ({ ...prev, [activePane.id]: res.isLiveApi }));
        setTimeout(() => chartRefs.current[activePane.id]?.jumpToLatest(), 50);
      }
    }
  }, [activePane.id, activeMeta, timeframe]);

  const handleSelectDateRange = (preset: DateRangePresetId) => {
    setHistoricalWindowByPane((prev) => ({ ...prev, [activePane.id]: null }));
    const map: Record<DateRangePresetId, { tf: Timeframe; bars: number }> = {
      '1D': { tf: '5m', bars: 96 },
      '5D': { tf: '30m', bars: 120 },
      '1M': { tf: '1H', bars: 180 },
      '3M': { tf: '4H', bars: 180 },
      '6M': { tf: '1D', bars: 130 },
      YTD: { tf: '1D', bars: 165 },
      '1Y': { tf: '1D', bars: 265 },
      '5Y': { tf: '1W', bars: 265 },
      ALL: { tf: '1M', bars: 300 },
    };
    const cfg = map[preset];
    if (activePane.timeframe !== cfg.tf) {
      updateActivePane((p) => ({ ...p, timeframe: cfg.tf }));
      setTimeout(() => {
        chartRefs.current[activePane.id]?.setVisibleRange(cfg.bars, chartSettings.marginRightBars ?? 8);
      }, 650);
    } else {
      chartRefs.current[activePane.id]?.setVisibleRange(cfg.bars, chartSettings.marginRightBars ?? 8);
    }
  };

  const handleGoToTimestamp = async (unixSec: number) => {
    const firstBar = rawActiveCandles[0];
    const lastBar = rawActiveCandles[rawActiveCandles.length - 1];
    const tfSec = getTimeframeSeconds(timeframe);
    if (
      (activeMeta.liveSource === 'xauusd_oanda' || activeMeta.liveSource === 'usoil_direct') &&
      tfSec < 86400 &&
      (!firstBar || unixSec < firstBar.time || !lastBar || unixSec > lastBar.time)
    ) {
      const limit = Math.min(3600, getHistoryLimitForTimeframe(timeframe));
      const res = await fetchSymbolCandles(activeMeta, timeframe, limit, false, {
        endTime: unixSec,
        windowForwardSec: Math.max(tfSec * 500, 14400),
      });
      if (res.candles.length > 0) {
        setCandlesByPane((prev) => ({ ...prev, [activePane.id]: res.candles }));
        setLiveFeedByPane((prev) => ({ ...prev, [activePane.id]: res.isLiveApi }));
        setHistoricalWindowByPane((prev) => ({
          ...prev,
          [activePane.id]: res.isHistoricalBridge ? unixSec : null,
        }));
        if (replayIndex !== null) {
          const cutCount = findCutIndexForAnchor(res.candles, unixSec);
          replayAnchorRef.current = res.candles[cutCount - 1].time + tfSec - 1;
          setReplayIndex(cutCount);
          setReplaySelectingBar(false);
          setReplayPlaying(false);
        }
        setTimeout(() => {
          chartRefs.current[activePane.id]?.jumpToTimestamp(unixSec);
        }, 70);
        return;
      }
    }

    if (firstBar && unixSec < firstBar.time && activePane.timeframe !== '1D') {
      updateActivePane((p) => ({ ...p, timeframe: '1D' }));
      setTimeout(() => {
        chartRefs.current[activePane.id]?.jumpToTimestamp(unixSec);
      }, 950);
    } else {
      chartRefs.current[activePane.id]?.jumpToTimestamp(unixSec);
    }
  };

  const handleAddDrawing = (symbol: string, drawing: DrawingObject) => {
    if (lockDrawings) return;
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [symbol]: [...(prev[symbol] ?? []), drawing],
    }));
    setRedoBySymbol((prev) => ({ ...prev, [symbol]: [] }));
    if (!stayInDrawing) {
      setSelectedDrawingId(drawing.id);
      setDrawingBarPopover(null);
    }
  };

  const handleUpdateDrawing = (symbol: string, updated: DrawingObject) => {
    if (lockDrawings) return;
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [symbol]: (prev[symbol] ?? []).map((d) => (d.id === updated.id ? updated : d)),
    }));
  };

  const handleDeleteSelectedDrawing = () => {
    if (!selectedDrawingId) return;
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: (prev[activeSymbol] ?? []).filter((d) => d.id !== selectedDrawingId),
    }));
    setSelectedDrawingId(null);
  };

  const handleRecolorSelectedDrawing = (color: string) => {
    if (!selectedDrawingId) return;
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: (prev[activeSymbol] ?? []).map((d) => {
        if (d.id !== selectedDrawingId || !('color' in d)) return d;
        return d.type === 'text' ? { ...d, color, textColor: color } : { ...d, color };
      }),
    }));
  };

  const handlePatchSelectedDrawing = (patch: Partial<DrawingObject>) => {
    if (!selectedDrawingId) return;
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: (prev[activeSymbol] ?? []).map((d) =>
        d.id === selectedDrawingId ? ({ ...d, ...patch } as DrawingObject) : d
      ),
    }));
  };

  const offsetDrawingForClone = (source: DrawingObject): DrawingObject => {
    const stepTime = getTimeframeSeconds(timeframe) * 3;
    const stepPrice = activeMeta.basePrice * 0.004;
    const copyBase = { ...source, id: `drw-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    if (copyBase.type === 'hline') {
      return { ...copyBase, price: copyBase.price + stepPrice };
    }
    if (copyBase.type === 'vline') {
      return { ...copyBase, time: copyBase.time + stepTime };
    }
    if (copyBase.type === 'longpos' || copyBase.type === 'shortpos') {
      return {
        ...copyBase,
        entry: { time: copyBase.entry.time + stepTime, price: copyBase.entry.price + stepPrice },
        endTime: copyBase.endTime + stepTime,
        targetPrice: copyBase.targetPrice + stepPrice,
        stopPrice: copyBase.stopPrice + stepPrice,
      };
    }
    if ('p1' in copyBase && 'p2' in copyBase) {
      return {
        ...copyBase,
        p1: { time: copyBase.p1.time + stepTime, price: copyBase.p1.price + stepPrice },
        p2: { time: copyBase.p2.time + stepTime, price: copyBase.p2.price + stepPrice },
        ...('p3' in copyBase && copyBase.p3
          ? { p3: { time: copyBase.p3.time + stepTime, price: copyBase.p3.price + stepPrice } }
          : {}),
      } as DrawingObject;
    }
    if ('points' in copyBase && Array.isArray(copyBase.points)) {
      return {
        ...copyBase,
        points: copyBase.points.map((pt) => ({
          time: pt.time + stepTime,
          price: pt.price + stepPrice,
        })),
      } as DrawingObject;
    }
    if ('p1' in copyBase) {
      return {
        ...copyBase,
        p1: { time: copyBase.p1.time + stepTime, price: copyBase.p1.price + stepPrice },
      };
    }
    return copyBase;
  };

  const handleDuplicateSelectedDrawing = () => {
    if (!selectedDrawing) return;
    const duplicated = offsetDrawingForClone(selectedDrawing);
    handleAddDrawing(activeSymbol, duplicated);
    setSelectedDrawingId(duplicated.id);
  };

  const handleUndoDrawing = () => {
    const list = drawingsBySymbol[activeSymbol] ?? [];
    if (list.length === 0) return;
    const removed = list[list.length - 1];
    setDrawingsBySymbol((prev) => ({ ...prev, [activeSymbol]: list.slice(0, -1) }));
    setRedoBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: [...(prev[activeSymbol] ?? []), removed],
    }));
    if (selectedDrawingId === removed.id) setSelectedDrawingId(null);
  };

  const handleRedoDrawing = () => {
    const list = redoBySymbol[activeSymbol] ?? [];
    if (list.length === 0) return;
    const restored = list[list.length - 1];
    setRedoBySymbol((prev) => ({ ...prev, [activeSymbol]: list.slice(0, -1) }));
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: [...(prev[activeSymbol] ?? []), restored],
    }));
  };

  const handleClearDrawings = () => {
    setDrawingsBySymbol((prev) => ({ ...prev, [activeSymbol]: [] }));
    setRedoBySymbol((prev) => ({ ...prev, [activeSymbol]: [] }));
    setSelectedDrawingId(null);
  };

  const handleSaveAlert = (payload: {
    symbol: string;
    condition: 'above' | 'below';
    targetPrice: number;
    note: string;
  }) => {
    const newAlert: PriceAlert = {
      id: `al-${Date.now()}`,
      symbol: payload.symbol,
      condition: payload.condition,
      targetPrice: payload.targetPrice,
      note: payload.note,
      active: true,
      createdAt: Date.now(),
    };
    setAlerts((prev) => [newAlert, ...prev]);
  };

  const handlePlacePaperOrder = (payload: {
    symbol: string;
    side: 'long' | 'short';
    qty: number;
    stopLoss?: number;
    takeProfit?: number;
  }) => {
    const meta = SYMBOLS_CATALOG.find((s) => s.symbol === payload.symbol);
    if (!meta || meta.symbol === FALLBACK_SYMBOL_META.symbol) return;
    const isReplayingThisSymbol = replayIndex !== null && payload.symbol === activeSymbol && latestCandle;
    const live = isReplayingThisSymbol ? latestCandle.close : (quotes[payload.symbol]?.price ?? meta.basePrice);
    const spread = Math.max(
      live * (meta.category === 'forex' ? 0.00018 : 0.00012),
      Math.pow(10, -meta.precision)
    );
    const fillPrice = Number(
      (payload.side === 'long' ? live + spread * 0.5 : live - spread * 0.5).toFixed(
        meta.precision
      )
    );

    const newPos: PaperPosition = {
      id: `pos-${Date.now()}`,
      symbol: payload.symbol,
      side: payload.side,
      qty: payload.qty,
      entryPrice: fillPrice,
      stopLoss: payload.stopLoss,
      takeProfit: payload.takeProfit,
      openedAt: Date.now(),
    };
    setPaperPositions((prev) => [newPos, ...prev]);
  };

  const handleClosePaperPosition = (id: string) => {
    const pos = paperPositions.find((p) => p.id === id);
    if (!pos) return;
    const isReplayingThisSymbol = replayIndex !== null && pos.symbol === activeSymbol && latestCandle;
    const cur = isReplayingThisSymbol ? latestCandle.close : (quotes[pos.symbol]?.price ?? pos.entryPrice);
    const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
    const pnl = diff * pos.qty;
    setPaperBalance((b) => b + pnl);
    setPaperPositions((prev) => prev.filter((p) => p.id !== id));
    setPaperHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        symbol: pos.symbol,
        side: pos.side,
        qty: pos.qty,
        entryPrice: pos.entryPrice,
        exitPrice: cur,
        pnl,
        closedAt: Date.now(),
      },
      ...prev,
    ]);
  };

  const handleFlattenSymbol = (sym: string) => {
    const targets = paperPositions.filter((p) => p.symbol === sym);
    if (targets.length === 0) return;
    const isReplayingThisSymbol = replayIndex !== null && sym === activeSymbol && latestCandle;
    const cur = isReplayingThisSymbol ? latestCandle.close : (quotes[sym]?.price ?? targets[0].entryPrice);
    let totalPnl = 0;
    const closedItems: PaperTradeHistory[] = targets.map((pos, idx) => {
      const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
      const pnl = diff * pos.qty;
      totalPnl += pnl;
      return {
        id: `hist-${Date.now()}-${idx}`,
        symbol: pos.symbol,
        side: pos.side,
        qty: pos.qty,
        entryPrice: pos.entryPrice,
        exitPrice: cur,
        pnl,
        closedAt: Date.now(),
      };
    });
    setPaperBalance((b) => b + totalPnl);
    setPaperPositions((prev) => prev.filter((p) => p.symbol !== sym));
    setPaperHistory((prev) => [...closedItems, ...prev]);
    setToastMsg(`${sym} ${t(lang, 'replayFlattenBtn')} ${totalPnl >= 0 ? '+' : ''}$${totalPnl.toFixed(2)}`);
  };

  const openSymbolInChart = (symbol: string, tf?: Timeframe) => {
    updateActivePane((p) => (tf ? { ...p, symbol, timeframe: tf } : { ...p, symbol }));
    setActiveTab('charts');
  };

  const handlePublishAnalysis = async (payload: {
    symbol: string;
    timeframe: Timeframe;
    direction: AnalysisDirection;
    title: string;
    body: string;
    visibility: AnalysisVisibility;
    chartBars: number[];
  }) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) {
      setAuthModalOpen(true);
      return;
    }
    if (myBanRecord) {
      setToastMsg(t(lang, 'bannedActionBlockedToast'));
      return;
    }
    await publishTradingAnalysis({
      user: activeUser,
      profile: accountProfile,
      symbol: payload.symbol,
      timeframe: payload.timeframe,
      direction: payload.direction,
      title: payload.title,
      body: payload.body,
      visibility: payload.visibility,
      chartBars: payload.chartBars,
    });
    setToastMsg(
      payload.visibility === 'private'
        ? t(lang, 'analysisPrivateSavedToast')
        : t(lang, 'analysisPublishedToast')
    );
  };

  const handleToggleAnalysisBoost = async (item: TradingAnalysisItem) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) {
      setAuthModalOpen(true);
      return;
    }
    if (myBanRecord) {
      setToastMsg(t(lang, 'bannedActionBlockedToast'));
      return;
    }
    const already = boostedAnalysisIds.includes(item.id);
    setBoostedAnalysisIds((prev) =>
      already ? prev.filter((id) => id !== item.id) : [...prev, item.id]
    );
    try {
      await toggleAnalysisBoost(activeUser.uid, item.id, already);
    } catch {
      setBoostedAnalysisIds((prev) =>
        already ? [...prev, item.id] : prev.filter((id) => id !== item.id)
      );
    }
  };

  const handleToggleFollowAuthor = async (item: TradingAnalysisItem) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) {
      setAuthModalOpen(true);
      return;
    }
    const currentlyFollowing = followingList.some((f) => f.targetId === item.authorId);
    await toggleFollowTrader({
      user: activeUser,
      targetId: item.authorId,
      targetName: item.authorName,
      targetUsername: item.authorUsername,
      currentlyFollowing,
    });
  };

  const handleToggleAnalysisVisibility = async (item: TradingAnalysisItem) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) return;
    if (myBanRecord) {
      setToastMsg(t(lang, 'bannedActionBlockedToast'));
      return;
    }
    const nextVis: AnalysisVisibility = item.visibility === 'public' ? 'private' : 'public';
    await publishTradingAnalysis({
      user: activeUser,
      profile: accountProfile,
      id: item.id,
      symbol: item.symbol,
      timeframe: item.timeframe,
      direction: item.direction,
      title: item.title,
      body: item.body,
      visibility: nextVis,
      previousVisibility: item.visibility,
      chartBars: item.chartBars,
    });
    setToastMsg(
      nextVis === 'private'
        ? t(lang, 'analysisPrivateSavedToast')
        : t(lang, 'analysisPublishedToast')
    );
  };

  const handleDeleteAnalysisItem = async (item: TradingAnalysisItem) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) return;
    await deleteTradingAnalysis(activeUser.uid, item);
    if (isPlatformAdmin && item.authorId !== activeUser.uid) {
      setToastMsg(t(lang, 'adminContentDeletedToast'));
    }
  };

  const handleQuickBanAnalysisAuthor = async (item: TradingAnalysisItem) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser || !isPlatformAdmin) return;
    await banUserAccount({
      adminUser: activeUser,
      targetUid: item.authorId,
      displayName: item.authorName,
      username: item.authorUsername,
      reason:
        lang === 'ar'
          ? `مخالفة قواعد النشر (${item.symbol})`
          : `Community guidelines violation (${item.symbol})`,
    });
    setToastMsg(t(lang, 'adminUserBannedToast'));
  };

  const handleOpenReportTarget = useCallback(
    (draft: ReportTargetDraft) => {
      const activeUser = firebaseUser ?? auth.currentUser;
      if (!activeUser) {
        setAuthModalOpen(true);
        return;
      }
      if (myBanRecord) {
        setToastMsg(t(lang, 'bannedActionBlockedToast'));
        return;
      }
      if (activeUser.uid === draft.targetAuthorId) {
        setToastMsg(t(lang, 'reportSelfError'));
        return;
      }
      setReportDraft(draft);
    },
    [firebaseUser, myBanRecord, lang]
  );

  const handleCreateGroup = async (payload: {
    name: string;
    description: string;
    category: GroupCategory;
    emblem: GroupEmblem;
    accentColor: string;
    joinPolicy: GroupJoinPolicy;
    pinnedNote: string;
  }) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) {
      setAuthModalOpen(true);
      throw new Error('Authentication required');
    }
    if (myBanRecord) {
      setToastMsg(t(lang, 'bannedActionBlockedToast'));
      throw new Error('Account suspended');
    }
    const created = await createTradingGroup({
      user: activeUser,
      profile: accountProfile,
      ...payload,
    });
    setToastMsg(t(lang, 'groupCreatedToast'));
    return created;
  };

  const handleRequestOrJoinGroup = async (group: TradingGroupItem, note: string) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) {
      setAuthModalOpen(true);
      return 'requested' as const;
    }
    if (myBanRecord) {
      setToastMsg(t(lang, 'bannedActionBlockedToast'));
      return 'requested' as const;
    }
    const res = await requestOrJoinGroup({
      user: activeUser,
      profile: accountProfile,
      group,
      note,
    });
    setToastMsg(
      res === 'joined' ? t(lang, 'joinedGroupToast') : t(lang, 'joinRequestSentToast')
    );
    return res;
  };

  const handleCancelJoinRequest = async (groupId: string) => {
    const activeUser = firebaseUser ?? auth.currentUser;
    if (!activeUser) return;
    await cancelGroupJoinRequest(groupId, activeUser.uid);
  };

  const toggleChartFullscreen = useCallback(() => {
    setIsChartFullscreen((prev) => {
      const next = !prev;
      try {
        if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen().catch(() => undefined);
        } else if (!next && document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => undefined);
        }
      } catch {
        // Ignore iframe fullscreen restrictions; state still drives full-bleed chart mode
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (activeTab !== 'charts' && isChartFullscreen) {
      setIsChartFullscreen(false);
    }
  }, [activeTab, isChartFullscreen]);

  const exitBarReplay = useCallback(() => {
    setReplayIndex(null);
    replayAnchorRef.current = null;
    pendingReplayAlignRef.current = null;
    setReplayPlaying(false);
    setReplaySelectingBar(false);
    setReplayMenuOpen(false);
    setReplaySpeedMenuOpen(false);
    setReplayDatePickerOpen(false);
    if (historicalWindowByPane[activePane.id]) {
      void handleReturnToLive();
    }
  }, [activePane.id, historicalWindowByPane, handleReturnToLive]);

  const startBarReplay = () => {
    if (replayIndex !== null) {
      exitBarReplay();
      return;
    }
    const len = rawActiveCandles.length;
    if (len < 20) return;
    const defaultCut = Math.max(15, len - 40);
    const cutBar = rawActiveCandles[defaultCut - 1];
    if (cutBar) {
      replayAnchorRef.current = cutBar.time + getTimeframeSeconds(timeframe) - 1;
    }
    setReplayIndex(defaultCut);
    setReplayPlaying(false);
    setReplaySelectingBar(true);
    setReplayMenuOpen(false);
    setReplaySpeedMenuOpen(false);
    setToastMsg(t(lang, 'replayCutHint'));
  };

  const handleSelectReplayBar = (barIdx: number) => {
    const total = rawActiveCandles.length;
    if (total < 2) return;
    const cutCount = Math.max(2, Math.min(total, barIdx + 1));
    const cutBar = rawActiveCandles[cutCount - 1];
    if (cutBar) {
      replayAnchorRef.current = cutBar.time + getTimeframeSeconds(timeframe) - 1;
    }
    setReplayIndex(cutCount);
    setReplaySelectingBar(false);
    setReplayPlaying(false);
    setReplayMenuOpen(false);
    setReplayDatePickerOpen(false);
  };

  const handleReplayFirstAvailable = () => {
    const total = rawActiveCandles.length;
    if (total < 2) return;
    const startCut = Math.min(25, Math.max(2, Math.floor(total * 0.04)));
    const cutBar = rawActiveCandles[startCut - 1];
    if (cutBar) {
      replayAnchorRef.current = cutBar.time + getTimeframeSeconds(timeframe) - 1;
    }
    setReplayIndex(startCut);
    setReplaySelectingBar(false);
    setReplayPlaying(false);
    setReplayMenuOpen(false);
    setTimeout(() => {
      chartRefs.current[activePane.id]?.jumpToLatest();
    }, 40);
  };

  const handleReplayRandomBar = () => {
    const total = rawActiveCandles.length;
    if (total < 25) return;
    const minBar = 20;
    const maxBar = total - 15;
    const randomCut = minBar + Math.floor(Math.random() * Math.max(1, maxBar - minBar));
    const cutBar = rawActiveCandles[randomCut - 1];
    if (cutBar) {
      replayAnchorRef.current = cutBar.time + getTimeframeSeconds(timeframe) - 1;
    }
    setReplayIndex(randomCut);
    setReplaySelectingBar(false);
    setReplayPlaying(false);
    setReplayMenuOpen(false);
    setTimeout(() => {
      chartRefs.current[activePane.id]?.jumpToLatest();
    }, 40);
  };

  const handleReplayJumpToDate = async (dateStr: string) => {
    if (!dateStr) return;
    const parsedMs = Date.parse(`${dateStr}T23:59:59Z`);
    if (!Number.isFinite(parsedMs)) return;
    const targetSec = Math.floor(parsedMs / 1000);
    const tfSec = getTimeframeSeconds(timeframe);
    const firstBar = rawActiveCandles[0];
    const lastBar = rawActiveCandles[rawActiveCandles.length - 1];

    if (
      (activeMeta.liveSource === 'xauusd_oanda' || activeMeta.liveSource === 'usoil_direct') &&
      tfSec < 86400 &&
      (!firstBar || targetSec < firstBar.time || !lastBar || targetSec > lastBar.time)
    ) {
      const limit = Math.min(3600, getHistoryLimitForTimeframe(timeframe));
      const res = await fetchSymbolCandles(activeMeta, timeframe, limit, false, {
        endTime: targetSec,
        windowForwardSec: Math.max(tfSec * 600, 21600),
      });
      if (res.candles.length > 0) {
        const cutCount = findCutIndexForAnchor(res.candles, targetSec);
        const cutBar = res.candles[cutCount - 1];
        replayAnchorRef.current = cutBar ? cutBar.time + tfSec - 1 : targetSec;
        setCandlesByPane((prev) => ({ ...prev, [activePane.id]: res.candles }));
        setLiveFeedByPane((prev) => ({ ...prev, [activePane.id]: res.isLiveApi }));
        setHistoricalWindowByPane((prev) => ({
          ...prev,
          [activePane.id]: res.isHistoricalBridge ? targetSec : null,
        }));
        setReplayIndex(cutCount);
        setReplaySelectingBar(false);
        setReplayPlaying(false);
        setReplayMenuOpen(false);
        setReplayDatePickerOpen(false);
        setTimeout(() => {
          chartRefs.current[activePane.id]?.jumpToLatest();
        }, 60);
        return;
      }
    }

    if (rawActiveCandles.length < 2) return;
    const cutCount = findCutIndexForAnchor(rawActiveCandles, targetSec);
    const cutBar = rawActiveCandles[cutCount - 1];
    replayAnchorRef.current = cutBar ? cutBar.time + tfSec - 1 : targetSec;
    setReplayIndex(cutCount);
    setReplaySelectingBar(false);
    setReplayPlaying(false);
    setReplayMenuOpen(false);
    setReplayDatePickerOpen(false);
    setTimeout(() => {
      chartRefs.current[activePane.id]?.jumpToLatest();
    }, 40);
  };

  const chartTypeLabels: Record<ChartType, string> = {
    candles: t(lang, 'candles'),
    hollow: t(lang, 'hollow'),
    bars: t(lang, 'bars'),
    heikin: t(lang, 'heikin'),
    line: t(lang, 'line'),
    area: t(lang, 'area'),
  };

  const quickSwitchSymbols = useMemo(() => {
    const base = favorites.length > 0 ? favorites : DEFAULT_FAVORITES;
    if (!activeSymbol) return base;
    return base.includes(activeSymbol) ? base : [activeSymbol, ...base];
  }, [favorites, activeSymbol]);

  const parseQuickIntervalInput = (raw: string): Timeframe | null => {
    const s = raw.trim().toLowerCase();
    if (!s) return null;
    if (/^\d+$/.test(s)) {
      const mins = Number(s);
      if (mins === 60) return '1H';
      if (mins === 120) return '2H';
      if (mins === 180) return '3H';
      if (mins === 240) return '4H';
      if (mins === 1440) return '1D';
      if (mins >= 1 && mins <= 999) return `${mins}m` as Timeframe;
      return null;
    }
    const m = s.match(/^(\d+)\s*(s|m|mo|h|d|w|y)$/);
    if (!m) {
      if (s === 'd') return '1D';
      if (s === 'w') return '1W';
      if (s === 'm' || s === 'mo') return '1M';
      return null;
    }
    const num = Math.max(1, Math.min(999, Number(m[1])));
    const u = m[2];
    if (u === 's') return `${num}s` as Timeframe;
    if (u === 'm') return `${num}m` as Timeframe;
    if (u === 'h') return `${num}H` as Timeframe;
    if (u === 'd') return `${num}D` as Timeframe;
    if (u === 'w') return `${num}W` as Timeframe;
    if (u === 'mo') return `${num}M` as Timeframe;
    if (u === 'y') return `${num * 12}M` as Timeframe;
    return null;
  };

  // Global Chart Keyboard Shortcuts (TradingView Desktop parity for laptop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const anyModalOpen =
        searchOpen ||
        timeframeModalOpen ||
        drawingsSheetOpen ||
        chartSettingsOpen ||
        indicatorsModalOpen ||
        pineEditorOpen ||
        objectTreeOpen ||
        paperPanelOpen ||
        symbolInfoOpen ||
        shortcutsOpen ||
        alertModalOpen ||
        authModalOpen ||
        publishAnalysisOpen ||
        Boolean(commentingAnalysis) ||
        Boolean(reportDraft) ||
        moderationPanelOpen ||
        Boolean(drawingModalState) ||
        Boolean(indicatorSettingsTarget) ||
        quickIntervalOpen;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchMode('symbol');
        setSymbolInitialQuery('');
        setSearchOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        setQuickIntervalOpen(false);
        setShowIndicatorsMenu(false);
        setShowChartTypeMenu(false);
        setShowLayoutMenu(false);
        setDrawingsSheetOpen(false);
        setTimeframeModalOpen(false);
        setTimeframeInitialGoTo(false);
        setMobileMoreOpen(false);
        setShortcutsOpen(false);
        setSymbolInfoOpen(false);
        setShareModalOpen(false);
        setMagnetMenuOpen(null);
        if (isChartFullscreen) {
          setIsChartFullscreen(false);
          try {
            if (document.fullscreenElement && document.exitFullscreen) {
              void document.exitFullscreen().catch(() => undefined);
            }
          } catch {
            // ignore
          }
        }
        setSelectedDrawingId(null);
        setActiveTool('crosshair');
        return;
      }

      if (isInput || anyModalOpen) return;

      const handle = chartRefs.current[activePane.id];
      const lower =
        e.code && e.code.startsWith('Key') && e.code.length === 4
          ? e.code.slice(3).toLowerCase()
          : e.key.toLowerCase();

      // Help / Shortcuts
      if (e.key === '?' || e.key === 'F1') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (activeTab !== 'charts') return;

      // Indicators shortcut "/"
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIndicatorsInitialCategory('root');
        setIndicatorsModalOpen(true);
        return;
      }

      // Navigation & Zoom
      if (e.key === '+' || e.key === '=' || (e.key === 'ArrowUp' && !e.altKey)) {
        e.preventDefault();
        handle?.zoomIn();
      } else if (e.key === '-' || (e.key === 'ArrowDown' && !e.altKey)) {
        e.preventDefault();
        handle?.zoomOut();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handle?.panBy(e.shiftKey ? -25 : -5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (replayIndex !== null && e.shiftKey) {
          setReplaySelectingBar(false);
          setReplayIndex((prev) => {
            if (prev === null) return null;
            const next = Math.min(rawActiveCandles.length, prev + 1);
            const bar = rawActiveCandles[next - 1];
            if (bar) {
              replayAnchorRef.current = bar.time + getTimeframeSeconds(timeframe) - 1;
            }
            return next;
          });
        } else {
          handle?.panBy(e.shiftKey ? 25 : 5);
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        handle?.jumpToStart();
      } else if (e.key === 'End') {
        e.preventDefault();
        handle?.jumpToLatest();
      } else if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (replayIndex !== null) {
          if (replaySelectingBar) setReplaySelectingBar(false);
          setReplayPlaying((v) => !v);
        } else if (quickSwitchSymbols.length > 1) {
          const curIdx = quickSwitchSymbols.indexOf(activeSymbol);
          const dir = e.shiftKey ? -1 : 1;
          const nextIdx =
            (curIdx + dir + quickSwitchSymbols.length) % quickSwitchSymbols.length;
          const nextSym = quickSwitchSymbols[nextIdx];
          if (nextSym) updateActivePane((p) => ({ ...p, symbol: nextSym }));
        }
      } else if (e.altKey && !e.ctrlKey && !e.metaKey) {
        // Alt + Drawing / Scale / View Shortcuts (TradingView Desktop exact)
        if (lower === 't') {
          e.preventDefault();
          setActiveTool('trendline');
        } else if (lower === 'f') {
          e.preventDefault();
          setActiveTool('fibonacci');
        } else if (lower === 'h') {
          e.preventDefault();
          setActiveTool('hline');
        } else if (lower === 'j') {
          e.preventDefault();
          setActiveTool('hray');
        } else if (lower === 'v') {
          e.preventDefault();
          setActiveTool('vline');
        } else if (lower === 'c') {
          e.preventDefault();
          setActiveTool('crossline');
        } else if (lower === 'm') {
          e.preventDefault();
          setMagnetMode((v) => (v === 'off' ? 'weak' : v === 'weak' ? 'strong' : 'off'));
        } else if (lower === 'k') {
          e.preventDefault();
          setLockDrawings((v) => !v);
        } else if (lower === 'e') {
          e.preventDefault();
          setHideDrawings((v) => !v);
        } else if (lower === 'r') {
          e.preventDefault();
          handle?.resetView();
        } else if (lower === 'g') {
          e.preventDefault();
          setTimeframeInitialGoTo(true);
          setTimeframeModalOpen(true);
        } else if (lower === 'a') {
          e.preventDefault();
          updateActivePane((p) => ({ ...p, autoScale: !p.autoScale }));
        } else if (lower === 'l') {
          e.preventDefault();
          updateActivePane((p) => ({ ...p, logScale: !p.logScale }));
        } else if (lower === 'p') {
          e.preventDefault();
          updateActivePane((p) => ({ ...p, percentScale: !p.percentScale }));
        } else if (lower === 's') {
          e.preventDefault();
          handle?.exportPng();
        } else if (lower === 'w') {
          e.preventDefault();
          setShowWatchlist((v) => !v);
        } else if (lower === 'q') {
          e.preventDefault();
          setAlertDefaultPrice(null);
          setAlertModalOpen(true);
        }
      } else if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (lower === 'f') {
          e.preventDefault();
          toggleChartFullscreen();
        } else if (lower === 'b') {
          e.preventDefault();
          handlePlacePaperOrder({ symbol: activeSymbol, side: 'long', qty: 1 });
          setToastMsg(`${t(lang, 'quickBuy')}: ${activeMeta.displaySymbol} × 1`);
        } else if (lower === 's') {
          e.preventDefault();
          handlePlacePaperOrder({ symbol: activeSymbol, side: 'short', qty: 1 });
          setToastMsg(`${t(lang, 'quickSell')}: ${activeMeta.displaySymbol} × 1`);
        } else if (lower === 't') {
          e.preventDefault();
          setPaperPanelOpen((v) => !v);
        }
      } else if (e.metaKey || e.ctrlKey) {
        if (lower === 'z' && e.shiftKey) {
          e.preventDefault();
          handleRedoDrawing();
        } else if (lower === 'z') {
          e.preventDefault();
          handleUndoDrawing();
        } else if (lower === 'y') {
          e.preventDefault();
          handleRedoDrawing();
        } else if (lower === 'c' && selectedDrawing) {
          e.preventDefault();
          copiedDrawingRef.current = selectedDrawing;
          setToastMsg(t(lang, 'copiedDrawingToast'));
        } else if (lower === 'v' && copiedDrawingRef.current) {
          e.preventDefault();
          const pasted = offsetDrawingForClone(copiedDrawingRef.current);
          handleAddDrawing(activeSymbol, pasted);
          setSelectedDrawingId(pasted.id);
        } else if (lower === 'd' && selectedDrawing) {
          e.preventDefault();
          handleDuplicateSelectedDrawing();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId) {
        e.preventDefault();
        handleDeleteSelectedDrawing();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && activeTab === 'charts') {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          setQuickIntervalText(e.key);
          setQuickIntervalOpen(true);
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          setSearchMode('symbol');
          setSymbolInitialQuery(e.key.toUpperCase());
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const favoriteToolConfigs = useMemo(
    () => DRAWING_TOOL_ITEMS.filter((item) => favoriteTools.includes(item.id)),
    [favoriteTools]
  );

  const wheelTimeframes = useMemo(() => {
    const base = favoriteTimeframes.length > 0 ? favoriteTimeframes : DEFAULT_FAV_TIMEFRAMES;
    return base.includes(timeframe) ? base : [timeframe, ...base];
  }, [favoriteTimeframes, timeframe]);

  const renderMagnetSvg = (mode: MagnetMode, className = 'w-4 h-4') =>
    mode === 'strong' ? (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 15V9a6 6 0 0 1 12 0v6" />
        <path d="M6 15h3v-6a3 3 0 0 1 6 0v6h3" />
        <path d="M7.5 17.5l-1 2 2 0-1 2" />
        <path d="M16.5 17.5l-1 2 2 0-1 2" />
      </svg>
    ) : (
      <Magnet className={className} />
    );

  const isSingleClickDrawing = isSingleClickTool(activeTool);

  const isQuoteUp = (activeQuote?.changePercent ?? 0) >= 0;

  const gridContainerClass =
    layoutMode === 'single'
      ? 'grid-cols-1 grid-rows-1'
      : layoutMode === 'split-h'
        ? 'grid-cols-1 md:grid-cols-2 grid-rows-2 md:grid-rows-1'
        : layoutMode === 'split-v'
          ? 'grid-cols-1 grid-rows-2'
          : 'grid-cols-1 md:grid-cols-2 grid-rows-4 md:grid-rows-2';

  const handleOpenSymbolSearch = useCallback(() => {
    setSearchMode('symbol');
    setSearchOpen(true);
  }, []);

  const handleCopyShareSummary = useCallback(async () => {
    const providerLabel = activeMeta.provider ?? activeMeta.exchange;
    const priceStr = activeQuote
      ? formatPrice(activeQuote.price, activeMeta.precision)
      : formatPrice(activeMeta.basePrice, activeMeta.precision);
    const pctStr = activeQuote
      ? `${activeQuote.changePercent >= 0 ? '+' : ''}${activeQuote.changePercent.toFixed(2)}%`
      : '';
    const summary = `${activeMeta.displaySymbol} (${providerLabel}) · ${priceStr} ${pctStr} · ${timeframe} — ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(summary);
      setShareCopied(true);
      setToastMsg(t(lang, 'shareCopiedToast'));
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      setToastMsg(summary);
    }
  }, [activeMeta, activeQuote, timeframe, lang]);

  const handleNativeShare = useCallback(async () => {
    const providerLabel = activeMeta.provider ?? activeMeta.exchange;
    const priceStr = activeQuote
      ? formatPrice(activeQuote.price, activeMeta.precision)
      : formatPrice(activeMeta.basePrice, activeMeta.precision);
    const text = `${activeMeta.displaySymbol} (${providerLabel}) · ${priceStr} · ${timeframe}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${activeMeta.displaySymbol} · M-5`,
          text,
          url: window.location.href,
        });
        setShareModalOpen(false);
        return;
      } catch {
        // User cancelled or unsupported context -> fallback to copy
      }
    }
    await handleCopyShareSummary();
  }, [activeMeta, activeQuote, timeframe, handleCopyShareSummary]);

  const chartHandlersRef = useRef({
    addDrawing: handleAddDrawing,
    updateDrawing: handleUpdateDrawing,
    placeOrder: handlePlacePaperOrder,
    selectReplayBar: handleSelectReplayBar,
  });
  chartHandlersRef.current = {
    addDrawing: handleAddDrawing,
    updateDrawing: handleUpdateDrawing,
    placeOrder: handlePlacePaperOrder,
    selectReplayBar: handleSelectReplayBar,
  };

  const handleSelectReplayBarStable = useCallback((barIdx: number) => {
    chartHandlersRef.current.selectReplayBar(barIdx);
  }, []);

  const paneCallbacksById = useMemo(() => {
    const map: Record<
      string,
      {
        setRef: (instance: ChartCanvasHandle | null) => void;
        onRemoveBuiltin: (key: keyof IndicatorConfig) => void;
        onToggleAutoScale: () => void;
        onToggleLogScale: () => void;
        onTogglePercentScale: () => void;
        onQuickTrade: (side: 'long' | 'short') => void;
        onQuickAlertAtPrice: (price: number) => void;
        onAddDrawing: (drw: DrawingObject) => void;
        onSelectDrawing: (id: string | null) => void;
        onUpdateDrawing: (drw: DrawingObject) => void;
        onOpenDrawingSettings: (id: string) => void;
      }
    > = {};

    for (const pane of visiblePanes) {
      const paneId = pane.id;
      const paneSymbol = pane.symbol;
      const paneMeta =
        SYMBOLS_CATALOG.find((s) => s.symbol === paneSymbol) ??
        SYMBOLS_CATALOG[0] ??
        FALLBACK_SYMBOL_META;

      map[paneId] = {
        setRef: (instance) => {
          chartRefs.current[paneId] = instance;
        },
        onRemoveBuiltin: (key) => {
          setPanes((prev) =>
            prev.map((item) =>
              item.id === paneId
                ? {
                    ...item,
                    indicators: { ...item.indicators, [key]: false },
                  }
                : item
            )
          );
          setHiddenIndicatorIds((prev) =>
            prev.filter((item) => item !== `ind:${key}`)
          );
        },
        onToggleAutoScale: () =>
          setPanes((prev) =>
            prev.map((item) =>
              item.id === paneId
                ? { ...item, autoScale: !item.autoScale }
                : item
            )
          ),
        onToggleLogScale: () =>
          setPanes((prev) =>
            prev.map((item) =>
              item.id === paneId
                ? { ...item, logScale: !item.logScale }
                : item
            )
          ),
        onTogglePercentScale: () =>
          setPanes((prev) =>
            prev.map((item) =>
              item.id === paneId
                ? { ...item, percentScale: !item.percentScale }
                : item
            )
          ),
        onQuickTrade: (side) => {
          chartHandlersRef.current.placeOrder({ symbol: paneSymbol, side, qty: 1 });
          setToastMsg(
            `${side === 'long' ? t(lang, 'quickBuy') : t(lang, 'quickSell')}: ${paneMeta.displaySymbol} × 1`
          );
        },
        onQuickAlertAtPrice: (price) => {
          setActivePaneId(paneId);
          setAlertDefaultPrice(price);
          setAlertModalOpen(true);
        },
        onAddDrawing: (drw) => chartHandlersRef.current.addDrawing(paneSymbol, drw),
        onSelectDrawing: (id) => {
          setActivePaneId(paneId);
          setSelectedDrawingId(id);
          setDrawingBarPopover(null);
        },
        onUpdateDrawing: (drw) => chartHandlersRef.current.updateDrawing(paneSymbol, drw),
        onOpenDrawingSettings: (id) => {
          setActivePaneId(paneId);
          setSelectedDrawingId(id);
          setDrawingBarPopover(null);
          setShowDrawMorePopover(false);
          setDrawingModalState({ id, tab: 'style' });
        },
      };
    }

    return map;
  }, [visiblePanes, lang]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white dark:bg-[#060A13] text-slate-900 dark:text-slate-100">
      {!(isChartFullscreen && activeTab === 'charts') && (
        <TopHeader
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenSearch={handleOpenSymbolSearch}
          lang={lang}
        />
      )}

      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-5 end-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900 dark:bg-[#18202F] text-white border border-[#2962FF]/50 shadow-xl text-xs font-medium">
          <Bell className="w-4 h-4 text-[#2962FF] shrink-0" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'charts' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">

          {/* Desktop / Laptop Chart Workspace Toolbar (TradingView Desktop parity) */}
          <div className="hidden md:flex h-10 shrink-0 border-b border-slate-200 dark:border-[#1B2845] bg-white dark:bg-[#080E1B] px-2.5 xl:px-3.5 items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 xl:gap-1.5 shrink-0">
              {/* Symbol Picker */}
              <button
                type="button"
                onClick={() => {
                  setSearchMode('symbol');
                  setSymbolInitialQuery('');
                  setSearchOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] hover:border-[#2962FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <InstrumentIcon
                  symbol={activeMeta.symbol}
                  displaySymbol={activeMeta.displaySymbol}
                  badgeColor={activeMeta.badgeColor}
                  sizeClass="w-4 h-4"
                />
                <span dir="ltr" className="font-mono-tabular text-xs font-bold">
                  {activeMeta.displaySymbol}
                </span>
                {activeQuote && (
                  <span
                    dir="ltr"
                    className={`hidden lg:inline font-mono-tabular text-[11px] font-semibold ${
                      isQuoteUp ? 'text-[#089981]' : 'text-[#F23645]'
                    }`}
                  >
                    {formatPrice(activeQuote.price, activeMeta.precision)}
                  </span>
                )}
              </button>

              {/* Compare Symbol (+) */}
              <button
                type="button"
                onClick={() => {
                  if (activePane.compareSymbol) {
                    updateActivePane((p) => ({ ...p, compareSymbol: null }));
                  } else {
                    setSearchMode('compare');
                    setSymbolInitialQuery('');
                    setSearchOpen(true);
                  }
                }}
                title={t(lang, 'compareSymbol')}
                className={`p-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activePane.compareSymbol
                    ? 'bg-[#A855F7]/15 text-[#A855F7]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638] mx-0.5 shrink-0" />

              {/* Compact Timeframes Strip */}
              <div className="flex items-center gap-0.5">
                {wheelTimeframes.slice(0, 8).map((tf, idx) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => updateActivePane((p) => ({ ...p, timeframe: tf }))}
                    dir="ltr"
                    className={`${idx >= 5 ? 'hidden xl:inline-flex' : 'inline-flex'} px-2 py-1 text-xs font-mono-tabular font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      timeframe === tf
                        ? 'bg-[#2962FF]/15 text-[#2962FF] font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setTimeframeInitialGoTo(false);
                    setTimeframeModalOpen(true);
                  }}
                  title={t(lang, 'timeframeTitle')}
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-xs font-mono-tabular font-semibold rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                >
                  <span className="xl:hidden" dir="ltr">{timeframe}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>

              <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638] mx-0.5 shrink-0" />

              {/* Chart Style Popover */}
              <div ref={chartTypeRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowChartTypeMenu((v) => !v);
                    setShowIndicatorsMenu(false);
                    setShowLayoutMenu(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{chartTypeLabels[chartType]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showChartTypeMenu && (
                  <div className="absolute top-full start-0 mt-1.5 w-44 py-1 bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-lg shadow-xl z-40">
                    {(Object.keys(chartTypeLabels) as ChartType[]).map((ct) => (
                      <button
                        key={ct}
                        type="button"
                        onClick={() => {
                          updateActivePane((p) => ({ ...p, chartType: ct }));
                          setShowChartTypeMenu(false);
                        }}
                        className={`w-full px-3 py-2 text-start text-xs font-medium transition-colors cursor-pointer ${
                          chartType === ct
                            ? 'bg-[#2962FF]/10 text-[#2962FF]'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                        }`}
                      >
                        {chartTypeLabels[ct]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Indicators & Pine Script */}
              <div ref={indicatorsRef} className="relative flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIndicatorsModalOpen(true);
                    setShowIndicatorsMenu(false);
                    setShowChartTypeMenu(false);
                    setShowLayoutMenu(false);
                  }}
                  title={`${t(lang, 'indicators')} (/)`}
                  className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5 text-[#2962FF]" />
                  <span>{t(lang, 'indicators')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingPineScript(null);
                    setPineEditorOpen(true);
                  }}
                  title={t(lang, 'pineEditorTitle')}
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#2962FF]" />
                  <span className="hidden xl:inline">NexScript</span>
                </button>

                {showIndicatorsMenu && (
                  <div className="hidden" />
                )}
              </div>

              <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638] mx-0.5 shrink-0" />

              {/* Create Alert */}
              <button
                type="button"
                onClick={() => {
                  setAlertDefaultPrice(null);
                  setAlertModalOpen(true);
                }}
                title={t(lang, 'navAlerts')}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{t(lang, 'navAlerts')}</span>
              </button>

              {/* Bar Replay Toggle */}
              <button
                type="button"
                onClick={startBarReplay}
                title={t(lang, 'barReplay')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  replayIndex !== null
                    ? 'bg-[#2962FF] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{t(lang, 'barReplay')}</span>
              </button>

              {/* Undo / Redo */}
              <div className="hidden lg:flex items-center gap-0.5">
                <button
                  type="button"
                  title={`${t(lang, 'undoDrawing')} (Ctrl+Z)`}
                  onClick={handleUndoDrawing}
                  disabled={activeDrawings.length === 0}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] disabled:opacity-30 rounded-md cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={`${t(lang, 'redoDrawing')} (Ctrl+Y)`}
                  onClick={handleRedoDrawing}
                  disabled={activeRedo.length === 0}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] disabled:opacity-30 rounded-md cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Multi-Chart Layout Menu */}
              <div ref={layoutMenuRef} className="relative">
                <button
                  type="button"
                  title={t(lang, 'layoutMode')}
                  onClick={() => {
                    setShowLayoutMenu((v) => !v);
                    setShowChartTypeMenu(false);
                    setShowIndicatorsMenu(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {showLayoutMenu && (
                  <div className="absolute top-full end-0 mt-1.5 w-48 py-1 bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-xl shadow-xl z-40">
                    {(
                      [
                        { id: 'single', label: t(lang, 'layoutSingle'), icon: <Square className="w-3.5 h-3.5" /> },
                        { id: 'split-h', label: t(lang, 'layoutSplitH'), icon: <Columns2 className="w-3.5 h-3.5" /> },
                        { id: 'split-v', label: t(lang, 'layoutSplitV'), icon: <Rows2 className="w-3.5 h-3.5" /> },
                        { id: 'quad', label: t(lang, 'layoutQuad'), icon: <Grid2x2 className="w-3.5 h-3.5" /> },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setLayoutMode(item.id);
                          setShowLayoutMenu(false);
                        }}
                        className={`w-full px-3 py-2 flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                          layoutMode === item.id
                            ? 'bg-[#2962FF]/10 text-[#2962FF]'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Paper Trading CTA */}
              <button
                type="button"
                onClick={() => setPaperPanelOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t(lang, 'startTrading')}</span>
                {paperPositions.length > 0 && (
                  <span className="font-mono-tabular">({paperPositions.length})</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsStreaming((v) => !v)}
                title={isStreaming ? t(lang, 'liveStream') : t(lang, 'paused')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isStreaming
                    ? 'text-[#089981] bg-[#089981]/10 hover:bg-[#089981]/20'
                    : 'text-slate-500 bg-slate-200/70 dark:bg-[#1A2130] dark:text-slate-400'
                }`}
              >
                {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden xl:inline">
                  {isStreaming ? t(lang, 'liveStream') : t(lang, 'paused')}
                </span>
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638] mx-0.5 shrink-0" />

              <button
                type="button"
                onClick={() => setChartSettingsOpen(true)}
                title={t(lang, 'chartSettingsTitle')}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => chartRefs.current[activePane.id]?.exportPng()}
                title={t(lang, 'snapshot')}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleChartFullscreen}
                title={t(lang, isChartFullscreen ? 'exitFullscreenChart' : 'fullscreenChart')}
                className={`p-1.5 rounded-md cursor-pointer ${
                  isChartFullscreen
                    ? 'text-[#2962FF] bg-[#2962FF]/10'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                }`}
              >
                {isChartFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
                className="inline-flex items-center gap-1 px-1.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label="Toggle theme"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-md cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowWatchlist((prev) => !prev)}
                aria-label="Toggle watchlist"
                title={t(lang, 'watchlist')}
                className={`p-1.5 rounded-md cursor-pointer ${
                  showWatchlist
                    ? 'text-[#2962FF] bg-[#2962FF]/10'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                }`}
              >
                {showWatchlist ? (
                  <PanelRightClose className="w-4 h-4" />
                ) : (
                  <PanelRightOpen className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Main Split: Left Drawing Tools + Center Multi-Chart Grid + Right Watchlist & Utility Dock */}
          <div dir="ltr" className="relative flex-1 flex min-h-0 overflow-hidden">
            {/* Desktop / Laptop Left Drawing Tools Rail (TradingView Desktop parity) */}
            <div className="hidden md:flex w-10 shrink-0 border-r border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] py-1.5 flex-col items-center justify-between gap-2 overflow-y-auto no-scrollbar">
              <div className="flex flex-col items-center gap-0.5">
                <button
                  type="button"
                  title={t(lang, 'toolCrosshair')}
                  onClick={() => setActiveTool('crosshair')}
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    activeTool === 'crosshair'
                      ? 'bg-[#2962FF] text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                </button>

                {(
                  [
                    'trendline',
                    'fibonacci',
                    'brush',
                    'text',
                    'rect',
                    'longpos',
                    'shortpos',
                    'measure',
                  ] as DrawingTool[]
                ).map((toolId) => {
                  const item = DRAWING_TOOL_ITEMS.find((x) => x.id === toolId);
                  if (!item) return null;
                  return (
                    <button
                      key={toolId}
                      type="button"
                      title={t(lang, item.labelKey)}
                      onClick={() => setActiveTool(toolId)}
                      className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        activeTool === toolId
                          ? 'bg-[#2962FF] text-white'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                      }`}
                    >
                      {item.icon}
                    </button>
                  );
                })}

                <button
                  type="button"
                  title={t(lang, 'drawingsTitle')}
                  onClick={() => setDrawingsSheetOpen(true)}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-0.5 pt-1 border-t border-slate-200 dark:border-[#1E2638] relative">
                <button
                  type="button"
                  title={`${t(lang, 'toolMagnet')} (Alt+M)`}
                  onClick={() =>
                    setMagnetMenuOpen((prev) => (prev === 'desktop' ? null : 'desktop'))
                  }
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    magnetMode !== 'off'
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  {renderMagnetSvg(magnetMode, 'w-4 h-4')}
                </button>

                <button
                  type="button"
                  title={t(lang, 'stayInDrawing')}
                  onClick={() => setStayInDrawing((v) => !v)}
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    stayInDrawing
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  <Pin className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  title={`${t(lang, 'lockAllDrawings')} (Alt+K)`}
                  onClick={() => setLockDrawings((v) => !v)}
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    lockDrawings
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  {lockDrawings ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  title={`${t(lang, 'hideAllDrawings')} (Alt+E)`}
                  onClick={() => setHideDrawings((v) => !v)}
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    hideDrawings
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  {hideDrawings ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  title={`${t(lang, 'resetZoom')} (Alt+R)`}
                  onClick={() => chartRefs.current[activePane.id]?.resetView()}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  title={t(lang, 'clearDrawings')}
                  onClick={handleClearDrawings}
                  disabled={activeDrawings.length === 0}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#F23645] hover:bg-red-500/10 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {magnetMenuOpen === 'desktop' && (
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="hidden md:block absolute left-11 bottom-24 z-50 w-48 p-1.5 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl space-y-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMagnetMode((m) => (m === 'weak' ? 'off' : 'weak'));
                    setMagnetMenuOpen(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg font-medium cursor-pointer ${
                    magnetMode === 'weak'
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {renderMagnetSvg('weak', 'w-4 h-4')}
                    <span>{t(lang, 'weakMagnet')}</span>
                  </span>
                  {magnetMode === 'weak' && <Check className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMagnetMode((m) => (m === 'strong' ? 'off' : 'strong'));
                    setMagnetMenuOpen(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg font-medium cursor-pointer ${
                    magnetMode === 'strong'
                      ? 'bg-[#2962FF]/15 text-[#2962FF]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {renderMagnetSvg('strong', 'w-4 h-4')}
                    <span>{t(lang, 'strongMagnet')}</span>
                  </span>
                  {magnetMode === 'strong' && <Check className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}

            {/* Multi-Chart Grid Container */}
            <div
              ref={chartGridRef}
              className={`relative flex-1 min-w-0 min-h-0 grid gap-px bg-slate-200 dark:bg-[#1E2638] ${gridContainerClass}`}
            >
              {/* Transparent Floating Mobile TradingView Header HUD (candles pass visibly underneath) */}
              <div
                dir="ltr"
                className="md:hidden absolute top-0 inset-x-0 z-10 pointer-events-none bg-transparent"
              >
                <div className="flex items-stretch">
                  <div className="flex-1 min-w-0 px-3 pt-1.5 pb-0.5 flex flex-col justify-center">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        className="pointer-events-auto flex items-center gap-1.5 min-w-0 cursor-pointer"
                      >
                        <InstrumentIcon
                          symbol={activeMeta.symbol}
                          displaySymbol={activeMeta.displaySymbol}
                          badgeColor={activeMeta.badgeColor}
                          sizeClass="w-5 h-5"
                        />
                        {chartSettings.showStatusTitle && (
                          <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate drop-shadow-[0_1px_2px_rgba(255,255,255,0.65)] dark:drop-shadow-[0_1px_2px_rgba(11,14,20,0.85)]">
                            {chartSettings.statusTitleMode === 'symbol'
                              ? activeMeta.displaySymbol
                              : chartSettings.statusTitleMode === 'desc'
                                ? `${activeMeta.displaySymbol} · ${lang === 'ar' ? activeMeta.nameAr : activeMeta.nameEn}`
                                : lang === 'ar'
                                  ? activeMeta.nameAr.split('·')[0].trim()
                                  : activeMeta.nameEn}
                          </span>
                        )}
                      </button>

                      {replayIndex !== null && (
                        <button
                          type="button"
                          onClick={() => setReplaySelectingBar((v) => !v)}
                          title={t(lang, 'barReplay')}
                          className="pointer-events-auto w-5 h-5 rounded-full bg-slate-500/80 dark:bg-slate-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Rewind className="w-3 h-3" />
                        </button>
                      )}

                      {chartSettings.showOpenMarketStatus && replayIndex === null && (
                        <button
                          type="button"
                          onClick={() => setIsStreaming((v) => !v)}
                          title={isStreaming ? t(lang, 'liveStream') : t(lang, 'paused')}
                          className="pointer-events-auto inline-flex items-center rounded-full overflow-hidden h-5 shrink-0 border border-slate-200/70 dark:border-[#1E2638] bg-white/90 dark:bg-[#171E2C]/90 cursor-pointer"
                        >
                          <span className="px-1.5 h-full flex items-center justify-center text-slate-700 dark:text-slate-200 text-[10px] font-bold leading-none">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isStreaming ? 'bg-[#089981]' : 'bg-slate-400'
                              }`}
                            />
                          </span>
                          <span
                            className={`px-1.5 h-full flex items-center justify-center text-[11px] font-bold leading-none ${
                              isStreaming
                                ? 'bg-pink-500/15 text-pink-600 dark:text-pink-400'
                                : 'bg-slate-200/60 dark:bg-[#1E2638] text-slate-400'
                            }`}
                          >
                            ≈
                          </span>
                        </button>
                      )}
                    </div>

                    <MobileStatusOhlcvBar
                      showStatusLine={chartSettings.showStatusLine}
                      showLastDayChange={chartSettings.showLastDayChange}
                      latestCandle={latestCandle}
                      activeQuote={activeQuote}
                      precision={activeMeta.precision}
                      providerOrExchange={activeMeta.provider ?? activeMeta.exchange}
                      collapsed={mobileOhlcCollapsed}
                      onToggleCollapse={handleToggleMobileOhlcCollapse}
                      subscribeHover={subscribeHoverCandle}
                      getHoverCandle={getHoverCandle}
                    />
                  </div>

                  {chartSettings.currencyUnitDisplay !== 'hidden' && (
                    <div className="w-[82px] shrink-0 flex items-start justify-center pt-1.5 px-1.5">
                      <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        className="pointer-events-auto w-full inline-flex items-center justify-between gap-1 px-2 py-1 rounded-md border border-slate-200/80 dark:border-[#1E2638] bg-white/92 dark:bg-[#121722]/92 text-[11px] font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <span className="truncate">{activeMeta.currency}</span>
                        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {visiblePanes.map((pane) => {
                const isPaneFocused = pane.id === activePane.id;
                const paneMeta =
                  SYMBOLS_CATALOG.find((s) => s.symbol === pane.symbol) ??
                  SYMBOLS_CATALOG[0] ??
                  FALLBACK_SYMBOL_META;
                const paneQuote = quotes[pane.symbol];
                const rawCandles = candlesByPane[pane.id] ?? EMPTY_CANDLES;
                const isPaneReplayActive = isPaneFocused && replayIndex !== null;
                const paneCandles = isPaneReplayActive
                  ? replaySelectingBar
                    ? rawCandles
                    : activeCandles
                  : rawCandles;
                const paneCompareCandles = pane.compareSymbol
                  ? compareCandlesByKey[`${pane.compareSymbol}:${pane.timeframe}`]
                  : undefined;
                const paneLast = paneCandles[paneCandles.length - 1] ?? null;
                const paneDrawings = drawingsBySymbol[pane.symbol] ?? EMPTY_DRAWINGS;
                const isPaneLive = liveFeedByPane[pane.id] ?? false;
                const visibleIndicators = visibleIndicatorsByPane[pane.id] ?? pane.indicators;
                const evaluatedVisiblePine =
                  evaluatedByPane[pane.id] ?? EMPTY_EVALUATED_SCRIPTS;

                return (
                  <div
                    key={pane.id}
                    onMouseDown={() => setActivePaneId(pane.id)}
                    onTouchStart={() => setActivePaneId(pane.id)}
                    className={`relative min-w-0 min-h-0 bg-white dark:bg-[#0B0E14] ${
                      layoutMode !== 'single' && isPaneFocused
                        ? 'ring-1 ring-inset ring-[#2962FF]'
                        : ''
                    }`}
                  >
                    {/* Desktop OHLCV Legend Overlay (TradingView clean top-left stack) */}
                    {(chartSettings.showStatusTitle || chartSettings.showStatusLine) && (
                      <div className="hidden md:flex absolute top-2 left-3 right-24 z-10 pointer-events-none flex-col items-start gap-0.5 text-xs">
                        {chartSettings.showStatusTitle && (
                          <div
                            dir={lang === 'ar' ? 'rtl' : 'ltr'}
                            className="flex flex-wrap items-center gap-1.5"
                          >
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {chartSettings.statusTitleMode === 'symbol'
                                ? paneMeta.displaySymbol
                                : chartSettings.statusTitleMode === 'desc'
                                  ? `${paneMeta.displaySymbol} · ${lang === 'ar' ? paneMeta.nameAr : paneMeta.nameEn}`
                                  : layoutMode === 'single'
                                    ? lang === 'ar'
                                      ? paneMeta.nameAr
                                      : paneMeta.nameEn
                                    : paneMeta.displaySymbol}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span dir="ltr" className="font-mono-tabular text-slate-500 dark:text-slate-400">
                              {pane.timeframe} · {paneMeta.exchange}
                            </span>
                            {layoutMode === 'single' && chartSettings.showOpenMarketStatus && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#089981]">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isPaneLive ? 'bg-[#089981]' : 'bg-amber-400'
                                  }`}
                                />
                                <span>
                                  {isPaneLive ? t(lang, 'liveExchangeFeed') : t(lang, 'simulatedFeed')}
                                </span>
                              </span>
                            )}
                          </div>
                        )}

                        {chartSettings.showStatusLine && (
                          <DesktopPaneOhlcvBar
                            paneLast={paneLast}
                            precision={paneMeta.precision}
                            showStatusBg={chartSettings.showStatusBg}
                            showBarChange={chartSettings.showBarChange}
                            showVolumeInStatus={chartSettings.showVolumeInStatus}
                            isSingleLayout={layoutMode === 'single'}
                            subscribeHover={isPaneFocused ? subscribeHoverCandle : noopSubscribe}
                            getHoverCandle={isPaneFocused ? getHoverCandle : noopGetHover}
                          />
                        )}

                        {pane.compareSymbol && (
                          <span dir="ltr" className="font-mono-tabular text-[11px] font-semibold text-[#A855F7]">
                            vs {pane.compareSymbol}
                          </span>
                        )}

                        {layoutMode !== 'single' && chartSettings.showLastDayChange && paneQuote && (
                          <span
                            dir="ltr"
                            className={`font-mono-tabular text-[11px] font-semibold ${
                              paneQuote.changePercent >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {paneQuote.changePercent >= 0 ? '+' : ''}
                            {paneQuote.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    )}

                    <ChartIndicatorLegend
                      indicators={pane.indicators}
                      indicatorParams={indicatorParams}
                      activePineScripts={activePaneScripts}
                      evaluatedPineScripts={evaluatedVisiblePine}
                      hiddenIds={hiddenIndicatorIds}
                      favoriteIndicators={favoriteIndicators}
                      candles={paneCandles}
                      precision={paneMeta.precision}
                      isFocusedPane={isPaneFocused}
                      onToggleHidden={handleLegendToggleHidden}
                      onRemoveBuiltin={paneCallbacksById[pane.id].onRemoveBuiltin}
                      onRemovePineScript={handleLegendRemovePineScript}
                      onEditPineScript={handleLegendEditPineScript}
                      onOpenIndicatorSettings={setIndicatorSettingsTarget}
                      onToggleFavorite={handleLegendToggleFavorite}
                      onOpenObjectTree={handleLegendOpenObjectTree}
                      onHideAll={handleLegendHideAll}
                      onShowAll={handleLegendShowAll}
                      chartSettings={chartSettings}
                      lang={lang}
                    />

                    <ChartCanvas
                      ref={paneCallbacksById[pane.id].setRef}
                      candles={paneCandles}
                      compareCandles={paneCompareCandles}
                      compareSymbol={pane.compareSymbol}
                      meta={paneMeta}
                      liveBid={paneQuote?.bid}
                      liveAsk={paneQuote?.ask}
                      prevClose={paneQuote?.prevClose}
                      replayActive={isPaneReplayActive}
                      replaySelectingBar={isPaneReplayActive && replaySelectingBar}
                      replayCutIndex={isPaneReplayActive ? replayIndex : null}
                      onSelectReplayBar={isPaneFocused ? handleSelectReplayBarStable : undefined}
                      timeframe={pane.timeframe}
                      chartType={pane.chartType}
                      indicators={visibleIndicators}
                      indicatorParams={indicatorParams}
                      evaluatedPineScripts={evaluatedVisiblePine}
                      chartSettings={chartSettings}
                      activeTool={isPaneFocused ? activeTool : 'crosshair'}
                      activeStamp={activeStamp}
                      drawings={paneDrawings}
                      alerts={alerts}
                      positions={paperPositions}
                      selectedDrawingId={isPaneFocused ? selectedDrawingId : null}
                      isDark={isDark}
                      lang={lang}
                      magnetMode={magnetMode}
                      stayInDrawing={stayInDrawing}
                      hideDrawings={hideDrawings}
                      autoScale={pane.autoScale}
                      logScale={pane.logScale}
                      percentScale={Boolean(pane.percentScale)}
                      onToggleAutoScale={paneCallbacksById[pane.id].onToggleAutoScale}
                      onToggleLogScale={paneCallbacksById[pane.id].onToggleLogScale}
                      onTogglePercentScale={paneCallbacksById[pane.id].onTogglePercentScale}
                      onQuickTrade={paneCallbacksById[pane.id].onQuickTrade}
                      onQuickAlertAtPrice={paneCallbacksById[pane.id].onQuickAlertAtPrice}
                      onAddDrawing={paneCallbacksById[pane.id].onAddDrawing}
                      onSelectDrawing={paneCallbacksById[pane.id].onSelectDrawing}
                      onUpdateDrawing={paneCallbacksById[pane.id].onUpdateDrawing}
                      onOpenDrawingSettings={paneCallbacksById[pane.id].onOpenDrawingSettings}
                      onHoverCandle={isPaneFocused ? handleHoverCandle : noopHoverCandle}
                      onPendingStepChange={isPaneFocused ? setPendingStepCount : noopPendingStep}
                      onToolUsed={handleChartToolUsed}
                      onInteractingChange={handleChartInteractingChange}
                    />
                  </div>
                );
              })}

              {/* Draggable Floating Favorites Tools Strip (Mobile + Desktop) */}
              {showFavoritesBar && favoriteToolConfigs.length > 0 && (
                <div
                  ref={favStripRef}
                  dir="ltr"
                  style={
                    favStripPos
                      ? { left: favStripPos.x, top: favStripPos.y }
                      : undefined
                  }
                  className={`absolute z-10 flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-md touch-none ${
                    favStripPos ? '' : 'top-[62px] md:top-2 right-[88px]'
                  }`}
                >
                  <div
                    role="button"
                    aria-label="Drag favorites bar"
                    onPointerDown={(e) => startFloatingDrag(e, favStripRef.current, setFavStripPos)}
                    className="w-5 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0 touch-none"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTool('crosshair')}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                      activeTool === 'crosshair'
                        ? 'bg-[#2962FF] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                  </button>
                  {favoriteToolConfigs.slice(0, 5).map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveTool(tool.id)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                        activeTool === tool.id
                          ? 'border border-[#2962FF] bg-[#2962FF]/12 text-[#2962FF]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                      }`}
                    >
                      {tool.icon}
                    </button>
                  ))}
                </div>
              )}

              {/* Step-by-Step TradingView Precision Drawing Banner */}
              {activeTool !== 'crosshair' && (() => {
                const req = getRequiredPointsForTool(activeTool);
                const isFreehand = activeTool === 'brush' || activeTool === 'highlighter';
                const isPoly = req === 'poly';
                const totalSteps = typeof req === 'number' ? req : 0;
                return (
                  <div className="absolute top-0 inset-x-0 md:top-2.5 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-20 flex items-center justify-between gap-3 px-4 py-2.5 md:rounded-xl bg-[#131722] text-white border-b md:border border-slate-800 shadow-xl text-xs md:w-max md:max-w-[94vw]">
                    <button
                      type="button"
                      aria-label={t(lang, 'cancel')}
                      onClick={() => {
                        setActiveTool('crosshair');
                        setPendingStepCount(0);
                      }}
                      className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <span className="font-medium text-white truncate text-center flex-1">
                      {isFreehand
                        ? t(lang, 'drawingHintBrush')
                        : isPoly
                          ? pendingStepCount === 0
                            ? t(lang, 'drawingStepMoveStart')
                            : t(lang, 'drawingStepPolyHint')
                          : isSingleClickDrawing || totalSteps <= 1
                            ? t(lang, 'drawingStepSingle')
                            : pendingStepCount === 0
                              ? t(lang, 'drawingStepMoveStart')
                              : pendingStepCount + 1 >= totalSteps
                                ? `${t(lang, 'drawingStepMoveNext')} · ${t(lang, 'drawingStepTapFinish')}`
                                : t(lang, 'drawingStepMoveNext')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isPoly && pendingStepCount >= 2 && (
                        <button
                          type="button"
                          onClick={() => chartRefs.current[activePane.id]?.finishPendingDrawing()}
                          className="px-2.5 py-1 rounded-lg bg-[#2962FF] hover:bg-[#1E53E5] text-white font-semibold text-[11px] cursor-pointer"
                        >
                          {t(lang, 'drawingFinishPath')}
                        </button>
                      )}
                      {!isFreehand && (
                        <span className="font-mono-tabular text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/12 text-slate-100">
                          {isPoly
                            ? `${pendingStepCount} ${t(lang, 'drawingStepPoint')}`
                            : isSingleClickDrawing || totalSteps <= 1
                              ? `1 ${t(lang, 'drawingStepOf')} 1`
                              : `${Math.min(totalSteps, pendingStepCount + 1)} ${t(lang, 'drawingStepOf')} ${totalSteps}`}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTool('crosshair');
                          setPendingStepCount(0);
                        }}
                        className="hidden md:inline-flex p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Draggable Rich Selected Drawing Floating Toolbar (matches Video 00:04-00:15) */}
              {selectedDrawing && (
                <div
                  ref={drawBarRef}
                  dir="ltr"
                  style={
                    drawBarPos
                      ? { left: drawBarPos.x, top: drawBarPos.y }
                      : undefined
                  }
                  className={`absolute z-20 flex flex-col items-center gap-1.5 w-max max-w-[94vw] ${
                    drawBarPos
                      ? ''
                      : 'top-12 sm:top-12 left-1/2 -translate-x-1/2'
                  }`}
                >
                  <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-xl overflow-x-auto max-w-full">
                    {/* More (...) Quick Menu */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawMorePopover((v) => !v);
                        setDrawingBarPopover(null);
                      }}
                      title={t(lang, 'moreOptions')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        showDrawMorePopover ? 'bg-[#2962FF]/15 text-[#2962FF]' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {/* Delete Selected Drawing */}
                    <button
                      type="button"
                      onClick={handleDeleteSelectedDrawing}
                      title={t(lang, 'deleteSelected')}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#F23645] hover:bg-red-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Settings Modal */}
                    <button
                      type="button"
                      onClick={() =>
                        setDrawingModalState({ id: selectedDrawing.id, tab: 'style' })
                      }
                      title={t(lang, 'settingsModalTitle')}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>

                    {/* Line Style Quick Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawMorePopover(false);
                        setDrawingBarPopover((p) => (p === 'style' ? null : 'style'));
                      }}
                      title={t(lang, 'lineStyleLabel')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        drawingBarPopover === 'style' ? 'bg-[#2962FF]/15 text-[#2962FF]' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    {/* Line Width (1px / 2px / 3px / 4px) */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawMorePopover(false);
                        setDrawingBarPopover((p) => (p === 'width' ? null : 'width'));
                      }}
                      className={`px-2 h-7 rounded-lg font-mono-tabular text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        drawingBarPopover === 'width' ? 'bg-[#2962FF]/15 text-[#2962FF]' : 'text-slate-700 dark:text-slate-200'
                      }`}
                      title={t(lang, 'lineThickness')}
                    >
                      {selectedDrawing.lineWidth ?? 2}px
                    </button>

                    {/* Inline Text / Label Editor (T with color bar) */}
                    <button
                      type="button"
                      onClick={() =>
                        setDrawingModalState({ id: selectedDrawing.id, tab: 'text' })
                      }
                      title={t(lang, 'textTab')}
                      className="w-7 h-7 rounded-lg flex flex-col items-center justify-center gap-0.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0"
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span
                        className="w-4 h-[2.5px] rounded-full"
                        style={{
                          backgroundColor:
                            ('textColor' in selectedDrawing && selectedDrawing.textColor) ||
                            ('color' in selectedDrawing && selectedDrawing.color) ||
                            '#2962FF',
                        }}
                      />
                    </button>

                    {/* Color Picker (Pencil with colored bar underneath) */}
                    {'color' in selectedDrawing && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawMorePopover(false);
                          setDrawingBarPopover((p) => (p === 'color' ? null : 'color'));
                        }}
                        className={`w-7 h-7 rounded-lg flex flex-col items-center justify-center gap-0.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                          drawingBarPopover === 'color' ? 'bg-[#2962FF]/15' : ''
                        }`}
                        title={t(lang, 'styleTab')}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span
                          className="w-4 h-[2.5px] rounded-full"
                          style={{
                            backgroundColor:
                              selectedDrawing.type === 'text'
                                ? selectedDrawing.textColor || selectedDrawing.color
                                : selectedDrawing.color,
                          }}
                        />
                      </button>
                    )}

                    {/* Drawing Templates (4-squares icon matching Screenshot 4 & 5) */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawMorePopover(false);
                        setShowSaveTemplateInput(false);
                        setDrawingBarPopover((p) => (p === 'templates' ? null : 'templates'));
                      }}
                      title={t(lang, 'drawingTemplatesTitle')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        drawingBarPopover === 'templates' ? 'bg-[#2962FF]/15 text-[#2962FF]' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>

                    <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638] shrink-0" />

                    {/* Lock Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchSelectedDrawing({ locked: !selectedDrawing.locked })
                      }
                      title={selectedDrawing.locked ? t(lang, 'unlockDrawing') : t(lang, 'lockDrawing')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        selectedDrawing.locked ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {selectedDrawing.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>

                    {/* Drag Handle */}
                    <div
                      role="button"
                      aria-label="Drag drawing toolbar"
                      onPointerDown={(e) => startFloatingDrag(e, drawBarRef.current, setDrawBarPos)}
                      className="w-5 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0 touch-none"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDrawingId(null);
                        setDrawingBarPopover(null);
                        setShowDrawMorePopover(false);
                        setShowSaveTemplateInput(false);
                      }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* More (...) Actions Popover */}
                  {showDrawMorePopover && (
                    <div
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="p-1.5 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl w-44 space-y-0.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawMorePopover(false);
                          setDrawingBarPopover('style');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{t(lang, 'lineStyleLabel')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleDuplicateSelectedDrawing();
                          setShowDrawMorePopover(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t(lang, 'duplicateDrawing')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handlePatchSelectedDrawing({ hidden: true });
                          setShowDrawMorePopover(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t(lang, 'hideDrawing')}</span>
                      </button>
                    </div>
                  )}

                  {/* Quick Popovers under Selected Drawing Toolbar */}
                  {drawingBarPopover === 'color' && 'color' in selectedDrawing && (
                    <TradingColorPicker
                      color={
                        (selectedDrawing.type === 'text'
                          ? selectedDrawing.textColor || selectedDrawing.color
                          : selectedDrawing.color) || '#2962FF'
                      }
                      opacity={selectedDrawing.opacity ?? 1}
                      onChange={handleRecolorSelectedDrawing}
                      onOpacityChange={(op) => handlePatchSelectedDrawing({ opacity: op })}
                      onClose={() => setDrawingBarPopover(null)}
                      lang={lang}
                    />
                  )}

                  {drawingBarPopover === 'width' && (
                    <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-xl">
                      {([1, 2, 3, 4] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => {
                            handlePatchSelectedDrawing({ lineWidth: w });
                            setDrawingBarPopover(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-semibold cursor-pointer ${
                            (selectedDrawing.lineWidth ?? 2) === w
                              ? 'bg-[#2962FF] text-white'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                          }`}
                        >
                          {w}px
                        </button>
                      ))}
                    </div>
                  )}

                  {drawingBarPopover === 'style' && (
                    <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-xl">
                      {(
                        [
                          { id: 'solid', label: t(lang, 'lineSolid') },
                          { id: 'dashed', label: t(lang, 'lineDashed') },
                          { id: 'dotted', label: t(lang, 'lineDotted') },
                        ] as { id: LineDashStyle; label: string }[]
                      ).map((ls) => (
                        <button
                          key={ls.id}
                          type="button"
                          onClick={() => {
                            handlePatchSelectedDrawing({ lineStyle: ls.id });
                            setDrawingBarPopover(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                            (selectedDrawing.lineStyle ?? 'solid') === ls.id
                              ? 'bg-[#2962FF] text-white'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                          }`}
                        >
                          {ls.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {drawingBarPopover === 'templates' && (
                    <div
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="w-72 rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden text-xs"
                    >
                      <div className="p-1.5 border-b border-slate-200 dark:border-[#1E2638] space-y-1">
                        {!showSaveTemplateInput ? (
                          <button
                            type="button"
                            onClick={() => {
                              setTemplateNameDraft(
                                ('labelText' in selectedDrawing && selectedDrawing.labelText) || ''
                              );
                              setShowSaveTemplateInput(true);
                            }}
                            className="w-full text-start px-3 py-2 rounded-lg font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                          >
                            {t(lang, 'saveDrawingTemplateAs')}
                          </button>
                        ) : (
                          <div className="p-1.5 space-y-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={templateNameDraft}
                              onChange={(e) => setTemplateNameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && templateNameDraft.trim()) {
                                  const created = templateFromDrawing(templateNameDraft, selectedDrawing);
                                  setDrawingTemplates((prev) => [created, ...prev]);
                                  setShowSaveTemplateInput(false);
                                  setTemplateNameDraft('');
                                  setToastMsg(t(lang, 'templateSavedToast'));
                                }
                              }}
                              placeholder={t(lang, 'templateNamePlaceholder')}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-xs focus:outline-none focus:border-[#2962FF]"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setShowSaveTemplateInput(false)}
                                className="px-2.5 py-1 rounded-md text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                              >
                                {t(lang, 'cancel')}
                              </button>
                              <button
                                type="button"
                                disabled={!templateNameDraft.trim()}
                                onClick={() => {
                                  if (!templateNameDraft.trim()) return;
                                  const created = templateFromDrawing(templateNameDraft, selectedDrawing);
                                  setDrawingTemplates((prev) => [created, ...prev]);
                                  setShowSaveTemplateInput(false);
                                  setTemplateNameDraft('');
                                  setToastMsg(t(lang, 'templateSavedToast'));
                                }}
                                className="px-2.5 py-1 rounded-md bg-[#2962FF] text-white text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                              >
                                {t(lang, 'saveTemplateBtn')}
                              </button>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const updated = applyTemplateToDrawing(selectedDrawing, DEFAULT_RESET_TEMPLATE);
                            handleUpdateDrawing(activeSymbol, updated);
                            setDrawingBarPopover(null);
                            setToastMsg(t(lang, 'templateAppliedToast'));
                          }}
                          className="w-full text-start px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                        >
                          {t(lang, 'applyDefaultTemplate')}
                        </button>
                      </div>

                      <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
                        {drawingTemplates.map((tpl) => (
                          <div
                            key={tpl.id}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const updated = applyTemplateToDrawing(selectedDrawing, tpl);
                                handleUpdateDrawing(activeSymbol, updated);
                                setDrawingBarPopover(null);
                                setToastMsg(t(lang, 'templateAppliedToast'));
                              }}
                              className="flex-1 flex items-center gap-2 text-start min-w-0 cursor-pointer py-0.5"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: tpl.color }}
                              />
                              <span dir="ltr" className="truncate font-medium text-slate-800 dark:text-slate-100">
                                {tpl.name}
                              </span>
                            </button>
                            <button
                              type="button"
                              title={t(lang, 'delete')}
                              onClick={() =>
                                setDrawingTemplates((prev) => prev.filter((item) => item.id !== tpl.id))
                              }
                              className="p-1 rounded text-slate-400 hover:text-[#F23645] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TradingView-Style Bar Replay Floating Trading Bar + Control Toolbar */}
              {replayIndex !== null && (
                <div
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="absolute bottom-3 md:bottom-7 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[96vw]"
                >
                  {/* Floating Paper Trading Buttons Pill (matches TradingView screenshots: Flatten | Buy | Qty | Sell) */}
                  {replayShowTradingBtns && (
                    <div className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#121722]/95 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-[#1E2638] shadow-xl">
                      {(() => {
                        const openSymPos = paperPositions.filter((p) => p.symbol === activeSymbol);
                        const activeQty = Math.max(0.01, Number(replayTradeQty) || 1);
                        const refPrice = latestCandle?.close ?? activeQuote?.price ?? activeMeta.basePrice;
                        const symPnl = openSymPos.reduce((acc, pos) => {
                          const diff = pos.side === 'long' ? refPrice - pos.entryPrice : pos.entryPrice - refPrice;
                          return acc + diff * pos.qty;
                        }, 0);
                        return (
                          <>
                            <button
                              type="button"
                              disabled={openSymPos.length === 0}
                              onClick={() => handleFlattenSymbol(activeSymbol)}
                              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                openSymPos.length > 0
                                  ? 'bg-slate-200 hover:bg-slate-300 dark:bg-[#1E2638] dark:hover:bg-[#28334A] text-slate-900 dark:text-white'
                                  : 'bg-slate-100 dark:bg-[#161C29] text-slate-400 dark:text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              {t(lang, 'replayFlattenBtn')}
                              {openSymPos.length > 0 && (
                                <span
                                  dir="ltr"
                                  className={`ms-1 font-mono-tabular text-[10px] ${
                                    symPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                                  }`}
                                >
                                  ({symPnl >= 0 ? '+' : ''}${symPnl.toFixed(0)})
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                handlePlacePaperOrder({
                                  symbol: activeSymbol,
                                  side: 'long',
                                  qty: activeQty,
                                });
                                setToastMsg(
                                  `${t(lang, 'replayBuyBtn')} ${activeQty} ${activeMeta.displaySymbol} @ ${formatPrice(refPrice, activeMeta.precision)}`
                                );
                              }}
                              className="px-3.5 py-1 rounded-xl text-xs font-bold bg-[#2962FF]/15 hover:bg-[#2962FF]/25 text-[#2962FF] border border-[#2962FF]/30 transition-colors cursor-pointer"
                            >
                              {t(lang, 'replayBuyBtn')}
                            </button>

                            <input
                              type="number"
                              min="0.01"
                              step="0.5"
                              value={replayTradeQty}
                              onChange={(e) => setReplayTradeQty(e.target.value)}
                              aria-label={t(lang, 'quantity')}
                              dir="ltr"
                              className="w-12 h-7 text-center rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] font-mono-tabular text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                handlePlacePaperOrder({
                                  symbol: activeSymbol,
                                  side: 'short',
                                  qty: activeQty,
                                });
                                setToastMsg(
                                  `${t(lang, 'replaySellBtn')} ${activeQty} ${activeMeta.displaySymbol} @ ${formatPrice(refPrice, activeMeta.precision)}`
                                );
                              }}
                              className="px-3.5 py-1 rounded-xl text-xs font-bold bg-[#F23645]/15 hover:bg-[#F23645]/25 text-[#F23645] border border-[#F23645]/30 transition-colors cursor-pointer"
                            >
                              {t(lang, 'replaySellBtn')}
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  )}

                  {/* Main Floating Replay Control Bar */}
                  <div className="relative flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#121722]/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-[#1E2638] shadow-2xl text-xs w-max max-w-[95vw]">
                    {/* Options Popover Menu (Select Bar / Date / First Available / Random / Show Trading Buttons) */}
                    {replayMenuOpen && (
                      <div className="absolute bottom-full start-0 mb-2 w-60 py-1.5 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setReplayPlaying(false);
                            setReplaySelectingBar(true);
                            setReplayMenuOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Scissors className="w-4 h-4 text-[#2962FF]" />
                            <span>{t(lang, 'replaySelectBar')}</span>
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              replaySelectingBar
                                ? 'border-slate-900 dark:border-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {replaySelectingBar && (
                              <span className="w-2 h-2 rounded-full bg-slate-900 dark:bg-white" />
                            )}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setReplayDatePickerOpen((v) => !v)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Calendar className="w-4 h-4 text-slate-500" />
                            <span>{t(lang, 'replaySelectDate')}</span>
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              replayDatePickerOpen
                                ? 'border-slate-900 dark:border-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          />
                        </button>

                        {replayDatePickerOpen && (
                          <div className="px-3.5 pb-2.5 pt-1 space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                min="2000-01-01"
                                value={replayDateInput}
                                onChange={(e) => setReplayDateInput(e.target.value)}
                                className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-800 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() => void handleReplayJumpToDate(replayDateInput)}
                                className="px-2.5 py-1 rounded-lg bg-[#2962FF] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {t(lang, 'replayGoBtn')}
                              </button>
                            </div>
                            <div dir="ltr" className="flex items-center gap-1 flex-wrap">
                              {(['2003-06-02', '2008-09-15', '2011-09-06', '2015-12-03', '2020-08-07'] as const).map(
                                (d) => (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() => {
                                      setReplayDateInput(d);
                                      void handleReplayJumpToDate(d);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1A2130] hover:bg-[#2962FF]/15 hover:text-[#2962FF] text-[10px] font-mono-tabular font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                                  >
                                    {d.slice(0, 4)}
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleReplayFirstAvailable}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Flag className="w-4 h-4 text-slate-500" />
                            <span>{t(lang, 'replayFirstAvailable')}</span>
                          </span>
                          <span className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                        </button>

                        <button
                          type="button"
                          onClick={handleReplayRandomBar}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Dices className="w-4 h-4 text-slate-500" />
                            <span>{t(lang, 'replayRandomBar')}</span>
                          </span>
                          <span className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                        </button>

                        <div className="my-1 border-t border-slate-200 dark:border-[#1E2638]" />

                        <button
                          type="button"
                          onClick={() => setReplayShowTradingBtns((v) => !v)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                        >
                          <span>{t(lang, 'replayShowTradingBtns')}</span>
                          {replayShowTradingBtns && <Check className="w-4 h-4 text-[#2962FF]" />}
                        </button>
                      </div>
                    )}

                    {/* Speed Vertical Radio Popover (10x down to 0.1x matching TradingView screenshot) */}
                    {replaySpeedMenuOpen && (
                      <div
                        dir="ltr"
                        className="absolute bottom-full start-1/2 -translate-x-1/2 mb-2 w-32 py-1.5 rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl z-30"
                      >
                        {[10, 7, 5, 3, 1, 0.5, 0.3, 0.2, 0.1].map((spd) => {
                          const selected = replaySpeed === spd;
                          return (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => {
                                setReplaySpeed(spd);
                                setReplaySpeedMenuOpen(false);
                              }}
                              className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-mono-tabular font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                            >
                              <span
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                  selected
                                    ? 'border-slate-900 dark:border-white'
                                    : 'border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {selected && (
                                  <span className="w-2 h-2 rounded-full bg-slate-900 dark:bg-white" />
                                )}
                              </span>
                              <span>{spd}x</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Exit Replay */}
                    <button
                      type="button"
                      onClick={exitBarReplay}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                      title={t(lang, 'replayExit')}
                    >
                      <X className="w-4 h-4" />
                    </button>

                    {/* Options / Jump-to Menu */}
                    <button
                      type="button"
                      onClick={() => {
                        setReplayMenuOpen((v) => !v);
                        setReplaySpeedMenuOpen(false);
                      }}
                      title={t(lang, 'moreOptions')}
                      className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                        replayMenuOpen
                          ? 'bg-slate-100 dark:bg-[#1A2130] text-[#2962FF]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                      }`}
                    >
                      <Settings className="w-4 h-4" />
                    </button>

                    {/* Scissor / Select Bar Mode Toggle */}
                    <button
                      type="button"
                      title={t(lang, 'replaySelectBar')}
                      onClick={() => {
                        setReplayPlaying(false);
                        setReplaySelectingBar((v) => !v);
                        setReplayMenuOpen(false);
                        setReplaySpeedMenuOpen(false);
                      }}
                      className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                        replaySelectingBar
                          ? 'bg-[#2962FF] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                      }`}
                    >
                      <Scissors className="w-4 h-4" />
                    </button>

                    <div className="h-4 w-px bg-slate-200 dark:bg-[#1E2638]" />

                    {/* Interactive Timeframe Switcher during Bar Replay */}
                    <button
                      type="button"
                      title={t(lang, 'timeframeTitle')}
                      onClick={() => {
                        setReplayMenuOpen(false);
                        setReplaySpeedMenuOpen(false);
                        setTimeframeModalOpen(true);
                      }}
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#1A2130] hover:bg-slate-200 dark:hover:bg-[#232D42] font-mono-tabular text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      <span>{formatTimeframeShort(timeframe, lang)}</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>

                    {/* Speed Selector Pill */}
                    <button
                      type="button"
                      dir="ltr"
                      onClick={() => {
                        setReplaySpeedMenuOpen((v) => !v);
                        setReplayMenuOpen(false);
                      }}
                      className={`px-2 py-1 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer transition-colors ${
                        replaySpeedMenuOpen
                          ? 'bg-slate-200 dark:bg-[#232D42] text-slate-900 dark:text-white'
                          : 'bg-slate-100 dark:bg-[#1A2130] text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-[#232D42]'
                      }`}
                    >
                      {replaySpeed}x
                    </button>

                    {/* Step Forward 1 Bar */}
                    <button
                      type="button"
                      title={t(lang, 'replayStep')}
                      onClick={() => {
                        setReplaySelectingBar(false);
                        setReplayIndex((prev) => {
                          if (prev === null) return null;
                          const next = Math.min(rawActiveCandles.length, prev + 1);
                          const bar = rawActiveCandles[next - 1];
                          if (bar) {
                            replayAnchorRef.current = bar.time + getTimeframeSeconds(timeframe) - 1;
                          }
                          return next;
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                    >
                      <StepForward className="w-4 h-4" />
                    </button>

                    {/* Play / Pause */}
                    <button
                      type="button"
                      title={replayPlaying ? t(lang, 'replayPause') : t(lang, 'replayPlay')}
                      onClick={() => {
                        if (replaySelectingBar) setReplaySelectingBar(false);
                        setReplayPlaying((v) => !v);
                      }}
                      className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                        replayPlaying
                          ? 'bg-[#2962FF] text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                      }`}
                    >
                      {replayPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>

                    {/* Jump to Current Cut Candle */}
                    <button
                      type="button"
                      title={t(lang, 'replayJumpToLatestCut')}
                      onClick={() => {
                        setReplaySelectingBar(false);
                        chartRefs.current[activePane.id]?.jumpToLatest();
                      }}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
                    >
                      <ArrowLeftToLine className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Historical Date Window Return-to-Live Pill (when browsing 2003-2025 intraday outside Replay) */}
              {replayIndex === null && historicalWindowByPane[activePane.id] && (
                <button
                  type="button"
                  onClick={() => void handleReturnToLive()}
                  className="absolute bottom-3 md:bottom-7 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#121722]/95 border border-[#2962FF]/40 text-xs font-semibold text-[#2962FF] shadow-lg hover:bg-[#2962FF] hover:text-white transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{t(lang, 'backToLive')}</span>
                </button>
              )}
            </div>

            {/* Desktop Watchlist & Order Book Drawer (TradingView Right Side Panel) */}
            {showWatchlist && !isChartFullscreen && (
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="hidden md:flex flex-col w-[244px] lg:w-[272px] xl:w-[300px] shrink-0 border-l border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] overflow-hidden"
              >
                <div className="h-9 shrink-0 grid grid-cols-2 border-b border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/50">
                  <button
                    type="button"
                    onClick={() => setSidebarMode('watchlist')}
                    className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      sidebarMode === 'watchlist'
                        ? 'border-[#2962FF] text-[#2962FF]'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{t(lang, 'watchlist')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarMode('orderbook')}
                    className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      sidebarMode === 'orderbook'
                        ? 'border-[#2962FF] text-[#2962FF]'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t(lang, 'orderBook')}</span>
                  </button>
                </div>

                {sidebarMode === 'watchlist' ? (
                  <WatchlistSidebar
                    symbols={SYMBOLS_CATALOG}
                    quotes={quotes}
                    activeSymbol={activeSymbol}
                    activeCandles={activeCandles}
                    favorites={favorites}
                    onToggleFavorite={handleToggleFavorite}
                    onSelectSymbol={(sym) => updateActivePane((p) => ({ ...p, symbol: sym }))}
                    onOpenAlertModal={() => {
                      setAlertDefaultPrice(null);
                      setAlertModalOpen(true);
                    }}
                    embedded
                    lang={lang}
                  />
                ) : (
                  <OrderBookPanel
                    meta={activeMeta}
                    midPrice={activeQuote?.price ?? activeMeta.basePrice}
                    onQuickAlertAtPrice={(price) => {
                      setAlertDefaultPrice(price);
                      setAlertModalOpen(true);
                    }}
                    lang={lang}
                  />
                )}
              </div>
            )}

            {/* Desktop Right Vertical Utility Dock (TradingView Desktop parity) */}
            {!isChartFullscreen && (
              <div className="hidden md:flex w-10 shrink-0 border-l border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] py-2 flex-col items-center justify-between gap-2 overflow-y-auto no-scrollbar">
                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    title={t(lang, 'watchlist')}
                    onClick={() => {
                      if (showWatchlist && sidebarMode === 'watchlist') {
                        setShowWatchlist(false);
                      } else {
                        setSidebarMode('watchlist');
                        setShowWatchlist(true);
                      }
                    }}
                    className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      showWatchlist && sidebarMode === 'watchlist'
                        ? 'bg-[#2962FF]/15 text-[#2962FF]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'orderBook')}
                    onClick={() => {
                      if (showWatchlist && sidebarMode === 'orderbook') {
                        setShowWatchlist(false);
                      } else {
                        setSidebarMode('orderbook');
                        setShowWatchlist(true);
                      }
                    }}
                    className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      showWatchlist && sidebarMode === 'orderbook'
                        ? 'bg-[#2962FF]/15 text-[#2962FF]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'objectTree')}
                    onClick={() => setObjectTreeOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Layers className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'navAlerts')}
                    onClick={() => {
                      setAlertDefaultPrice(null);
                      setAlertModalOpen(true);
                    }}
                    className="relative w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Bell className="w-4 h-4" />
                    {alerts.some((a) => a.active) && (
                      <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#2962FF]" />
                    )}
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'symbolInfo')}
                    onClick={() => setSymbolInfoOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Info className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'drawingsTitle')}
                    onClick={() => setDrawingsSheetOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col items-center gap-1 pt-2 border-t border-slate-200 dark:border-[#1E2638]">
                  <button
                    type="button"
                    title={t(lang, 'navMarkets')}
                    onClick={() => setActiveTab('markets')}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Compass className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'navInsights')}
                    onClick={() => setActiveTab('insights')}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'navCommunity')}
                    onClick={() => setActiveTab('community')}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Users className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'shareChart')}
                    onClick={() => setShareModalOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Share className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'shortcutsTitle')}
                    onClick={() => setShortcutsOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Keyboard className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    title={t(lang, 'chartSettingsTitle')}
                    onClick={() => setChartSettingsOpen(true)}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer shrink-0"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop / Laptop TradingView Bottom Date Range & Clock Strip */}
          {!isChartFullscreen && (
            <div className="hidden md:flex h-8 shrink-0 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#0B0E14] px-3 items-center justify-between gap-3 text-[11px] select-none">
              <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: '1D', label: t(lang, 'rangeDay') },
                    { id: '5D', label: t(lang, 'range5Days') },
                    { id: '1M', label: t(lang, 'range1Month') },
                    { id: '3M', label: t(lang, 'range3Months') },
                    { id: '6M', label: t(lang, 'range6Months') },
                    { id: 'YTD', label: t(lang, 'rangeYtd') },
                    { id: '1Y', label: t(lang, 'range1Year') },
                    { id: '5Y', label: t(lang, 'range5Years') },
                    { id: 'ALL', label: t(lang, 'rangeAll') },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectDateRange(preset.id)}
                    className="px-2 py-0.5 rounded font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
                <div className="w-px h-3.5 bg-slate-200 dark:bg-[#1E2638] mx-1 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    setTimeframeInitialGoTo(true);
                    setTimeframeModalOpen(true);
                  }}
                  title={`${t(lang, 'goToDateBtn')} (Alt+G)`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] hover:text-[#2962FF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Calendar className="w-3 h-3" />
                  <span>{t(lang, 'goToDateBtn')}</span>
                </button>
              </div>

              <div dir="ltr" className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <LiveClock />
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() =>
                    updateActivePane((p) => ({ ...p, percentScale: !p.percentScale }))
                  }
                  title="Alt+P"
                  className={`px-1 rounded font-semibold cursor-pointer ${
                    activePane.percentScale
                      ? 'text-[#2962FF]'
                      : 'hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActivePane((p) => ({ ...p, logScale: !p.logScale }))
                  }
                  title="Alt+L"
                  className={`px-1 rounded font-semibold cursor-pointer ${
                    activePane.logScale
                      ? 'text-[#2962FF]'
                      : 'hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  log
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActivePane((p) => ({ ...p, autoScale: !p.autoScale }))
                  }
                  title="Alt+A"
                  className={`px-1 rounded font-semibold cursor-pointer ${
                    activePane.autoScale
                      ? 'text-[#2962FF]'
                      : 'hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  auto
                </button>
              </div>
            </div>
          )}

          {/* Desktop Collapsible Bottom Trading Dock */}
          {!isChartFullscreen && (
            <BottomTradingDrawer
              activeMeta={activeMeta}
              quotes={quotes}
              balance={paperBalance}
              positions={paperPositions}
              history={paperHistory}
              onPlaceOrder={handlePlacePaperOrder}
              onClosePosition={handleClosePaperPosition}
              onOpenFullPanel={() => setPaperPanelOpen(true)}
              lang={lang}
            />
          )}

          {/* Mobile Bull vs Bear Quick Trade Bar (collapsible compact strip; hidden during fullscreen or drawing mode) */}
          {!isChartFullscreen &&
            activeTool === 'crosshair' &&
            !stayInDrawing &&
            !selectedDrawing && (
              <BullBearQuickTradeBar
                activeMeta={activeMeta}
                activeQuote={activeQuote}
                activeCandles={activeCandles}
                quickSymbols={SYMBOLS_CATALOG}
                onSelectSymbol={(sym) => updateActivePane((p) => ({ ...p, symbol: sym }))}
                onPlaceOrder={handlePlacePaperOrder}
                lang={lang}
              />
            )}

          {/* Mobile Bottom Chart Utility Bar OR Mobile Drawing Mode Action Bar */}
          {(() => {
            const isMobileDrawingBar =
              activeTool !== 'crosshair' || stayInDrawing || Boolean(selectedDrawing);
            const displayToolId = activeTool !== 'crosshair' ? activeTool : lastUsedTool;
            const activeToolItem = DRAWING_TOOL_ITEMS.find((it) => it.id === displayToolId);

            if (isMobileDrawingBar) {
              return (
                <div className="md:hidden relative shrink-0 h-12 border-t border-slate-200 dark:border-[#1B2845] bg-white dark:bg-[#060A13] px-3 flex items-center justify-between gap-2">
                  {/* Weak / Strong Magnet Popover */}
                  {magnetMenuOpen === 'mobile' && (
                    <div
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="absolute bottom-full mb-2 inset-x-3 z-40 rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-1.5 space-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMagnetMode((m) => (m === 'weak' ? 'off' : 'weak'));
                          setMagnetMenuOpen(null);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                          magnetMode === 'weak'
                            ? 'bg-[#2962FF]/12 text-[#2962FF]'
                            : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          {renderMagnetSvg('weak', 'w-5 h-5')}
                          <span>{t(lang, 'weakMagnet')}</span>
                        </span>
                        {magnetMode === 'weak' && <Check className="w-4 h-4 text-[#2962FF]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMagnetMode((m) => (m === 'strong' ? 'off' : 'strong'));
                          setMagnetMenuOpen(null);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                          magnetMode === 'strong'
                            ? 'bg-[#2962FF]/12 text-[#2962FF]'
                            : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          {renderMagnetSvg('strong', 'w-5 h-5')}
                          <span>{t(lang, 'strongMagnet')}</span>
                        </span>
                        {magnetMode === 'strong' && <Check className="w-4 h-4 text-[#2962FF]" />}
                      </button>
                    </div>
                  )}

                  {/* Active Drawing Tool Button */}
                  <button
                    type="button"
                    aria-label={t(lang, 'drawingsTitle')}
                    onClick={() => {
                      setMagnetMenuOpen(null);
                      setDrawingsSheetOpen(true);
                    }}
                    className="w-10 h-9 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#121722] flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0 cursor-pointer"
                  >
                    {activeToolItem?.icon ?? <Pencil className="w-4 h-4" />}
                  </button>

                  <div className="w-px h-6 bg-slate-200 dark:bg-[#1E2638] shrink-0" />

                  <div className="flex-1 flex items-center justify-around gap-1">
                    {/* Magnet Mode Popover Trigger */}
                    <button
                      type="button"
                      aria-label={t(lang, 'toolMagnet')}
                      onClick={() =>
                        setMagnetMenuOpen((prev) => (prev === 'mobile' ? null : 'mobile'))
                      }
                      className={`w-10 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        magnetMode !== 'off' || magnetMenuOpen === 'mobile'
                          ? 'bg-slate-100 dark:bg-[#1A2130] text-[#2962FF]'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {renderMagnetSvg(magnetMode, 'w-5 h-5')}
                    </button>

                    {/* Stay in Drawing Mode (Pencil + Lock) */}
                    <button
                      type="button"
                      aria-label={t(lang, 'stayInDrawing')}
                      onClick={() => setStayInDrawing((v) => !v)}
                      className={`w-10 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        stayInDrawing
                          ? 'bg-[#2962FF]/15 text-[#2962FF]'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M13.5 4.5l4 4L8 18H4v-4L13.5 4.5z" />
                        <rect x="14.5" y="14.5" width="6" height="5" rx="1" />
                        <path d="M16 14.5V13a1.5 1.5 0 0 1 3 0v1.5" />
                      </svg>
                    </button>

                    {/* Hide / Show Drawings */}
                    <button
                      type="button"
                      aria-label={t(lang, 'hideAllDrawings')}
                      onClick={() => setHideDrawings((v) => !v)}
                      className={`w-10 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        hideDrawings
                          ? 'bg-[#2962FF]/15 text-[#2962FF]'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {hideDrawings ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>

                    {/* Object Tree */}
                    <button
                      type="button"
                      aria-label={t(lang, 'objectTree')}
                      onClick={() => setObjectTreeOpen(true)}
                      className="w-10 h-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Layers className="w-5 h-5" />
                    </button>

                    {/* Fullscreen */}
                    <button
                      type="button"
                      aria-label={t(lang, isChartFullscreen ? 'exitFullscreenChart' : 'fullscreenChart')}
                      onClick={toggleChartFullscreen}
                      className={`w-10 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        isChartFullscreen
                          ? 'bg-[#2962FF]/15 text-[#2962FF]'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isChartFullscreen ? (
                        <Minimize2 className="w-5 h-5" />
                      ) : (
                        <Maximize2 className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div className="md:hidden shrink-0 h-12 border-t border-slate-200 dark:border-[#1B2845] bg-white dark:bg-[#060A13] px-2 flex items-center justify-between gap-1.5">
                {/* Dual Side-by-Side Peeking Drum Wheels: Symbols + Timeframes */}
                <div className="flex items-center gap-0.5 shrink-0">
                  <MobileWheelPicker
                    ariaLabel={t(lang, 'searchSymbol')}
                    value={activeSymbol}
                    options={quickSwitchSymbols.map((sym) => {
                      const meta = SYMBOLS_CATALOG.find((s) => s.symbol === sym);
                      return { value: sym, label: meta?.displaySymbol ?? (sym || '—') };
                    })}
                    onChange={(nextSym) => updateActivePane((p) => ({ ...p, symbol: nextSym }))}
                    onTapActive={() => {
                      setSearchMode('symbol');
                      setSearchOpen(true);
                    }}
                    minWidthClass="min-w-[78px]"
                  />

                  <div className="w-px h-7 bg-slate-200/80 dark:bg-[#1E2638]" />

                  <MobileWheelPicker
                    ariaLabel={t(lang, 'timeframeTitle')}
                    value={timeframe}
                    options={wheelTimeframes.map((tf) => ({
                      value: tf,
                      label: formatTimeframeShort(tf, lang),
                    }))}
                    onChange={(nextTf) =>
                      updateActivePane((p) => ({ ...p, timeframe: nextTf as Timeframe }))
                    }
                    onTapActive={() => setTimeframeModalOpen(true)}
                    minWidthClass="min-w-[54px]"
                  />
                </div>

                {/* Chart Action Icons (Drawings, Indicators, More ..., Redo, Undo, Fullscreen, Share) */}
                <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    aria-label={t(lang, 'drawingsTitle')}
                    onClick={() => setDrawingsSheetOpen(true)}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                      activeTool !== 'crosshair'
                        ? 'text-[#2962FF] bg-[#2962FF]/10'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                    }`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={t(lang, 'indicators')}
                    onClick={() => setIndicatorsModalOpen(true)}
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] shrink-0 cursor-pointer"
                  >
                    <Activity className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={t(lang, 'moreOptions')}
                    onClick={() => setMobileMoreOpen(true)}
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] shrink-0 cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={t(lang, 'redoDrawing')}
                    onClick={handleRedoDrawing}
                    disabled={activeRedo.length === 0}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 disabled:opacity-30 shrink-0 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={t(lang, 'undoDrawing')}
                    onClick={handleUndoDrawing}
                    disabled={activeDrawings.length === 0}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 disabled:opacity-30 shrink-0 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={t(lang, isChartFullscreen ? 'exitFullscreenChart' : 'fullscreenChart')}
                    onClick={toggleChartFullscreen}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                      isChartFullscreen
                        ? 'text-[#2962FF] bg-[#2962FF]/10'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                    }`}
                  >
                    {isChartFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </button>

                  <div className="w-px h-5 bg-slate-200/80 dark:bg-[#1E2638] mx-0.5 shrink-0" />

                  <button
                    type="button"
                    aria-label={t(lang, 'shareChart')}
                    onClick={() => setShareModalOpen(true)}
                    className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] shrink-0 cursor-pointer"
                  >
                    <Share className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* MOBILE FULL WATCHLIST / M-5 HOME HUB VIEW */}
      {activeTab === 'watchlist' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <WatchlistSidebar
            symbols={SYMBOLS_CATALOG}
            quotes={quotes}
            activeSymbol={activeSymbol}
            activeCandles={activeCandles}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onSelectSymbol={openSymbolInChart}
            onOpenAlertModal={() => setAlertModalOpen(true)}
            paperBalance={paperBalance}
            paperPositions={paperPositions}
            activeAlertsCount={alerts.filter((a) => a.active).length}
            profile={accountProfile}
            onOpenSearch={() => {
              setSearchMode('symbol');
              setSymbolInitialQuery('');
              setSearchOpen(true);
            }}
            onOpenAlertsTab={() => setActiveTab('alerts')}
            onOpenProfileOrAuth={() =>
              accountProfile ? setActiveTab('profile') : setAuthModalOpen(true)
            }
            onOpenBrokersModal={() => setBrokersModalOpen(true)}
            onOpenCalendar={() => setActiveTab('insights')}
            onOpenNews={() => setActiveTab('insights')}
            onOpenPaperTrading={() => setPaperPanelOpen(true)}
            lang={lang}
          />
        </div>
      )}

      {activeTab === 'markets' && (
        <MarketsScreenerView
          symbols={SYMBOLS_CATALOG}
          quotes={quotes}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onOpenChart={openSymbolInChart}
          onOpenSearch={() => setSearchOpen(true)}
          lang={lang}
        />
      )}

      {activeTab === 'community' && (
        <CommunityView
          profile={accountProfile}
          isFirebaseAuthenticated={Boolean(firebaseUser)}
          getFirebaseUser={() => firebaseUser ?? auth.currentUser}
          activeSymbol={activeSymbol}
          activeTimeframe={timeframe}
          activeCandles={activeCandles}
          publicAnalyses={publicAnalyses}
          privateAnalyses={privateAnalyses}
          boostedIds={boostedAnalysisIds}
          followingList={followingList}
          groups={publicGroups}
          joinedGroups={joinedGroups}
          onOpenProfile={() => setActiveTab('profile')}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onOpenPublishModal={() => setPublishAnalysisOpen(true)}
          onToggleBoost={handleToggleAnalysisBoost}
          onOpenComments={(item) => setCommentingAnalysis(item)}
          onToggleFollow={handleToggleFollowAuthor}
          onToggleVisibility={handleToggleAnalysisVisibility}
          onDeleteAnalysis={handleDeleteAnalysisItem}
          onCreateGroup={handleCreateGroup}
          onRequestOrJoinGroup={handleRequestOrJoinGroup}
          onCancelJoinRequest={handleCancelJoinRequest}
          onNotify={(msg) => setToastMsg(msg)}
          onOpenChart={openSymbolInChart}
          isAdmin={isPlatformAdmin}
          pendingReportsCount={pendingReportsCount}
          banRecord={myBanRecord}
          onOpenModerationPanel={() => setModerationPanelOpen(true)}
          onReportAnalysis={(item) =>
            handleOpenReportTarget({
              targetType: 'analysis',
              targetId: item.id,
              targetAuthorId: item.authorId,
              targetAuthorName: item.authorName,
              targetAuthorUsername: item.authorUsername,
              targetTitle: item.title,
              targetExcerpt: item.body || `${item.symbol} ${item.timeframe}`,
            })
          }
          onQuickBanAuthor={(item) => void handleQuickBanAnalysisAuthor(item)}
          onReportTarget={handleOpenReportTarget}
          lang={lang}
        />
      )}

      {activeTab === 'profile' && accountProfile && (
        <ProfileView
          profile={accountProfile}
          myPublicAnalyses={publicAnalyses.filter((a) => a.authorId === accountProfile.uid)}
          myPrivateAnalyses={privateAnalyses}
          followersList={followersList}
          followingList={followingList}
          boostedIds={boostedAnalysisIds}
          onBack={() => setActiveTab('menu')}
          onOpenPublishModal={() => setPublishAnalysisOpen(true)}
          onSaveProfile={handleSaveAccountProfile}
          onToggleBoost={handleToggleAnalysisBoost}
          onOpenComments={(item) => setCommentingAnalysis(item)}
          onToggleVisibility={handleToggleAnalysisVisibility}
          onDeleteAnalysis={handleDeleteAnalysisItem}
          onOpenChart={openSymbolInChart}
          banRecord={myBanRecord}
          lang={lang}
        />
      )}

      {activeTab === 'alerts' && (
        <AlertsView
          alerts={alerts}
          symbols={SYMBOLS_CATALOG}
          quotes={quotes}
          onOpenCreate={() => setAlertModalOpen(true)}
          onToggleAlert={(id) =>
            setAlerts((prev) =>
              prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
            )
          }
          onResetAlert={(id) =>
            setAlerts((prev) =>
              prev.map((a) =>
                a.id === id ? { ...a, active: true, triggeredAt: undefined } : a
              )
            )
          }
          onDeleteAlert={(id) =>
            setAlerts((prev) => prev.filter((a) => a.id !== id))
          }
          onOpenChart={openSymbolInChart}
          lang={lang}
        />
      )}

      {activeTab === 'insights' && (
        <InsightsView onOpenChart={openSymbolInChart} lang={lang} />
      )}

      {activeTab === 'menu' && (
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC] dark:bg-[#060A13] p-4">
          <div className="max-w-2xl mx-auto space-y-4 pb-8">
            {/* M-5 Top Header Bar (Brand Lockup + Alerts + Settings) */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <M5HeaderLockup
                lang={lang}
                showSubtitle={false}
                onClick={() => setActiveTab('watchlist')}
              />

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('alerts')}
                  aria-label={t(lang, 'navAlerts')}
                  className="relative min-w-[44px] min-h-[44px] rounded-full m5-surface flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-sky-400/50 transition-colors cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {alerts.filter((a) => a.active).length > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0B1120]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMenuSettingsOpen((v) => !v)}
                  aria-label={t(lang, 'settingsAppearance')}
                  className={`min-w-[44px] min-h-[44px] rounded-full m5-surface flex items-center justify-center transition-colors cursor-pointer ${
                    menuSettingsOpen
                      ? 'text-[#2962FF] dark:text-sky-400 border-sky-400/60'
                      : 'text-slate-800 dark:text-slate-100 hover:border-sky-400/50'
                  }`}
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* M-5 Glowing Trader Profile Card */}
            {accountProfile ? (
              <div
                onClick={() => setActiveTab('profile')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveTab('profile');
                  }
                }}
                className="relative overflow-hidden rounded-3xl m5-surface-blue p-5 space-y-5 cursor-pointer hover:border-sky-400/65 transition-all"
              >
                <img
                  src={M5_DRAGON_WATERMARK_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none select-none absolute -top-2 end-0 w-40 h-28 object-cover opacity-20 dark:opacity-25 [mask-image:radial-gradient(ellipse_at_top_right,black_30%,transparent_80%)]"
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="rounded-full p-0.5 bg-gradient-to-br from-sky-400 to-[#2962FF] shadow-md shrink-0">
                      <AccountAvatar profile={accountProfile} size="lg" />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                        {accountProfile.username
                          ? accountProfile.username
                          : accountProfile.displayName}
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-sky-400/40 bg-[#2962FF]/12 text-[10px] font-bold text-[#2962FF] dark:text-sky-300 tracking-wider">
                        {t(lang, 'planBadgeBasic')}
                      </span>
                    </div>
                  </div>
                  <span className="text-slate-400 dark:text-sky-400/70">
                    {lang === 'ar' ? (
                      <ChevronLeft className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </span>
                </div>

                <div className="relative grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl bg-slate-50/90 dark:bg-[#060A13]/75 border border-slate-200/80 dark:border-sky-400/25 py-2.5 px-2">
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {publicAnalyses.filter((a) => a.authorId === accountProfile.uid).length +
                        privateAnalyses.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t(lang, 'analysesCountLabel')}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50/90 dark:bg-[#060A13]/75 border border-slate-200/80 dark:border-sky-400/25 py-2.5 px-2">
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {followersList.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t(lang, 'followersLabel')}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-50/90 dark:bg-[#060A13]/75 border border-slate-200/80 dark:border-sky-400/25 py-2.5 px-2">
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-tabular">
                      {followingList.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t(lang, 'followingLabel')}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <AccountProfileCard
                profile={accountProfile}
                onOpenAuthModal={() => setAuthModalOpen(true)}
                onSaveProfile={handleSaveAccountProfile}
                onSignOut={handleSignOutUnified}
                lang={lang}
              />
            )}

            {myBanRecord && (
              <div className="rounded-3xl m5-surface-crimson p-4 flex items-start gap-3 text-rose-500">
                <Ban className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-extrabold">
                    {t(lang, 'bannedAccountBannerTitle')}
                  </div>
                  <p className="text-xs text-rose-600 dark:text-rose-300 leading-relaxed">
                    {t(lang, 'bannedAccountBannerDesc')}
                  </p>
                  <div className="text-xs font-semibold text-rose-500">
                    {t(lang, 'bannedReasonPrefix')}: {myBanRecord.reason}
                  </div>
                </div>
              </div>
            )}

            {isPlatformAdmin && (
              <button
                type="button"
                onClick={() => setModerationPanelOpen(true)}
                className="w-full rounded-3xl m5-surface-crimson hover:border-rose-500/75 p-4 flex items-center justify-between gap-3 text-start transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-500 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {t(lang, 'adminPanelTitle')}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 truncate">
                      {pendingReportsCount} {t(lang, 'adminPendingBadge')} · {adminBannedUsers.length}{' '}
                      {t(lang, 'adminBannedCountLabel')}
                    </div>
                  </div>
                </div>
                {lang === 'ar' ? (
                  <ChevronLeft className="w-5 h-5 text-rose-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-rose-500 shrink-0" />
                )}
              </button>
            )}

            <PWAInstallButton lang={lang} variant="card" />

            {/* M-5 2x2 Quick Action Grid */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPublishAnalysisOpen(true)}
                className="rounded-3xl m5-surface-blue p-4 text-start space-y-3 hover:border-sky-400/60 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between text-slate-800 dark:text-slate-100">
                  <span className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-400/25 flex items-center justify-center">
                    <Sparkles className="w-4.5 h-4.5 text-[#2962FF] dark:text-sky-400" />
                  </span>
                  {lang === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t(lang, 'menuSubTitle')}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {t(lang, 'menuSubSub')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className="rounded-3xl m5-surface p-4 text-start space-y-3 hover:border-[#089981]/50 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between text-slate-800 dark:text-slate-100">
                  <span className="w-9 h-9 rounded-xl bg-[#089981]/12 border border-[#089981]/30 flex items-center justify-center">
                    <BellPlus className="w-4.5 h-4.5 text-[#089981]" />
                  </span>
                  {lang === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t(lang, 'menuAlertsTitle')}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                    {alerts.filter((a) => a.active).length} {t(lang, 'activeAlerts')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setBrokersModalOpen(true)}
                className="rounded-3xl m5-surface-gold p-4 text-start space-y-3 hover:border-amber-400/70 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center">
                    <ShieldCheck className="w-4.5 h-4.5 text-amber-500 dark:text-amber-400" />
                  </span>
                  {lang === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-amber-500/70" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-amber-500/70" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-amber-100">
                    {t(lang, 'verifiedBrokersTitle')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-amber-200/75 mt-0.5 leading-snug">
                    {t(lang, 'verifiedBrokersSub')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('insights')}
                className="rounded-3xl m5-surface-blue p-4 text-start space-y-3 hover:border-sky-400/60 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
                    <GraduationCap className="w-4.5 h-4.5 text-[#2962FF] dark:text-sky-400" />
                  </span>
                  {lang === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-sky-400/70" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-sky-400/70" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t(lang, 'tradingAcademyTitle')}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {t(lang, 'tradingAcademySub')}
                  </div>
                </div>
              </button>
            </div>

            {/* M-5 WhatsApp Channel Banner Link */}
            <a
              href="https://chat.whatsapp.com/J14U88lZMuXBbRzOQiZrX6"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full rounded-3xl p-4 m5-surface-emerald hover:border-[#25D366]/70 transition-all flex items-center justify-between gap-4 text-start cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#25D366]/15 border border-[#25D366]/40 flex items-center justify-center shrink-0">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-5 h-5 text-[#25D366]"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.78 14.08c-.24.68-1.42 1.3-1.95 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.36-5.16-4.56-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.24.6.83 2.04.9 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.3.32-.13.62.18.3.78 1.29 1.67 2.09 1.15 1.02 2.12 1.34 2.42 1.49.3.15.48.13.65-.07.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.28.1 1.75.83 2.05.98.3.15.5.22.58.35.07.13.07.75-.17 1.43z" />
                  </svg>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {t(lang, 'menuBoostBannerTitle')}
                  </div>
                  <div dir="ltr" className="text-[11px] font-mono-tabular text-[#128C7E] dark:text-[#25D366] font-semibold truncate">
                    {t(lang, 'menuBoostBannerSub')}
                  </div>
                </div>
              </div>
              <M5BrandMark size="md" />
            </a>

            {/* Theme, Language & Utility Settings Card */}
            <div className="rounded-3xl m5-surface divide-y divide-slate-200/70 dark:divide-[#1B2845] overflow-hidden">
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {isDark ? (
                    <Moon className="w-5 h-5 text-sky-400" />
                  ) : (
                    <Sun className="w-5 h-5 text-amber-500" />
                  )}
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'themeLabel')}
                  </span>
                </div>
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-[#1B2845] gap-1">
                  <button
                    type="button"
                    onClick={() => setIsDark(false)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      !isDark
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t(lang, 'themeLightSub')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDark(true)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-[#2962FF] text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t(lang, 'themeDarkSub')}
                  </button>
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-slate-600 dark:text-sky-400" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'languageLabel')}
                  </span>
                </div>
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-[#1B2845] gap-1">
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      lang === 'ar'
                        ? 'bg-[#2962FF] text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    العربية
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[#2962FF] text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Star className="w-5 h-5 text-amber-500" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'paperTrading')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('charts');
                    setPaperPanelOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer"
                >
                  {t(lang, 'startTrading')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSymbolInfoOpen(true)}
                className="w-full p-4 flex items-center justify-between text-start hover:bg-slate-50 dark:hover:bg-[#111A30] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Info className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'menuAbout')}
                  </span>
                </div>
                {lang === 'ar' ? (
                  <ChevronLeft className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>

            {accountProfile && (
              <button
                type="button"
                onClick={() => {
                  void handleSignOutUnified();
                }}
                className="w-full p-4 rounded-3xl m5-surface-crimson flex items-center gap-3 text-rose-500 font-bold text-sm hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-5 h-5" />
                <span>{t(lang, 'signOutLabel')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* M-5 MOBILE BOTTOM NAVIGATION BAR (hidden during chart fullscreen mode) */}
      {!(isChartFullscreen && activeTab === 'charts') && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden shrink-0 h-14 border-t border-slate-200 dark:border-[#1B2845] bg-white/95 dark:bg-[#060A13]/95 backdrop-blur-md grid grid-cols-5 items-center"
        >
          {[
            { id: 'watchlist' as WorkspaceTab, label: t(lang, 'navWatchlist'), icon: <Bookmark className="w-5 h-5" /> },
            { id: 'charts' as WorkspaceTab, label: t(lang, 'navCharts'), icon: <LineChart className="w-5 h-5" /> },
            { id: 'markets' as WorkspaceTab, label: t(lang, 'navMarkets'), icon: <Compass className="w-5 h-5" /> },
            { id: 'community' as WorkspaceTab, label: t(lang, 'navCommunity'), icon: <Users className="w-5 h-5" /> },
            { id: 'menu' as WorkspaceTab, label: t(lang, 'navMenu'), icon: <Menu className="w-5 h-5" /> },
          ].map((tab) => {
            const isActive =
              activeTab === tab.id || (tab.id === 'menu' && activeTab === 'profile');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative h-full flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#2962FF] dark:text-sky-400 font-bold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-gradient-to-r from-[#2962FF] to-sky-400" />
                )}
                {tab.icon}
                <span className="truncate max-w-full px-1">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Chart Hub Sheet ("محور التحليل") */}
      <ChartHubSheet
        isOpen={mobileMoreOpen}
        onClose={() => setMobileMoreOpen(false)}
        chartType={chartType}
        indicators={indicators}
        layoutMode={layoutMode}
        compareSymbol={activePane.compareSymbol}
        onSelectChartType={(ct) => updateActivePane((p) => ({ ...p, chartType: ct }))}
        onToggleIndicator={(key) =>
          updateActivePane((p) => ({
            ...p,
            indicators: { ...p.indicators, [key]: !p.indicators[key] },
          }))
        }
        onApplyTemplate={(preset) =>
          updateActivePane((p) => ({ ...p, indicators: { ...preset } }))
        }
        onSelectLayout={setLayoutMode}
        onOpenSettings={() => setChartSettingsOpen(true)}
        onSaveLayout={() => setToastMsg(t(lang, 'savedToast'))}
        onResetView={() => chartRefs.current[activePane.id]?.resetView()}
        onExportPng={() => chartRefs.current[activePane.id]?.exportPng()}
        onOpenPaperTrading={() => setPaperPanelOpen(true)}
        onOpenComparePicker={() => {
          setSearchMode('compare');
          setSearchOpen(true);
        }}
        onClearCompare={() => updateActivePane((p) => ({ ...p, compareSymbol: null }))}
        onStartReplay={startBarReplay}
        onOpenAlerts={() => {
          setAlertDefaultPrice(null);
          setAlertModalOpen(true);
        }}
        onOpenObjectTree={() => setObjectTreeOpen(true)}
        onOpenSymbolInfo={() => setSymbolInfoOpen(true)}
        onOpenIndicatorsModal={() => {
          setIndicatorsInitialCategory('root');
          setIndicatorsModalOpen(true);
        }}
        onOpenTechnicalsModal={() => {
          setIndicatorsInitialCategory('technicals');
          setIndicatorsModalOpen(true);
        }}
        onOpenPineEditor={() => {
          setEditingPineScript(null);
          setPineEditorOpen(true);
        }}
        onOpenPublishAnalysis={() => setPublishAnalysisOpen(true)}
        lang={lang}
      />

      <IndicatorsModal
        isOpen={indicatorsModalOpen}
        onClose={() => setIndicatorsModalOpen(false)}
        initialCategory={indicatorsInitialCategory}
        indicators={indicators}
        favoriteIndicators={favoriteIndicators}
        userScripts={userPineScripts}
        publishedCommunityScripts={publishedCommunityScripts}
        likedScriptIds={likedScriptIds}
        activeCommunityIds={activeCommunityIds}
        activeMeta={activeMeta}
        activeQuote={activeQuote}
        candles={activeCandles}
        user={firebaseUser}
        onSignIn={async () => {
          await signInWithGoogle();
        }}
        onSignOut={async () => {
          await signOutAccount();
        }}
        onToggleIndicator={(key) =>
          updateActivePane((p) => ({
            ...p,
            indicators: { ...p.indicators, [key]: !p.indicators[key] },
          }))
        }
        onApplyTemplate={(preset) =>
          updateActivePane((p) => ({ ...p, indicators: { ...preset } }))
        }
        onToggleFavoriteIndicator={(id) =>
          setFavoriteIndicators((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          )
        }
        onToggleScriptEnabled={(script) => {
          if (script.category === 'user' || !script.category) {
            setUserPineScripts((prev) =>
              prev.map((s) => (s.id === script.id ? { ...s, enabled: !s.enabled } : s))
            );
          } else {
            setActiveCommunityIds((prev) =>
              prev.includes(script.id)
                ? prev.filter((id) => id !== script.id)
                : [...prev, script.id]
            );
          }
        }}
        onToggleLikeScript={async (script) => {
          let activeUser = firebaseUser ?? auth.currentUser;
          if (!activeUser) {
            const cred = await signInWithGoogle();
            activeUser = cred.user;
          }
          if (!activeUser) return;
          if (myBanRecord) {
            setToastMsg(t(lang, 'bannedActionBlockedToast'));
            return;
          }
          const already = likedScriptIds.includes(script.id);
          setLikedScriptIds((prev) =>
            already ? prev.filter((id) => id !== script.id) : [...prev, script.id]
          );
          try {
            await toggleCommunityIndicatorLike(activeUser.uid, script.id, already);
          } catch {
            setLikedScriptIds((prev) =>
              already ? [...prev, script.id] : prev.filter((id) => id !== script.id)
            );
          }
        }}
        onOpenPineEditor={(script) => {
          setEditingPineScript(script ?? null);
          setPineEditorOpen(true);
        }}
        isAdmin={isPlatformAdmin}
        onReportScript={(script) =>
          handleOpenReportTarget({
            targetType: 'indicator',
            targetId: script.id,
            targetAuthorId: script.authorId || 'unknown',
            targetAuthorName: script.author || 'Trader',
            targetTitle: script.name,
            targetExcerpt: script.description || script.name,
          })
        }
        onAdminDeleteScript={async (script) => {
          await adminDeleteDirectContent({
            targetType: 'indicator',
            targetId: script.id,
          });
          setToastMsg(t(lang, 'adminContentDeletedToast'));
        }}
        lang={lang}
      />

      <PineEditorModal
        isOpen={pineEditorOpen}
        onClose={() => {
          setPineEditorOpen(false);
          setEditingPineScript(null);
        }}
        scripts={userPineScripts}
        initialScript={editingPineScript}
        candles={activeCandles}
        symbol={activeSymbol}
        timeframe={timeframe}
        user={firebaseUser}
        onSignIn={async () => {
          await signInWithGoogle();
        }}
        onSaveScript={(saved) => {
          const isCommunityClone =
            COMMUNITY_SCRIPTS.some((c) => c.id === saved.id) ||
            publishedCommunityScripts.some(
              (c) => c.id === saved.id && c.authorId !== firebaseUser?.uid
            );
          const finalId = isCommunityClone ? `pine_${Date.now()}` : saved.id;
          const cleanScript: PineScriptItem = {
            ...saved,
            id: finalId,
            category: 'user',
          };
          setUserPineScripts((prev) => {
            const exists = prev.some((s) => s.id === finalId);
            return exists
              ? prev.map((s) => (s.id === finalId ? cleanScript : s))
              : [cleanScript, ...prev];
          });
          const activeUser = firebaseUser ?? auth.currentUser;
          if (activeUser) {
            const preferredAuthor =
              cleanScript.author ||
              (accountProfile?.username ? `@${accountProfile.username}` : '') ||
              accountProfile?.displayName ||
              activeUser.displayName ||
              'Trader';
            void saveAndPublishScript({
              user: activeUser,
              script: cleanScript,
              visibility: cleanScript.visibility ?? 'private',
              description: cleanScript.description ?? '',
              scriptCategory: cleanScript.scriptCategory ?? 'trend',
              authorName: preferredAuthor,
            }).catch(() => {});
          }
          setToastMsg(t(lang, 'scriptSavedToast'));
        }}
        onPublishScript={async ({
          script,
          visibility,
          description,
          scriptCategory,
          authorName,
        }: {
          script: PineScriptItem;
          visibility: IndicatorVisibility;
          description: string;
          scriptCategory: IndicatorScriptCategory;
          authorName: string;
          applyToChart: boolean;
        }) => {
          const activeUser = firebaseUser ?? auth.currentUser;
          if (!activeUser) return;
          if (myBanRecord && visibility !== 'private') {
            setToastMsg(t(lang, 'bannedActionBlockedToast'));
            return;
          }
          const savedResult = await saveAndPublishScript({
            user: activeUser,
            script,
            visibility,
            description,
            scriptCategory,
            authorName,
          });
          setUserPineScripts((prev) => {
            const exists = prev.some((s) => s.id === savedResult.id);
            return exists
              ? prev.map((s) => (s.id === savedResult.id ? savedResult : s))
              : [savedResult, ...prev];
          });
          setToastMsg(
            visibility === 'private'
              ? t(lang, 'privateSavedToast')
              : t(lang, 'publishedSuccessToast')
          );
        }}
        onDeleteScript={(script) => {
          setUserPineScripts((prev) => prev.filter((s) => s.id !== script.id));
          if (firebaseUser) {
            void deleteScriptAndUnpublish(firebaseUser.uid, script).catch(() => {});
          }
        }}
        lang={lang}
      />

      <SymbolInfoModal
        isOpen={symbolInfoOpen}
        onClose={() => setSymbolInfoOpen(false)}
        meta={activeMeta}
        quote={activeQuote}
        candles={activeCandles}
        lang={lang}
      />

      <KeyboardShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        lang={lang}
      />

      <ChartSettingsModal
        isOpen={chartSettingsOpen}
        onClose={() => setChartSettingsOpen(false)}
        settings={chartSettings}
        onSave={setChartSettings}
        onResetToast={() => setToastMsg(t(lang, 'settingsResetToast'))}
        lang={lang}
      />

      <DrawingSettingsModal
        drawing={
          drawingModalState
            ? activeDrawings.find((d) => d.id === drawingModalState.id) ?? null
            : null
        }
        initialTab={drawingModalState?.tab ?? 'style'}
        candles={activeCandles}
        precision={activeMeta.precision}
        onClose={() => setDrawingModalState(null)}
        onUpdate={(updated) => handleUpdateDrawing(activeSymbol, updated)}
        lang={lang}
      />

      <IndicatorSettingsModal
        target={indicatorSettingsTarget}
        params={indicatorParams}
        isHidden={
          indicatorSettingsTarget
            ? hiddenIndicatorIds.includes(
                indicatorSettingsTarget.kind === 'builtin'
                  ? `ind:${indicatorSettingsTarget.key}`
                  : `script:${indicatorSettingsTarget.script.id}`
              )
            : false
        }
        evaluatedPine={
          indicatorSettingsTarget?.kind === 'pine'
            ? (evaluatedByPane[activePane.id] ?? EMPTY_EVALUATED_SCRIPTS).find(
                (e) => e.id === indicatorSettingsTarget.script.id
              ) ?? hiddenScriptEval
            : undefined
        }
        canEditSource={
          indicatorSettingsTarget?.kind === 'pine' &&
          !(
            indicatorSettingsTarget.script.visibility === 'public_protected' &&
            !indicatorSettingsTarget.script.code
          )
        }
        onClose={() => setIndicatorSettingsTarget(null)}
        onUpdateBuiltinParams={(key, value) =>
          setIndicatorParams((prev) => ({
            ...prev,
            [key]: value,
          }))
        }
        onUpdatePineInputs={(script, inputValues) => {
          setScriptInputOverrides((prev) => ({
            ...prev,
            [script.id]: inputValues,
          }));
          if (script.category === 'user' || !script.category) {
            setUserPineScripts((prev) =>
              prev.map((s) => (s.id === script.id ? { ...s, inputValues } : s))
            );
          }
        }}
        onToggleVisibility={(id) =>
          setHiddenIndicatorIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          )
        }
        onOpenSourceEditor={(script) => {
          setEditingPineScript(script);
          setPineEditorOpen(true);
        }}
        lang={lang}
      />

      <ObjectTreeModal
        isOpen={objectTreeOpen}
        onClose={() => setObjectTreeOpen(false)}
        drawings={activeDrawings}
        indicators={indicators}
        compareSymbol={activePane.compareSymbol}
        onToggleIndicator={(key) =>
          updateActivePane((p) => ({
            ...p,
            indicators: { ...p.indicators, [key]: !p.indicators[key] },
          }))
        }
        onClearCompare={() => updateActivePane((p) => ({ ...p, compareSymbol: null }))}
        onUpdateDrawing={(drw) => handleUpdateDrawing(activeSymbol, drw)}
        onEditDrawingSettings={(id) => setDrawingModalState({ id, tab: 'style' })}
        onDeleteDrawing={(id) => {
          setDrawingsBySymbol((prev) => ({
            ...prev,
            [activeSymbol]: (prev[activeSymbol] ?? []).filter((d) => d.id !== id),
          }));
          if (selectedDrawingId === id) setSelectedDrawingId(null);
        }}
        lang={lang}
      />

      <DrawingsSheet
        isOpen={drawingsSheetOpen}
        onClose={() => setDrawingsSheetOpen(false)}
        activeTool={activeTool}
        onSelectTool={(tool) => setActiveTool(tool)}
        activeStamp={activeStamp}
        onSelectStamp={setActiveStamp}
        favoriteTools={favoriteTools}
        onToggleFavoriteTool={handleToggleFavoriteTool}
        showFavoritesBar={showFavoritesBar}
        onToggleFavoritesBar={() => setShowFavoritesBar((v) => !v)}
        magnetMode={magnetMode}
        onToggleMagnet={() =>
          setMagnetMode((v) => (v === 'off' ? 'weak' : v === 'weak' ? 'strong' : 'off'))
        }
        stayInDrawing={stayInDrawing}
        onToggleStayInDrawing={() => setStayInDrawing((v) => !v)}
        lockDrawings={lockDrawings}
        onToggleLock={() => setLockDrawings((v) => !v)}
        hideDrawings={hideDrawings}
        onToggleHide={() => setHideDrawings((v) => !v)}
        onZoomIn={() => chartRefs.current[activePane.id]?.zoomIn()}
        onZoomOut={() => chartRefs.current[activePane.id]?.zoomOut()}
        onUndo={handleUndoDrawing}
        onDeleteAll={handleClearDrawings}
        lang={lang}
      />

      <TimeframePickerModal
        isOpen={timeframeModalOpen}
        onClose={() => {
          setTimeframeModalOpen(false);
          setTimeframeInitialGoTo(false);
        }}
        activeTimeframe={timeframe}
        favoriteTimeframes={favoriteTimeframes}
        customTimeframes={customTimeframes}
        onSelectTimeframe={(tf) => updateActivePane((p) => ({ ...p, timeframe: tf }))}
        onToggleFavoriteTimeframe={handleToggleFavoriteTimeframe}
        onAddCustomTimeframe={handleAddCustomTimeframe}
        onRemoveCustomTimeframe={handleRemoveCustomTimeframe}
        onSelectDateRange={handleSelectDateRange}
        onGoToTimestamp={handleGoToTimestamp}
        initialGoToOpen={timeframeInitialGoTo}
        lang={lang}
      />

      {/* TradingView Quick Interval Switcher (press 0-9 anywhere on chart) */}
      {quickIntervalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-[1px] p-4"
          onClick={() => setQuickIntervalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseQuickIntervalInput(quickIntervalText);
              if (parsed) {
                updateActivePane((p) => ({ ...p, timeframe: parsed }));
                setQuickIntervalOpen(false);
              }
            }}
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {t(lang, 'quickIntervalTitle')}
              </span>
              <button
                type="button"
                onClick={() => setQuickIntervalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              dir="ltr"
              value={quickIntervalText}
              onChange={(e) => setQuickIntervalText(e.target.value)}
              onFocus={(e) => {
                const len = e.target.value.length;
                e.target.setSelectionRange(len, len);
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-[#2962FF] font-mono tabular-nums text-lg font-bold text-center text-slate-900 dark:text-slate-100 focus:outline-none"
            />
            <div className="text-[11px] text-center text-slate-400">
              {t(lang, 'quickIntervalHint')}
            </div>
          </form>
        </div>
      )}

      <PaperTradingPanel
        isOpen={paperPanelOpen}
        onClose={() => setPaperPanelOpen(false)}
        activeMeta={activeMeta}
        quotes={quotes}
        balance={paperBalance}
        positions={paperPositions}
        history={paperHistory}
        onPlaceOrder={handlePlacePaperOrder}
        onClosePosition={handleClosePaperPosition}
        onResetAccount={() => {
          setPaperBalance(100000);
          setPaperPositions([]);
          setPaperHistory([]);
        }}
        lang={lang}
      />

      <SymbolSearchModal
        isOpen={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearchMode('symbol');
          setSymbolInitialQuery('');
        }}
        symbols={SYMBOLS_CATALOG}
        quotes={quotes}
        activeSymbol={searchMode === 'compare' ? activePane.compareSymbol ?? '' : activeSymbol}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        initialQuery={symbolInitialQuery}
        onSelectSymbol={(sym) => {
          if (searchMode === 'compare') {
            updateActivePane((p) => ({
              ...p,
              compareSymbol: sym === p.symbol ? null : sym,
            }));
          } else {
            openSymbolInChart(sym);
          }
        }}
        lang={lang}
      />

      {/* Share Chart Bottom Sheet / Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <Share className="w-4 h-4 text-[#2962FF] shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {t(lang, 'shareSheetTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              {/* Active Symbol Summary Card */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span dir="ltr" className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                      {activeMeta.displaySymbol}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {activeMeta.provider ?? activeMeta.exchange}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span dir="ltr" className="font-mono-tabular text-xs font-semibold text-[#2962FF]">
                      {timeframe}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {lang === 'ar' ? activeMeta.nameAr : activeMeta.nameEn}
                  </p>
                </div>
                {activeQuote && (
                  <div dir="ltr" className="text-end shrink-0">
                    <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                      {formatPrice(activeQuote.price, activeMeta.precision)}
                    </div>
                    <div
                      className={`font-mono-tabular text-xs font-semibold ${
                        isQuoteUp ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {isQuoteUp ? '+' : ''}
                      {activeQuote.changePercent.toFixed(2)}%
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  chartRefs.current[activePane.id]?.exportPng();
                  setShareModalOpen(false);
                }}
                className="w-full px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#18202F] hover:bg-slate-200/80 dark:hover:bg-[#1E2638] flex items-center justify-between gap-3 text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-[#2962FF]" />
                  <span>{t(lang, 'shareSnapshotPng')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleCopyShareSummary();
                }}
                className="w-full px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#18202F] hover:bg-slate-200/80 dark:hover:bg-[#1E2638] flex items-center justify-between gap-3 text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {shareCopied ? (
                    <Check className="w-4 h-4 text-[#089981]" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#2962FF]" />
                  )}
                  <span>{t(lang, 'shareCopySummary')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleNativeShare();
                }}
                className="w-full px-4 py-3 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] flex items-center justify-center gap-2 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <Share className="w-4 h-4" />
                <span>{t(lang, 'shareChart')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShareModalOpen(false);
                  setPublishAnalysisOpen(true);
                }}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] hover:bg-slate-50 dark:hover:bg-[#18202F] flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#2962FF]" />
                <span>{t(lang, 'publishAnalysisBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <AlertModal
        isOpen={alertModalOpen}
        onClose={() => {
          setAlertModalOpen(false);
          setAlertDefaultPrice(null);
        }}
        symbols={SYMBOLS_CATALOG}
        defaultSymbol={activeSymbol}
        defaultPrice={alertDefaultPrice}
        currentPrices={currentPrices}
        onSave={handleSaveAlert}
        lang={lang}
      />

      <AccountAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignInGoogle={async () => {
          await signInWithGoogle();
        }}
        lang={lang}
      />

      <PublishAnalysisModal
        isOpen={publishAnalysisOpen}
        onClose={() => setPublishAnalysisOpen(false)}
        defaultSymbol={activeSymbol}
        defaultTimeframe={timeframe}
        activeCandles={activeCandles}
        isAuthenticated={Boolean(firebaseUser)}
        onRequireSignIn={() => setAuthModalOpen(true)}
        onPublish={handlePublishAnalysis}
        lang={lang}
      />

      <AnalysisCommentsModal
        analysis={commentingAnalysis}
        currentUid={firebaseUser?.uid}
        isAdmin={isPlatformAdmin}
        onClose={() => setCommentingAnalysis(null)}
        isAuthenticated={Boolean(firebaseUser)}
        onRequireSignIn={() => setAuthModalOpen(true)}
        onSubmitComment={async (analysisId, text) => {
          const activeUser = firebaseUser ?? auth.currentUser;
          if (!activeUser) return;
          if (myBanRecord) {
            setToastMsg(t(lang, 'bannedActionBlockedToast'));
            return;
          }
          await addAnalysisComment({
            user: activeUser,
            profile: accountProfile,
            analysisId,
            text,
          });
        }}
        onReportComment={(comment) =>
          handleOpenReportTarget({
            targetType: 'comment',
            targetId: comment.id,
            parentAnalysisId: comment.analysisId,
            targetAuthorId: comment.authorId,
            targetAuthorName: comment.authorName,
            targetAuthorUsername: comment.authorUsername,
            targetTitle: commentingAnalysis?.title || '',
            targetExcerpt: comment.text,
          })
        }
        onDeleteComment={async (comment) => {
          await adminDeleteDirectContent({
            targetType: 'comment',
            targetId: comment.id,
            parentAnalysisId: comment.analysisId,
          });
          setToastMsg(t(lang, 'adminContentDeletedToast'));
        }}
        lang={lang}
      />

      <ReportContentModal
        target={reportDraft}
        onClose={() => setReportDraft(null)}
        isAuthenticated={Boolean(firebaseUser)}
        onRequireSignIn={() => setAuthModalOpen(true)}
        onSubmit={async (reason, details) => {
          const activeUser = firebaseUser ?? auth.currentUser;
          if (!activeUser || !reportDraft) return;
          await submitContentReport({
            user: activeUser,
            profile: accountProfile,
            target: reportDraft,
            reason,
            details,
          });
          setToastMsg(t(lang, 'reportSubmittedToast'));
        }}
        lang={lang}
      />

      {isPlatformAdmin && (
        <ModerationPanelModal
          isOpen={moderationPanelOpen}
          onClose={() => setModerationPanelOpen(false)}
          reports={adminReports}
          bannedUsers={adminBannedUsers}
          onDeleteContent={async (report) => {
            await adminDeleteReportedContent(report);
            setToastMsg(t(lang, 'adminContentDeletedToast'));
          }}
          onBanFromReport={async (report, adminNote) => {
            const activeUser = firebaseUser ?? auth.currentUser;
            if (!activeUser) return;
            await banUserAccount({
              adminUser: activeUser,
              targetUid: report.targetAuthorId,
              displayName: report.targetAuthorName,
              username: report.targetAuthorUsername,
              reason:
                adminNote.trim() ||
                report.details ||
                report.targetTitle ||
                t(lang, 'reportReasonInappropriate'),
            });
            await updateReportStatus({
              reportId: report.id,
              status: 'resolved',
              adminNote: adminNote.trim() || t(lang, 'adminUserBannedToast'),
            });
            setToastMsg(t(lang, 'adminUserBannedToast'));
          }}
          onUpdateReportStatus={async (reportId, status, adminNote) => {
            await updateReportStatus({ reportId, status, adminNote });
          }}
          onDeleteReport={async (reportId) => {
            await deleteReportRecord(reportId);
          }}
          onManualBan={async (identifier, reason) => {
            const activeUser = firebaseUser ?? auth.currentUser;
            if (!activeUser) return;
            await banUserByIdentifier({
              adminUser: activeUser,
              identifier,
              reason,
            });
            setToastMsg(t(lang, 'adminUserBannedToast'));
          }}
          onUnbanUser={async (uid) => {
            await unbanUserAccount(uid);
            setToastMsg(t(lang, 'adminUserUnbannedToast'));
          }}
          lang={lang}
        />
      )}

      <VerifiedBrokersModal
        isOpen={brokersModalOpen}
        onClose={() => setBrokersModalOpen(false)}
        symbols={SYMBOLS_CATALOG}
        quotes={quotes}
        onOpenChart={openSymbolInChart}
        onOpenPaperTrading={() => {
          setActiveTab('charts');
          setPaperPanelOpen(true);
        }}
        lang={lang}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}
