import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ChevronsRight, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  Candle,
  ChartPoint,
  ChartSettings,
  ChartType,
  DrawingObject,
  DrawingTool,
  EvaluatedPineScript,
  IndicatorConfig,
  IndicatorParams,
  Language,
  LineDashStyle,
  MagnetMode,
  PaperPosition,
  PriceAlert,
  SymbolMeta,
  Timeframe,
} from '../../types/market';
import { DEFAULT_INDICATOR_PARAMS } from '../../types/market';
import { getTimeframeSeconds } from '../../services/marketData';
import { t } from '../../i18n/translations';
import {
  calculateATR,
  calculateBollinger,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateStochRSI,
  calculateSupertrend,
  calculateVWAP,
  formatPrice,
  toHeikinAshi,
} from '../../utils/indicators';
import type { ActiveStampConfig } from './DrawingsSheet';
import {
  buildDefaultAdvancedDrawingProps,
  buildDefaultChannelProps,
  buildDefaultRectProps,
  createDefaultVisibility,
  getDefaultChannelLevels,
  getDefaultLevelsForTool,
  getRequiredPointsForTool,
  isAdvancedFibGannDrawing,
  isAdvancedFibGannType,
  isDrawingVisibleOnTimeframe,
  isSingleClickTool,
  isThreePointTool,
  isTrendlineFamilyType,
} from '../../utils/drawingDefaults';
import {
  applyEditExtendedDrawing,
  buildDrawingFromPending,
  drawExtendedObject,
  drawPitchforkVariant,
  drawTrendlineExtended,
  hitTestExtendedDrawing,
  type RenderEnv,
} from '../../utils/drawingRenderer';
import { M5_DRAGON_WATERMARK_SRC } from '../common/M5BrandMark';

let cachedDragonImg: HTMLImageElement | null = null;
let dragonLoadState: 'idle' | 'loading' | 'loaded' | 'error' = 'idle';

function getDragonBackdropImage(onLoad?: () => void): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (dragonLoadState === 'loaded' && cachedDragonImg && cachedDragonImg.complete && cachedDragonImg.naturalWidth > 0) {
    return cachedDragonImg;
  }
  if (dragonLoadState === 'error') return null;
  if (!cachedDragonImg && dragonLoadState === 'idle') {
    dragonLoadState = 'loading';
    const img = new Image();
    img.onload = () => {
      dragonLoadState = 'loaded';
      onLoad?.();
    };
    img.onerror = () => {
      dragonLoadState = 'error';
    };
    img.src = M5_DRAGON_WATERMARK_SRC;
    cachedDragonImg = img;
  }
  return null;
}

export interface ChartCanvasHandle {
  exportPng: () => void;
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  panBy: (deltaBars: number) => void;
  jumpToStart: () => void;
  jumpToLatest: () => void;
  setVisibleRange: (bars: number, rightOffsetBars?: number) => void;
  jumpToTimestamp: (unixSec: number) => void;
  finishPendingDrawing: () => void;
}

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  // Symbol
  upColor: '#089981',
  downColor: '#F23645',
  colorBasedOnPrevClose: false,
  showCandleBody: true,
  showCandleBorders: true,
  upBorderColor: '#089981',
  downBorderColor: '#F23645',
  showCandleWicks: true,
  upWickColor: '#089981',
  downWickColor: '#F23645',
  pricePrecisionMode: 'default',
  timezoneOffset: 'local',

  // Status Line
  showStatusTitle: true,
  statusTitleMode: 'name',
  showOpenMarketStatus: true,
  showStatusLine: true,
  showBarChange: true,
  showVolumeInStatus: true,
  showLastDayChange: true,
  showIndicatorTitles: true,
  showIndicatorInputs: true,
  showIndicatorValues: true,
  showStatusBg: false,
  statusBgOpacity: 80,

  // Scales & Lines
  currencyUnitDisplay: 'always',
  scaleModesVisibility: 'always',
  lockPriceToBarRatio: false,
  scalePlacement: 'right',
  noOverlappingLabels: true,
  showPlusButton: true,
  showCountdown: true,
  symbolLabelMode: 'value_line',
  indicatorScaleLabels: 'value',
  showHighLowTags: true,
  highTagColor: '',
  lowTagColor: '',
  showBidAsk: true,
  askColor: '#F23645',
  bidColor: '#2962FF',
  showDayOfWeekOnLabels: false,
  dateFormat: 'dd MMM yy',
  timeFormat: '24h',
  preserveLeftEdge: false,

  // Canvas
  canvasBgType: 'solid',
  canvasBgColor1: '',
  canvasBgColor2: '',
  showGrid: true,
  showVertGrid: true,
  vertGridColor: '',
  showHorzGrid: true,
  horzGridColor: '',
  crosshairColor: '',
  showWatermark: true,
  showDragonBackdrop: true,
  watermarkColor: '',
  scaleFontSize: 11,
  scaleTextColor: '',
  scaleLineColor: '',
  navButtonsMode: 'always',
  paneButtonsMode: 'always',
  marginTopPct: 14,
  marginBottomPct: 14,
  marginRightBars: 8,

  // Trading
  showQuickTrade: false,
  showRejectionOnly: false,
  showPositions: true,
  showReversePositionBtn: true,
  tradingControlsMode: 'always',
  showPnL: true,
  pnlDisplayMode: 'money',
  showExecutionMarkers: true,
  showBrackets: true,

  // Alerts
  showAlerts: true,
  alertLineColor: '#F59E0B',
  activeAlertsOnly: true,
  autoHideToast: true,

  // Events
  showIdeasOnChart: false,
  showSessionBreaks: false,
  sessionBreakColor: '#60A5FA',
  showEconomicEvents: false,
  showUpcomingEventsOnly: true,
  showEventBreaks: false,
  eventBreakColor: '#94A3B8',
  showLatestNewsOnChart: false,
};

interface ChartCanvasProps {
  candles: Candle[];
  compareCandles?: Candle[];
  compareSymbol?: string | null;
  meta: SymbolMeta;
  liveBid?: number;
  liveAsk?: number;
  prevClose?: number;
  replayActive?: boolean;
  replaySelectingBar?: boolean;
  replayCutIndex?: number | null;
  onSelectReplayBar?: (index: number) => void;
  timeframe: Timeframe;
  chartType: ChartType;
  indicators: IndicatorConfig;
  indicatorParams?: IndicatorParams;
  evaluatedPineScripts?: EvaluatedPineScript[];
  chartSettings?: ChartSettings;
  activeTool: DrawingTool;
  activeStamp?: ActiveStampConfig;
  drawings: DrawingObject[];
  alerts: PriceAlert[];
  positions?: PaperPosition[];
  selectedDrawingId?: string | null;
  isDark: boolean;
  lang: Language;
  magnetMode: MagnetMode;
  stayInDrawing: boolean;
  hideDrawings: boolean;
  autoScale: boolean;
  logScale: boolean;
  percentScale?: boolean;
  onToggleAutoScale: () => void;
  onToggleLogScale: () => void;
  onTogglePercentScale?: () => void;
  onQuickTrade?: (side: 'long' | 'short') => void;
  onQuickAlertAtPrice?: (price: number) => void;
  onAddDrawing: (drawing: DrawingObject) => void;
  onSelectDrawing?: (id: string | null) => void;
  onUpdateDrawing?: (drawing: DrawingObject) => void;
  onOpenDrawingSettings?: (id: string) => void;
  onHoverCandle: (candle: Candle | null, index: number | null) => void;
  onPendingStepChange?: (pendingCount: number) => void;
  onToolUsed?: () => void;
  onInteractingChange?: (interacting: boolean) => void;
}

const PRICE_AXIS_WIDTH = 82;
const TIME_AXIS_HEIGHT = 28;
const SUBPANE_HEIGHT = 86;
const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_EXT_LEVELS = [0, 0.618, 1, 1.618, 2.618];

function formatCountdown(secondsLeft: number): string {
  const s = Math.max(0, Math.floor(secondsLeft));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

function getDashPattern(style: LineDashStyle | undefined, isPreview: boolean): number[] {
  if (isPreview) return [5, 4];
  if (style === 'dashed') return [7, 5];
  if (style === 'dotted') return [2, 3];
  return [];
}

function rgbaWithOpacity(hex: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  const clean = (hex || '#2962FF').replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return `rgba(41, 98, 255, ${a})`;
}

function getTzShiftedDate(unixSec: number, tzOffset: ChartSettings['timezoneOffset']): Date {
  if (!tzOffset || tzOffset === 'local') return new Date(unixSec * 1000);
  const offsetMap: Record<string, number> = {
    UTC: 0,
    'UTC+1': 60,
    'UTC+3': 180,
    'UTC+4': 240,
    'UTC-5': -300,
    'UTC+9': 540,
  };
  const mins = offsetMap[tzOffset] ?? 0;
  const localSkew = new Date(unixSec * 1000).getTimezoneOffset();
  return new Date((unixSec + (mins + localSkew) * 60) * 1000);
}

const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

function formatAxisTimeLabel(
  unixSec: number,
  timeframe: Timeframe,
  settings: ChartSettings,
  lang: Language
): string {
  const d = getTzShiftedDate(unixSec, settings.timezoneOffset);
  const stepSec = getTimeframeSeconds(timeframe);
  const dayPrefix = settings.showDayOfWeekOnLabels
    ? `${lang === 'ar' ? DAY_NAMES_AR[d.getDay()] : DAY_NAMES_EN[d.getDay()]} `
    : '';

  if (stepSec >= 86400) {
    const ddNum = d.getDate();
    const dd = ddNum < 10 ? `0${ddNum}` : `${ddNum}`;
    const mmNum = d.getMonth() + 1;
    const mm = mmNum < 10 ? `0${mmNum}` : `${mmNum}`;
    const yyyy = d.getFullYear();
    const yy = String(yyyy).slice(-2);
    if (settings.dateFormat === 'yyyy-MM-dd') return `${dayPrefix}${yyyy}-${mm}-${dd}`;
    if (settings.dateFormat === 'MM/dd/yyyy') return `${dayPrefix}${mm}/${dd}/${yyyy}`;
    const mon = MONTH_NAMES_SHORT[d.getMonth()] || 'Jan';
    return `${dayPrefix}${dd} ${mon} ${yy}`;
  }

  const h24 = d.getHours();
  const minNum = d.getMinutes();
  const mmStr = minNum < 10 ? `0${minNum}` : `${minNum}`;
  const secNum = d.getSeconds();
  const ssStr = stepSec < 60 ? `:${secNum < 10 ? `0${secNum}` : `${secNum}`}` : '';

  if (settings.timeFormat === '12h') {
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    const hhStr = h12 < 10 ? `0${h12}` : `${h12}`;
    return `${dayPrefix}${hhStr}:${mmStr}${ssStr} ${ampm}`;
  }
  const hhStr = h24 < 10 ? `0${h24}` : `${h24}`;
  return `${dayPrefix}${hhStr}:${mmStr}${ssStr}`;
}

function drawInlineTextOnLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  opts: DrawingObject
) {
  if (!text) return;
  const size = opts.textSize ?? 12;
  const weight = opts.textBold ? '700' : '500';
  const italic = opts.textItalic ? 'italic ' : '';
  ctx.save();
  ctx.font = `${italic}${weight} ${size}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
  ctx.fillStyle = opts.textColor || color;

  const hAlign = opts.textAlignH ?? 'center';
  const vAlign = opts.textAlignV ?? 'top';
  const tx = hAlign === 'left' ? x1 + 12 : hAlign === 'right' ? x2 - 12 : (x1 + x2) / 2;
  const tyBase = hAlign === 'left' ? y1 : hAlign === 'right' ? y2 : (y1 + y2) / 2;
  const vOffset = vAlign === 'top' ? -10 : vAlign === 'bottom' ? 14 : 0;

  ctx.textAlign = hAlign === 'left' ? 'left' : hAlign === 'right' ? 'right' : 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, tx, tyBase + vOffset);
  ctx.restore();
}

function drawBoxText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  color: string,
  opts: DrawingObject
) {
  if (!text) return;
  const size = opts.textSize ?? 12;
  const weight = opts.textBold ? '700' : '500';
  const italic = opts.textItalic ? 'italic ' : '';
  const hAlign = opts.textAlignH ?? 'center';
  const vAlign = opts.textAlignV ?? 'middle';
  const lines = text.split('\n');
  const lineHeight = size * 1.35;
  const totalH = lines.length * lineHeight;

  ctx.save();
  ctx.font = `${italic}${weight} ${size}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
  ctx.fillStyle = opts.textColor || color;

  const tx =
    hAlign === 'left'
      ? rx + 10
      : hAlign === 'right'
        ? rx + rw - 10
        : rx + rw / 2;
  ctx.textAlign = hAlign === 'left' ? 'left' : hAlign === 'right' ? 'right' : 'center';
  ctx.textBaseline = 'middle';

  let startY = ry + rh / 2 - totalH / 2 + lineHeight / 2;
  if (vAlign === 'top') {
    startY = ry - totalH - 6 + lineHeight / 2;
  } else if (vAlign === 'bottom') {
    startY = ry + rh + 6 + lineHeight / 2;
  }

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], tx, startY + i * lineHeight);
  }
  ctx.restore();
}

export const ChartCanvas = React.memo(
  React.forwardRef<ChartCanvasHandle, ChartCanvasProps>(function ChartCanvas(
    {
      candles,
      compareCandles,
      compareSymbol,
      meta,
      liveBid,
      liveAsk,
      prevClose,
      replayActive = false,
      replaySelectingBar = false,
      replayCutIndex = null,
      onSelectReplayBar,
      timeframe,
      chartType,
      indicators,
      indicatorParams = DEFAULT_INDICATOR_PARAMS,
      evaluatedPineScripts = [],
      chartSettings = DEFAULT_CHART_SETTINGS,
      activeTool,
      activeStamp,
      drawings,
      alerts,
      positions = [],
      selectedDrawingId = null,
      isDark,
      lang,
      magnetMode,
      stayInDrawing,
      hideDrawings,
      autoScale,
      logScale,
      percentScale = false,
      onToggleAutoScale,
      onToggleLogScale,
      onTogglePercentScale,
      onQuickTrade,
      onQuickAlertAtPrice,
      onAddDrawing,
      onSelectDrawing,
      onUpdateDrawing,
      onOpenDrawingSettings,
      onHoverCandle,
      onPendingStepChange,
      onToolUsed,
      onInteractingChange,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawingsCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const [size, setSize] = useState({ width: 900, height: 520 });
    const sizeRef = useRef(size);
    sizeRef.current = size;
    const [visibleCount, setVisibleCount] = useState(86);
    const [rightOffset, setRightOffset] = useState(8);
    const [pricePaddingScale, setPricePaddingScale] = useState(1);
    const [verticalShiftRatio, setVerticalShiftRatio] = useState(0);
    const [imageTick, setImageTick] = useState(0);
    const [dragonImgReady, setDragonImgReady] = useState(0);
    const visibleCountRef = useRef(visibleCount);
    visibleCountRef.current = visibleCount;
    const rightOffsetRef = useRef(rightOffset);
    rightOffsetRef.current = rightOffset;
    const pricePaddingScaleRef = useRef(pricePaddingScale);
    pricePaddingScaleRef.current = pricePaddingScale;
    const verticalShiftRatioRef = useRef(verticalShiftRatio);
    verticalShiftRatioRef.current = verticalShiftRatio;
    const autoScaleRef = useRef(autoScale);
    autoScaleRef.current = autoScale;
    const viewportRafRef = useRef<number | null>(null);
    const pendingViewportRef = useRef<{
      visibleCount?: number;
      rightOffset?: number;
      pricePaddingScale?: number;
      verticalShiftRatio?: number;
    } | null>(null);
    const scheduleViewportUpdate = useCallback(
      (patch: {
        visibleCount?: number;
        rightOffset?: number;
        pricePaddingScale?: number;
        verticalShiftRatio?: number;
      }) => {
        pendingViewportRef.current = { ...(pendingViewportRef.current ?? {}), ...patch };
        if (patch.visibleCount !== undefined) visibleCountRef.current = patch.visibleCount;
        if (patch.rightOffset !== undefined) rightOffsetRef.current = patch.rightOffset;
        if (patch.pricePaddingScale !== undefined) pricePaddingScaleRef.current = patch.pricePaddingScale;
        if (patch.verticalShiftRatio !== undefined) verticalShiftRatioRef.current = patch.verticalShiftRatio;
        if (viewportRafRef.current !== null) return;
        viewportRafRef.current = requestAnimationFrame(() => {
          viewportRafRef.current = null;
          const pending = pendingViewportRef.current;
          pendingViewportRef.current = null;
          if (!pending) return;
          if (pending.visibleCount !== undefined) setVisibleCount(pending.visibleCount);
          if (pending.rightOffset !== undefined) setRightOffset(pending.rightOffset);
          if (pending.pricePaddingScale !== undefined) setPricePaddingScale(pending.pricePaddingScale);
          if (pending.verticalShiftRatio !== undefined) setVerticalShiftRatio(pending.verticalShiftRatio);
        });
      },
      []
    );
    const draggingIdRef = useRef<string | null>(null);
    const pendingSelectIdRef = useRef<string | null>(null);

    // Zero-React-Re-render refs for 60fps overlay & live drawing edits
    const cursorRef = useRef<{ x: number; y: number } | null>(null);
    const pendingPointsRef = useRef<ChartPoint[]>([]);
    const brushPointsRef = useRef<ChartPoint[] | null>(null);
    const activeDragDrawingRef = useRef<DrawingObject | null>(null);
    const previewCacheRef = useRef<{
      tool: DrawingTool;
      stampKey: string;
      stepCount: number;
      obj: DrawingObject;
    } | null>(null);
    const pendingDoubleTapDrawRef = useRef<string | null>(null);
    const rafOverlayRef = useRef<number | null>(null);
    const lastHoverIdxRef = useRef<number | null>(null);
    const canvasRectRef = useRef<{ left: number; top: number } | null>(null);
    const interactingRef = useRef(false);
    const onInteractingChangeRef = useRef(onInteractingChange);
    onInteractingChangeRef.current = onInteractingChange;
    const setInteracting = useCallback((next: boolean) => {
      if (interactingRef.current === next) return;
      interactingRef.current = next;
      onInteractingChangeRef.current?.(next);
    }, []);
    const cursorModeRef = useRef<'axis' | 'timeAxis' | 'pointer' | 'crosshair' | 'cell'>('crosshair');
    const applyCursorMode = useCallback((mode: 'axis' | 'timeAxis' | 'pointer' | 'crosshair' | 'cell') => {
      if (cursorModeRef.current === mode) return;
      cursorModeRef.current = mode;
      const el = baseCanvasRef.current;
      if (!el) return;
      el.style.cursor =
        mode === 'axis'
          ? 'ns-resize'
          : mode === 'timeAxis'
            ? 'ew-resize'
            : mode === 'pointer'
              ? 'pointer'
              : mode === 'crosshair'
                ? 'crosshair'
                : 'cell';
    }, []);

    // Inline text annotation editor (never uses window.prompt)
    const [textPrompt, setTextPrompt] = useState<{
      x: number;
      y: number;
      point: ChartPoint;
      mode: 'text' | 'pricelabel' | 'note' | 'comment' | 'idea' | 'signpost' | 'anchored_text';
      screenRatio?: { xRatio: number; yRatio: number };
    } | null>(null);
    const [textDraft, setTextDraft] = useState('');

    const dragState = useRef<{
      mode: 'none' | 'pan' | 'scaleY' | 'scaleX' | 'brush' | 'editDrawing';
      startX: number;
      startY: number;
      startOffset: number;
      startScale: number;
      startCount: number;
      startVerticalShift: number;
      pointerMoved?: boolean;
      lastX?: number;
      lastY?: number;
      editId?: string;
      editHandle?: string;
      editOrigin?: DrawingObject;
      startPoint?: ChartPoint;
    }>({
      mode: 'none',
      startX: 0,
      startY: 0,
      startOffset: 0,
      startScale: 1,
      startCount: 86,
      startVerticalShift: 0,
    });

    const pinchState = useRef<{ dist: number; startCount: number; startOffset: number; midX: number } | null>(null);
    const pinchCooldownUntilRef = useRef<number>(0);

    // Kinetic momentum scrolling + Mobile long-press crosshair inspect + double-tap
    const kineticRef = useRef<{
      vx: number;
      lastX: number;
      lastTime: number;
      rafId: number | null;
    }>({ vx: 0, lastX: 0, lastTime: 0, rafId: null });
    const longPressTimerRef = useRef<number | null>(null);
    const touchCrosshairActiveRef = useRef<boolean>(false);
    const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
    const lastTouchActivityRef = useRef<number>(0);
    const touchDrawingAimRef = useRef<{
      startX: number;
      startY: number;
      baseX: number;
      baseY: number;
      currentX: number;
      currentY: number;
      moved: boolean;
    } | null>(null);
    const aimedCoordsRef = useRef<{ x: number; y: number } | null>(null);

    const stopKinetic = useCallback(() => {
      if (kineticRef.current.rafId !== null) {
        cancelAnimationFrame(kineticRef.current.rafId);
        kineticRef.current.rafId = null;
      }
      kineticRef.current.vx = 0;
    }, []);

    const displayCandles = useMemo(() => {
      if (chartType === 'heikin') return toHeikinAshi(candles);
      return candles;
    }, [candles, chartType]);

    const computed = useMemo(() => {
      return {
        sma20: indicators.sma20 ? calculateSMA(candles, indicatorParams.sma20.length) : [],
        ema50: indicators.ema50 ? calculateEMA(candles, indicatorParams.ema50.length) : [],
        ema200: indicators.ema200 ? calculateEMA(candles, indicatorParams.ema200.length) : [],
        bollinger: indicators.bollinger
          ? calculateBollinger(candles, indicatorParams.bollinger.length, indicatorParams.bollinger.mult)
          : [],
        vwap: indicators.vwap ? calculateVWAP(candles) : [],
        supertrend: indicators.supertrend
          ? calculateSupertrend(candles, indicatorParams.supertrend.atrLength, indicatorParams.supertrend.factor)
          : [],
        rsi: indicators.rsi ? calculateRSI(candles, indicatorParams.rsi.length) : [],
        macd: indicators.macd
          ? calculateMACD(candles, indicatorParams.macd.fast, indicatorParams.macd.slow, indicatorParams.macd.signal)
          : [],
        stochRsi: indicators.stochRsi
          ? calculateStochRSI(
              candles,
              indicatorParams.stochRsi.rsiLen,
              indicatorParams.stochRsi.stochLen,
              indicatorParams.stochRsi.kSmooth,
              indicatorParams.stochRsi.dSmooth
            )
          : [],
        atr: indicators.atr ? calculateATR(candles, indicatorParams.atr.length) : [],
      };
    }, [candles, indicators, indicatorParams]);

    const onPendingStepChangeRef = useRef(onPendingStepChange);
    onPendingStepChangeRef.current = onPendingStepChange;

    const marginRightBars = chartSettings.marginRightBars ?? 5;
    const effectivePrecision =
      chartSettings.pricePrecisionMode && chartSettings.pricePrecisionMode !== 'default'
        ? Number(chartSettings.pricePrecisionMode)
        : meta.precision;

    const prevSymbolRef = useRef(meta.symbol);
    useEffect(() => {
      stopKinetic();
      const symbolChanged = prevSymbolRef.current !== meta.symbol;
      prevSymbolRef.current = meta.symbol;
      if (symbolChanged || !chartSettings.preserveLeftEdge) {
        setVisibleCount(86);
        setRightOffset(marginRightBars);
        setPricePaddingScale(1);
        setVerticalShiftRatio(0);
      }
      pendingPointsRef.current = [];
      previewCacheRef.current = null;
      brushPointsRef.current = null;
      activeDragDrawingRef.current = null;
      draggingIdRef.current = null;
      pendingSelectIdRef.current = null;
      setInteracting(false);
      onPendingStepChangeRef.current?.(0);
      setTextPrompt(null);
    }, [meta.symbol, timeframe, stopKinetic, setInteracting, chartSettings.preserveLeftEdge, marginRightBars]);

    useEffect(() => {
      setRightOffset((prev) =>
        Math.max(-Math.max(candles.length - 10, 0), Math.min(45, prev))
      );
    }, [candles.length]);

    useEffect(() => {
      if (autoScale) {
        setPricePaddingScale(1);
        setVerticalShiftRatio(0);
      }
    }, [autoScale]);

    useEffect(() => {
      pendingPointsRef.current = [];
      previewCacheRef.current = null;
      brushPointsRef.current = null;
      touchDrawingAimRef.current = null;
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      onPendingStepChangeRef.current?.(0);
      applyCursorMode(activeTool === 'crosshair' ? 'crosshair' : 'cell');
      if (activeTool !== 'crosshair' && activeTool !== 'brush' && activeTool !== 'highlighter') {
        const s = sizeRef.current;
        const isLeft = chartSettings.scalePlacement === 'left';
        const plotW = Math.max(120, s.width - PRICE_AXIS_WIDTH);
        const plotStartX = isLeft ? PRICE_AXIS_WIDTH : 0;
        const cx = plotStartX + plotW * 0.5;
        const cy = Math.max(40, (s.height - TIME_AXIS_HEIGHT) * 0.48);
        if (!cursorRef.current) {
          cursorRef.current = { x: cx, y: cy };
        }
        aimedCoordsRef.current = { ...cursorRef.current };
        scheduleOverlayDrawRef.current();
      } else {
        aimedCoordsRef.current = null;
        scheduleOverlayDrawRef.current();
      }
    }, [activeTool, applyCursorMode, chartSettings.scalePlacement]);

    useEffect(() => {
      return () => {
        stopKinetic();
        if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
        setInteracting(false);
      };
    }, [stopKinetic, setInteracting]);

    useImperativeHandle(ref, () => ({
      exportPng: () => {
        const base = baseCanvasRef.current;
        const drawingsLayer = drawingsCanvasRef.current;
        const overlay = overlayCanvasRef.current;
        if (!base) return;
        const merged = document.createElement('canvas');
        merged.width = base.width;
        merged.height = base.height;
        const mctx = merged.getContext('2d');
        if (!mctx) return;
        mctx.drawImage(base, 0, 0);
        if (drawingsLayer) mctx.drawImage(drawingsLayer, 0, 0);
        if (overlay) mctx.drawImage(overlay, 0, 0);
        const link = document.createElement('a');
        link.download = `M5-${meta.symbol}-${timeframe}.png`;
        link.href = merged.toDataURL('image/png');
        link.click();
      },
      resetView: () => {
        stopKinetic();
        setVisibleCount(86);
        setRightOffset(marginRightBars);
        setPricePaddingScale(1);
        setVerticalShiftRatio(0);
      },
      zoomIn: () => {
        setVisibleCount((prev) => Math.max(10, Math.round(prev * 0.82)));
      },
      zoomOut: () => {
        const maxBars = Math.min(600, Math.max(220, displayCandles.length));
        setVisibleCount((prev) => Math.min(maxBars, Math.round(prev * 1.22)));
      },
      panBy: (deltaBars: number) => {
        setRightOffset((prev) =>
          Math.max(-Math.max(candles.length - 10, 0), Math.min(35, prev + deltaBars))
        );
      },
      jumpToStart: () => {
        stopKinetic();
        setRightOffset(-Math.max(candles.length - visibleCount + 4, 0));
      },
      jumpToLatest: () => {
        stopKinetic();
        setRightOffset(marginRightBars);
      },
      setVisibleRange: (bars: number, rightOffsetBars?: number) => {
        stopKinetic();
        const maxBars = Math.min(600, Math.max(240, displayCandles.length));
        const clamped = Math.max(10, Math.min(maxBars, Math.round(bars)));
        setVisibleCount(clamped);
        setRightOffset(rightOffsetBars ?? marginRightBars);
        setPricePaddingScale(1);
        setVerticalShiftRatio(0);
      },
      jumpToTimestamp: (unixSec: number) => {
        stopKinetic();
        if (displayCandles.length === 0) return;
        let closestIdx = 0;
        let bestDiff = Infinity;
        for (let i = 0; i < displayCandles.length; i++) {
          const diff = Math.abs(displayCandles[i].time - unixSec);
          if (diff < bestDiff) {
            bestDiff = diff;
            closestIdx = i;
          }
        }
        const total = displayCandles.length;
        const count = Math.min(Math.max(10, visibleCount), Math.max(total + 12, 24));
        const targetStart = closestIdx - count * 0.5;
        const nextOffset = targetStart - (total - count);
        setRightOffset(Math.max(-Math.max(total - 10, 0), Math.min(marginRightBars, nextOffset)));
      },
      finishPendingDrawing: () => {
        const pts = pendingPointsRef.current;
        if (pts.length >= 2) {
          const built = buildDrawingFromPending(activeTool, pts, meta, activeStamp);
          if (built) onAddDrawing(built);
        }
        pendingPointsRef.current = [];
        onPendingStepChange?.(0);
        scheduleOverlayDrawRef.current?.();
        if (!stayInDrawing) onToolUsed?.();
      },
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const updateRect = () => {
        const target = baseCanvasRef.current ?? el;
        const r = target.getBoundingClientRect();
        canvasRectRef.current = { left: r.left, top: r.top };
      };
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(280, Math.floor(entry.contentRect.width));
          const h = Math.max(260, Math.floor(entry.contentRect.height));
          setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        }
        updateRect();
      });
      ro.observe(el);
      updateRect();
      window.addEventListener('resize', updateRect, { passive: true });
      window.addEventListener('scroll', updateRect, { passive: true });
      return () => {
        ro.disconnect();
        window.removeEventListener('resize', updateRect);
        window.removeEventListener('scroll', updateRect);
      };
    }, []);

    const layout = useMemo(() => {
      const isLeftAxis = chartSettings.scalePlacement === 'left';
      const plotW = Math.max(120, size.width - PRICE_AXIS_WIDTH);
      const plotStartX = isLeftAxis ? PRICE_AXIS_WIDTH : 0;
      const plotEndX = plotStartX + plotW;
      const axisX = isLeftAxis ? 0 : plotW;

      const pineSubCount = evaluatedPineScripts.filter(
        (s) =>
          !s.overlay &&
          (s.plots.length > 0 ||
            (s.plotcandles?.length ?? 0) > 0 ||
            (s.polylines?.length ?? 0) > 0 ||
            Boolean(s.bgcolors?.some(Boolean)))
      ).length;
      const subPaneCount =
        (indicators.rsi ? 1 : 0) +
        (indicators.macd ? 1 : 0) +
        (indicators.stochRsi ? 1 : 0) +
        (indicators.atr ? 1 : 0) +
        pineSubCount;
      const paneH = subPaneCount > 2 ? 68 : SUBPANE_HEIGHT;
      const subTotalH = subPaneCount * paneH;
      const mainH = Math.max(150, size.height - TIME_AXIS_HEIGHT - subTotalH);

      const total = displayCandles.length;
      const count = Math.min(Math.max(10, visibleCount), Math.max(total + 12, 24));
      const slotW = plotW / count;
      const startIndexFloat = total - count + rightOffset;
      const firstIdx = Math.max(0, Math.floor(startIndexFloat));
      const lastIdx = Math.min(total - 1, Math.ceil(startIndexFloat + count));

      let minPrice = Infinity;
      let maxPrice = -Infinity;
      let highIdx = -1;
      let lowIdx = -1;
      let maxVol = 0;

      for (let i = firstIdx; i <= lastIdx; i++) {
        const c = displayCandles[i];
        if (!c) continue;
        if (c.low < minPrice) {
          minPrice = c.low;
          lowIdx = i;
        }
        if (c.high > maxPrice) {
          maxPrice = c.high;
          highIdx = i;
        }
        if (c.volume > maxVol) maxVol = c.volume;

        if (indicators.bollinger && computed.bollinger[i]) {
          const bb = computed.bollinger[i];
          if (bb.upper !== null && bb.upper > maxPrice) maxPrice = bb.upper;
          if (bb.lower !== null && bb.lower < minPrice) minPrice = bb.lower;
        }
        if (indicators.supertrend && computed.supertrend[i]?.value !== null) {
          const sv = computed.supertrend[i].value!;
          if (sv > maxPrice) maxPrice = sv;
          if (sv < minPrice) minPrice = sv;
        }
      }

      if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice) || minPrice === maxPrice) {
        const base = meta.basePrice || 100;
        minPrice = base * 0.98;
        maxPrice = base * 1.02;
      }

      const toScale = (p: number) => (logScale ? Math.log10(Math.max(p, 1e-6)) : p);
      const fromScale = (v: number) => (logScale ? Math.pow(10, v) : v);

      const sMinRaw = toScale(minPrice);
      const sMaxRaw = toScale(maxPrice);
      const rawSpan = Math.max(sMaxRaw - sMinRaw, 1e-9);
      const padTop = rawSpan * ((chartSettings.marginTopPct ?? 14) / 100) * pricePaddingScale;
      const padBot = rawSpan * ((chartSettings.marginBottomPct ?? 14) / 100) * pricePaddingScale;
      const baseSMin = sMinRaw - padBot;
      const baseSMax = sMaxRaw + padTop;
      const fullSpan = Math.max(baseSMax - baseSMin, 1e-9);
      const shiftAmount = autoScale ? 0 : fullSpan * verticalShiftRatio;
      const sMin = baseSMin + shiftAmount;
      const sMax = baseSMax + shiftAmount;

      const indexToX = (idx: number) => plotStartX + (idx - startIndexFloat + 0.5) * slotW;
      const xToFloatIndex = (x: number) => (x - plotStartX) / slotW + startIndexFloat - 0.5;
      const priceToY = (price: number) => {
        const sv = toScale(price);
        return mainH - ((sv - sMin) / Math.max(sMax - sMin, 1e-9)) * mainH;
      };
      const yToPrice = (y: number) => {
        const sv = sMin + ((mainH - y) / mainH) * Math.max(sMax - sMin, 1e-9);
        return fromScale(sv);
      };

      const timeToIndex = (time: number) => {
        if (displayCandles.length === 0) return 0;
        const firstT = displayCandles[0].time;
        const lastT = displayCandles[displayCandles.length - 1].time;
        const step = displayCandles.length > 1 ? displayCandles[1].time - firstT : 3600;
        if (time <= firstT) return (time - firstT) / step;
        if (time >= lastT) return displayCandles.length - 1 + (time - lastT) / step;
        let lo = 0;
        let hi = displayCandles.length - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (displayCandles[mid].time === time) return mid;
          if (displayCandles[mid].time < time) lo = mid + 1;
          else hi = mid - 1;
        }
        const idxA = Math.max(0, hi);
        const idxB = Math.min(displayCandles.length - 1, lo);
        const tA = displayCandles[idxA].time;
        const tB = displayCandles[idxB].time;
        if (tB === tA) return idxA;
        return idxA + (time - tA) / (tB - tA);
      };

      const indexToTime = (idx: number) => {
        const len = displayCandles.length;
        if (len === 0) return Math.floor(Date.now() / 1000);
        const step = len > 1 ? displayCandles[1].time - displayCandles[0].time : 3600;
        if (idx <= 0) return displayCandles[0].time + idx * step;
        if (idx >= len - 1) return displayCandles[len - 1].time + (idx - (len - 1)) * step;
        const lo = Math.floor(idx);
        const hi = Math.min(len - 1, lo + 1);
        const frac = idx - lo;
        const tA = displayCandles[lo].time;
        const tB = displayCandles[hi].time;
        return tA + frac * (tB - tA);
      };

      const percentAnchor = displayCandles[firstIdx]?.close || meta.basePrice || 1;

      return {
        isLeftAxis,
        plotStartX,
        plotEndX,
        axisX,
        plotW,
        mainH,
        paneH,
        subTotalH,
        slotW,
        startIndexFloat,
        firstIdx,
        lastIdx,
        highIdx,
        lowIdx,
        minPrice,
        maxPrice,
        percentAnchor,
        sMin,
        sMax,
        fromScale,
        maxVol,
        indexToX,
        xToFloatIndex,
        priceToY,
        yToPrice,
        timeToIndex,
        indexToTime,
      };
    }, [
      size,
      displayCandles,
      visibleCount,
      rightOffset,
      pricePaddingScale,
      verticalShiftRatio,
      autoScale,
      indicators.rsi,
      indicators.macd,
      indicators.stochRsi,
      indicators.atr,
      indicators.bollinger,
      indicators.supertrend,
      evaluatedPineScripts,
      computed.bollinger,
      computed.supertrend,
      meta.basePrice,
      logScale,
      chartSettings.scalePlacement,
      chartSettings.marginTopPct,
      chartSettings.marginBottomPct,
    ]);

    const lastAppliedPinchDistRef = useRef<number>(0);

    const zoomAroundX = useCallback(
      (targetCount: number, focalX: number, baseCount?: number, baseOffset?: number) => {
        const maxBars = Math.min(600, Math.max(220, displayCandles.length));
        const clamped = Math.max(10, Math.min(maxBars, Math.round(targetCount)));
        const fracFromRight = Math.max(0, Math.min(1, 1 - focalX / Math.max(layout.plotW, 1)));
        const refCount = baseCount ?? visibleCount;
        const refOffset = baseOffset ?? rightOffset;
        const delta = clamped - refCount;
        const maxFutureOffset = Math.max(45, Math.round(clamped * 0.78));
        setVisibleCount(clamped);
        if (delta !== 0) {
          setRightOffset(
            Math.max(
              -Math.max(displayCandles.length - 10, 0),
              Math.min(maxFutureOffset, refOffset + delta * fracFromRight)
            )
          );
        }
      },
      [layout.plotW, displayCandles.length, visibleCount, rightOffset]
    );

    const pointFromCoords = useCallback(
      (x: number, y: number, disableMagnet = false): ChartPoint & { snapped?: boolean } => {
        const floatIdx = layout.xToFloatIndex(x);
        let price = layout.yToPrice(y);
        let time = layout.indexToTime(floatIdx);
        let snapped = false;

        if (!disableMagnet && magnetMode !== 'off' && candles.length > 0) {
          const snapIdx = Math.max(0, Math.min(candles.length - 1, Math.round(floatIdx)));
          const c = candles[snapIdx];
          if (c) {
            const candidates = [c.high, c.low, c.open, c.close];
            let bestDist = Infinity;
            let bestPrice = price;
            for (const candP of candidates) {
              const dy = Math.abs(layout.priceToY(candP) - y);
              if (dy < bestDist) {
                bestDist = dy;
                bestPrice = candP;
              }
            }
            if (magnetMode === 'strong' || bestDist <= 28) {
              time = c.time;
              price = bestPrice;
              snapped = true;
            }
          }
        }
        return { time, price, snapped };
      },
      [layout, magnetMode, candles]
    );

    const drawSingleDrawing = useCallback(
      (
        ctx: CanvasRenderingContext2D,
        d: DrawingObject,
        isPreview: boolean,
        isSelected: boolean
      ) => {
        if (d.hidden) return;
        const { plotStartX, plotEndX, plotW, mainH, slotW, indexToX, priceToY, timeToIndex, yToPrice } = layout;

        ctx.save();
        const hasIndependentBorderOpacity =
          d.type === 'rect' ||
          d.type === 'circle' ||
          d.type === 'ellipse' ||
          d.type === 'rotated_rect' ||
          d.type === 'triangle' ||
          d.type === 'arc' ||
          d.type === 'flat_top_bottom' ||
          d.type === 'disjoint_channel' ||
          d.type === 'polyline';
        if (!hasIndependentBorderOpacity && d.opacity !== undefined && d.opacity < 1) {
          ctx.globalAlpha = Math.max(0.1, d.opacity);
        }

        const lineW = d.lineWidth ?? 1.8;
        const dash = getDashPattern(d.lineStyle, isPreview);

        const drawAnchor = (px: number, py: number, color: string) => {
          ctx.fillStyle = isDark ? '#0B0E14' : '#FFFFFF';
          ctx.strokeStyle = isSelected ? '#2962FF' : color;
          ctx.lineWidth = isSelected ? 2.5 : 2;
          ctx.beginPath();
          ctx.arc(px, py, isSelected ? 6.5 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        };

        const renderEnv: RenderEnv = {
          plotStartX,
          plotEndX,
          plotW,
          mainH,
          slotW,
          candles: displayCandles,
          precision: effectivePrecision,
          isDark,
          lang,
          indexToX,
          priceToY,
          timeToIndex,
          yToPrice,
          getDashPattern,
          rgbaWithOpacity,
          drawAnchor,
          drawInlineText: (text, x1, y1, x2, y2, color, opts) =>
            drawInlineTextOnLine(ctx, text, x1, y1, x2, y2, color, opts),
          drawBoxText: (text, rx, ry, rw, rh, color, opts) =>
            drawBoxText(ctx, text, rx, ry, rw, rh, color, opts),
          onImageLoaded: () => setImageTick((v) => v + 1),
        };

        if (d.type === 'hline') {
          const y = priceToY(d.price);
          ctx.strokeStyle = d.color;
          ctx.lineWidth = lineW;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(plotStartX, y);
          ctx.lineTo(plotEndX, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = d.color;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(formatPrice(d.price, effectivePrecision), plotStartX + 8, y - 8);
          if (d.labelText) {
            drawInlineTextOnLine(ctx, d.labelText, plotStartX + 12, y, plotEndX - 12, y, d.color, d);
          }
          if (isSelected) {
            drawAnchor(plotStartX + plotW * 0.5, y, d.color);
          }
        } else if (d.type === 'vline') {
          const x = indexToX(timeToIndex(d.time));
          ctx.strokeStyle = d.color;
          ctx.lineWidth = lineW;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, mainH);
          ctx.stroke();
          ctx.setLineDash([]);
          if (isSelected) {
            drawAnchor(x, mainH * 0.5, d.color);
          }
        } else if (d.type === 'crossline') {
          const x = indexToX(timeToIndex(d.p1.time));
          const y = priceToY(d.p1.price);
          ctx.strokeStyle = d.color;
          ctx.lineWidth = lineW;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(plotStartX, y);
          ctx.lineTo(plotEndX, y);
          ctx.moveTo(x, 0);
          ctx.lineTo(x, mainH);
          ctx.stroke();
          ctx.setLineDash([]);
          if (isSelected) {
            drawAnchor(x, y, d.color);
          }
        } else if (isTrendlineFamilyType(d.type) && 'p1' in d && 'p2' in d) {
          drawTrendlineExtended(ctx, d as Extract<DrawingObject, { type: 'trendline' }>, isPreview, isSelected, renderEnv);
        } else if (d.type === 'channel') {
          const x1 = indexToX(timeToIndex(d.p1.time));
          const y1 = priceToY(d.p1.price);
          const x2 = indexToX(timeToIndex(d.p2.time));
          const y2 = priceToY(d.p2.price);
          const y1b = priceToY(d.p1.price + d.offsetPrice);
          const offsetY = y1b - y1;

          const leftIsP1 = x1 <= x2;
          const baseLx = leftIsP1 ? x1 : x2;
          const baseLy = leftIsP1 ? y1 : y2;
          const baseRx = leftIsP1 ? x2 : x1;
          const baseRy = leftIsP1 ? y2 : y1;
          const dxSpan = baseRx - baseLx;
          const slope = Math.abs(dxSpan) >= 0.5 ? (baseRy - baseLy) / dxSpan : 0;

          const sx = d.extendLeft && Math.abs(dxSpan) >= 0.5 ? 0 : baseLx;
          const sy = baseLy + slope * (sx - baseLx);
          const ex = d.extendRight && Math.abs(dxSpan) >= 0.5 ? plotW : baseRx;
          const ey = baseLy + slope * (ex - baseLx);

          const bgAlpha = d.backgroundEnabled === false ? 0 : Math.max(0, Math.min(1, (d.backgroundOpacity ?? 12) / 100));
          if (bgAlpha > 0) {
            ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? d.color, bgAlpha);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.lineTo(ex, ey + offsetY);
            ctx.lineTo(sx, sy + offsetY);
            ctx.closePath();
            ctx.fill();
          }

          const chLevels = d.levelsConfig?.length ? d.levelsConfig : getDefaultChannelLevels();
          for (const lvl of chLevels) {
            if (!lvl.enabled) continue;
            const ly1 = sy + offsetY * lvl.value;
            const ly2 = ey + offsetY * lvl.value;
            const lvlCol = lvl.color || d.color;
            const lvlW = lvl.lineWidth ?? (lvl.value === 0 || lvl.value === 1 ? lineW : 1);
            const lvlStyle = lvl.lineStyle ?? (lvl.value === 0.5 ? 'dashed' : 'solid');
            ctx.strokeStyle = lvlCol;
            ctx.lineWidth = lvlW;
            ctx.setLineDash(getDashPattern(lvlStyle, isPreview));
            ctx.beginPath();
            ctx.moveTo(sx, ly1);
            ctx.lineTo(ex, ly2);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (d.labelText) drawInlineTextOnLine(ctx, d.labelText, x1, y1, x2, y2, d.color, d);
          if (isSelected || isPreview) {
            drawAnchor(x1, y1, d.color);
            drawAnchor(x2, y2, d.color);
            drawAnchor((x1 + x2) / 2, (y1 + y2) / 2 + offsetY, d.color);
          }
        } else if (isAdvancedFibGannDrawing(d)) {
          const idx1 = timeToIndex(d.p1.time);
          const idx2 = timeToIndex(d.p2.time);
          const x1 = indexToX(idx1);
          const y1 = priceToY(d.p1.price);
          const x2 = indexToX(idx2);
          const y2 = priceToY(d.p2.price);
          const p3 = d.p3;
          const x3 = p3 ? indexToX(timeToIndex(p3.time)) : x2;
          const y3 = p3 ? priceToY(p3.price) : y2;

          const baseLevels = d.levelsConfig ?? getDefaultLevelsForTool(d.type);
          const enabledLevels = baseLevels.filter((l) => l.enabled);
          const levelColor = (lvlColor: string): string =>
            d.useSingleColor ? d.singleColor || d.color || '#2962FF' : lvlColor || '#2962FF';
          const bgAlpha = d.backgroundEnabled === false ? 0 : Math.max(0, Math.min(1, (d.backgroundOpacity ?? 15) / 100));
          const showPrices = d.showPrices !== false;
          const showLevels = d.showLevels !== false;
          const formatLvlLabel = (val: number, priceVal?: number, customLabel?: string) => {
            const lPart = showLevels
              ? customLabel ?? (d.levelsFormat === 'percent' ? `${(val * 100).toFixed(1)}%` : String(val))
              : '';
            const pPart = showPrices && priceVal !== undefined ? `(${formatPrice(priceVal, effectivePrecision)})` : '';
            if (lPart && pPart) return `${lPart} ${pPart}`;
            return lPart || pPart;
          };

          const drawTrendGuide = (ax: number, ay: number, bx: number, by: number) => {
            if (d.showTrendline === false) return;
            ctx.save();
            ctx.strokeStyle = d.trendlineColor || '#787B86';
            ctx.lineWidth = d.trendlineWidth ?? 1;
            ctx.setLineDash(getDashPattern(d.trendlineStyle ?? 'dashed', isPreview));
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
            ctx.restore();
          };

          if (d.type === 'fibonacci' || d.type === 'fibext') {
            const isExt = d.type === 'fibext';
            const leftX = d.extendLeft ? 0 : isExt ? Math.min(x1, x2, x3) : Math.min(x1, x2);
            const rightX = d.extendRight
              ? plotW
              : Math.max(isExt ? Math.max(x1, x2, x3) : Math.max(x1, x2), leftX + 120);

            if (isExt) {
              drawTrendGuide(x1, y1, x2, y2);
              if (p3) drawTrendGuide(x2, y2, x3, y3);
            } else {
              drawTrendGuide(x1, y1, x2, y2);
            }

            const pStart = d.reverse ? d.p2.price : d.p1.price;
            const pEnd = d.reverse ? d.p1.price : d.p2.price;
            const getLevelPrice = (lvl: number) => {
              if (d.logScaleFib && pStart > 0 && pEnd > 0) {
                const l1 = Math.log(pStart);
                const l2 = Math.log(pEnd);
                if (isExt) {
                  const base = Math.log(Math.max(p3 ? p3.price : pStart, 1e-9));
                  return Math.exp(base + (l2 - l1) * lvl);
                }
                return Math.exp(l2 - (l2 - l1) * lvl);
              }
              if (isExt) {
                const base = p3 ? p3.price : d.p1.price;
                return base + (pEnd - pStart) * lvl;
              }
              return pEnd - (pEnd - pStart) * lvl;
            };

            const computedYs = enabledLevels.map((l) => {
              const p = getLevelPrice(l.value);
              return { lvl: l, price: p, y: priceToY(p) };
            });

            if (bgAlpha > 0 && computedYs.length > 1) {
              ctx.save();
              ctx.globalAlpha = bgAlpha;
              for (let k = 0; k < computedYs.length - 1; k++) {
                const curBand = computedYs[k];
                const nxtBand = computedYs[k + 1];
                ctx.fillStyle = levelColor(nxtBand.lvl.color);
                ctx.fillRect(
                  leftX,
                  Math.min(curBand.y, nxtBand.y),
                  rightX - leftX,
                  Math.abs(nxtBand.y - curBand.y)
                );
              }
              ctx.restore();
            }

            for (const item of computedYs) {
              const col = levelColor(item.lvl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.moveTo(leftX, item.y);
              ctx.lineTo(rightX, item.y);
              ctx.stroke();
              ctx.setLineDash([]);

              const txt = formatLvlLabel(item.lvl.value, item.price, item.lvl.label);
              if (txt) {
                const fsz = d.textSize ?? 10;
                ctx.fillStyle = col;
                ctx.font = `600 ${fsz}px "JetBrains Mono", monospace`;
                const hAl = d.labelsAlignH ?? 'left';
                const vAl = d.labelsAlignV ?? 'middle';
                ctx.textAlign = hAl === 'right' ? 'right' : hAl === 'center' ? 'center' : 'left';
                const lx = hAl === 'right' ? rightX - 6 : hAl === 'center' ? (leftX + rightX) / 2 : leftX + 6;
                const ly = vAl === 'bottom' ? item.y + fsz + 2 : vAl === 'top' ? item.y - 5 : item.y - 6;
                ctx.fillText(txt, lx, ly);
              }
            }
          } else if (d.type === 'fib_channel') {
            drawTrendGuide(x1, y1, x2, y2);
            const chDx = p3 ? x3 - x1 : 0;
            const chDy = p3 ? y3 - y1 : Math.max(24, (y2 - y1) * 0.45);
            const extFactor = d.extendRight || d.extendLeft ? 20 : 1;
            const vx = x2 - x1;
            const vy = y2 - y1;
            const linesData = enabledLevels.map((l) => {
              const ox = chDx * l.value;
              const oy = chDy * l.value;
              const sx = d.extendLeft ? x1 + ox - vx * extFactor : x1 + ox;
              const sy = d.extendLeft ? y1 + oy - vy * extFactor : y1 + oy;
              const ex = d.extendRight ? x2 + ox + vx * extFactor : x2 + ox;
              const ey = d.extendRight ? y2 + oy + vy * extFactor : y2 + oy;
              return { lvl: l, sx, sy, ex, ey, anchorX: x1 + ox, anchorY: y1 + oy };
            });
            if (bgAlpha > 0 && linesData.length > 1) {
              for (let k = 0; k < linesData.length - 1; k++) {
                const a = linesData[k];
                const b = linesData[k + 1];
                ctx.save();
                ctx.globalAlpha = bgAlpha;
                ctx.fillStyle = levelColor(b.lvl.color);
                ctx.beginPath();
                ctx.moveTo(a.sx, a.sy);
                ctx.lineTo(a.ex, a.ey);
                ctx.lineTo(b.ex, b.ey);
                ctx.lineTo(b.sx, b.sy);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
            }
            for (const ln of linesData) {
              const col = levelColor(ln.lvl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.moveTo(ln.sx, ln.sy);
              ctx.lineTo(ln.ex, ln.ey);
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels) {
                ctx.fillStyle = col;
                ctx.font = `600 ${d.textSize ?? 10}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'left';
                ctx.fillText(String(ln.lvl.value), ln.anchorX + 6, ln.anchorY - 6);
              }
            }
          } else if (d.type === 'fib_timezone' || d.type === 'fib_trend_time') {
            const isTrendTime = d.type === 'fib_trend_time';
            drawTrendGuide(x1, y1, x2, y2);
            if (isTrendTime && p3) drawTrendGuide(x2, y2, x3, y3);
            const baseX = isTrendTime ? x3 : x1;
            const spanX = Math.abs(x2 - x1) < 2 ? (x2 >= x1 ? 12 : -12) : x2 - x1;
            const xs = enabledLevels.map((l) => ({
              lvl: l,
              x: baseX + spanX * l.value,
            }));
            if (bgAlpha > 0 && xs.length > 1) {
              for (let k = 0; k < xs.length - 1; k++) {
                ctx.save();
                ctx.globalAlpha = bgAlpha;
                ctx.fillStyle = levelColor(xs[k + 1].lvl.color);
                ctx.fillRect(Math.min(xs[k].x, xs[k + 1].x), 0, Math.abs(xs[k + 1].x - xs[k].x), mainH);
                ctx.restore();
              }
            }
            for (const item of xs) {
              const col = levelColor(item.lvl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.2);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.moveTo(item.x, 0);
              ctx.lineTo(item.x, mainH);
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels) {
                ctx.fillStyle = col;
                ctx.font = `600 ${d.textSize ?? 10}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'left';
                ctx.fillText(String(item.lvl.value), item.x + 4, d.labelsAlignV === 'top' ? 16 : mainH - 14);
              }
            }
          } else if (d.type === 'fib_speed_fan') {
            const tLvls = (d.timeLevelsConfig ?? enabledLevels).filter((l) => l.enabled);
            if (d.showGrid !== false) {
              for (const pl of enabledLevels) {
                const gy = y1 + (y2 - y1) * pl.value;
                ctx.strokeStyle = levelColor(pl.color);
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(x1, gy);
                ctx.lineTo(x2, gy);
                ctx.stroke();
              }
              for (const tl of tLvls) {
                const gx = x1 + (x2 - x1) * tl.value;
                ctx.strokeStyle = levelColor(tl.color);
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(gx, y1);
                ctx.lineTo(gx, y2);
                ctx.stroke();
              }
              ctx.setLineDash([]);
            }
            if (bgAlpha > 0) {
              ctx.save();
              ctx.globalAlpha = bgAlpha * 0.7;
              ctx.fillStyle = levelColor(d.color);
              ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
              ctx.restore();
            }
            for (const l of enabledLevels) {
              const col = levelColor(l.color);
              const ty = y1 + (y2 - y1) * l.value;
              const tx = x1 + (x2 - x1) * l.value;
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              const ext = d.extendRight ? 6 : 1;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 + (x2 - x1) * ext, y1 + (ty - y1) * ext);
              if (l.value !== 1) {
                ctx.moveTo(x1, y1);
                ctx.lineTo(x1 + (tx - x1) * ext, y1 + (y2 - y1) * ext);
              }
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels && d.rightLabels !== false) {
                ctx.fillStyle = col;
                ctx.font = `600 10px "JetBrains Mono", monospace`;
                ctx.textAlign = 'left';
                ctx.fillText(String(l.value), x2 + 4, ty);
              }
            }
          } else if (d.type === 'fib_arcs' || d.type === 'fib_circles') {
            drawTrendGuide(x1, y1, x2, y2);
            const baseR = Math.max(8, Math.hypot(x2 - x1, y2 - y1));
            const full = d.type === 'fib_circles' || Boolean(d.fullCircles);
            const startAng = full ? 0 : y2 >= y1 ? 0 : Math.PI;
            const endAng = full ? Math.PI * 2 : y2 >= y1 ? Math.PI : Math.PI * 2;

            for (let k = enabledLevels.length - 1; k >= 0; k--) {
              const l = enabledLevels[k];
              const r = baseR * l.value;
              if (r <= 1) continue;
              const col = levelColor(l.color);
              if (bgAlpha > 0) {
                ctx.save();
                ctx.globalAlpha = bgAlpha * 0.45;
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(x1, y1, r, startAng, endAng);
                if (!full) ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.2);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.arc(x1, y1, r, startAng, endAng);
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels) {
                ctx.fillStyle = col;
                ctx.font = `600 10px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center';
                ctx.fillText(String(l.value), x1, full ? y1 - r - 5 : y2 >= y1 ? y1 + r + 10 : y1 - r - 6);
              }
            }
          } else if (d.type === 'fib_spiral') {
            drawTrendGuide(x1, y1, x2, y2);
            const rBase = Math.max(6, Math.hypot(x2 - x1, y2 - y1) * 0.14);
            const baseAngle = Math.atan2(y2 - y1, x2 - x1);
            const dir = d.counterclockwise ? -1 : 1;
            const phi = 1.61803398875;
            ctx.strokeStyle = levelColor(d.color || '#2962FF');
            ctx.lineWidth = lineW;
            ctx.setLineDash(dash);
            ctx.beginPath();
            const steps = 180;
            for (let s = 0; s <= steps; s++) {
              const theta = (s / steps) * Math.PI * 4.5;
              const r = rBase * Math.pow(phi, (theta / (Math.PI / 2)) * 0.52);
              const px = x1 + r * Math.cos(baseAngle + dir * theta);
              const py = y1 + r * Math.sin(baseAngle + dir * theta);
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (d.type === 'fib_wedge') {
            const ang1 = Math.atan2(y2 - y1, x2 - x1);
            const spread = 0.52;
            const ang2 = ang1 - spread;
            const baseR = Math.max(20, Math.hypot(x2 - x1, y2 - y1));
            const maxLvl = enabledLevels[enabledLevels.length - 1]?.value ?? 1;
            const outerR = baseR * Math.max(1, maxLvl);
            ctx.strokeStyle = levelColor(d.color || '#2962FF');
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.moveTo(x1 + outerR * Math.cos(ang1), y1 + outerR * Math.sin(ang1));
            ctx.lineTo(x1, y1);
            ctx.lineTo(x1 + outerR * Math.cos(ang2), y1 + outerR * Math.sin(ang2));
            ctx.stroke();

            for (const l of enabledLevels) {
              const r = baseR * l.value;
              const col = levelColor(l.color);
              if (bgAlpha > 0) {
                ctx.save();
                ctx.globalAlpha = bgAlpha * 0.35;
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.arc(x1, y1, r, Math.min(ang1, ang2), Math.max(ang1, ang2));
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.arc(x1, y1, r, Math.min(ang1, ang2), Math.max(ang1, ang2));
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels) {
                ctx.fillStyle = col;
                ctx.font = `600 10px "JetBrains Mono", monospace`;
                ctx.textAlign = 'left';
                ctx.fillText(String(l.value), x1 + r * Math.cos(ang1) + 4, y1 + r * Math.sin(ang1));
              }
            }
          } else if (d.type === 'pitchfork') {
            const mx = (x2 + x3) / 2;
            const my = (y2 + y3) / 2;
            const mdx = mx - x1;
            const mdy = my - y1;
            const extLen = 2800 / Math.max(1, Math.hypot(mdx, mdy));
            const medEndX = x1 + mdx * extLen;
            const medEndY = y1 + mdy * extLen;

            // Connect p2-p3 prong base
            drawTrendGuide(x2, y2, x3, y3);

            // Median line
            const medCol = levelColor(d.trendlineColor || d.color || '#F23645');
            ctx.strokeStyle = medCol;
            ctx.lineWidth = lineW;
            ctx.setLineDash(dash);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(medEndX, medEndY);
            ctx.stroke();
            ctx.setLineDash([]);

            const halfDx = x2 - mx;
            const halfDy = y2 - my;
            for (const l of enabledLevels) {
              const col = levelColor(l.color);
              const ox = halfDx * l.value;
              const oy = halfDy * l.value;
              if (bgAlpha > 0) {
                ctx.save();
                ctx.globalAlpha = bgAlpha * 0.55;
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(mx + ox, my + oy);
                ctx.lineTo(medEndX + ox, medEndY + oy);
                ctx.lineTo(medEndX - ox, medEndY - oy);
                ctx.lineTo(mx - ox, my - oy);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.moveTo(mx + ox, my + oy);
              ctx.lineTo(medEndX + ox, medEndY + oy);
              ctx.moveTo(mx - ox, my - oy);
              ctx.lineTo(medEndX - ox, medEndY - oy);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          } else if (d.type === 'gann_box' || d.type === 'gann_square' || d.type === 'gann_square_fixed') {
            const gx = Math.min(x1, x2);
            const gy = Math.min(y1, y2);
            const gw = Math.max(16, Math.abs(x2 - x1));
            const ghRaw = Math.max(16, Math.abs(y2 - y1));
            const gh = d.type === 'gann_square_fixed' ? gw : ghRaw;

            if (bgAlpha > 0) {
              ctx.save();
              ctx.globalAlpha = bgAlpha * 0.65;
              ctx.fillStyle = levelColor(d.color || '#2962FF');
              ctx.fillRect(gx, gy, gw, gh);
              ctx.restore();
            }

            ctx.strokeStyle = levelColor(d.color || '#2962FF');
            ctx.lineWidth = lineW;
            ctx.strokeRect(gx, gy, gw, gh);

            const tLvls = (d.timeLevelsConfig && d.timeLevelsConfig.length > 0 ? d.timeLevelsConfig : enabledLevels).filter((l) => l.enabled);
            for (const pl of enabledLevels) {
              const ly = d.invert ? gy + gh * (1 - pl.value) : gy + gh * pl.value;
              const col = levelColor(pl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(gx, ly);
              ctx.lineTo(gx + gw, ly);
              ctx.stroke();
              if (showPrices && d.leftLabels !== false) {
                const pVal = d.p1.price + (d.p2.price - d.p1.price) * pl.value;
                ctx.fillStyle = col;
                ctx.font = '600 9.5px "JetBrains Mono", monospace';
                ctx.textAlign = 'right';
                ctx.fillText(d.percentCoeffs ? `${(pl.value * 100).toFixed(1)}%` : formatPrice(pVal, effectivePrecision), gx - 4, ly);
              }
            }
            for (const tl of tLvls) {
              const lx = d.reverse ? gx + gw * (1 - tl.value) : gx + gw * tl.value;
              const col = levelColor(tl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(lx, gy);
              ctx.lineTo(lx, gy + gh);
              ctx.stroke();
              if (showLevels && d.bottomLabels !== false) {
                ctx.fillStyle = col;
                ctx.font = '600 9.5px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(d.percentCoeffs ? `${(tl.value * 100).toFixed(0)}%` : String(tl.value), lx, gy + gh + 12);
              }
            }
            ctx.setLineDash([]);

            if (d.showAngles !== false) {
              ctx.strokeStyle = levelColor('#2962FF');
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(gx, gy);
              ctx.lineTo(gx + gw, gy + gh);
              ctx.moveTo(gx + gw, gy);
              ctx.lineTo(gx, gy + gh);
              if (d.type === 'gann_square' || d.type === 'gann_square_fixed') {
                // Inscribed diamond
                ctx.moveTo(gx + gw / 2, gy);
                ctx.lineTo(gx + gw, gy + gh / 2);
                ctx.lineTo(gx + gw / 2, gy + gh);
                ctx.lineTo(gx, gy + gh / 2);
                ctx.closePath();
              }
              ctx.stroke();
              if (d.type === 'gann_square' || d.type === 'gann_square_fixed') {
                ctx.beginPath();
                ctx.ellipse(gx + gw / 2, gy + gh / 2, gw / 2, gh / 2, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
          } else if (d.type === 'gann_fan') {
            const dxBase = Math.abs(x2 - x1) < 10 ? 80 : x2 - x1;
            const dyBase = Math.abs(y2 - y1) < 10 ? -80 : y2 - y1;
            const scaleExt = Math.max(4, Math.ceil(plotW / Math.max(Math.abs(dxBase), 24)));
            const rays = enabledLevels.map((l) => {
              const ex = x1 + dxBase * l.value * scaleExt;
              const ey = y1 + dyBase * scaleExt;
              return { lvl: l, ex, ey, lx: x1 + dxBase * Math.min(2.2, l.value * 1.4), ly: y1 + dyBase * 1.4 };
            });
            if (bgAlpha > 0 && rays.length > 1) {
              for (let k = 0; k < rays.length - 1; k++) {
                ctx.save();
                ctx.globalAlpha = bgAlpha * 0.55;
                ctx.fillStyle = levelColor(rays[k].lvl.color);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(rays[k].ex, rays[k].ey);
                ctx.lineTo(rays[k + 1].ex, rays[k + 1].ey);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
            }
            for (const ray of rays) {
              const col = levelColor(ray.lvl.color);
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(1, lineW - 0.3);
              ctx.setLineDash(dash);
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(ray.ex, ray.ey);
              ctx.stroke();
              ctx.setLineDash([]);
              if (showLevels && ray.lvl.label) {
                ctx.fillStyle = col;
                ctx.font = '600 10px "JetBrains Mono", monospace';
                ctx.textAlign = 'left';
                ctx.fillText(ray.lvl.label.replace('/', 'x'), ray.lx, ray.ly);
              }
            }
          } else if (
            drawPitchforkVariant(
              ctx,
              d,
              x1,
              y1,
              x2,
              y2,
              x3,
              y3,
              enabledLevels,
              levelColor,
              bgAlpha,
              lineW,
              dash,
              drawTrendGuide
            )
          ) {
            // rendered pitchfork variant
          }

          if (isSelected || isPreview) {
            drawAnchor(x1, y1, d.color || '#2962FF');
            drawAnchor(x2, y2, d.color || '#2962FF');
            if (p3) drawAnchor(x3, y3, d.color || '#2962FF');
          }
        } else if (d.type === 'longpos' || d.type === 'shortpos') {
          const x1 = indexToX(timeToIndex(d.entry.time));
          const x2Raw = indexToX(timeToIndex(d.endTime));
          const width = Math.max(92, Math.abs(x2Raw - x1));
          const leftX = Math.min(x1, x2Raw);
          const rightX = leftX + width;
          const yEntry = priceToY(d.entry.price);
          const yTarget = priceToY(d.targetPrice);
          const yStop = priceToY(d.stopPrice);

          const stopCol = d.stopColor || '#F23645';
          const targetCol = d.targetColor || '#089981';
          const lineCol = d.lineColor || '#787B86';
          const textCol = d.textColor || '#FFFFFF';
          const fontSize = d.textSize ?? 11;

          // Target Shaded Box
          ctx.fillStyle = `${targetCol}36`;
          ctx.fillRect(leftX, Math.min(yEntry, yTarget), width, Math.abs(yTarget - yEntry));
          ctx.strokeStyle = targetCol;
          ctx.lineWidth = 1;
          ctx.strokeRect(leftX, Math.min(yEntry, yTarget), width, Math.abs(yTarget - yEntry));

          // Stop Shaded Box
          ctx.fillStyle = `${stopCol}36`;
          ctx.fillRect(leftX, Math.min(yEntry, yStop), width, Math.abs(yStop - yEntry));
          ctx.strokeStyle = stopCol;
          ctx.lineWidth = 1;
          ctx.strokeRect(leftX, Math.min(yEntry, yStop), width, Math.abs(yStop - yEntry));

          // Entry Horizontal Line & Diagonal Target Guide Line (PDF 1 pp 1-3)
          ctx.strokeStyle = lineCol;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(leftX, yEntry);
          ctx.lineTo(rightX, yEntry);
          ctx.stroke();

          ctx.strokeStyle = lineCol;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(leftX, yEntry);
          ctx.lineTo(rightX, yTarget);
          ctx.stroke();
          ctx.setLineDash([]);

          // Compute exact TradingView metrics
          const isShort = d.type === 'shortpos';
          const targetDiff = isShort ? d.entry.price - d.targetPrice : d.targetPrice - d.entry.price;
          const stopDiff = isShort ? d.stopPrice - d.entry.price : d.entry.price - d.stopPrice;
          const tickMult = Math.pow(10, effectivePrecision);
          const targetTicks = Math.round(Math.abs(targetDiff) * tickMult);
          const stopTicks = Math.round(Math.abs(stopDiff) * tickMult);
          const targetPct = (Math.abs(targetDiff) / Math.max(d.entry.price, 1e-9)) * 100;
          const stopPct = (Math.abs(stopDiff) / Math.max(d.entry.price, 1e-9)) * 100;
          const reward = Math.abs(d.targetPrice - d.entry.price);
          const risk = Math.max(Math.abs(d.entry.price - d.stopPrice), 1e-9);
          const rr = reward / risk;

          const accSize = d.accountSize ?? 1000;
          const riskPct = d.riskPct ?? 25;
          const lotSz = d.lotSize ?? d.qty ?? 1;
          const riskAmount = accSize * (riskPct / 100);
          const computedQty = risk > 0 ? Math.max(0.01, (riskAmount / risk) * (lotSz >= 1 ? 1 : lotSz)) : lotSz;
          const displayQty = Number.isFinite(computedQty) ? computedQty.toFixed(2) : String(lotSz);
          const stopAmount = Math.max(0, accSize - riskAmount);
          const targetAmount = accSize + riskAmount * rr;

          const showStats = isSelected || isPreview || d.alwaysShowStats !== false;
          if (showStats) {
            const drawPosPill = (
              cx: number,
              cy: number,
              bg: string,
              lines: string[]
            ) => {
              ctx.save();
              ctx.font = `600 ${fontSize}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
              const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
              const pw = Math.min(plotW - 16, maxW + 18);
              const lh = fontSize + 5;
              const ph = lines.length * lh + 8;
              const px = Math.max(8, Math.min(plotW - pw - 8, cx - pw / 2));
              const py = Math.max(4, Math.min(mainH - ph - 4, cy - ph / 2));
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.roundRect(px, py, pw, ph, 6);
              ctx.fill();
              ctx.fillStyle = textCol;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              lines.forEach((lineTxt, idx) => {
                ctx.fillText(lineTxt, px + pw / 2, py + 4 + lh * idx + lh / 2, pw - 10);
              });
              ctx.restore();
            };

            const centerX = leftX + width / 2;
            const stopPillY = isShort ? Math.min(yStop, yEntry) - 18 : Math.max(yStop, yEntry) + 18;
            const targetPillY = isShort ? Math.max(yTarget, yEntry) + 18 : Math.min(yTarget, yEntry) - 18;

            const stopText = d.compactStats
              ? `${stopTicks} (${stopPct.toFixed(2)}%)`
              : `${t(lang, 'posStopWord')}: ${stopTicks} (${stopPct.toFixed(2)}%) , ${t(lang, 'posValueWord')}: ${stopAmount.toFixed(2)}`;
            const targetText = d.compactStats
              ? `${targetTicks} (${targetPct.toFixed(2)}%)`
              : `${t(lang, 'posTargetWord')}: ${targetTicks} (${targetPct.toFixed(2)}%) , ${t(lang, 'posValueWord')}: ${targetAmount.toFixed(2)}`;
            const entryLine1 = d.compactStats
              ? `${t(lang, 'posQtyWord')}: ${displayQty}`
              : `${t(lang, 'posClosedPnlWord')}: ${(riskAmount * rr).toFixed(2)} , ${t(lang, 'posQtyWord')}: ${displayQty}`;
            const entryLine2 = `${t(lang, 'posRrWord')}: ${rr.toFixed(2)}`;

            drawPosPill(centerX, stopPillY, stopCol, [stopText]);
            drawPosPill(centerX, yEntry, targetCol, [entryLine1, entryLine2]);
            drawPosPill(centerX, targetPillY, targetCol, [targetText]);
          }

          // 4 TradingView Square/Circle Blue-Bordered Handles
          if (isSelected || isPreview) {
            const drawSquareHandle = (hx: number, hy: number) => {
              ctx.fillStyle = '#FFFFFF';
              ctx.strokeStyle = '#2962FF';
              ctx.lineWidth = 2;
              ctx.fillRect(hx - 4.5, hy - 4.5, 9, 9);
              ctx.strokeRect(hx - 4.5, hy - 4.5, 9, 9);
            };
            drawAnchor(leftX, yEntry, '#2962FF');
            drawSquareHandle(rightX, yEntry);
            drawSquareHandle(leftX + width / 2, yTarget);
            drawSquareHandle(leftX + width / 2, yStop);
          }
        } else if (
          d.type === 'pricerange' ||
          d.type === 'daterange' ||
          d.type === 'rect' ||
          d.type === 'measure'
        ) {
          const idx1 = timeToIndex(d.p1.time);
          const idx2 = timeToIndex(d.p2.time);
          const x1 = indexToX(idx1);
          const y1 = priceToY(d.p1.price);
          const x2 = indexToX(idx2);
          const y2 = priceToY(d.p2.price);
          const rx = Math.min(x1, x2);
          const ry = Math.min(y1, y2);
          const rw = Math.abs(x2 - x1);
          const rh = Math.abs(y2 - y1);

          const drawRx1 = d.type === 'rect' && d.extendLeft ? plotStartX : rx;
          const drawRx2 = d.type === 'rect' && d.extendRight ? plotEndX : rx + rw;
          const drawRw = Math.max(1, drawRx2 - drawRx1);

          const pct = ((d.p2.price - d.p1.price) / Math.max(d.p1.price, 1e-9)) * 100;
          const isPositive = pct >= 0;
          const borderCol =
            d.type === 'rect' ? d.color : isPositive ? '#089981' : '#F23645';

          if (d.type === 'rect') {
            if (d.backgroundEnabled !== false) {
              const fillAlpha = Math.max(0, Math.min(1, (d.backgroundOpacity ?? 18) / 100));
              if (fillAlpha > 0) {
                ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? d.color, fillAlpha);
                ctx.fillRect(drawRx1, ry, drawRw, rh);
              }
            }
          } else {
            ctx.fillStyle = isPositive
              ? 'rgba(8, 153, 129, 0.15)'
              : 'rgba(242, 54, 69, 0.15)';
            ctx.fillRect(rx, ry, rw, rh);
          }

          const rectBorderAlpha = d.type === 'rect' ? Math.max(0, Math.min(1, d.opacity ?? 1)) : 1;
          if (rectBorderAlpha > 0) {
            ctx.strokeStyle =
              d.type === 'rect'
                ? rgbaWithOpacity(borderCol, rectBorderAlpha)
                : borderCol;
            ctx.lineWidth = lineW;
            ctx.setLineDash(dash);
            ctx.strokeRect(drawRx1, ry, drawRw, rh);
            ctx.setLineDash([]);
          }

          if (d.type === 'rect' && d.showMiddleLine) {
            const midY = ry + rh / 2;
            const midAlpha = Math.max(0, Math.min(1, d.middleLineOpacity ?? 1));
            if (midAlpha > 0) {
              ctx.strokeStyle = rgbaWithOpacity(d.middleLineColor ?? d.color, midAlpha);
              ctx.lineWidth = d.middleLineWidth ?? 1;
              ctx.setLineDash(getDashPattern(d.middleLineStyle ?? 'dashed', isPreview));
              ctx.beginPath();
              ctx.moveTo(drawRx1, midY);
              ctx.lineTo(drawRx1 + drawRw, midY);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }

          if (d.type !== 'rect') {
            const bars = Math.abs(Math.round(idx2 - idx1));
            const label =
              d.type === 'daterange'
                ? `${isPositive ? '+' : ''}${pct.toFixed(2)}% · ${bars}b`
                : `${isPositive ? '+' : ''}${pct.toFixed(2)}%`;
            ctx.font = '600 11px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 14;
            ctx.fillStyle = borderCol;
            ctx.fillRect(rx + rw / 2 - tw / 2, ry + rh / 2 - 11, tw, 22);
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.fillText(label, rx + rw / 2, ry + rh / 2);
          } else if (d.labelText) {
            drawBoxText(ctx, d.labelText, drawRx1, ry, drawRw, rh, d.color, d);
          }
          if (isSelected || isPreview) {
            drawAnchor(x1, y1, borderCol);
            drawAnchor(x2, y2, borderCol);
            if (d.type === 'rect') {
              drawAnchor(x1, y2, borderCol);
              drawAnchor(x2, y1, borderCol);
            }
          }
        } else if (d.type === 'circle') {
          const x1 = indexToX(timeToIndex(d.p1.time));
          const y1 = priceToY(d.p1.price);
          const x2 = indexToX(timeToIndex(d.p2.time));
          const y2 = priceToY(d.p2.price);
          const cx = (x1 + x2) / 2;
          const cy = (y1 + y2) / 2;
          const radX = Math.max(4, Math.abs(x2 - x1) / 2);
          const radY = Math.max(4, Math.abs(y2 - y1) / 2);

          const circleFillAlpha =
            d.backgroundEnabled !== false && d.filled !== false
              ? Math.max(0, Math.min(1, (d.backgroundOpacity ?? 18) / 100))
              : 0;
          if (circleFillAlpha > 0) {
            ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? d.color, circleFillAlpha);
            ctx.beginPath();
            ctx.ellipse(cx, cy, radX, radY, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          const circleBorderAlpha = Math.max(0, Math.min(1, d.opacity ?? 1));
          if (circleBorderAlpha > 0) {
            ctx.strokeStyle = rgbaWithOpacity(d.color, circleBorderAlpha);
            ctx.lineWidth = lineW;
            ctx.setLineDash(dash);
            ctx.beginPath();
            ctx.ellipse(cx, cy, radX, radY, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          if (d.labelText) {
            drawBoxText(ctx, d.labelText, cx - radX, cy - radY, radX * 2, radY * 2, d.color, d);
          }
          if (isSelected || isPreview) {
            drawAnchor(x1, y1, d.color);
            drawAnchor(x2, y2, d.color);
          }
        } else if (d.type === 'brush' && d.points.length > 1) {
          ctx.strokeStyle = d.color;
          ctx.lineWidth = lineW;
          ctx.setLineDash(dash);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          d.points.forEach((pt, idx) => {
            const px = indexToX(timeToIndex(pt.time));
            const py = priceToY(pt.price);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (d.type === 'text' || d.type === 'pricelabel') {
          const x = indexToX(timeToIndex(d.p1.time));
          const y = priceToY(d.p1.price);
          const content =
            d.type === 'pricelabel'
              ? `${formatPrice(d.p1.price, effectivePrecision)}${d.text ? ` · ${d.text}` : ''}`
              : d.text;
          const fontSize = d.textSize ?? 12;
          const weight = d.textBold === false ? '500' : '600';
          const italic = d.textItalic ? 'italic ' : '';
          ctx.font = `${italic}${weight} ${fontSize}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
          if (d.type === 'pricelabel') {
            const tw = ctx.measureText(content).width + 14;
            ctx.fillStyle = d.color;
            ctx.fillRect(x, y - 12, tw, fontSize + 11);
            ctx.fillStyle = d.textColor || '#FFFFFF';
            ctx.textAlign = 'left';
            ctx.fillText(content, x + 7, y - 1);
          } else {
            const activeTextColor = d.textColor || d.color || (isDark ? '#E2E8F0' : '#0F172A');
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = isDark ? 'rgba(11, 14, 20, 0.85)' : 'rgba(255, 255, 255, 0.9)';
            ctx.strokeText(content, x + 4, y);
            ctx.fillStyle = activeTextColor;
            ctx.fillText(content, x + 4, y);
          }
        } else {
          drawExtendedObject(ctx, d, isPreview, isSelected, renderEnv);
        }

        ctx.restore();
      },
      [layout, displayCandles, meta.precision, effectivePrecision, isDark, lang]
    );

    // LAYER 1: Base Static Canvas (grid, candles, indicators, compare, alerts, positions)
    useEffect(() => {
      const canvas = baseCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(size.width * dpr);
      const targetH = Math.floor(size.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scaleFontPx = chartSettings.scaleFontSize || 11;
      const defaultBg1 = isDark ? '#060A13' : '#FFFFFF';
      const defaultBg2 = isDark ? '#0B1221' : '#EFF4FF';
      const defaultGrid = isDark ? 'rgba(148, 163, 184, 0.07)' : 'rgba(15, 23, 42, 0.055)';

      const colors = isDark
        ? {
            bg: chartSettings.canvasBgColor1 || defaultBg1,
            bg2: chartSettings.canvasBgColor2 || defaultBg2,
            vertGrid: chartSettings.vertGridColor || defaultGrid,
            horzGrid: chartSettings.horzGridColor || defaultGrid,
            grid: chartSettings.horzGridColor || defaultGrid,
            axisBorder: chartSettings.scaleLineColor || '#1E2638',
            axisText: chartSettings.scaleTextColor || '#7C8BA1',
            up: chartSettings.upColor,
            down: chartSettings.downColor,
            line: '#2962FF',
            areaTop: 'rgba(41, 98, 255, 0.28)',
            areaBot: 'rgba(41, 98, 255, 0.01)',
            volUp: `${chartSettings.upColor}38`,
            volDown: `${chartSettings.downColor}38`,
            tagBg: '#1E293B',
            tagText: '#E2E8F0',
          }
        : {
            bg: chartSettings.canvasBgColor1 || defaultBg1,
            bg2: chartSettings.canvasBgColor2 || defaultBg2,
            vertGrid: chartSettings.vertGridColor || defaultGrid,
            horzGrid: chartSettings.horzGridColor || defaultGrid,
            grid: chartSettings.horzGridColor || defaultGrid,
            axisBorder: chartSettings.scaleLineColor || '#CBD5E1',
            axisText: chartSettings.scaleTextColor || '#475569',
            up: chartSettings.upColor,
            down: chartSettings.downColor,
            line: '#2962FF',
            areaTop: 'rgba(41, 98, 255, 0.20)',
            areaBot: 'rgba(41, 98, 255, 0.01)',
            volUp: `${chartSettings.upColor}33`,
            volDown: `${chartSettings.downColor}33`,
            tagBg: '#E2E8F0',
            tagText: '#0F172A',
          };

      const {
        isLeftAxis,
        plotStartX,
        plotEndX,
        axisX,
        plotW,
        mainH,
        paneH,
        percentAnchor,
        slotW,
        firstIdx,
        lastIdx,
        highIdx,
        lowIdx,
        sMin,
        sMax,
        fromScale,
        maxVol,
        indexToX,
        priceToY,
      } = layout;

      if (chartSettings.canvasBgType === 'gradient') {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, size.height);
        bgGrad.addColorStop(0, colors.bg);
        bgGrad.addColorStop(1, colors.bg2);
        ctx.fillStyle = bgGrad;
      } else {
        ctx.fillStyle = colors.bg;
      }
      ctx.fillRect(0, 0, size.width, size.height);

      // M-5 Signature Embossed Dragon Backdrop (rendered in static Layer 1 behind grid/candles)
      if (chartSettings.showDragonBackdrop !== false) {
        const dragonImg = getDragonBackdropImage(() => setDragonImgReady((v) => v + 1));
        if (dragonImg && plotW > 80 && mainH > 80) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(plotStartX, 0, plotW, mainH);
          ctx.clip();
          const imgRatio = dragonImg.naturalWidth / Math.max(dragonImg.naturalHeight, 1);
          const targetW = Math.min(plotW * 0.78, mainH * imgRatio * 0.86);
          const targetH = targetW / imgRatio;
          const dx = plotStartX + (plotW - targetW) / 2;
          const dy = (mainH - targetH) / 2;
          ctx.globalAlpha = isDark ? 0.11 : 0.035;
          ctx.drawImage(dragonImg, dx, dy, targetW, targetH);
          ctx.restore();
        }
      }

      // Subtle Symbol Watermark inside plot area
      if (chartSettings.showWatermark) {
        ctx.save();
        ctx.fillStyle =
          chartSettings.watermarkColor ||
          (isDark ? 'rgba(148, 163, 184, 0.075)' : 'rgba(15, 23, 42, 0.055)');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const wmSize = Math.max(24, Math.min(54, Math.round(plotW * 0.08)));
        ctx.font = `800 ${wmSize}px "JetBrains Mono", sans-serif`;
        ctx.fillText(
          `${meta.displaySymbol} · ${timeframe}`,
          plotStartX + plotW / 2,
          mainH / 2 - 8
        );
        ctx.font = `600 ${Math.max(12, Math.round(wmSize * 0.34))}px "IBM Plex Sans Arabic", sans-serif`;
        ctx.fillText(
          lang === 'ar' ? meta.nameAr : meta.nameEn,
          plotStartX + plotW / 2,
          mainH / 2 + wmSize * 0.56
        );
        ctx.restore();
      }

      // Horizontal Price Gridlines
      const priceSteps = 7;
      ctx.font = `500 ${scaleFontPx}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';

      for (let s = 1; s < priceSteps; s++) {
        const y = Math.round((mainH / priceSteps) * s) + 0.5;
        const sv = sMax - ((sMax - sMin) / priceSteps) * s;
        const price = fromScale(sv);

        if (chartSettings.showGrid && chartSettings.showHorzGrid !== false) {
          ctx.strokeStyle = colors.horzGrid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(plotStartX, y);
          ctx.lineTo(plotEndX, y);
          ctx.stroke();
        }

        ctx.fillStyle = colors.axisText;
        ctx.textAlign = 'left';
        const axisLabel = percentScale
          ? `${price >= percentAnchor ? '+' : ''}${(((price - percentAnchor) / Math.max(percentAnchor, 1e-9)) * 100).toFixed(2)}%`
          : formatPrice(price, effectivePrecision);
        ctx.fillText(axisLabel, axisX + 7, y);
      }

      // Vertical Time Gridlines
      const targetTimeTicks = Math.max(3, Math.floor(plotW / 115));
      const visibleSpan = Math.max(1, lastIdx - firstIdx);
      const tickEvery = Math.max(1, Math.ceil(visibleSpan / targetTimeTicks));

      const timeAxisY = size.height - TIME_AXIS_HEIGHT;
      for (let i = firstIdx; i <= lastIdx; i += tickEvery) {
        const c = displayCandles[i];
        if (!c) continue;
        const x = Math.round(indexToX(i)) + 0.5;
        if (x < plotStartX + 24 || x > plotEndX - 24) continue;

        if (chartSettings.showGrid && chartSettings.showVertGrid !== false) {
          ctx.strokeStyle = colors.vertGrid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, timeAxisY);
          ctx.stroke();
        }

        ctx.fillStyle = colors.axisText;
        ctx.textAlign = 'center';
        ctx.fillText(
          formatAxisTimeLabel(c.time, timeframe, chartSettings, lang),
          x,
          timeAxisY + TIME_AXIS_HEIGHT / 2
        );
      }

      // Session Breaks & Economic Events Markers
      if (chartSettings.showSessionBreaks || chartSettings.showEventBreaks || chartSettings.showEconomicEvents) {
        ctx.save();
        let prevDayKey = '';
        for (let i = firstIdx; i <= lastIdx; i++) {
          const c = displayCandles[i];
          if (!c) continue;
          const x = Math.round(indexToX(i)) + 0.5;
          if (x < plotStartX + 8 || x > plotEndX - 8) continue;
          const d = getTzShiftedDate(c.time, chartSettings.timezoneOffset);
          const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
          if (prevDayKey && dayKey !== prevDayKey) {
            if (chartSettings.showSessionBreaks) {
              ctx.strokeStyle = chartSettings.sessionBreakColor || '#60A5FA';
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, mainH);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
          prevDayKey = dayKey;

          // Periodic economic event marker on deterministic key bars
          if (i > firstIdx && i % 28 === 0) {
            if (chartSettings.showEventBreaks) {
              ctx.strokeStyle = chartSettings.eventBreakColor || '#94A3B8';
              ctx.lineWidth = 1;
              ctx.setLineDash([2, 4]);
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, mainH);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            if (chartSettings.showEconomicEvents) {
              ctx.fillStyle = isDark ? '#1E293B' : '#F1F5F9';
              ctx.strokeStyle = '#F59E0B';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(x, mainH - 12, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#F59E0B';
              ctx.font = '700 9px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('⚡', x, mainH - 11.5);
            }
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(plotStartX, 0, plotW, mainH);
      ctx.clip();

      // Custom Script Overlay Background Shading (bgcolor)
      for (const pScript of evaluatedPineScripts) {
        if (!pScript.overlay || !pScript.bgcolors || pScript.bgcolors.length === 0) continue;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const bg = pScript.bgcolors[i];
          if (!bg) continue;
          const x = indexToX(i);
          ctx.fillStyle = bg;
          ctx.fillRect(x - slotW / 2, 0, slotW + 0.6, mainH);
        }
      }

      // Volume Histogram
      if (indicators.volume && maxVol > 0) {
        const volMaxH = mainH * 0.16;
        const barW = Math.max(1.5, slotW * 0.65);
        for (let i = firstIdx; i <= lastIdx; i++) {
          const c = displayCandles[i];
          if (!c) continue;
          const x = indexToX(i);
          const h = (c.volume / maxVol) * volMaxH;
          const vCol = c.close >= c.open ? indicatorParams.volume.upColor : indicatorParams.volume.downColor;
          ctx.save();
          ctx.globalAlpha = 0.42;
          ctx.fillStyle = vCol;
          ctx.fillRect(x - barW / 2, mainH - h, barW, h);
          ctx.restore();
        }
      }

      // Bollinger Bands
      if (indicators.bollinger && computed.bollinger.length > 0) {
        ctx.fillStyle = 'rgba(41, 98, 255, 0.06)';
        ctx.beginPath();
        let started = false;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const bb = computed.bollinger[i];
          if (!bb || bb.upper === null) continue;
          const x = indexToX(i);
          const y = priceToY(bb.upper);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        for (let i = lastIdx; i >= firstIdx; i--) {
          const bb = computed.bollinger[i];
          if (!bb || bb.lower === null) continue;
          ctx.lineTo(indexToX(i), priceToY(bb.lower));
        }
        ctx.closePath();
        ctx.fill();

        const drawBand = (
          picker: (b: { upper: number | null; middle: number | null; lower: number | null }) => number | null,
          stroke: string,
          dashed = false,
          lw = indicatorParams.bollinger.lineWidth
        ) => {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          ctx.setLineDash(dashed ? [4, 4] : []);
          ctx.beginPath();
          let init = false;
          for (let i = firstIdx; i <= lastIdx; i++) {
            const bb = computed.bollinger[i];
            const val = bb ? picker(bb) : null;
            if (val === null) continue;
            const x = indexToX(i);
            const y = priceToY(val);
            if (!init) {
              ctx.moveTo(x, y);
              init = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
        };

        const bbCol = indicatorParams.bollinger.color;
        drawBand((b) => b.upper, bbCol);
        drawBand((b) => b.middle, bbCol, true);
        drawBand((b) => b.lower, bbCol);
      }

      // Moving Averages
      const drawSeriesLine = (values: (number | null)[], color: string, width = 1.5) => {
        if (values.length === 0) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        let started = false;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const v = values[i];
          if (v === null || v === undefined) continue;
          const x = indexToX(i);
          const y = priceToY(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };

      if (indicators.sma20) drawSeriesLine(computed.sma20, indicatorParams.sma20.color, indicatorParams.sma20.lineWidth);
      if (indicators.ema50) drawSeriesLine(computed.ema50, indicatorParams.ema50.color, indicatorParams.ema50.lineWidth);
      if (indicators.ema200) drawSeriesLine(computed.ema200, indicatorParams.ema200.color, indicatorParams.ema200.lineWidth);
      if (indicators.vwap) drawSeriesLine(computed.vwap, indicatorParams.vwap.color, indicatorParams.vwap.lineWidth);

      // Supertrend Trailing Stop + Flip Markers
      if (indicators.supertrend && computed.supertrend.length > 0) {
        let prevPt: { x: number; y: number; trend: 1 | -1 } | null = null;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const st = computed.supertrend[i];
          if (!st || st.value === null) {
            prevPt = null;
            continue;
          }
          const x = indexToX(i);
          const y = priceToY(st.value);
          if (prevPt && prevPt.trend === st.trend) {
            ctx.strokeStyle = st.trend === 1 ? indicatorParams.supertrend.upColor : indicatorParams.supertrend.downColor;
            ctx.lineWidth = indicatorParams.supertrend.lineWidth;
            ctx.beginPath();
            ctx.moveTo(prevPt.x, prevPt.y);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          if (st.flip) {
            ctx.fillStyle = st.flip === 'buy' ? indicatorParams.supertrend.upColor : indicatorParams.supertrend.downColor;
            ctx.beginPath();
            if (st.flip === 'buy') {
              ctx.moveTo(x, y + 6);
              ctx.lineTo(x - 4, y + 13);
              ctx.lineTo(x + 4, y + 13);
            } else {
              ctx.moveTo(x, y - 6);
              ctx.lineTo(x - 4, y - 13);
              ctx.lineTo(x + 4, y - 13);
            }
            ctx.closePath();
            ctx.fill();
          }
          prevPt = { x, y, trend: st.trend };
        }
      }

      // Custom Pine / Mod Script Overlays (boxes, fills, plots, lines, labels, shapes, strategy trades)
      const applyDash = (st?: string) => {
        if (st === 'dashed') ctx.setLineDash([5, 4]);
        else if (st === 'dotted') ctx.setLineDash([2, 3]);
        else ctx.setLineDash([]);
      };

      const drawPinePolyline = (
        poly: NonNullable<typeof evaluatedPineScripts[number]['polylines']>[number],
        yMapper: (price: number) => number
      ) => {
        if (!poly.points || poly.points.length < 2) return;
        let rawPts = poly.points;
        if (!poly.closed && !poly.fillColor && rawPts.length > 8) {
          const minIdx = firstIdx - 2;
          const maxIdx = lastIdx + 2;
          const culled: typeof rawPts = [];
          for (let k = 0; k < rawPts.length; k++) {
            const pt = rawPts[k];
            const nextPt = rawPts[k + 1];
            const prevPt = rawPts[k - 1];
            const inWin = pt.x >= minIdx && pt.x <= maxIdx;
            const crossesIn =
              (prevPt && ((prevPt.x < minIdx && pt.x >= minIdx) || (prevPt.x > maxIdx && pt.x <= maxIdx))) ||
              (nextPt && ((pt.x < minIdx && nextPt.x >= minIdx) || (pt.x > maxIdx && nextPt.x <= maxIdx)));
            if (inWin || crossesIn) {
              culled.push(pt);
            }
          }
          if (culled.length < 2) return;
          rawPts = culled;
        }
        const pts = rawPts.map((pt) => ({ x: indexToX(pt.x), y: yMapper(pt.y) }));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        if (poly.curved && pts.length > 2) {
          for (let k = 1; k < pts.length - 1; k++) {
            const xc = (pts[k].x + pts[k + 1].x) / 2;
            const yc = (pts[k].y + pts[k + 1].y) / 2;
            ctx.quadraticCurveTo(pts[k].x, pts[k].y, xc, yc);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
        } else {
          for (let k = 1; k < pts.length; k++) {
            ctx.lineTo(pts[k].x, pts[k].y);
          }
        }
        if (poly.closed) ctx.closePath();
        if (poly.fillColor && (poly.closed || pts.length >= 3)) {
          ctx.fillStyle = poly.fillColor;
          ctx.fill();
        }
        ctx.strokeStyle = poly.lineColor;
        ctx.lineWidth = poly.lineWidth;
        applyDash(poly.lineStyle);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      };

      const drawPinePlotCandles = (
        pcs: NonNullable<typeof evaluatedPineScripts[number]['plotcandles']>,
        yMapper: (price: number) => number
      ) => {
        const bodyW = Math.max(2, Math.min(18, slotW * 0.64));
        const tickW = Math.max(2.5, Math.min(8, slotW * 0.36));
        for (const pc of pcs) {
          for (let i = firstIdx; i <= lastIdx; i++) {
            const bar = pc.bars[i];
            if (!bar || bar.open === null || bar.high === null || bar.low === null || bar.close === null) continue;
            const x = indexToX(i);
            const yH = yMapper(bar.high);
            const yL = yMapper(bar.low);
            const yO = yMapper(bar.open);
            const yC = yMapper(bar.close);
            const col = bar.color || (bar.close >= bar.open ? colors.up : colors.down);
            if (pc.isBar) {
              const rx = Math.round(x) + 0.5;
              ctx.strokeStyle = col;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(rx, yH);
              ctx.lineTo(rx, yL);
              ctx.moveTo(rx - tickW, yO);
              ctx.lineTo(rx, yO);
              ctx.moveTo(rx, yC);
              ctx.lineTo(rx + tickW, yC);
              ctx.stroke();
            } else {
              ctx.strokeStyle = bar.wickcolor || col;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(Math.round(x) + 0.5, yH);
              ctx.lineTo(Math.round(x) + 0.5, yL);
              ctx.stroke();
              const bTop = Math.min(yO, yC);
              const bH = Math.max(1.2, Math.abs(yC - yO));
              ctx.fillStyle = col;
              ctx.fillRect(x - bodyW / 2, bTop, bodyW, bH);
              if (bar.bordercolor) {
                ctx.strokeStyle = bar.bordercolor;
                ctx.lineWidth = 1;
                ctx.strokeRect(x - bodyW / 2, bTop, bodyW, bH);
              }
            }
          }
        }
      };

      const drawPineTables = (
        tables: NonNullable<typeof evaluatedPineScripts[number]['tables']>,
        areaX: number,
        areaY: number,
        areaW: number,
        areaH: number
      ) => {
        const sizeToPx = (sz?: string) =>
          sz === 'tiny' ? 9 : sz === 'normal' ? 12 : sz === 'large' ? 14 : sz === 'huge' ? 16 : 10.5;

        for (const tbl of tables) {
          if (tbl.rows <= 0 || tbl.columns <= 0) continue;
          const colWidths = new Array<number>(tbl.columns).fill(28);
          const rowHeights = new Array<number>(tbl.rows).fill(20);
          let hasContent = false;

          for (let r = 0; r < tbl.rows; r++) {
            for (let c = 0; c < tbl.columns; c++) {
              const cell = tbl.cells[r]?.[c];
              if (!cell) continue;
              if (cell.text) hasContent = true;
              const fpx = sizeToPx(cell.textSize);
              ctx.font = `600 ${fpx}px "JetBrains Mono", "IBM Plex Sans Arabic", sans-serif`;
              const measuredW = cell.text ? ctx.measureText(cell.text).width + 14 : 24;
              const pctW = cell.width ? (cell.width / 100) * areaW : 0;
              colWidths[c] = Math.max(colWidths[c], measuredW, pctW);
              const pctH = cell.height ? (cell.height / 100) * areaH : 0;
              rowHeights[r] = Math.max(rowHeights[r], fpx + 10, pctH);
            }
          }
          if (!hasContent) continue;

          const totalW = Math.min(areaW - 12, colWidths.reduce((a, b) => a + b, 0));
          const totalH = Math.min(areaH - 12, rowHeights.reduce((a, b) => a + b, 0));
          const scaleX = totalW / Math.max(1, colWidths.reduce((a, b) => a + b, 0));
          const scaleY = totalH / Math.max(1, rowHeights.reduce((a, b) => a + b, 0));

          const pos = tbl.position || 'top_right';
          let startX = areaX + areaW - totalW - 10;
          if (pos.endsWith('left')) startX = areaX + 10;
          else if (pos.endsWith('center')) startX = areaX + (areaW - totalW) / 2;

          let startY = areaY + 10;
          if (pos.startsWith('middle')) startY = areaY + (areaH - totalH) / 2;
          else if (pos.startsWith('bottom')) startY = areaY + areaH - totalH - 10;

          ctx.save();
          ctx.fillStyle = tbl.bgcolor;
          ctx.beginPath();
          ctx.roundRect(startX, startY, totalW, totalH, 6);
          ctx.fill();
          ctx.clip();

          let cy = startY;
          for (let r = 0; r < tbl.rows; r++) {
            const rh = rowHeights[r] * scaleY;
            let cx = startX;
            for (let c = 0; c < tbl.columns; c++) {
              const cw = colWidths[c] * scaleX;
              const cell = tbl.cells[r]?.[c];
              if (cell?.bgcolor) {
                ctx.fillStyle = cell.bgcolor;
                ctx.fillRect(cx, cy, cw, rh);
              }
              if (tbl.borderWidth > 0) {
                ctx.strokeStyle = tbl.borderColor;
                ctx.lineWidth = tbl.borderWidth;
                ctx.strokeRect(cx, cy, cw, rh);
              }
              if (cell && cell.text) {
                const fpx = sizeToPx(cell.textSize);
                ctx.font = `600 ${fpx}px "JetBrains Mono", "IBM Plex Sans Arabic", sans-serif`;
                ctx.fillStyle = cell.textColor || '#F8FAFC';
                ctx.textBaseline = 'middle';
                const ha = cell.textHalign || 'center';
                ctx.textAlign = ha;
                const tx = ha === 'left' ? cx + 7 : ha === 'right' ? cx + cw - 7 : cx + cw / 2;
                ctx.fillText(cell.text, tx, cy + rh / 2, Math.max(12, cw - 10));
              }
              cx += cw;
            }
            cy += rh;
          }
          ctx.restore();

          if (tbl.frameWidth > 0) {
            ctx.save();
            ctx.strokeStyle = tbl.frameColor;
            ctx.lineWidth = tbl.frameWidth;
            ctx.beginPath();
            ctx.roundRect(startX, startY, totalW, totalH, 6);
            ctx.stroke();
            ctx.restore();
          }
        }
      };

      for (const pScript of evaluatedPineScripts) {
        if (!pScript.overlay) continue;

        // 0. Overlay Plotcandles / Plotbars (e.g. Heikin Ashi / Custom Candles)
        if (pScript.plotcandles && pScript.plotcandles.length > 0) {
          drawPinePlotCandles(pScript.plotcandles, priceToY);
        }

        // 1. Boxes (e.g. FVG, Order Blocks, Supply/Demand)
        if (pScript.boxes && pScript.boxes.length > 0) {
          let boxFontSet = false;
          for (const bx of pScript.boxes) {
            const xLeft = bx.extend === 'left' || bx.extend === 'both' ? plotStartX : indexToX(bx.left) - slotW * 0.45;
            const xRight = bx.extend === 'right' || bx.extend === 'both' ? plotEndX : indexToX(bx.right) + slotW * 0.45;
            if (xRight < plotStartX || xLeft > plotEndX) continue;
            const yTop = priceToY(bx.top);
            const yBot = priceToY(bx.bottom);
            if ((yTop < -20 && yBot < -20) || (yTop > mainH + 20 && yBot > mainH + 20)) continue;
            const rx = Math.min(xLeft, xRight);
            const ry = Math.min(yTop, yBot);
            const rw = Math.max(2, Math.abs(xRight - xLeft));
            const rh = Math.max(2, Math.abs(yBot - yTop));
            ctx.fillStyle = bx.bgcolor;
            ctx.fillRect(rx, ry, rw, rh);
            if (bx.borderWidth > 0) {
              ctx.strokeStyle = bx.borderColor;
              ctx.lineWidth = bx.borderWidth;
              if (bx.borderStyle && bx.borderStyle !== 'solid') {
                applyDash(bx.borderStyle);
                ctx.strokeRect(rx, ry, rw, rh);
                ctx.setLineDash([]);
              } else {
                ctx.strokeRect(rx, ry, rw, rh);
              }
            }
            if (bx.text && rw >= 14 && rh >= 10) {
              ctx.fillStyle = bx.textColor || '#F8FAFC';
              if (!boxFontSet) {
                ctx.font = '600 10px "JetBrains Mono", "IBM Plex Sans Arabic", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                boxFontSet = true;
              }
              ctx.fillText(bx.text, rx + rw / 2, ry + rh / 2);
            }
          }
        }

        // 2. Fills between two plots
        if (pScript.fills && pScript.fills.length > 0) {
          const plotsById = new Map(pScript.plots.map((p) => [p.id, p]));
          for (const f of pScript.fills) {
            const p1 = plotsById.get(f.plot1Id);
            const p2 = plotsById.get(f.plot2Id);
            if (!p1 || !p2) continue;
            ctx.fillStyle = f.color;
            ctx.beginPath();
            let started = false;
            const validIdx: number[] = [];
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v1 = p1.values[i];
              const v2 = p2.values[i];
              if (v1 === null || v1 === undefined || v2 === null || v2 === undefined) continue;
              validIdx.push(i);
              const x = indexToX(i);
              const y = priceToY(v1);
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
            if (started && validIdx.length > 1) {
              for (let k = validIdx.length - 1; k >= 0; k--) {
                const idx = validIdx[k];
                ctx.lineTo(indexToX(idx), priceToY(p2.values[idx]!));
              }
              ctx.closePath();
              ctx.fill();
            }
          }
        }

        // 3. Plots & Hlines
        for (const pl of pScript.plots) {
          if (pl.isHline) {
            const hv = pl.values[0];
            if (hv === null || hv === undefined) continue;
            const y = priceToY(hv);
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth || 1;
            applyDash(pl.hlineStyle || 'dashed');
            ctx.beginPath();
            ctx.moveTo(plotStartX, y);
            ctx.lineTo(plotEndX, y);
            ctx.stroke();
            ctx.setLineDash([]);
            continue;
          }
          if (pl.style === 'histogram' || pl.style === 'columns') {
            const barW = Math.max(1.5, slotW * (pl.style === 'columns' ? 0.48 : 0.62));
            ctx.fillStyle = pl.color;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = priceToY(v);
              ctx.fillRect(x - barW / 2, Math.min(y, mainH), barW, Math.max(2, mainH - y));
            }
          } else if (pl.style === 'circles') {
            const rad = Math.max(2, pl.lineWidth * 1.4);
            ctx.fillStyle = pl.color;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              ctx.beginPath();
              ctx.arc(indexToX(i), priceToY(v), rad, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (pl.style === 'stepline') {
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth;
            ctx.beginPath();
            let prevX = 0;
            let prevY = 0;
            let started = false;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = priceToY(v);
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, prevY);
                ctx.lineTo(x, y);
              }
              prevX = x;
              prevY = y;
            }
            if (started && prevX > 0) ctx.stroke();
          } else {
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth;
            ctx.beginPath();
            let started = false;
            let firstX = 0;
            let lastX = 0;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = priceToY(v);
              if (!started) {
                ctx.moveTo(x, y);
                firstX = x;
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
              lastX = x;
            }
            ctx.stroke();
            if (pl.style === 'area' && started) {
              ctx.lineTo(lastX, mainH);
              ctx.lineTo(firstX, mainH);
              ctx.closePath();
              ctx.save();
              ctx.globalAlpha = 0.16;
              ctx.fillStyle = pl.color;
              ctx.fill();
              ctx.restore();
            }
          }
        }

        // 4. Lines (line.new)
        if (pScript.lines && pScript.lines.length > 0) {
          for (const ln of pScript.lines) {
            const minXIdx = Math.min(ln.x1, ln.x2);
            const maxXIdx = Math.max(ln.x1, ln.x2);
            if ((!ln.extend || ln.extend === 'none') && (maxXIdx < firstIdx - 2 || minXIdx > lastIdx + 2)) {
              continue;
            }
            if (ln.extend === 'left' && maxXIdx < firstIdx - 2) {
              // If extending left only and both anchors are left of viewport, line cannot enter viewport
              continue;
            }
            if (ln.extend === 'right' && minXIdx > lastIdx + 2) {
              continue;
            }
            let x1 = indexToX(ln.x1);
            let y1 = priceToY(ln.y1);
            let x2 = indexToX(ln.x2);
            let y2 = priceToY(ln.y2);
            const dx = x2 - x1;
            const dy = y2 - y1;
            if ((ln.extend === 'right' || ln.extend === 'both') && Math.abs(dx) > 0.01) {
              const slope = dy / dx;
              y2 = y1 + slope * (plotEndX - x1);
              x2 = plotEndX;
            }
            if ((ln.extend === 'left' || ln.extend === 'both') && Math.abs(dx) > 0.01) {
              const slope = dy / dx;
              y1 = y2 - slope * (x2 - plotStartX);
              x1 = plotStartX;
            }
            if (Math.max(x1, x2) < plotStartX || Math.min(x1, x2) > plotEndX) continue;
            if ((y1 < -40 && y2 < -40) || (y1 > mainH + 40 && y2 > mainH + 40)) continue;
            ctx.strokeStyle = ln.color;
            ctx.lineWidth = ln.width;
            const isDashed = ln.style === 'dashed' || ln.style === 'dotted';
            if (isDashed) applyDash(ln.style);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            if (isDashed) ctx.setLineDash([]);
          }
        }

        // 5. Labels (label.new)
        if (pScript.labels && pScript.labels.length > 0) {
          let lastFontSize = -1;
          let drawnLabels = 0;
          for (let li = pScript.labels.length - 1; li >= 0; li--) {
            if (drawnLabels >= 160) break;
            const lbl = pScript.labels[li];
            if (lbl.x < firstIdx - 2 || lbl.x > lastIdx + 2) continue;
            const y = priceToY(lbl.y);
            if (y < -36 || y > mainH + 36) continue;
            const x = indexToX(lbl.x);
            const fontSize = lbl.size === 'tiny' ? 9 : lbl.size === 'large' ? 12 : 10;
            if (fontSize !== lastFontSize) {
              ctx.font = `700 ${fontSize}px "JetBrains Mono", "IBM Plex Sans Arabic", sans-serif`;
              lastFontSize = fontSize;
            }
            const tw = ctx.measureText(lbl.text).width + 10;
            const th = fontSize + 7;
            const isDown = lbl.style === 'label_down';
            const isCenter = lbl.style === 'label_center' || lbl.style === 'none';
            const boxY = isCenter ? y - th / 2 : isDown ? y - th - 6 : y + 6;
            if (lbl.style !== 'none') {
              ctx.fillStyle = lbl.color;
              ctx.beginPath();
              ctx.roundRect(x - tw / 2, boxY, tw, th, 4);
              ctx.fill();
              if (!isCenter) {
                ctx.beginPath();
                if (isDown) {
                  ctx.moveTo(x - 4, boxY + th);
                  ctx.lineTo(x + 4, boxY + th);
                  ctx.lineTo(x, y);
                } else {
                  ctx.moveTo(x - 4, boxY);
                  ctx.lineTo(x + 4, boxY);
                  ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();
              }
            }
            ctx.fillStyle = lbl.textcolor || '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl.text, x, boxY + th / 2);
            drawnLabels++;
          }
        }

        // 6. Plotshape & Plotchar Signals
        for (const sig of pScript.signals) {
          if (sig.index < firstIdx || sig.index > lastIdx) continue;
          const c = displayCandles[sig.index];
          if (!c) continue;
          const x = indexToX(sig.index);
          const isSell = sig.type === 'sell' || sig.location === 'abovebar' || sig.location === 'top';
          let y = isSell ? priceToY(c.high) - 12 : priceToY(c.low) + 12;
          if (sig.location === 'top') y = 18;
          else if (sig.location === 'bottom') y = mainH - 18;
          else if (sig.location === 'absolute' && sig.price !== undefined) y = priceToY(sig.price);

          ctx.fillStyle = sig.color;
          ctx.strokeStyle = sig.color;
          const sh = sig.shape || (isSell ? 'triangledown' : 'triangleup');
          if (sh === 'char') {
            ctx.font = '700 12px "JetBrains Mono", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sig.charText || '★', x, y);
          } else if (sh === 'circle') {
            ctx.beginPath();
            ctx.arc(x, y, 4.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (sh === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(x, y - 5);
            ctx.lineTo(x + 5, y);
            ctx.lineTo(x, y + 5);
            ctx.lineTo(x - 5, y);
            ctx.closePath();
            ctx.fill();
          } else if (sh === 'cross' || sh === 'xcross') {
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (sh === 'xcross') {
              ctx.moveTo(x - 4, y - 4);
              ctx.lineTo(x + 4, y + 4);
              ctx.moveTo(x + 4, y - 4);
              ctx.lineTo(x - 4, y + 4);
            } else {
              ctx.moveTo(x - 4.5, y);
              ctx.lineTo(x + 4.5, y);
              ctx.moveTo(x, y - 4.5);
              ctx.lineTo(x, y + 4.5);
            }
            ctx.stroke();
          } else {
            ctx.beginPath();
            if (!isSell || sh === 'triangleup' || sh === 'arrowup' || sh === 'labelup') {
              ctx.moveTo(x, y - 5);
              ctx.lineTo(x - 4.5, y + 3);
              ctx.lineTo(x + 4.5, y + 3);
            } else {
              ctx.moveTo(x, y + 5);
              ctx.lineTo(x - 4.5, y - 3);
              ctx.lineTo(x + 4.5, y - 3);
            }
            ctx.closePath();
            ctx.fill();
          }
          if (sig.text && sh !== 'char') {
            ctx.fillStyle = sig.textcolor || sig.color;
            ctx.font = '700 9px "JetBrains Mono", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sig.text, x, isSell ? y - 10 : y + 11);
          }
        }

        // 7. Strategy Backtest Trade Entries & Exits
        if (pScript.strategyReport && pScript.strategyReport.trades.length > 0) {
          for (const tr of pScript.strategyReport.trades) {
            const inRange =
              (tr.entryIndex >= firstIdx && tr.entryIndex <= lastIdx) ||
              (tr.exitIndex >= firstIdx && tr.exitIndex <= lastIdx);
            if (!inRange) continue;
            const ex1 = indexToX(tr.entryIndex);
            const ey1 = priceToY(tr.entryPrice);
            const ex2 = indexToX(tr.exitIndex);
            const ey2 = priceToY(tr.exitPrice);

            ctx.save();
            ctx.strokeStyle = tr.pnl >= 0 ? 'rgba(8, 153, 129, 0.6)' : 'rgba(242, 54, 69, 0.6)';
            ctx.lineWidth = 1.25;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(ex1, ey1);
            ctx.lineTo(ex2, ey2);
            ctx.stroke();
            ctx.setLineDash([]);

            const isLong = tr.direction === 'long';
            ctx.fillStyle = isLong ? '#2962FF' : '#EC4899';
            ctx.beginPath();
            if (isLong) {
              ctx.moveTo(ex1, ey1 + 4);
              ctx.lineTo(ex1 - 5, ey1 + 12);
              ctx.lineTo(ex1 + 5, ey1 + 12);
            } else {
              ctx.moveTo(ex1, ey1 - 4);
              ctx.lineTo(ex1 - 5, ey1 - 12);
              ctx.lineTo(ex1 + 5, ey1 - 12);
            }
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = tr.pnl >= 0 ? '#089981' : '#F23645';
            ctx.beginPath();
            ctx.arc(ex2, ey2, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 8. Polylines (polyline.new)
        if (pScript.polylines && pScript.polylines.length > 0) {
          for (const poly of pScript.polylines) {
            drawPinePolyline(poly, priceToY);
          }
        }
      }

      // Compare Symbol Normalized Overlay (normalized relative to first visible bar)
      if (compareSymbol && compareCandles && compareCandles.length > 0 && displayCandles.length > 0) {
        const baseAnchor = displayCandles[firstIdx]?.close || 1;
        const cmpAnchorIdx = Math.min(firstIdx, compareCandles.length - 1);
        const cmpAnchor = compareCandles[cmpAnchorIdx]?.close || 1;

        ctx.save();
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        let startedCmp = false;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const cc = compareCandles[i];
          if (!cc) continue;
          const ratio = cc.close / cmpAnchor;
          const mappedPrice = baseAnchor * ratio;
          const x = indexToX(i);
          const y = priceToY(mappedPrice);
          if (!startedCmp) {
            ctx.moveTo(x, y);
            startedCmp = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Resolve barcolor overrides from active overlay custom scripts
      const barColorScripts = evaluatedPineScripts.filter(
        (p) => p.overlay && p.barcolors && p.barcolors.length > 0
      );
      const getBarColorOverride = (barIdx: number): string | null => {
        if (barColorScripts.length === 0) return null;
        let override: string | null = null;
        for (const pScript of barColorScripts) {
          const cVal = pScript.barcolors![barIdx];
          if (cVal) override = cVal;
        }
        return override;
      };

      // Candles / OHLC Bars / Line / Area
      if (chartType === 'line' || chartType === 'area') {
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let firstX = 0;
        let lastX = 0;
        let started = false;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const c = displayCandles[i];
          if (!c) continue;
          const x = indexToX(i);
          const y = priceToY(c.close);
          if (!started) {
            ctx.moveTo(x, y);
            firstX = x;
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
          lastX = x;
        }
        ctx.stroke();

        if (chartType === 'area' && started) {
          ctx.lineTo(lastX, mainH);
          ctx.lineTo(firstX, mainH);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, 0, 0, mainH);
          grad.addColorStop(0, colors.areaTop);
          grad.addColorStop(1, colors.areaBot);
          ctx.fillStyle = grad;
          ctx.fill();
        }
      } else if (chartType === 'bars') {
        const tickW = Math.max(2.5, Math.min(9, slotW * 0.38));
        ctx.lineWidth = Math.max(1.2, Math.min(2, slotW * 0.16));
        for (let i = firstIdx; i <= lastIdx; i++) {
          const c = displayCandles[i];
          if (!c) continue;
          const isFutureReplay =
            replaySelectingBar && replayCutIndex !== null && replayCutIndex !== undefined && i >= replayCutIndex;
          ctx.globalAlpha = isFutureReplay ? 0.25 : 1;
          const x = Math.round(indexToX(i)) + 0.5;
          const isUp = c.close >= c.open;
          const bc = getBarColorOverride(i);
          ctx.strokeStyle = bc || (isUp ? colors.up : colors.down);
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);
          ctx.beginPath();
          ctx.moveTo(x, yHigh);
          ctx.lineTo(x, yLow);
          ctx.moveTo(x - tickW, yOpen);
          ctx.lineTo(x, yOpen);
          ctx.moveTo(x, yClose);
          ctx.lineTo(x + tickW, yClose);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else {
        const bodyW = Math.max(1.5, Math.min(20, slotW * 0.72));
        for (let i = firstIdx; i <= lastIdx; i++) {
          const c = displayCandles[i];
          if (!c) continue;
          const isFutureReplay =
            replaySelectingBar && replayCutIndex !== null && replayCutIndex !== undefined && i >= replayCutIndex;
          ctx.globalAlpha = isFutureReplay ? 0.25 : 1;
          const x = indexToX(i);
          const isUp = chartSettings.colorBasedOnPrevClose
            ? i > 0
              ? c.close >= displayCandles[i - 1].close
              : c.close >= c.open
            : c.close >= c.open;
          const bc = getBarColorOverride(i);
          const color = bc || (isUp ? colors.up : colors.down);
          const wickColor = bc || (isUp
            ? chartSettings.upWickColor || color
            : chartSettings.downWickColor || color);
          const borderColor = bc || (isUp
            ? chartSettings.upBorderColor || color
            : chartSettings.downBorderColor || color);

          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);

          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(1.2, Math.abs(yClose - yOpen));

          if (chartSettings.showCandleWicks !== false) {
            ctx.strokeStyle = wickColor;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, yHigh);
            ctx.lineTo(Math.round(x) + 0.5, yLow);
            ctx.stroke();
          }

          if (chartType === 'hollow' && isUp) {
            if (chartSettings.showCandleBody !== false) {
              ctx.fillStyle = colors.bg;
              ctx.fillRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
            }
            if (chartSettings.showCandleBorders !== false) {
              ctx.strokeStyle = borderColor;
              ctx.lineWidth = 1.15;
              ctx.strokeRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
            }
          } else {
            if (chartSettings.showCandleBody !== false) {
              ctx.fillStyle = color;
              ctx.fillRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
            }
            if (chartSettings.showCandleBorders !== false && bodyW >= 2.5) {
              ctx.strokeStyle = borderColor;
              ctx.lineWidth = 1;
              ctx.strokeRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
            }
          }
        }
        ctx.globalAlpha = 1;
      }

      // Visible High & Low tags (TradingView rounded badges)
      if (chartSettings.showHighLowTags && highIdx >= 0 && displayCandles[highIdx]) {
        const hc = displayCandles[highIdx];
        const hx = indexToX(highIdx);
        const hy = priceToY(hc.high);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(plotEndX, hy);
        ctx.stroke();
        ctx.setLineDash([]);

        const label = t(lang, 'highTag');
        ctx.font = '500 11px "IBM Plex Sans Arabic", sans-serif';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = chartSettings.highTagColor || colors.tagBg;
        ctx.beginPath();
        ctx.roundRect(plotEndX - tw - 6, hy - 10, tw, 20, 4);
        ctx.fill();
        ctx.fillStyle = chartSettings.highTagColor ? '#FFFFFF' : colors.tagText;
        ctx.textAlign = 'center';
        ctx.fillText(label, plotEndX - tw / 2 - 6, hy);
      }

      if (chartSettings.showHighLowTags && lowIdx >= 0 && displayCandles[lowIdx]) {
        const lc = displayCandles[lowIdx];
        const lx = indexToX(lowIdx);
        const ly = priceToY(lc.low);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(plotEndX, ly);
        ctx.stroke();
        ctx.setLineDash([]);

        const label = t(lang, 'lowTag');
        ctx.font = '500 11px "IBM Plex Sans Arabic", sans-serif';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = chartSettings.lowTagColor || colors.tagBg;
        ctx.beginPath();
        ctx.roundRect(plotEndX - tw - 6, ly - 10, tw, 20, 4);
        ctx.fill();
        ctx.fillStyle = chartSettings.lowTagColor ? '#FFFFFF' : colors.tagText;
        ctx.textAlign = 'center';
        ctx.fillText(label, plotEndX - tw / 2 - 6, ly);
      }

      // Price Alerts
      if (chartSettings.showAlerts) {
        const symbolAlerts = alerts.filter(
          (a) => a.symbol === meta.symbol && (!chartSettings.activeAlertsOnly || a.active)
        );
        const aColor = chartSettings.alertLineColor || '#F59E0B';
        for (const alert of symbolAlerts) {
          const y = priceToY(alert.targetPrice);
          if (y < 0 || y > mainH) continue;
          ctx.strokeStyle = aColor;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(plotStartX, y);
          ctx.lineTo(plotEndX, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const tagText = `Alert ${formatPrice(alert.targetPrice, effectivePrecision)}`;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          const tw = ctx.measureText(tagText).width + 12;
          ctx.fillStyle = `${aColor}2E`;
          ctx.fillRect(plotStartX + 10, y - 18, tw, 16);
          ctx.fillStyle = aColor;
          ctx.textAlign = 'left';
          ctx.fillText(tagText, plotStartX + 16, y - 10);
        }
      }

      // Open Paper Trading Positions
      const currentLastPrice = displayCandles[displayCandles.length - 1]?.close ?? meta.basePrice;
      if (chartSettings.showPositions) {
        const symbolPositions = positions.filter((p) => p.symbol === meta.symbol);
        for (const pos of symbolPositions) {
          const yEntry = priceToY(pos.entryPrice);
          const posColor = pos.side === 'long' ? colors.up : colors.down;
          const diff =
            pos.side === 'long'
              ? currentLastPrice - pos.entryPrice
              : pos.entryPrice - currentLastPrice;
          const pnl = diff * pos.qty;
          const pct = (diff / Math.max(pos.entryPrice, 1e-9)) * 100;
          const ticks = Math.round(diff / Math.pow(10, -effectivePrecision));
          const pnlStr =
            chartSettings.pnlDisplayMode === 'percent'
              ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
              : chartSettings.pnlDisplayMode === 'ticks'
                ? `${ticks >= 0 ? '+' : ''}${ticks}t`
                : `${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}`;

          if (yEntry >= 0 && yEntry <= mainH) {
            ctx.strokeStyle = posColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(plotStartX, yEntry);
            ctx.lineTo(plotEndX, yEntry);
            ctx.stroke();

            const label = chartSettings.showPnL
              ? `${pos.side.toUpperCase()} ${pos.qty} · ${pnlStr}`
              : `${pos.side.toUpperCase()} ${pos.qty}`;
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 14;
            ctx.fillStyle = posColor;
            ctx.fillRect(plotStartX + 10, yEntry - 19, tw, 18);
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'left';
            ctx.fillText(label, plotStartX + 17, yEntry - 10);
          }

          if (chartSettings.showBrackets !== false && pos.takeProfit !== undefined) {
            const yTp = priceToY(pos.takeProfit);
            if (yTp >= 0 && yTp <= mainH) {
              ctx.strokeStyle = colors.up;
              ctx.lineWidth = 1.25;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(plotStartX, yTp);
              ctx.lineTo(plotEndX, yTp);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = colors.up;
              ctx.font = '600 10px "JetBrains Mono", monospace';
              ctx.fillText(`TP ${formatPrice(pos.takeProfit, effectivePrecision)}`, plotStartX + 10, yTp - 7);
            }
          }

          if (chartSettings.showBrackets !== false && pos.stopLoss !== undefined) {
            const ySl = priceToY(pos.stopLoss);
            if (ySl >= 0 && ySl <= mainH) {
              ctx.strokeStyle = colors.down;
              ctx.lineWidth = 1.25;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(plotStartX, ySl);
              ctx.lineTo(plotEndX, ySl);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = colors.down;
              ctx.font = '600 10px "JetBrains Mono", monospace';
              ctx.fillText(`SL ${formatPrice(pos.stopLoss, effectivePrecision)}`, plotStartX + 10, ySl - 7);
            }
          }
        }
      }

      // PrevClose Dotted Line (TradingView charcoal reference line)
      if (typeof prevClose === 'number' && Number.isFinite(prevClose)) {
        const yPrev = priceToY(prevClose);
        if (yPrev >= 0 && yPrev <= mainH) {
          ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(67, 70, 81, 0.35)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(plotStartX, yPrev);
          ctx.lineTo(plotEndX, yPrev);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Last Price Dotted Line
      const lastCandle = displayCandles[displayCandles.length - 1];
      if (lastCandle && chartSettings.symbolLabelMode === 'value_line') {
        const yLast = priceToY(lastCandle.close);
        const lastColor =
          chartSettings.showBidAsk && !replayActive
            ? '#2962FF'
            : lastCandle.close >= lastCandle.open
              ? colors.up
              : colors.down;
        if (yLast >= 0 && yLast <= mainH) {
          ctx.strokeStyle = lastColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(plotStartX, yLast);
          ctx.lineTo(plotEndX, yLast);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Pine v6 Tables (foreground HUD on main chart)
      const pineTableTop = plotW < 760 ? 10 : 34;
      for (const pScript of evaluatedPineScripts) {
        if (!pScript.overlay || !pScript.tables || pScript.tables.length === 0) continue;
        drawPineTables(
          pScript.tables,
          plotStartX,
          pineTableTop,
          plotW,
          Math.max(80, mainH - pineTableTop - 12)
        );
      }

      ctx.restore();

      // Price Axis PrevClose / High / Low / Current / Bid-Ask Tags (de-overlapped matching TradingView)
      const yLastBadge = lastCandle ? Math.max(16, Math.min(mainH - 48, priceToY(lastCandle.close))) : -999;

      let resolvedAskY: number | null = null;
      let resolvedBidY: number | null = null;
      let computedAskPrice = 0;
      let computedBidPrice = 0;
      if (lastCandle && chartSettings.showBidAsk) {
        const fallbackSpread = Math.max(
          lastCandle.close * (meta.category === 'forex' ? 0.00018 : 0.00012),
          Math.pow(10, -effectivePrecision)
        );
        const hasRealBidAsk =
          !replayActive &&
          typeof liveBid === 'number' &&
          Number.isFinite(liveBid) &&
          typeof liveAsk === 'number' &&
          Number.isFinite(liveAsk) &&
          liveAsk >= liveBid;
        computedAskPrice = hasRealBidAsk ? liveAsk : lastCandle.close + fallbackSpread * 0.5;
        computedBidPrice = hasRealBidAsk ? liveBid : lastCandle.close - fallbackSpread * 0.5;
        resolvedAskY = Math.max(12, Math.min(mainH - 42, Math.min(priceToY(computedAskPrice), yLastBadge - 25)));
        resolvedBidY = Math.max(yLastBadge + 27, Math.min(mainH - 12, priceToY(computedBidPrice)));
      }

      const isClearOfPriorityTags = (cy: number) =>
        Math.abs(cy - yLastBadge) > 24 &&
        (resolvedAskY === null || Math.abs(cy - resolvedAskY) > 20) &&
        (resolvedBidY === null || Math.abs(cy - resolvedBidY) > 20);

      if (typeof prevClose === 'number' && Number.isFinite(prevClose)) {
        const yPrev = priceToY(prevClose);
        if (yPrev >= 10 && yPrev <= mainH - 10 && isClearOfPriorityTags(yPrev)) {
          ctx.fillStyle = '#434651';
          ctx.fillRect(axisX + 1, yPrev - 10, PRICE_AXIS_WIDTH - 2, 20);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 ${scaleFontPx}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'left';
          ctx.fillText(formatPrice(prevClose, effectivePrecision), axisX + 6, yPrev);
        }
      }

      if (chartSettings.showHighLowTags && highIdx >= 0 && displayCandles[highIdx]) {
        const hy = priceToY(displayCandles[highIdx].high);
        if (hy >= 10 && hy <= mainH - 10 && isClearOfPriorityTags(hy)) {
          ctx.fillStyle = chartSettings.highTagColor || colors.tagBg;
          ctx.fillRect(axisX + 1, hy - 10, PRICE_AXIS_WIDTH - 2, 20);
          ctx.fillStyle = chartSettings.highTagColor ? '#FFFFFF' : colors.tagText;
          ctx.font = `500 ${scaleFontPx}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'left';
          ctx.fillText(formatPrice(displayCandles[highIdx].high, effectivePrecision), axisX + 6, hy);
        }
      }

      if (chartSettings.showHighLowTags && lowIdx >= 0 && displayCandles[lowIdx]) {
        const ly = priceToY(displayCandles[lowIdx].low);
        if (ly >= 10 && ly <= mainH - 10 && isClearOfPriorityTags(ly)) {
          ctx.fillStyle = chartSettings.lowTagColor || colors.tagBg;
          ctx.fillRect(axisX + 1, ly - 10, PRICE_AXIS_WIDTH - 2, 20);
          ctx.fillStyle = chartSettings.lowTagColor ? '#FFFFFF' : colors.tagText;
          ctx.font = `500 ${scaleFontPx}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'left';
          ctx.fillText(formatPrice(displayCandles[lowIdx].low, effectivePrecision), axisX + 6, ly);
        }
      }

      if (lastCandle && chartSettings.showBidAsk && resolvedAskY !== null && resolvedBidY !== null) {
        const rawAskY = priceToY(computedAskPrice);
        const rawBidY = priceToY(computedBidPrice);
        const askCol = chartSettings.askColor || colors.down;
        const bidCol = chartSettings.bidColor || '#2962FF';

        // Subtle Bid/Ask horizontal price lines on plot area
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotStartX, 0, plotW, mainH);
        ctx.clip();
        if (rawAskY >= 0 && rawAskY <= mainH) {
          ctx.strokeStyle = askCol;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(plotStartX, rawAskY);
          ctx.lineTo(plotEndX, rawAskY);
          ctx.stroke();
        }
        if (rawBidY >= 0 && rawBidY <= mainH) {
          ctx.strokeStyle = bidCol;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(plotStartX, rawBidY);
          ctx.lineTo(plotEndX, rawBidY);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();

        const askY = resolvedAskY;
        const bidY = resolvedBidY;

        const askLabel = t(lang, 'askTag');
        ctx.font = '500 10px "IBM Plex Sans Arabic", sans-serif';
        const askW = ctx.measureText(askLabel).width + 12;
        ctx.fillStyle = askCol;
        if (isLeftAxis) {
          ctx.beginPath();
          ctx.roundRect(plotStartX + 2, askY - 9, askW, 18, 3);
          ctx.fill();
          ctx.fillRect(axisX + 1, askY - 9, PRICE_AXIS_WIDTH - 2, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(askLabel, plotStartX + 2 + askW / 2, askY);
        } else {
          ctx.beginPath();
          ctx.roundRect(plotW - askW - 2, askY - 9, askW, 18, 3);
          ctx.fill();
          ctx.fillRect(axisX + 1, askY - 9, PRICE_AXIS_WIDTH - 2, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(askLabel, plotW - askW / 2 - 2, askY);
        }
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(formatPrice(computedAskPrice, effectivePrecision), axisX + 6, askY);

        const bidLabel = t(lang, 'bidTag');
        ctx.font = '500 10px "IBM Plex Sans Arabic", sans-serif';
        const bidW = ctx.measureText(bidLabel).width + 12;
        ctx.fillStyle = bidCol;
        if (isLeftAxis) {
          ctx.beginPath();
          ctx.roundRect(plotStartX + 2, bidY - 9, bidW, 18, 3);
          ctx.fill();
          ctx.fillRect(axisX + 1, bidY - 9, PRICE_AXIS_WIDTH - 2, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(bidLabel, plotStartX + 2 + bidW / 2, bidY);
        } else {
          ctx.beginPath();
          ctx.roundRect(plotW - bidW - 2, bidY - 9, bidW, 18, 3);
          ctx.fill();
          ctx.fillRect(axisX + 1, bidY - 9, PRICE_AXIS_WIDTH - 2, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(bidLabel, plotW - bidW / 2 - 2, bidY);
        }
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(formatPrice(computedBidPrice, effectivePrecision), axisX + 6, bidY);
      }

      // Right-axis SL / Entry / TP badges for selected or active position drawings (PDF 1 pp 1-3)
      if (!hideDrawings) {
        const posDrawings = drawings.filter(
          (d): d is Extract<DrawingObject, { type: 'longpos' | 'shortpos' }> =>
            (d.type === 'longpos' || d.type === 'shortpos') &&
            isDrawingVisibleOnTimeframe(d, timeframe) &&
            d.showPriceLabel !== false
        );
        for (const pd of posDrawings) {
          const badges: Array<{ price: number; bg: string }> = [
            { price: pd.stopPrice, bg: pd.stopColor || '#F23645' },
            { price: pd.entry.price, bg: pd.lineColor || '#787B86' },
            { price: pd.targetPrice, bg: pd.targetColor || '#089981' },
          ];
          for (const b of badges) {
            const by = priceToY(b.price);
            if (by < 10 || by > mainH - 10) continue;
            ctx.fillStyle = b.bg;
            ctx.fillRect(axisX + 1, by - 9, PRICE_AXIS_WIDTH - 2, 18);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `600 ${scaleFontPx}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(formatPrice(b.price, effectivePrecision), axisX + 6, by);
          }
        }
      }

      // Sub-panes (RSI, MACD, StochRSI, ATR)
      let currentTop = mainH;
      if (indicators.rsi) {
        const top = currentTop;
        currentTop += paneH;

        ctx.strokeStyle = colors.axisBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, top + 0.5);
        ctx.lineTo(size.width, top + 0.5);
        ctx.stroke();

        const rsiToY = (val: number) => top + 10 + ((100 - val) / 100) * (paneH - 20);
        const obLvl = indicatorParams.rsi.overbought;
        const osLvl = indicatorParams.rsi.oversold;
        ctx.fillStyle = 'rgba(168, 85, 247, 0.06)';
        ctx.fillRect(0, rsiToY(obLvl), plotW, rsiToY(osLvl) - rsiToY(obLvl));

        for (const lvl of [obLvl, osLvl]) {
          const y = rsiToY(lvl);
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(plotW, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = colors.axisText;
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(String(lvl), plotW + 7, y);
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, top, plotW, paneH);
        ctx.clip();
        ctx.strokeStyle = indicatorParams.rsi.color;
        ctx.lineWidth = indicatorParams.rsi.lineWidth;
        ctx.beginPath();
        let started = false;
        let lastVal: number | null = null;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const v = computed.rsi[i];
          if (v === null || v === undefined) continue;
          lastVal = v;
          const x = indexToX(i);
          const y = rsiToY(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = indicatorParams.rsi.color;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`RSI(${indicatorParams.rsi.length}) ${lastVal !== null ? lastVal.toFixed(1) : '—'}`, 10, top + 12);
      }

      if (indicators.macd) {
        const top = currentTop;
        currentTop += paneH;

        ctx.strokeStyle = colors.axisBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, top + 0.5);
        ctx.lineTo(size.width, top + 0.5);
        ctx.stroke();

        let maxAbs = 0;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const m = computed.macd[i];
          if (!m) continue;
          if (m.macd !== null) maxAbs = Math.max(maxAbs, Math.abs(m.macd));
          if (m.signal !== null) maxAbs = Math.max(maxAbs, Math.abs(m.signal));
          if (m.histogram !== null) maxAbs = Math.max(maxAbs, Math.abs(m.histogram));
        }
        if (maxAbs === 0) maxAbs = 1;

        const midY = top + paneH / 2;
        const valToY = (v: number) => midY - (v / (maxAbs * 1.15)) * (paneH / 2 - 12);

        ctx.strokeStyle = colors.grid;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(plotW, midY);
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, top, plotW, paneH);
        ctx.clip();

        const barW = Math.max(1.5, slotW * 0.58);
        for (let i = firstIdx; i <= lastIdx; i++) {
          const m = computed.macd[i];
          if (!m || m.histogram === null) continue;
          const x = indexToX(i);
          const yVal = valToY(m.histogram);
          ctx.fillStyle = m.histogram >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)';
          ctx.fillRect(x - barW / 2, Math.min(midY, yVal), barW, Math.max(1, Math.abs(yVal - midY)));
        }

        const drawMacdLine = (
          picker: (p: { macd: number | null; signal: number | null }) => number | null,
          stroke: string
        ) => {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          let started = false;
          for (let i = firstIdx; i <= lastIdx; i++) {
            const p = computed.macd[i];
            const val = p ? picker(p) : null;
            if (val === null) continue;
            const x = indexToX(i);
            const y = valToY(val);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };

        drawMacdLine((p) => p.macd, indicatorParams.macd.macdColor);
        drawMacdLine((p) => p.signal, indicatorParams.macd.signalColor);

        ctx.restore();

        ctx.fillStyle = indicatorParams.macd.macdColor;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`MACD(${indicatorParams.macd.fast},${indicatorParams.macd.slow},${indicatorParams.macd.signal})`, 10, top + 12);
      }

      if (indicators.stochRsi) {
        const top = currentTop;
        currentTop += paneH;

        ctx.strokeStyle = colors.axisBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, top + 0.5);
        ctx.lineTo(size.width, top + 0.5);
        ctx.stroke();

        const stochToY = (val: number) => top + 10 + ((100 - val) / 100) * (paneH - 20);
        ctx.fillStyle = 'rgba(41, 98, 255, 0.05)';
        ctx.fillRect(0, stochToY(80), plotW, stochToY(20) - stochToY(80));

        for (const lvl of [80, 20]) {
          const y = stochToY(lvl);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(plotW, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = colors.axisText;
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(String(lvl), plotW + 7, y);
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, top, plotW, paneH);
        ctx.clip();

        const drawStochLine = (picker: (p: { k: number | null; d: number | null }) => number | null, stroke: string) => {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          let started = false;
          for (let i = firstIdx; i <= lastIdx; i++) {
            const pt = computed.stochRsi[i];
            const val = pt ? picker(pt) : null;
            if (val === null) continue;
            const x = indexToX(i);
            const y = stochToY(val);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };

        drawStochLine((p) => p.k, indicatorParams.stochRsi.kColor);
        drawStochLine((p) => p.d, indicatorParams.stochRsi.dColor);
        ctx.restore();

        const lastPt = computed.stochRsi[computed.stochRsi.length - 1];
        ctx.fillStyle = indicatorParams.stochRsi.kColor;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `StochRSI(${indicatorParams.stochRsi.rsiLen},${indicatorParams.stochRsi.kSmooth},${indicatorParams.stochRsi.dSmooth}) ${lastPt?.k !== null && lastPt?.k !== undefined ? lastPt.k.toFixed(1) : '—'}`,
          10,
          top + 12
        );
      }

      if (indicators.atr) {
        const top = currentTop;
        currentTop += paneH;

        ctx.strokeStyle = colors.axisBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, top + 0.5);
        ctx.lineTo(size.width, top + 0.5);
        ctx.stroke();

        let minAtr = Infinity;
        let maxAtr = -Infinity;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const v = computed.atr[i];
          if (v === null || v === undefined) continue;
          if (v < minAtr) minAtr = v;
          if (v > maxAtr) maxAtr = v;
        }
        if (!Number.isFinite(minAtr) || !Number.isFinite(maxAtr) || minAtr === maxAtr) {
          minAtr = 0;
          maxAtr = 1;
        }
        const atrSpan = Math.max(maxAtr - minAtr, 1e-9);
        const atrToY = (v: number) => top + paneH - 10 - ((v - minAtr) / atrSpan) * (paneH - 24);

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, top, plotW, paneH);
        ctx.clip();
        ctx.strokeStyle = indicatorParams.atr.color;
        ctx.lineWidth = indicatorParams.atr.lineWidth;
        ctx.beginPath();
        let started = false;
        let lastAtr: number | null = null;
        for (let i = firstIdx; i <= lastIdx; i++) {
          const v = computed.atr[i];
          if (v === null || v === undefined) continue;
          lastAtr = v;
          const x = indexToX(i);
          const y = atrToY(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = indicatorParams.atr.color;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `ATR(${indicatorParams.atr.length}) ${lastAtr !== null ? formatPrice(lastAtr, meta.precision) : '—'}`,
          10,
          top + 12
        );
      }

      // Dynamic Pine Script Sub-Panes (overlay = false)
      for (const pScript of evaluatedPineScripts) {
        if (
          pScript.overlay ||
          (pScript.plots.length === 0 &&
            (pScript.plotcandles?.length ?? 0) === 0 &&
            (pScript.polylines?.length ?? 0) === 0 &&
            !pScript.bgcolors?.some(Boolean))
        )
          continue;
        const top = currentTop;
        currentTop += paneH;

        ctx.strokeStyle = colors.axisBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, top + 0.5);
        ctx.lineTo(size.width, top + 0.5);
        ctx.stroke();

        let minP = Infinity;
        let maxP = -Infinity;
        for (const pl of pScript.plots) {
          for (let i = firstIdx; i <= lastIdx; i++) {
            const v = pl.values[i];
            if (v === null || v === undefined || !Number.isFinite(v)) continue;
            if (v < minP) minP = v;
            if (v > maxP) maxP = v;
          }
        }
        if (pScript.plotcandles) {
          for (const pc of pScript.plotcandles) {
            for (let i = firstIdx; i <= lastIdx; i++) {
              const b = pc.bars[i];
              if (!b) continue;
              if (b.low !== null && b.low < minP) minP = b.low;
              if (b.high !== null && b.high > maxP) maxP = b.high;
            }
          }
        }
        if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP === maxP) {
          minP = 0;
          maxP = 1;
        }
        const pSpan = Math.max(maxP - minP, 1e-9);
        const valToY = (v: number) => top + paneH - 10 - ((v - minP) / pSpan) * (paneH - 24);

        ctx.save();
        ctx.beginPath();
        ctx.rect(plotStartX, top, plotW, paneH);
        ctx.clip();

        if (pScript.bgcolors && pScript.bgcolors.length > 0) {
          for (let i = firstIdx; i <= lastIdx; i++) {
            const bg = pScript.bgcolors[i];
            if (!bg) continue;
            ctx.fillStyle = bg;
            ctx.fillRect(indexToX(i) - slotW / 2, top, slotW + 0.6, paneH);
          }
        }

        if (pScript.fills && pScript.fills.length > 0) {
          const subPlotsById = new Map(pScript.plots.map((p) => [p.id, p]));
          for (const f of pScript.fills) {
            const p1 = subPlotsById.get(f.plot1Id);
            const p2 = subPlotsById.get(f.plot2Id);
            if (!p1 || !p2) continue;
            ctx.fillStyle = f.color;
            ctx.beginPath();
            let started = false;
            const validIdx: number[] = [];
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v1 = p1.values[i];
              const v2 = p2.values[i];
              if (v1 === null || v1 === undefined || v2 === null || v2 === undefined) continue;
              validIdx.push(i);
              const x = indexToX(i);
              const y = valToY(v1);
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
            if (started && validIdx.length > 1) {
              for (let k = validIdx.length - 1; k >= 0; k--) {
                const idx = validIdx[k];
                ctx.lineTo(indexToX(idx), valToY(p2.values[idx]!));
              }
              ctx.closePath();
              ctx.fill();
            }
          }
        }

        for (const pl of pScript.plots) {
          if (pl.isHline) {
            const hv = pl.values[0];
            if (hv === null || hv === undefined) continue;
            const y = valToY(hv);
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth || 1;
            applyDash(pl.hlineStyle || 'dashed');
            ctx.beginPath();
            ctx.moveTo(plotStartX, y);
            ctx.lineTo(plotEndX, y);
            ctx.stroke();
            ctx.setLineDash([]);
            continue;
          }
          if (pl.style === 'histogram' || pl.style === 'columns') {
            const zeroY = valToY(Math.min(maxP, Math.max(minP, 0)));
            const barW = Math.max(1.5, slotW * (pl.style === 'columns' ? 0.45 : 0.58));
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = valToY(v);
              ctx.fillStyle = v >= 0 ? 'rgba(8, 153, 129, 0.68)' : 'rgba(242, 54, 69, 0.68)';
              ctx.fillRect(x - barW / 2, Math.min(zeroY, y), barW, Math.max(1, Math.abs(y - zeroY)));
            }
          } else if (pl.style === 'circles') {
            ctx.fillStyle = pl.color;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              ctx.beginPath();
              ctx.arc(indexToX(i), valToY(v), Math.max(2, pl.lineWidth * 1.2), 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (pl.style === 'stepline') {
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth;
            ctx.beginPath();
            let prevY = 0;
            let started = false;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = valToY(v);
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, prevY);
                ctx.lineTo(x, y);
              }
              prevY = y;
            }
            ctx.stroke();
          } else {
            ctx.strokeStyle = pl.color;
            ctx.lineWidth = pl.lineWidth;
            ctx.beginPath();
            let started = false;
            let firstX = 0;
            let lastX = 0;
            for (let i = firstIdx; i <= lastIdx; i++) {
              const v = pl.values[i];
              if (v === null || v === undefined) continue;
              const x = indexToX(i);
              const y = valToY(v);
              if (!started) {
                ctx.moveTo(x, y);
                firstX = x;
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
              lastX = x;
            }
            ctx.stroke();
            if (pl.style === 'area' && started) {
              ctx.lineTo(lastX, top + paneH);
              ctx.lineTo(firstX, top + paneH);
              ctx.closePath();
              ctx.save();
              ctx.globalAlpha = 0.14;
              ctx.fillStyle = pl.color;
              ctx.fill();
              ctx.restore();
            }
          }
        }
        if (pScript.plotcandles && pScript.plotcandles.length > 0) {
          drawPinePlotCandles(pScript.plotcandles, valToY);
        }
        if (pScript.polylines && pScript.polylines.length > 0) {
          for (const poly of pScript.polylines) {
            drawPinePolyline(poly, valToY);
          }
        }
        if (pScript.tables && pScript.tables.length > 0) {
          drawPineTables(pScript.tables, plotStartX, top + 14, plotW, Math.max(40, paneH - 18));
        }
        ctx.restore();

        ctx.fillStyle = pScript.plots[0]?.color ?? '#2962FF';
        ctx.font = '600 10px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif';
        ctx.textAlign = 'left';
        const lastPlotVal = pScript.plots[0]?.values[pScript.plots[0].values.length - 1];
        ctx.fillText(
          `${pScript.name} ${lastPlotVal !== null && lastPlotVal !== undefined ? lastPlotVal.toFixed(2) : ''}`,
          plotStartX + 10,
          top + 12
        );
      }

      // Axis border lines
      const axisLineX = isLeftAxis ? PRICE_AXIS_WIDTH - 0.5 : plotW + 0.5;
      ctx.strokeStyle = colors.axisBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(axisLineX, 0);
      ctx.lineTo(axisLineX, timeAxisY);
      ctx.moveTo(0, timeAxisY + 0.5);
      ctx.lineTo(size.width, timeAxisY + 0.5);
      ctx.stroke();
    }, [
      size,
      isDark,
      lang,
      layout,
      displayCandles,
      compareCandles,
      compareSymbol,
      chartType,
      indicators,
      indicatorParams,
      evaluatedPineScripts,
      chartSettings,
      computed,
      alerts,
      positions,
      meta.precision,
      meta.symbol,
      meta.category,
      meta.displaySymbol,
      meta.nameAr,
      meta.nameEn,
      liveBid,
      liveAsk,
      prevClose,
      replayActive,
      replaySelectingBar,
      replayCutIndex,
      effectivePrecision,
      timeframe,
      percentScale,
      dragonImgReady,
    ]);

    // LAYER 2: Committed Drawings Canvas (fast redraws isolated from heavy candles/indicators)
    const redrawDrawingsCanvas = useCallback(() => {
      const canvas = drawingsCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(size.width * dpr);
      const targetH = Math.floor(size.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);

      if (hideDrawings) return;
      const { plotStartX, plotW, mainH } = layout;
      const skipId = draggingIdRef.current;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotStartX, 0, plotW, mainH);
      ctx.clip();
      for (const d of drawings) {
        if (d.id === skipId) continue;
        if (!isDrawingVisibleOnTimeframe(d, timeframe)) continue;
        drawSingleDrawing(ctx, d, false, d.id === selectedDrawingId);
      }
      ctx.restore();
    }, [
      size,
      layout,
      drawings,
      hideDrawings,
      selectedDrawingId,
      timeframe,
      imageTick,
      drawSingleDrawing,
    ]);

    useEffect(() => {
      redrawDrawingsCanvas();
    }, [redrawDrawingsCanvas]);

    // LAYER 3: 60fps Interactive Overlay Canvas (Crosshair, Countdown, Live Drawing Preview & Drag)
    const drawOverlay = useCallback(() => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(size.width * dpr);
      const targetH = Math.floor(size.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);

      const { isLeftAxis, plotStartX, plotEndX, axisX, plotW, mainH, indexToX, priceToY } = layout;
      const timeAxisY = size.height - TIME_AXIS_HEIGHT;

      // Live Last Price + Countdown Badge (runs smoothly without redrawing Base Canvas)
      const lastCandle = displayCandles[displayCandles.length - 1];
      if (lastCandle && chartSettings.symbolLabelMode !== 'hidden') {
        const nowSec = Math.floor(Date.now() / 1000);
        const stepSec = getTimeframeSeconds(timeframe);
        const detectedStep =
          displayCandles.length >= 2
            ? displayCandles[displayCandles.length - 1].time -
              displayCandles[displayCandles.length - 2].time
            : stepSec;
        const barStepSec = stepSec < 60 && detectedStep >= 60 ? detectedStep : stepSec;
        const elapsed = Math.max(0, nowSec - lastCandle.time);
        const nextCloseSec =
          lastCandle.time + (Math.floor(elapsed / barStepSec) + 1) * barStepSec;
        const countdown = formatCountdown(nextCloseSec - nowSec);
        const yLast = Math.max(16, Math.min(mainH - 48, priceToY(lastCandle.close)));
        const lastColor =
          chartSettings.showBidAsk && !replayActive
            ? '#2962FF'
            : lastCandle.close >= lastCandle.open
              ? chartSettings.upColor
              : chartSettings.downColor;

        const badgeH = chartSettings.showCountdown ? 30 : 20;
        ctx.fillStyle = lastColor;
        ctx.fillRect(axisX + 1, yLast - 14, PRICE_AXIS_WIDTH - 2, badgeH);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          formatPrice(lastCandle.close, effectivePrecision),
          axisX + 6,
          chartSettings.showCountdown ? yLast - 5 : yLast - 4
        );
        if (chartSettings.showCountdown) {
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillText(replayActive ? 'REPLAY' : countdown, axisX + 6, yLast + 9);
        }
      }

      // Selected Drawing Blue Price & Time Axis Highlight Badges (TradingView Selection Parity)
      const activeDrag = activeDragDrawingRef.current;
      const effectiveSelectedId = pendingSelectIdRef.current ?? selectedDrawingId;
      if (!hideDrawings && effectiveSelectedId) {
        const sel =
          activeDrag &&
          activeDrag.id === effectiveSelectedId &&
          isDrawingVisibleOnTimeframe(activeDrag, timeframe)
            ? activeDrag
            : drawings.find(
                (d) => d.id === effectiveSelectedId && isDrawingVisibleOnTimeframe(d, timeframe)
              );
        if (sel) {
          const selPrices: number[] = [];
          const selTimes: number[] = [];
          if (sel.type === 'hline') {
            selPrices.push(sel.price);
          } else if (sel.type === 'vline') {
            selTimes.push(sel.time);
          } else if (sel.type === 'longpos' || sel.type === 'shortpos') {
            selTimes.push(sel.entry.time, sel.endTime);
          } else if ('points' in sel && Array.isArray(sel.points)) {
            const cap = sel.type === 'brush' || sel.type === 'highlighter' ? 2 : sel.points.length;
            if (cap === 2 && sel.points.length >= 2) {
              selPrices.push(sel.points[0].price, sel.points[sel.points.length - 1].price);
              selTimes.push(sel.points[0].time, sel.points[sel.points.length - 1].time);
            } else {
              for (const pt of sel.points.slice(0, 8)) {
                selPrices.push(pt.price);
                selTimes.push(pt.time);
              }
            }
          } else if ('p1' in sel && 'p2' in sel) {
            selPrices.push(sel.p1.price);
            if (sel.type !== 'hray') selPrices.push(sel.p2.price);
            selTimes.push(sel.p1.time, sel.p2.time);
            if ('p3' in sel && sel.p3) {
              selPrices.push(sel.p3.price);
              selTimes.push(sel.p3.time);
            }
          } else if ('p1' in sel) {
            selPrices.push(sel.p1.price);
            selTimes.push(sel.p1.time);
          }

          ctx.save();
          // Price axis blue pills
          const placedPriceYs: number[] = [];
          for (const pVal of selPrices) {
            let py = priceToY(pVal);
            if (py < 8 || py > mainH - 8) continue;
            for (const prevY of placedPriceYs) {
              if (Math.abs(py - prevY) < 19) {
                py = prevY + (py >= prevY ? 19 : -19);
              }
            }
            py = Math.max(10, Math.min(mainH - 10, py));
            placedPriceYs.push(py);
            ctx.fillStyle = '#2962FF';
            ctx.fillRect(axisX + 1, py - 9, PRICE_AXIS_WIDTH - 2, 18);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(formatPrice(pVal, effectivePrecision), axisX + 6, py);
          }

          // Time axis blue pills
          const uniqueTimes = Array.from(new Set(selTimes));
          for (const tVal of uniqueTimes) {
            const tx = indexToX(layout.timeToIndex(tVal));
            if (tx < plotStartX - 12 || tx > plotEndX + 12) continue;
            const timeStr = formatAxisTimeLabel(tVal, timeframe, chartSettings, lang);
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const tw = ctx.measureText(timeStr).width + 14;
            const bx = Math.max(plotStartX + 2, Math.min(plotEndX - tw - 2, tx - tw / 2));
            ctx.fillStyle = '#2962FF';
            ctx.fillRect(bx, timeAxisY + 3, tw, TIME_AXIS_HEIGHT - 6);
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(timeStr, bx + tw / 2, timeAxisY + TIME_AXIS_HEIGHT / 2);
          }
          ctx.restore();
        }
      }

      const cur = cursorRef.current;

      // TradingView Scissor Cut Line Preview (Bar Replay Select Bar Mode)
      if (replaySelectingBar && displayCandles.length > 0) {
        const hoverIdx =
          cur && cur.x >= plotStartX && cur.x <= plotEndX
            ? Math.max(1, Math.min(displayCandles.length - 1, Math.round(layout.xToFloatIndex(cur.x))))
            : replayCutIndex !== null && replayCutIndex !== undefined
              ? Math.max(1, Math.min(displayCandles.length - 1, replayCutIndex))
              : Math.max(1, displayCandles.length - 40);
        const cutBar = displayCandles[hoverIdx];
        if (cutBar) {
          const cutX = Math.round(indexToX(hoverIdx)) + 0.5;
          const cutY =
            cur && cur.y >= 16 && cur.y <= mainH - 16
              ? cur.y
              : Math.max(24, Math.min(mainH - 24, priceToY(cutBar.close)));

          if (cutX >= plotStartX && cutX <= plotEndX) {
            ctx.save();
            // Horizontal dotted cut-level line across chart (matching TradingView screenshot)
            ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.55)';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(plotStartX, Math.round(cutY) + 0.5);
            ctx.lineTo(plotEndX, Math.round(cutY) + 0.5);
            ctx.stroke();
            ctx.setLineDash([]);

            // Vertical #2962FF solid Replay Cut Line
            ctx.strokeStyle = '#2962FF';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cutX, 0);
            ctx.lineTo(cutX, timeAxisY);
            ctx.stroke();

            // Crisp Scissor Badge directly on the cut line
            ctx.fillStyle = isDark ? '#0B0E14' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cutX, cutY, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2962FF';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Draw crisp vector scissors inside circle
            ctx.strokeStyle = isDark ? '#F1F5F9' : '#0F172A';
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            // Blades
            ctx.beginPath();
            ctx.moveTo(cutX - 4.5, cutY - 5.5);
            ctx.lineTo(cutX + 4.5, cutY + 4.5);
            ctx.moveTo(cutX + 4.5, cutY - 5.5);
            ctx.lineTo(cutX - 4.5, cutY + 4.5);
            ctx.stroke();
            // Finger loops
            ctx.fillStyle = isDark ? '#0B0E14' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cutX - 4.8, cutY + 5, 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cutX + 4.8, cutY + 5, 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Bottom time badge for cut candle
            const cutTimeLabel = formatAxisTimeLabel(cutBar.time, timeframe, chartSettings, lang);
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const ctw = ctx.measureText(cutTimeLabel).width + 16;
            const cbx = Math.max(plotStartX + 2, Math.min(plotEndX - ctw - 2, cutX - ctw / 2));
            ctx.fillStyle = '#2962FF';
            ctx.fillRect(cbx, timeAxisY + 3, ctw, TIME_AXIS_HEIGHT - 6);
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cutTimeLabel, cbx + ctw / 2, timeAxisY + TIME_AXIS_HEIGHT / 2);
            ctx.restore();
          }
        }
      }

      // Live Drawing Preview & Active Drag Drawing clipped to plot
      let cachedHoverPt: (ChartPoint & { snapped?: boolean }) | null = null;
      const pendingPts = pendingPointsRef.current;
      const brushPts = brushPointsRef.current;
      const showSingleClickPreview =
        pendingPts.length === 0 &&
        !activeDrag &&
        cur !== null &&
        cur.x >= plotStartX &&
        cur.x <= plotEndX &&
        cur.y <= mainH &&
        (activeTool === 'hline' || activeTool === 'vline' || activeTool === 'crossline');

      if (!hideDrawings && (brushPts?.length || pendingPts.length > 0 || activeDrag || showSingleClickPreview)) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotStartX, 0, plotW, mainH);
        ctx.clip();

        if (activeDrag && isDrawingVisibleOnTimeframe(activeDrag, timeframe)) {
          drawSingleDrawing(ctx, activeDrag, false, true);
          const eh = dragState.current.editHandle;
          if (eh && eh !== 'move') {
            let hx: number | null = null;
            let hy: number | null = null;
            if (eh === 'p1' && 'p1' in activeDrag) {
              hx = indexToX(layout.timeToIndex(activeDrag.p1.time));
              hy = priceToY(activeDrag.p1.price);
            } else if (eh === 'p2' && 'p2' in activeDrag) {
              hx = indexToX(layout.timeToIndex(activeDrag.p2.time));
              hy = activeDrag.type === 'hray' ? priceToY(activeDrag.p1.price) : priceToY(activeDrag.p2.price);
            } else if (eh === 'p3' && 'p3' in activeDrag && activeDrag.p3) {
              hx = indexToX(layout.timeToIndex(activeDrag.p3.time));
              hy = priceToY(activeDrag.p3.price);
            } else if (eh === 'channelOffset' && activeDrag.type === 'channel') {
              const x1 = indexToX(layout.timeToIndex(activeDrag.p1.time));
              const x2 = indexToX(layout.timeToIndex(activeDrag.p2.time));
              const y1b = priceToY(activeDrag.p1.price + activeDrag.offsetPrice);
              const y2b = priceToY(activeDrag.p2.price + activeDrag.offsetPrice);
              hx = (x1 + x2) * 0.5;
              hy = (y1b + y2b) * 0.5;
            } else if (activeDrag.type === 'longpos' || activeDrag.type === 'shortpos') {
              const x1 = indexToX(layout.timeToIndex(activeDrag.entry.time));
              const x2 = indexToX(layout.timeToIndex(activeDrag.endTime));
              const width = Math.max(92, Math.abs(x2 - x1));
              const leftX = Math.min(x1, x2);
              const rightX = leftX + width;
              if (eh === 'entry') {
                hx = leftX;
                hy = priceToY(activeDrag.entry.price);
              } else if (eh === 'endTime') {
                hx = rightX;
                hy = priceToY(activeDrag.entry.price);
              } else if (eh === 'target') {
                hx = leftX + width * 0.5;
                hy = priceToY(activeDrag.targetPrice);
              } else if (eh === 'stop') {
                hx = leftX + width * 0.5;
                hy = priceToY(activeDrag.stopPrice);
              }
            } else if (eh === 'rect_x1y2' && 'p1' in activeDrag && 'p2' in activeDrag) {
              hx = indexToX(layout.timeToIndex(activeDrag.p1.time));
              hy = priceToY(activeDrag.p2.price);
            } else if (eh === 'rect_x2y1' && 'p1' in activeDrag && 'p2' in activeDrag) {
              hx = indexToX(layout.timeToIndex(activeDrag.p2.time));
              hy = priceToY(activeDrag.p1.price);
            } else if (eh.startsWith('pt:') && 'points' in activeDrag && Array.isArray(activeDrag.points)) {
              const ptIdx = Number(eh.slice(3));
              const pt = activeDrag.points[ptIdx];
              if (pt) {
                hx = indexToX(layout.timeToIndex(pt.time));
                hy = priceToY(pt.price);
              }
            }
            if (hx !== null && hy !== null) {
              ctx.save();
              ctx.fillStyle = 'rgba(41, 98, 255, 0.18)';
              ctx.beginPath();
              ctx.arc(hx, hy, 22, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = 'rgba(41, 98, 255, 0.52)';
              ctx.lineWidth = 1.5;
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        if (brushPts && brushPts.length > 1) {
          drawSingleDrawing(
            ctx,
            {
              id: 'preview-brush',
              type: activeTool === 'highlighter' ? 'highlighter' : 'brush',
              points: brushPts,
              color: activeTool === 'highlighter' ? '#F59E0B' : '#2962FF',
              lineWidth: activeTool === 'highlighter' ? 4 : 2,
              opacity: activeTool === 'highlighter' ? 0.35 : 1,
            },
            true,
            false
          );
        } else if (showSingleClickPreview && cur) {
          cachedHoverPt = pointFromCoords(cur.x, cur.y);
          ctx.strokeStyle = 'rgba(41, 98, 255, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          if (activeTool === 'hline' || activeTool === 'crossline') {
            const py = priceToY(cachedHoverPt.price);
            ctx.moveTo(plotStartX, py);
            ctx.lineTo(plotEndX, py);
          }
          if (activeTool === 'vline' || activeTool === 'crossline') {
            const px = indexToX(layout.timeToIndex(cachedHoverPt.time));
            ctx.moveTo(px, 0);
            ctx.lineTo(px, mainH);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (pendingPts.length > 0 && cur && cur.x >= plotStartX && cur.x <= plotEndX && cur.y <= mainH) {
          cachedHoverPt = pointFromCoords(cur.x, cur.y);
          const stampKey = activeStamp ? `${activeStamp.kind}:${activeStamp.value}:${activeStamp.color}` : '';
          const cache = previewCacheRef.current;
          let previewDrawing: DrawingObject | null = null;
          if (
            cache &&
            cache.tool === activeTool &&
            cache.stampKey === stampKey &&
            cache.stepCount === pendingPts.length &&
            activeTool !== 'longpos' &&
            activeTool !== 'shortpos'
          ) {
            const cachedObj = cache.obj;
            if ('points' in cachedObj && Array.isArray(cachedObj.points)) {
              for (let pi = 0; pi < pendingPts.length; pi++) {
                cachedObj.points[pi] = pendingPts[pi];
              }
              cachedObj.points[pendingPts.length] = cachedHoverPt;
              cachedObj.points.length = pendingPts.length + 1;
              previewDrawing = cachedObj;
            } else if (cachedObj.type === 'channel') {
              cachedObj.p1 = pendingPts[0];
              if (pendingPts.length === 1) {
                cachedObj.p2 = cachedHoverPt;
                cachedObj.offsetPrice = 0;
              } else {
                cachedObj.p2 = pendingPts[1];
                const tSpan = cachedObj.p2.time - cachedObj.p1.time;
                const linePriceAtP3 =
                  Math.abs(tSpan) > 1e-6
                    ? cachedObj.p1.price +
                      ((cachedObj.p2.price - cachedObj.p1.price) * (cachedHoverPt.time - cachedObj.p1.time)) / tSpan
                    : cachedObj.p1.price;
                cachedObj.offsetPrice = cachedHoverPt.price - linePriceAtP3;
              }
              previewDrawing = cachedObj;
            } else if ('p1' in cachedObj && 'p2' in cachedObj) {
              cachedObj.p1 = pendingPts[0];
              cachedObj.p2 =
                activeTool === 'hray'
                  ? { time: cachedHoverPt.time, price: pendingPts[0].price }
                  : pendingPts[1] ?? cachedHoverPt;
              if ('p3' in cachedObj && pendingPts.length >= 2) {
                cachedObj.p3 = cachedHoverPt;
              }
              previewDrawing = cachedObj;
            }
          }
          if (!previewDrawing) {
            const built = buildDrawingFromPending(
              activeTool,
              [...pendingPts, cachedHoverPt],
              meta,
              activeStamp
            );
            if (built) {
              previewCacheRef.current = {
                tool: activeTool,
                stampKey,
                stepCount: pendingPts.length,
                obj: built,
              };
              previewDrawing = built;
            }
          }
          if (previewDrawing) {
            drawSingleDrawing(ctx, previewDrawing, true, false);
          }
          for (const pPt of pendingPts) {
            const px = indexToX(layout.timeToIndex(pPt.time));
            const py = priceToY(pPt.price);
            ctx.fillStyle = isDark ? '#0B0E14' : '#FFFFFF';
            ctx.strokeStyle = '#2962FF';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Crosshair + TradingView Precision Drawing Target Mode + Magnet Snap Indicator
      const isDrawingMode = activeTool !== 'crosshair';
      const isEditingDrawing = dragState.current.mode === 'editDrawing';
      if (!isEditingDrawing && cur && cur.x >= plotStartX && cur.x <= plotEndX && cur.y >= 0 && cur.y <= timeAxisY) {
        const snapIdx = Math.round(layout.xToFloatIndex(cur.x));
        const cx =
          isDrawingMode
            ? cur.x
            : snapIdx >= 0 && snapIdx < displayCandles.length
              ? indexToX(snapIdx)
              : cur.x;

        ctx.strokeStyle =
          isDrawingMode
            ? 'rgba(41, 98, 255, 0.55)'
            : chartSettings.crosshairColor ||
              (isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(51, 65, 85, 0.45)');
        ctx.lineWidth = isDrawingMode ? 1.1 : 1;
        ctx.setLineDash(isDrawingMode ? [] : [4, 4]);
        ctx.beginPath();
        ctx.moveTo(Math.round(cx) + 0.5, 0);
        ctx.lineTo(Math.round(cx) + 0.5, timeAxisY);
        ctx.moveTo(plotStartX, Math.round(cur.y) + 0.5);
        ctx.lineTo(plotEndX, Math.round(cur.y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);

        if (isDrawingMode && cur.y <= mainH) {
          ctx.save();
          ctx.strokeStyle = '#2962FF';
          ctx.lineWidth = 2;
          ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
          ctx.beginPath();
          ctx.arc(cx, cur.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2962FF';
          ctx.beginPath();
          ctx.arc(cx, cur.y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const crosshairBg =
          isDrawingMode || isEditingDrawing
            ? '#2962FF'
            : isDark
              ? '#1E293B'
              : '#0F172A';
        const crosshairText = '#FFFFFF';

        if (cur.y <= mainH) {
          const hoverPrice = layout.yToPrice(cur.y);
          ctx.fillStyle = isDark ? '#1E293B' : '#0F172A';
          ctx.fillRect(axisX + 1, cur.y - 10, PRICE_AXIS_WIDTH - 2, 20);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const tagStr = percentScale
            ? `${hoverPrice >= layout.percentAnchor ? '+' : ''}${(((hoverPrice - layout.percentAnchor) / Math.max(layout.percentAnchor, 1e-9)) * 100).toFixed(2)}%`
            : formatPrice(hoverPrice, effectivePrecision);
          ctx.fillText(tagStr, axisX + 6, cur.y);

          // Quick + Alert trigger pill on price axis hover
          const plusX = isLeftAxis ? plotStartX + 10 : plotEndX - 10;
          const nearAxis = isLeftAxis ? cur.x <= plotStartX + 28 : cur.x >= plotEndX - 28;
          if (chartSettings.showPlusButton !== false && onQuickAlertAtPrice && !isDrawingMode && nearAxis) {
            ctx.fillStyle = '#2962FF';
            ctx.beginPath();
            ctx.arc(plusX, cur.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '700 13px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('+', plusX, cur.y + 0.5);
          }

          if (magnetMode !== 'off' && isDrawingMode) {
            const pt = cachedHoverPt ?? pointFromCoords(cur.x, cur.y);
            if (pt.snapped) {
              const sx = indexToX(layout.timeToIndex(pt.time));
              const sy = priceToY(pt.price);
              ctx.fillStyle = '#2962FF';
              ctx.beginPath();
              ctx.arc(sx, sy, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
          }
        }

        const hoveredCandle =
          snapIdx >= 0 && snapIdx < displayCandles.length ? displayCandles[snapIdx] : null;
        if (hoveredCandle) {
          const timeText = formatAxisTimeLabel(hoveredCandle.time, timeframe, chartSettings, lang);
          ctx.font = '600 10px "JetBrains Mono", monospace';
          const tw = ctx.measureText(timeText).width + 16;
          const bx = Math.max(plotStartX + 2, Math.min(plotEndX - tw - 2, cx - tw / 2));
          ctx.fillStyle = crosshairBg;
          ctx.fillRect(bx, timeAxisY + 3, tw, TIME_AXIS_HEIGHT - 6);
          ctx.fillStyle = crosshairText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(timeText, bx + tw / 2, timeAxisY + TIME_AXIS_HEIGHT / 2);

          // Mobile Long-Press Crosshair Inspection Floating OHLC Badge (never occluded by finger)
          if (touchCrosshairActiveRef.current && cur.y <= mainH) {
            const pct = ((hoveredCandle.close - hoveredCandle.open) / Math.max(hoveredCandle.open, 1e-9)) * 100;
            const infoText = `O ${formatPrice(hoveredCandle.open, effectivePrecision)}  H ${formatPrice(hoveredCandle.high, effectivePrecision)}  L ${formatPrice(hoveredCandle.low, effectivePrecision)}  C ${formatPrice(hoveredCandle.close, effectivePrecision)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const pillW = Math.min(plotW - 16, ctx.measureText(infoText).width + 18);
            const pillX = plotStartX + Math.max(8, (plotW - pillW) / 2);
            ctx.fillStyle = isDark ? 'rgba(18, 23, 34, 0.94)' : 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(pillX, 8, pillW, 24);
            ctx.strokeStyle = '#2962FF';
            ctx.lineWidth = 1;
            ctx.strokeRect(pillX + 0.5, 8.5, pillW - 1, 23);
            ctx.fillStyle = hoveredCandle.close >= hoveredCandle.open ? '#089981' : '#F23645';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(infoText, pillX + pillW / 2, 20, pillW - 10);
          }
        }
      }
    }, [
      size,
      layout,
      displayCandles,
      timeframe,
      chartSettings,
      meta.precision,
      effectivePrecision,
      meta.basePrice,
      lang,
      hideDrawings,
      drawings,
      selectedDrawingId,
      activeTool,
      isDark,
      magnetMode,
      percentScale,
      replayActive,
      replaySelectingBar,
      replayCutIndex,
      onQuickAlertAtPrice,
      pointFromCoords,
      drawSingleDrawing,
      activeStamp,
      meta,
    ]);

    const drawOverlayRef = useRef(drawOverlay);
    drawOverlayRef.current = drawOverlay;

    const scheduleOverlayDraw = useCallback(() => {
      if (rafOverlayRef.current !== null) return;
      rafOverlayRef.current = requestAnimationFrame(() => {
        rafOverlayRef.current = null;
        drawOverlayRef.current();
      });
    }, []);

    const scheduleOverlayDrawRef = useRef(scheduleOverlayDraw);
    scheduleOverlayDrawRef.current = scheduleOverlayDraw;

    useEffect(() => {
      drawOverlay();
    }, [drawOverlay]);

    useEffect(() => {
      const timer = setInterval(() => {
        if (!interactingRef.current && dragState.current.mode === 'none' && !touchDrawingAimRef.current) {
          drawOverlayRef.current();
        }
      }, 1000);
      return () => {
        clearInterval(timer);
        if (rafOverlayRef.current !== null) cancelAnimationFrame(rafOverlayRef.current);
        if (viewportRafRef.current !== null) cancelAnimationFrame(viewportRafRef.current);
      };
    }, []);

    // Hit-test existing drawings when in Crosshair mode
    const hitTestDrawings = (
      x: number,
      y: number
    ): { id: string; handle: string; drawing: DrawingObject } | null => {
      if (hideDrawings) return null;
      const distToSegment = (
        px: number,
        py: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number
      ) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len2 = dx * dx + dy * dy;
        if (len2 === 0) return Math.hypot(px - x1, py - y1);
        let tProj = ((px - x1) * dx + (py - y1) * dy) / len2;
        tProj = Math.max(0, Math.min(1, tProj));
        return Math.hypot(px - (x1 + tProj * dx), py - (y1 + tProj * dy));
      };

      const HIT_TOL = 22;
      const HANDLE_TOL = 34;

      const orderedDrawings = selectedDrawingId
        ? [
            ...drawings.filter((d) => d.id !== selectedDrawingId),
            ...drawings.filter((d) => d.id === selectedDrawingId),
          ]
        : drawings;

      for (let i = orderedDrawings.length - 1; i >= 0; i--) {
        const d = orderedDrawings[i];
        if (!isDrawingVisibleOnTimeframe(d, timeframe)) continue;
        if (d.type === 'hline') {
          if (Math.abs(y - layout.priceToY(d.price)) <= HIT_TOL) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (d.type === 'vline') {
          if (Math.abs(x - layout.indexToX(layout.timeToIndex(d.time))) <= HIT_TOL) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (d.type === 'crossline') {
          const cx = layout.indexToX(layout.timeToIndex(d.p1.time));
          const cy = layout.priceToY(d.p1.price);
          if (Math.abs(x - cx) <= HIT_TOL || Math.abs(y - cy) <= HIT_TOL) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (
          (isTrendlineFamilyType(d.type) || d.type === 'channel') &&
          'p1' in d &&
          'p2' in d
        ) {
          const x1 = layout.indexToX(layout.timeToIndex(d.p1.time));
          const y1 = layout.priceToY(d.p1.price);
          const x2 = layout.indexToX(layout.timeToIndex(d.p2.time));
          const y2 = d.type === 'hray' ? y1 : layout.priceToY(d.p2.price);
          if (Math.hypot(x - x1, y - y1) <= HANDLE_TOL) return { id: d.id, handle: 'p1', drawing: d };
          if (d.type !== 'hray' && Math.hypot(x - x2, y - y2) <= HANDLE_TOL) {
            return { id: d.id, handle: 'p2', drawing: d };
          }
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          let sx = x1;
          let sy = y1;
          let ex = x2;
          let ey = y2;
          if (len > 0.5) {
            const factor = Math.max(layout.plotW * 2, 3200) / len;
            const extRight =
              d.type === 'ray' ||
              d.type === 'hray' ||
              d.type === 'extended' ||
              Boolean('extendRight' in d && d.extendRight);
            const extLeft =
              d.type === 'extended' || Boolean('extendLeft' in d && d.extendLeft);
            if (extRight) {
              ex = x1 + dx * factor;
              ey = y1 + dy * factor;
            }
            if (extLeft) {
              sx = x1 - dx * factor;
              sy = y1 - dy * factor;
            }
          }
          if (d.type === 'channel') {
            const y1b = layout.priceToY(d.p1.price + d.offsetPrice);
            const y2b = layout.priceToY(d.p2.price + d.offsetPrice);
            const offsetY = y1b - y1;
            const midXb = (x1 + x2) / 2;
            const midYb = (y1b + y2b) / 2;
            if (Math.hypot(x - midXb, y - midYb) <= HANDLE_TOL) {
              return { id: d.id, handle: 'channelOffset', drawing: d };
            }
            if (
              distToSegment(x, y, sx, sy, ex, ey) <= HIT_TOL ||
              distToSegment(x, y, sx, sy + offsetY, ex, ey + offsetY) <= HIT_TOL
            ) {
              return { id: d.id, handle: 'move', drawing: d };
            }
          } else if (distToSegment(x, y, sx, sy, ex, ey) <= HIT_TOL) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (
          d.type === 'rect' ||
          d.type === 'circle' ||
          d.type === 'pricerange' ||
          d.type === 'daterange' ||
          d.type === 'measure' ||
          isAdvancedFibGannDrawing(d)
        ) {
          const x1 = layout.indexToX(layout.timeToIndex(d.p1.time));
          const y1 = layout.priceToY(d.p1.price);
          const x2 = layout.indexToX(layout.timeToIndex(d.p2.time));
          const y2 = layout.priceToY(d.p2.price);
          if (Math.hypot(x - x1, y - y1) <= HANDLE_TOL) return { id: d.id, handle: 'p1', drawing: d };
          if (Math.hypot(x - x2, y - y2) <= HANDLE_TOL) return { id: d.id, handle: 'p2', drawing: d };
          if (d.type === 'rect') {
            if (Math.hypot(x - x1, y - y2) <= HANDLE_TOL) return { id: d.id, handle: 'rect_x1y2', drawing: d };
            if (Math.hypot(x - x2, y - y1) <= HANDLE_TOL) return { id: d.id, handle: 'rect_x2y1', drawing: d };
          }
          let minX = Math.min(x1, x2) - 12;
          let maxX = Math.max(x1, x2) + 12;
          let minY = Math.min(y1, y2) - 12;
          let maxY = Math.max(y1, y2) + 12;
          if ('p3' in d && d.p3) {
            const x3 = layout.indexToX(layout.timeToIndex(d.p3.time));
            const y3 = layout.priceToY(d.p3.price);
            if (Math.hypot(x - x3, y - y3) <= HANDLE_TOL) return { id: d.id, handle: 'p3', drawing: d };
            minX = Math.min(minX, x3 - 12);
            maxX = Math.max(maxX, x3 + 12);
            minY = Math.min(minY, y3 - 12);
            maxY = Math.max(maxY, y3 + 12);
          }
          if (d.type === 'fib_timezone' || d.type === 'fib_trend_time') {
            minY = 0;
            maxY = layout.mainH;
          }
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (d.type === 'longpos' || d.type === 'shortpos') {
          const x1 = layout.indexToX(layout.timeToIndex(d.entry.time));
          const x2 = layout.indexToX(layout.timeToIndex(d.endTime));
          const width = Math.max(92, Math.abs(x2 - x1));
          const leftX = Math.min(x1, x2);
          const rightX = leftX + width;
          const yE = layout.priceToY(d.entry.price);
          const yT = layout.priceToY(d.targetPrice);
          const yS = layout.priceToY(d.stopPrice);
          if (Math.hypot(x - leftX, y - yE) <= HANDLE_TOL) {
            return { id: d.id, handle: 'entry', drawing: d };
          }
          if (Math.hypot(x - rightX, y - yE) <= HANDLE_TOL) {
            return { id: d.id, handle: 'endTime', drawing: d };
          }
          if (Math.hypot(x - (leftX + width / 2), y - yT) <= HANDLE_TOL) {
            return { id: d.id, handle: 'target', drawing: d };
          }
          if (Math.hypot(x - (leftX + width / 2), y - yS) <= HANDLE_TOL) {
            return { id: d.id, handle: 'stop', drawing: d };
          }
          const minX = leftX - 10;
          const maxX = rightX + 10;
          const minY = Math.min(yT, yS, yE) - 10;
          const maxY = Math.max(yT, yS, yE) + 10;
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (d.type === 'text' || d.type === 'pricelabel') {
          const tx = layout.indexToX(layout.timeToIndex(d.p1.time));
          const ty = layout.priceToY(d.p1.price);
          if (x >= tx - 10 && x <= tx + 115 && y >= ty - 20 && y <= ty + 18) {
            return { id: d.id, handle: 'move', drawing: d };
          }
        } else if (d.type === 'brush') {
          for (const pt of d.points) {
            const px = layout.indexToX(layout.timeToIndex(pt.time));
            const py = layout.priceToY(pt.price);
            if (Math.hypot(x - px, y - py) <= HIT_TOL) {
              return { id: d.id, handle: 'move', drawing: d };
            }
          }
        } else {
          const extHit = hitTestExtendedDrawing(x, y, d, {
            plotStartX: layout.plotStartX,
            plotW: layout.plotW,
            mainH: layout.mainH,
            indexToX: layout.indexToX,
            priceToY: layout.priceToY,
            timeToIndex: layout.timeToIndex,
            distToSegment,
          });
          if (extHit) return extHit;
        }
      }
      return null;
    };

    const handlePointerDownCoords = (x: number, y: number) => {
      stopKinetic();
      const inPlotX = x >= layout.plotStartX && x <= layout.plotEndX;
      const overPriceAxis = layout.isLeftAxis ? x < layout.plotStartX : x > layout.plotEndX;
      const nearQuickPlus = layout.isLeftAxis
        ? x >= layout.plotStartX - 2 && x <= layout.plotStartX + 22
        : x >= layout.plotEndX - 22 && x <= layout.plotEndX + 2;

      // Quick + Price Alert click near price axis
      if (
        chartSettings.showPlusButton !== false &&
        onQuickAlertAtPrice &&
        nearQuickPlus &&
        y >= 12 &&
        y <= layout.mainH - 12
      ) {
        onQuickAlertAtPrice(Number(layout.yToPrice(y).toFixed(effectivePrecision)));
        return;
      }

      if (overPriceAxis && y < layout.mainH) {
        dragState.current = {
          mode: 'scaleY',
          startX: x,
          startY: y,
          startOffset: rightOffset,
          startScale: pricePaddingScale,
          startCount: visibleCount,
          startVerticalShift: verticalShiftRatio,
        };
        return;
      }

      // Bottom Time Axis drag-to-zoom
      if (y > layout.mainH + layout.subTotalH && inPlotX) {
        dragState.current = {
          mode: 'scaleX',
          startX: x,
          startY: y,
          startOffset: rightOffset,
          startScale: pricePaddingScale,
          startCount: visibleCount,
          startVerticalShift: verticalShiftRatio,
        };
        return;
      }

      if (activeTool === 'crosshair' && inPlotX && y <= layout.mainH) {
        const hit = hitTestDrawings(x, y);
        if (hit) {
          if (hit.id !== selectedDrawingId) {
            pendingSelectIdRef.current = hit.id;
          } else {
            pendingSelectIdRef.current = null;
          }
          if (!hit.drawing.locked) {
            setInteracting(true);
            dragState.current = {
              mode: 'editDrawing',
              startX: x,
              startY: y,
              startOffset: rightOffsetRef.current,
              startScale: pricePaddingScaleRef.current,
              startCount: visibleCountRef.current,
              startVerticalShift: verticalShiftRatioRef.current,
              editId: hit.id,
              editHandle: hit.handle,
              editOrigin: hit.drawing,
              startPoint: pointFromCoords(x, y, true),
            };
            activeDragDrawingRef.current = hit.drawing;
            if (draggingIdRef.current !== hit.id) {
              draggingIdRef.current = hit.id;
              redrawDrawingsCanvas();
            }
            scheduleOverlayDraw();
          }
          return;
        }
        pendingSelectIdRef.current = null;
        if (selectedDrawingId !== null) {
          onSelectDrawing?.(null);
        }
      }

      const commitDrawingPoint = (x: number, y: number) => {
        const pt = pointFromCoords(x, y);
        const screenRatio = {
          xRatio: Math.max(0.02, Math.min(0.98, (x - layout.plotStartX) / Math.max(layout.plotW, 1))),
          yRatio: Math.max(0.02, Math.min(0.98, y / Math.max(layout.mainH, 1))),
        };

        if (activeTool === 'brush' || activeTool === 'highlighter') {
          dragState.current = {
            mode: 'brush',
            startX: x,
            startY: y,
            startOffset: rightOffset,
            startScale: pricePaddingScale,
            startCount: visibleCount,
            startVerticalShift: verticalShiftRatio,
          };
          brushPointsRef.current = [pt];
          scheduleOverlayDraw();
          return;
        }

        if (
          activeTool === 'text' ||
          activeTool === 'pricelabel' ||
          activeTool === 'note' ||
          activeTool === 'comment' ||
          activeTool === 'idea' ||
          activeTool === 'signpost' ||
          activeTool === 'anchored_text'
        ) {
          setTextPrompt({ x, y, point: pt, mode: activeTool, screenRatio });
          setTextDraft('');
          return;
        }

        if (isSingleClickTool(activeTool)) {
          const built = buildDrawingFromPending(activeTool, [pt], meta, activeStamp, screenRatio);
          if (built) onAddDrawing(built);
          if (!stayInDrawing) onToolUsed?.();
          return;
        }

        const pendingList = pendingPointsRef.current;
        const req = getRequiredPointsForTool(activeTool);

        if (req === 'poly') {
          const nextPts = [...pendingList, pt];
          pendingPointsRef.current = nextPts;
          onPendingStepChange?.(nextPts.length);
          scheduleOverlayDraw();
          return;
        }

        const neededCount = typeof req === 'number' ? req : 2;
        if (pendingList.length + 1 < neededCount) {
          const nextPts = [...pendingList, pt];
          pendingPointsRef.current = nextPts;
          onPendingStepChange?.(nextPts.length);
          scheduleOverlayDraw();
        } else {
          const finalPts = [...pendingList, pt];
          const built = buildDrawingFromPending(activeTool, finalPts, meta, activeStamp, screenRatio);
          if (built) onAddDrawing(built);
          pendingPointsRef.current = [];
          previewCacheRef.current = null;
          onPendingStepChange?.(0);
          scheduleOverlayDraw();
          if (!stayInDrawing) onToolUsed?.();
        }
      };

      if (activeTool !== 'crosshair' && inPlotX && y <= layout.mainH) {
        commitDrawingPoint(x, y);
        return;
      }

      setInteracting(true);
      dragState.current = {
        mode: 'pan',
        startX: x,
        startY: y,
        startOffset: rightOffset,
        startScale: pricePaddingScale,
        startCount: visibleCount,
        startVerticalShift: verticalShiftRatio,
        pointerMoved: false,
        lastX: x,
        lastY: y,
      };
      kineticRef.current.lastX = x;
      kineticRef.current.lastTime = performance.now();
      kineticRef.current.vx = 0;
    };

    const handlePointerMoveCoords = (x: number, y: number) => {
      aimedCoordsRef.current = null;
      cursorRef.current = { x, y };
      const inPlotX = x >= layout.plotStartX && x <= layout.plotEndX;
      const overPriceAxis = layout.isLeftAxis ? x < layout.plotStartX : x > layout.plotEndX;
      const nearQuickPlus = layout.isLeftAxis
        ? x >= layout.plotStartX - 2 && x <= layout.plotStartX + 22
        : x >= layout.plotEndX - 22 && x <= layout.plotEndX + 2;
      const overQuickAlert =
        chartSettings.showPlusButton !== false &&
        Boolean(onQuickAlertAtPrice) &&
        nearQuickPlus &&
        y >= 12 &&
        y <= layout.mainH - 12;
      const nextCursorMode: 'axis' | 'timeAxis' | 'pointer' | 'crosshair' | 'cell' = overQuickAlert
        ? 'pointer'
        : overPriceAxis && y < layout.mainH
          ? 'axis'
          : y > layout.mainH + layout.subTotalH && inPlotX
            ? 'timeAxis'
            : activeTool === 'crosshair'
              ? 'crosshair'
              : 'cell';
      applyCursorMode(nextCursorMode);

      scheduleOverlayDraw();

      if (dragState.current.mode === 'none' && activeTool === 'crosshair') {
        const snapIdx = Math.round(layout.xToFloatIndex(x));
        const nextHoverIdx = inPlotX && snapIdx >= 0 && snapIdx < candles.length ? snapIdx : null;
        if (lastHoverIdxRef.current !== nextHoverIdx) {
          lastHoverIdxRef.current = nextHoverIdx;
          onHoverCandle(nextHoverIdx !== null ? candles[nextHoverIdx] : null, nextHoverIdx);
        }
      }

      if (
        dragState.current.mode === 'editDrawing' &&
        dragState.current.editOrigin &&
        dragState.current.startPoint &&
        onUpdateDrawing
      ) {
        if (
          !dragState.current.pointerMoved &&
          Math.hypot(x - dragState.current.startX, y - dragState.current.startY) <= 2
        ) {
          return;
        }
        dragState.current.pointerMoved = true;
        const handle = dragState.current.editHandle;
        const disableMag = handle === 'move' || !handle;
        const curPt = pointFromCoords(x, y, disableMag);
        const dt = curPt.time - dragState.current.startPoint.time;
        const dp = curPt.price - dragState.current.startPoint.price;
        const orig = dragState.current.editOrigin;
        const useSnap = Boolean(curPt.snapped && !disableMag);

        let nextDrawing: DrawingObject | null = null;
        if (orig.type === 'hline') {
          nextDrawing = { ...orig, price: orig.price + dp };
        } else if (orig.type === 'vline') {
          nextDrawing = { ...orig, time: orig.time + dt };
        } else if (orig.type === 'crossline' || orig.type === 'text' || orig.type === 'pricelabel') {
          nextDrawing = {
            ...orig,
            p1: { time: orig.p1.time + dt, price: orig.p1.price + dp },
          };
        } else if (orig.type === 'longpos' || orig.type === 'shortpos') {
          if (handle === 'target') {
            nextDrawing = { ...orig, targetPrice: useSnap ? curPt.price : orig.targetPrice + dp };
          } else if (handle === 'stop') {
            nextDrawing = { ...orig, stopPrice: useSnap ? curPt.price : orig.stopPrice + dp };
          } else if (handle === 'entry') {
            nextDrawing = {
              ...orig,
              entry: useSnap ? curPt : { time: orig.entry.time + dt, price: orig.entry.price + dp },
            };
          } else if (handle === 'endTime') {
            nextDrawing = { ...orig, endTime: useSnap ? curPt.time : orig.endTime + dt };
          } else {
            nextDrawing = {
              ...orig,
              entry: { time: orig.entry.time + dt, price: orig.entry.price + dp },
              endTime: orig.endTime + dt,
              targetPrice: orig.targetPrice + dp,
              stopPrice: orig.stopPrice + dp,
            };
          }
        } else if (orig.type === 'brush') {
          nextDrawing = {
            ...orig,
            points: orig.points.map((pt) => ({ time: pt.time + dt, price: pt.price + dp })),
          };
        } else if ('points' in orig && Array.isArray(orig.points)) {
          if (handle && handle.startsWith('pt:')) {
            const ptIdx = Number(handle.slice(3));
            const basePt = orig.points[ptIdx];
            const targetPt =
              useSnap || !basePt ? curPt : { time: basePt.time + dt, price: basePt.price + dp };
            nextDrawing = {
              ...orig,
              points: orig.points.map((pt, i) => (i === ptIdx ? targetPt : pt)),
            } as DrawingObject;
          } else {
            nextDrawing = applyEditExtendedDrawing(orig, handle || 'move', curPt, dt, dp);
          }
        } else if ('p1' in orig && 'p2' in orig) {
          if (handle === 'p1') {
            nextDrawing = {
              ...orig,
              p1: useSnap ? curPt : { time: orig.p1.time + dt, price: orig.p1.price + dp },
            } as DrawingObject;
          } else if (handle === 'p2') {
            nextDrawing = {
              ...orig,
              p2: useSnap ? curPt : { time: orig.p2.time + dt, price: orig.p2.price + dp },
            } as DrawingObject;
          } else if (handle === 'rect_x1y2') {
            const nextPt = useSnap ? curPt : { time: orig.p1.time + dt, price: orig.p2.price + dp };
            nextDrawing = {
              ...orig,
              p1: { time: nextPt.time, price: orig.p1.price },
              p2: { time: orig.p2.time, price: nextPt.price },
            } as DrawingObject;
          } else if (handle === 'rect_x2y1') {
            const nextPt = useSnap ? curPt : { time: orig.p2.time + dt, price: orig.p1.price + dp };
            nextDrawing = {
              ...orig,
              p1: { time: orig.p1.time, price: nextPt.price },
              p2: { time: nextPt.time, price: orig.p2.price },
            } as DrawingObject;
          } else if (handle === 'p3' && 'p3' in orig && orig.p3) {
            nextDrawing = {
              ...orig,
              p3: useSnap ? curPt : { time: orig.p3.time + dt, price: orig.p3.price + dp },
            } as DrawingObject;
          } else if (handle === 'channelOffset' && orig.type === 'channel') {
            nextDrawing = { ...orig, offsetPrice: orig.offsetPrice + dp };
          } else {
            nextDrawing = {
              ...orig,
              p1: { time: orig.p1.time + dt, price: orig.p1.price + dp },
              p2: { time: orig.p2.time + dt, price: orig.p2.price + dp },
              ...('p3' in orig && orig.p3
                ? { p3: { time: orig.p3.time + dt, price: orig.p3.price + dp } }
                : {}),
            } as DrawingObject;
          }
        } else {
          const screenRatio = {
            xRatio: Math.max(0.02, Math.min(0.98, (x - layout.plotStartX) / Math.max(layout.plotW, 1))),
            yRatio: Math.max(0.02, Math.min(0.98, y / Math.max(layout.mainH, 1))),
          };
          nextDrawing = applyEditExtendedDrawing(orig, handle || 'move', curPt, dt, dp, screenRatio);
        }

        if (nextDrawing) {
          activeDragDrawingRef.current = nextDrawing;
          if (draggingIdRef.current !== orig.id) {
            draggingIdRef.current = orig.id;
            redrawDrawingsCanvas();
          }
          scheduleOverlayDraw();
        }
        return;
      }

      if (dragState.current.mode === 'brush') {
        const pt = pointFromCoords(x, y);
        brushPointsRef.current = brushPointsRef.current ? [...brushPointsRef.current, pt] : [pt];
        scheduleOverlayDraw();
      } else if (dragState.current.mode === 'pan') {
        const now = performance.now();
        const dx = x - dragState.current.startX;
        const dy = y - dragState.current.startY;
        dragState.current.lastX = x;
        dragState.current.lastY = y;
        if (Math.hypot(dx, dy) > 6) {
          dragState.current.pointerMoved = true;
        }
        const slot = Math.max(layout.slotW, 1);
        const deltaCandles = dx / slot;
        const maxFutureOffset = Math.max(45, Math.round(visibleCountRef.current * 0.78));
        const nextOffset = Math.max(
          -candles.length + 10,
          Math.min(maxFutureOffset, dragState.current.startOffset - deltaCandles)
        );
        const vpPatch: { rightOffset: number; verticalShiftRatio?: number } = { rightOffset: nextOffset };

        if (!autoScaleRef.current) {
          const shiftScale = 1 + 0.35 * Math.max(0, pricePaddingScaleRef.current - 1);
          const shift = Math.max(
            -4,
            Math.min(
              4,
              dragState.current.startVerticalShift + (dy / Math.max(layout.mainH, 1)) * shiftScale
            )
          );
          vpPatch.verticalShiftRatio = shift;
        }
        scheduleViewportUpdate(vpPatch);

        const dtMs = Math.max(8, now - kineticRef.current.lastTime);
        const stepDx = x - kineticRef.current.lastX;
        const instVx = (-stepDx / slot) * (16.6 / dtMs);
        kineticRef.current.vx = kineticRef.current.vx * 0.45 + instVx * 0.55;
        kineticRef.current.lastX = x;
        kineticRef.current.lastTime = now;
      } else if (dragState.current.mode === 'scaleY') {
        if (autoScaleRef.current) onToggleAutoScale();
        const dy = y - dragState.current.startY;
        const factor = Math.max(0.18, Math.min(12, dragState.current.startScale * Math.exp(dy * 0.007)));
        scheduleViewportUpdate({ pricePaddingScale: factor });
      } else if (dragState.current.mode === 'scaleX') {
        const dx = x - dragState.current.startX;
        const factor = Math.max(0.25, Math.min(4, 1 - dx * 0.004));
        const maxBars = Math.min(600, Math.max(220, displayCandles.length));
        scheduleViewportUpdate({
          visibleCount: Math.max(10, Math.min(maxBars, Math.round(dragState.current.startCount * factor))),
        });
      }
    };

    const launchKineticGlide = () => {
      const dtSinceMove = performance.now() - kineticRef.current.lastTime;
      let vx = kineticRef.current.vx;
      if (dtSinceMove > 90 || Math.abs(vx) < 0.14) {
        kineticRef.current.vx = 0;
        return;
      }
      const step = () => {
        vx *= 0.92;
        if (Math.abs(vx) < 0.04) {
          kineticRef.current.vx = 0;
          kineticRef.current.rafId = null;
          return;
        }
        const maxFutureOffset = Math.max(45, Math.round(visibleCountRef.current * 0.78));
        const nextOff = Math.max(
          -Math.max(candles.length - 10, 0),
          Math.min(maxFutureOffset, rightOffsetRef.current + vx)
        );
        rightOffsetRef.current = nextOff;
        setRightOffset(nextOff);
        kineticRef.current.rafId = requestAnimationFrame(step);
      };
      kineticRef.current.rafId = requestAnimationFrame(step);
    };

    const finishPointer = () => {
      if (longPressTimerRef.current !== null) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      setInteracting(false);
      const wasPan = dragState.current.mode === 'pan';
      const wasEditDrawing = dragState.current.mode === 'editDrawing';
      const didMove = Boolean(dragState.current.pointerMoved);
      const tapX = dragState.current.lastX ?? dragState.current.startX;
      const tapY = dragState.current.lastY ?? dragState.current.startY;
      const committedDrag = activeDragDrawingRef.current;
      activeDragDrawingRef.current = null;
      const pendingSel = pendingSelectIdRef.current;
      pendingSelectIdRef.current = null;
      if (draggingIdRef.current !== null) {
        draggingIdRef.current = null;
        redrawDrawingsCanvas();
      }

      const brushPts = brushPointsRef.current;
      if (dragState.current.mode === 'brush' && brushPts && brushPts.length > 1) {
        const isHL = activeTool === 'highlighter';
        onAddDrawing({
          id: `drw-${Date.now()}`,
          type: isHL ? 'highlighter' : 'brush',
          points: brushPts,
          color: isHL ? '#F59E0B' : '#2962FF',
          lineWidth: isHL ? 4 : 2,
          opacity: isHL ? 0.35 : 1,
          visibility: createDefaultVisibility(),
        });
        brushPointsRef.current = null;
        scheduleOverlayDraw();
        if (!stayInDrawing) onToolUsed?.();
      }
      dragState.current.mode = 'none';
      if (pendingSel) {
        onSelectDrawing?.(pendingSel);
      }
      if (wasEditDrawing && committedDrag && didMove) {
        onUpdateDrawing?.(committedDrag);
      }
      if (wasEditDrawing) {
        scheduleOverlayDraw();
      }
      if (
        wasPan &&
        !didMove &&
        replaySelectingBar &&
        onSelectReplayBar &&
        tapX >= layout.plotStartX &&
        tapX <= layout.plotEndX &&
        tapY >= 0 &&
        tapY <= layout.mainH
      ) {
        const cutIdx = Math.max(
          1,
          Math.min(displayCandles.length - 1, Math.round(layout.xToFloatIndex(tapX)))
        );
        onSelectReplayBar(cutIdx);
        return;
      }
      if (wasPan) {
        launchKineticGlide();
      }
    };

    const refreshCanvasRect = (target: HTMLCanvasElement) => {
      const rect = target.getBoundingClientRect();
      canvasRectRef.current = { left: rect.left, top: rect.top };
      return canvasRectRef.current;
    };

    const getCanvasRect = (target: HTMLCanvasElement) => {
      return canvasRectRef.current ?? refreshCanvasRect(target);
    };

    const getMouseCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = getCanvasRect(e.currentTarget);
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const getTouchCoords = (touch: Touch, target: HTMLCanvasElement) => {
      const rect = getCanvasRect(target);
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    };

    const commitTouchDrawingPoint = (x: number, y: number) => {
      const pt = pointFromCoords(x, y);
      const screenRatio = {
        xRatio: Math.max(0.02, Math.min(0.98, (x - layout.plotStartX) / Math.max(layout.plotW, 1))),
        yRatio: Math.max(0.02, Math.min(0.98, y / Math.max(layout.mainH, 1))),
      };
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      if (
        activeTool === 'text' ||
        activeTool === 'pricelabel' ||
        activeTool === 'note' ||
        activeTool === 'comment' ||
        activeTool === 'idea' ||
        activeTool === 'signpost' ||
        activeTool === 'anchored_text'
      ) {
        setTextPrompt({ x, y, point: pt, mode: activeTool, screenRatio });
        setTextDraft('');
        return;
      }
      if (isSingleClickTool(activeTool)) {
        const built = buildDrawingFromPending(activeTool, [pt], meta, activeStamp, screenRatio);
        if (built) onAddDrawing(built);
        previewCacheRef.current = null;
        if (!stayInDrawing) {
          aimedCoordsRef.current = null;
          cursorRef.current = null;
          onToolUsed?.();
        }
        return;
      }
      const pendingList = pendingPointsRef.current;
      const req = getRequiredPointsForTool(activeTool);
      if (req === 'poly') {
        const nextPts = [...pendingList, pt];
        pendingPointsRef.current = nextPts;
        aimedCoordsRef.current = { x, y };
        cursorRef.current = { x, y };
        onPendingStepChange?.(nextPts.length);
        scheduleOverlayDraw();
        return;
      }
      const neededCount = typeof req === 'number' ? req : 2;
      if (pendingList.length + 1 < neededCount) {
        const nextPts = [...pendingList, pt];
        pendingPointsRef.current = nextPts;
        aimedCoordsRef.current = { x, y };
        cursorRef.current = { x, y };
        onPendingStepChange?.(nextPts.length);
        scheduleOverlayDraw();
      } else {
        const finalPts = [...pendingList, pt];
        const built = buildDrawingFromPending(activeTool, finalPts, meta, activeStamp, screenRatio);
        if (built) onAddDrawing(built);
        pendingPointsRef.current = [];
        previewCacheRef.current = null;
        onPendingStepChange?.(0);
        if (!stayInDrawing) {
          aimedCoordsRef.current = null;
          cursorRef.current = null;
          onToolUsed?.();
        } else {
          aimedCoordsRef.current = { x, y };
          cursorRef.current = { x, y };
        }
        scheduleOverlayDraw();
      }
    };

    const handleNativeTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      const target = e.currentTarget as HTMLCanvasElement;
      lastTouchActivityRef.current = Date.now();
      const rect = refreshCanvasRect(target);
      if (longPressTimerRef.current !== null) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchCrosshairActiveRef.current = false;
      pendingDoubleTapDrawRef.current = null;

      if (e.touches.length === 2) {
        stopKinetic();
        setInteracting(true);
        touchDrawingAimRef.current = null;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5 - rect.left;
        const initialDist = Math.max(12, Math.hypot(dx, dy));
        pinchState.current = {
          dist: initialDist,
          startCount: visibleCountRef.current,
          startOffset: rightOffsetRef.current,
          midX,
        };
        lastAppliedPinchDistRef.current = initialDist;
        dragState.current.mode = 'none';
        brushPointsRef.current = null;
        return;
      }
      if (e.touches.length === 1) {
        if (pinchState.current !== null || Date.now() < pinchCooldownUntilRef.current) return;
        const { x, y } = getTouchCoords(e.touches[0], target);
        const inPlotTap = x >= layout.plotStartX && x <= layout.plotEndX;

        // Mobile Double-Tap (only in crosshair mode so rapid drawing taps never reset zoom or interrupt dragging)
        const now = Date.now();
        if (
          activeTool === 'crosshair' &&
          now - lastTapRef.current.time < 340 &&
          Math.hypot(x - lastTapRef.current.x, y - lastTapRef.current.y) < 34
        ) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          const overAxisTap = layout.isLeftAxis ? x < layout.plotStartX : x > layout.plotEndX;
          if (overAxisTap) {
            stopKinetic();
            dragState.current.mode = 'none';
            touchDrawingAimRef.current = null;
            setPricePaddingScale(1);
            setVerticalShiftRatio(0);
            if (!autoScaleRef.current) onToggleAutoScale();
            return;
          }
          if (inPlotTap && y <= layout.mainH) {
            const hit = hitTestDrawings(x, y);
            if (hit) {
              // Defer opening settings until touchend if user doesn't drag
              pendingDoubleTapDrawRef.current = hit.id;
              handlePointerDownCoords(x, y);
              return;
            }
          }
          stopKinetic();
          dragState.current.mode = 'none';
          touchDrawingAimRef.current = null;
          setVisibleCount(86);
          setRightOffset(marginRightBars);
          setPricePaddingScale(1);
          setVerticalShiftRatio(0);
          return;
        }
        lastTapRef.current = activeTool === 'crosshair' ? { time: now, x, y } : { time: 0, x: 0, y: 0 };

        // TradingView Mobile Precision Crosshair Aiming for Drawing Tools (relative delta drag + tap to set point)
        if (
          activeTool !== 'crosshair' &&
          activeTool !== 'brush' &&
          activeTool !== 'highlighter' &&
          inPlotTap &&
          y <= layout.mainH
        ) {
          setInteracting(true);
          const base = aimedCoordsRef.current ?? cursorRef.current ?? { x, y };
          touchDrawingAimRef.current = {
            startX: x,
            startY: y,
            baseX: base.x,
            baseY: base.y,
            currentX: base.x,
            currentY: base.y,
            moved: false,
          };
          cursorRef.current = { x: base.x, y: base.y };
          scheduleOverlayDraw();
          return;
        }

        handlePointerDownCoords(x, y);

        // Mobile Long-Press (320ms steady hold) activates smooth Crosshair Scrubbing
        if (
          activeTool === 'crosshair' &&
          dragState.current.mode === 'pan' &&
          inPlotTap &&
          y <= layout.mainH
        ) {
          longPressTimerRef.current = window.setTimeout(() => {
            touchCrosshairActiveRef.current = true;
            dragState.current.mode = 'none';
            stopKinetic();
            cursorRef.current = { x, y };
            const snapIdx = Math.round(layout.xToFloatIndex(x));
            if (snapIdx >= 0 && snapIdx < candles.length) {
              lastHoverIdxRef.current = snapIdx;
              onHoverCandle(candles[snapIdx], snapIdx);
            }
            scheduleOverlayDraw();
          }, 320);
        }
      }
    };

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      const target = e.currentTarget as HTMLCanvasElement;
      lastTouchActivityRef.current = Date.now();
      if (e.touches.length === 2) {
        if (longPressTimerRef.current !== null) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        touchCrosshairActiveRef.current = false;
        touchDrawingAimRef.current = null;
        pendingDoubleTapDrawRef.current = null;
        const rect = getCanvasRect(target);
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5 - rect.left;
        const dist = Math.max(12, Math.hypot(dx, dy));
        if (!pinchState.current) {
          pinchState.current = {
            dist,
            startCount: visibleCountRef.current,
            startOffset: rightOffsetRef.current,
            midX,
          };
          lastAppliedPinchDistRef.current = dist;
          dragState.current.mode = 'none';
          return;
        }
        pinchCooldownUntilRef.current = Date.now() + 260;
        if (Math.abs(dist - lastAppliedPinchDistRef.current) < 1.5) {
          return;
        }
        lastAppliedPinchDistRef.current = dist;
        const ratio = pinchState.current.dist / dist;
        const maxBars = Math.min(600, Math.max(220, displayCandles.length));
        const targetCount = Math.max(10, Math.min(maxBars, Math.round(pinchState.current.startCount * ratio)));
        const fracFromRight = Math.max(0, Math.min(1, 1 - pinchState.current.midX / Math.max(layout.plotW, 1)));
        const deltaCount = targetCount - pinchState.current.startCount;
        const panBars = (midX - pinchState.current.midX) / Math.max(layout.slotW, 1);
        const maxFutureOffset = Math.max(45, Math.round(targetCount * 0.78));
        scheduleViewportUpdate({
          visibleCount: targetCount,
          rightOffset: Math.max(
            -Math.max(displayCandles.length - 10, 0),
            Math.min(maxFutureOffset, pinchState.current.startOffset + deltaCount * fracFromRight - panBars)
          ),
        });
        return;
      }
      if (e.touches.length === 1) {
        const { x, y } = getTouchCoords(e.touches[0], target);

        if (touchDrawingAimRef.current) {
          const aim = touchDrawingAimRef.current;
          const nextX = Math.max(layout.plotStartX, Math.min(layout.plotEndX, aim.baseX + (x - aim.startX)));
          const nextY = Math.max(4, Math.min(layout.mainH, aim.baseY + (y - aim.startY)));
          aim.currentX = nextX;
          aim.currentY = nextY;
          if (Math.hypot(x - aim.startX, y - aim.startY) > 6) {
            aim.moved = true;
          }
          cursorRef.current = { x: nextX, y: nextY };
          aimedCoordsRef.current = { x: nextX, y: nextY };
          scheduleOverlayDraw();
          return;
        }

        if (touchCrosshairActiveRef.current) {
          cursorRef.current = { x, y };
          const snapIdx = Math.round(layout.xToFloatIndex(x));
          const inPlotMove = x >= layout.plotStartX && x <= layout.plotEndX;
          const nextHoverIdx =
            inPlotMove && snapIdx >= 0 && snapIdx < candles.length ? snapIdx : null;
          if (lastHoverIdxRef.current !== nextHoverIdx) {
            lastHoverIdxRef.current = nextHoverIdx;
            onHoverCandle(nextHoverIdx !== null ? candles[nextHoverIdx] : null, nextHoverIdx);
          }
          scheduleOverlayDraw();
          return;
        }

        if (
          longPressTimerRef.current !== null &&
          Math.hypot(x - dragState.current.startX, y - dragState.current.startY) > 8
        ) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }

        if (
          pinchState.current !== null ||
          Date.now() < pinchCooldownUntilRef.current ||
          dragState.current.mode === 'none'
        ) {
          return;
        }
        handlePointerMoveCoords(x, y);
      }
    };

    const handleNativeTouchEnd = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchActivityRef.current = Date.now();
      if (longPressTimerRef.current !== null) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (touchDrawingAimRef.current && e.touches.length === 0) {
        setInteracting(false);
        const aim = touchDrawingAimRef.current;
        touchDrawingAimRef.current = null;
        if (aim.moved) {
          // User dragged to aim crosshair precisely: keep crosshair locked at aimed spot for confirm tap
          aimedCoordsRef.current = { x: aim.currentX, y: aim.currentY };
          cursorRef.current = { x: aim.currentX, y: aim.currentY };
          scheduleOverlayDraw();
        } else {
          // User tapped cleanly: commit at aimed crosshair coordinates (or tap coords if none)
          const commitPt = aimedCoordsRef.current ?? { x: aim.startX, y: aim.startY };
          commitTouchDrawingPoint(commitPt.x, commitPt.y);
        }
        return;
      }
      if (touchCrosshairActiveRef.current && e.touches.length === 0) {
        setInteracting(false);
        touchCrosshairActiveRef.current = false;
        scheduleOverlayDraw();
        return;
      }
      if (pinchState.current) {
        if (e.touches.length < 2) {
          setInteracting(false);
          pinchState.current = null;
          pinchCooldownUntilRef.current = Date.now() + 260;
          dragState.current.mode = 'none';
        }
        return;
      }
      if (e.touches.length === 0) {
        const dblDrawId = pendingDoubleTapDrawRef.current;
        pendingDoubleTapDrawRef.current = null;
        const didMove = Boolean(dragState.current.pointerMoved);
        finishPointer();
        if (dblDrawId && !didMove) {
          onSelectDrawing?.(dblDrawId);
          onOpenDrawingSettings?.(dblDrawId);
        }
      }
    };

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopKinetic();
      const target = e.currentTarget as HTMLCanvasElement;
      const rect = getCanvasRect(target);
      const x = e.clientX - rect.left;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        const delta = (e.shiftKey ? e.deltaY : e.deltaX) / Math.max(layout.slotW, 2);
        const maxFuture = Math.max(45, Math.round(visibleCountRef.current * 0.78));
        const nextOff = Math.max(
          -Math.max(candles.length - 10, 0),
          Math.min(maxFuture, rightOffsetRef.current + delta * 0.9)
        );
        scheduleViewportUpdate({ rightOffset: nextOff });
        return;
      }
      const zoomFactor = e.deltaY > 0 ? 1.12 : 0.89;
      zoomAroundX(visibleCountRef.current * zoomFactor, x, visibleCountRef.current, rightOffsetRef.current);
    };

    const nativeListenersRef = useRef({
      touchstart: handleNativeTouchStart,
      touchmove: handleNativeTouchMove,
      touchend: handleNativeTouchEnd,
      wheel: handleNativeWheel,
    });
    nativeListenersRef.current = {
      touchstart: handleNativeTouchStart,
      touchmove: handleNativeTouchMove,
      touchend: handleNativeTouchEnd,
      wheel: handleNativeWheel,
    };

    useEffect(() => {
      const el = baseCanvasRef.current;
      if (!el) return;
      const onStart = (ev: TouchEvent) => nativeListenersRef.current.touchstart(ev);
      const onMove = (ev: TouchEvent) => nativeListenersRef.current.touchmove(ev);
      const onEnd = (ev: TouchEvent) => nativeListenersRef.current.touchend(ev);
      const onWheel = (ev: WheelEvent) => nativeListenersRef.current.wheel(ev);
      el.addEventListener('touchstart', onStart, { passive: false });
      el.addEventListener('touchmove', onMove, { passive: false });
      el.addEventListener('touchend', onEnd, { passive: false });
      el.addEventListener('touchcancel', onEnd, { passive: false });
      el.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        el.removeEventListener('touchstart', onStart);
        el.removeEventListener('touchmove', onMove);
        el.removeEventListener('touchend', onEnd);
        el.removeEventListener('touchcancel', onEnd);
        el.removeEventListener('wheel', onWheel);
      };
    }, []);

    const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (Date.now() - lastTouchActivityRef.current < 800) return;
      if ((activeTool === 'path' || activeTool === 'polyline') && pendingPointsRef.current.length >= 2) {
        const built = buildDrawingFromPending(activeTool, pendingPointsRef.current, meta, activeStamp);
        if (built) onAddDrawing(built);
        pendingPointsRef.current = [];
        previewCacheRef.current = null;
        onPendingStepChange?.(0);
        scheduleOverlayDraw();
        if (!stayInDrawing) onToolUsed?.();
        return;
      }
      stopKinetic();
      const { x, y } = getMouseCoords(e);
      const overAxisDbl = layout.isLeftAxis ? x < layout.plotStartX : x > layout.plotEndX;
      if (overAxisDbl) {
        setPricePaddingScale(1);
        setVerticalShiftRatio(0);
        if (!autoScale) onToggleAutoScale();
        return;
      }
      if (activeTool === 'crosshair' && y <= layout.mainH) {
        const hit = hitTestDrawings(x, y);
        if (hit) {
          onSelectDrawing?.(hit.id);
          onOpenDrawingSettings?.(hit.id);
          return;
        }
      }
      if (activeTool !== 'crosshair') return;
      setVisibleCount(86);
      setRightOffset(marginRightBars);
      setPricePaddingScale(1);
      setVerticalShiftRatio(0);
    };

    const submitTextAnnotation = (e: React.FormEvent) => {
      e.preventDefault();
      if (!textPrompt) return;
      const trimmed = textDraft.trim();
      if (trimmed || textPrompt.mode === 'pricelabel' || textPrompt.mode !== 'text') {
        onAddDrawing({
          id: `drw-${Date.now()}`,
          type: textPrompt.mode,
          p1: textPrompt.point,
          text: trimmed,
          color: '#2962FF',
          ...(textPrompt.mode === 'anchored_text' && textPrompt.screenRatio
            ? {
                screenXRatio: textPrompt.screenRatio.xRatio,
                screenYRatio: textPrompt.screenRatio.yRatio,
              }
            : {}),
          visibility: createDefaultVisibility(),
        });
      }
      setTextPrompt(null);
      setTextDraft('');
      if (!stayInDrawing) onToolUsed?.();
    };

    const latestClose = displayCandles[displayCandles.length - 1]?.close ?? meta.basePrice;
    const quickSpread = Math.max(
      latestClose * (meta.category === 'forex' ? 0.00018 : 0.00012),
      Math.pow(10, -meta.precision)
    );
    const quickSellPrice = latestClose - quickSpread * 0.5;
    const quickBuyPrice = latestClose + quickSpread * 0.5;

    return (
      <div
        ref={containerRef}
        dir="ltr"
        className="group relative w-full h-full select-none overflow-hidden touch-none"
      >
        <canvas
          ref={baseCanvasRef}
          onMouseDown={(e) => {
            if (Date.now() - lastTouchActivityRef.current < 800) return;
            refreshCanvasRect(e.currentTarget);
            const { x, y } = getMouseCoords(e);
            handlePointerDownCoords(x, y);
          }}
          onMouseMove={(e) => {
            if (Date.now() - lastTouchActivityRef.current < 800) return;
            const { x, y } = getMouseCoords(e);
            handlePointerMoveCoords(x, y);
          }}
          onMouseUp={() => {
            if (Date.now() - lastTouchActivityRef.current < 800) return;
            finishPointer();
          }}
          onMouseLeave={() => {
            finishPointer();
            cursorRef.current = null;
            lastHoverIdxRef.current = null;
            scheduleOverlayDraw();
            onHoverCandle(null, null);
          }}
          onDoubleClick={handleDoubleClick}
          className={`block w-full h-full touch-none will-change-transform ${
            activeTool === 'crosshair' ? 'cursor-crosshair' : 'cursor-cell'
          }`}
        />

        {/* Layer 2: Committed Drawings Canvas (fast redraws isolated from candles/indicators) */}
        <canvas
          ref={drawingsCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full will-change-transform"
        />

        {/* Layer 3: High-FPS Crosshair, Live Preview, Dragging & Countdown Overlay Canvas */}
        <canvas
          ref={overlayCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full will-change-transform"
        />

        {/* 1-Click Quick Buy / Sell Overlay (TradingView style: Sell | Spread | Buy) */}
        {chartSettings.showQuickTrade && onQuickTrade && (
          <div
            dir="ltr"
            className="hidden md:flex absolute top-[46px] left-3 z-10 items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => onQuickTrade('short')}
              className="px-2.5 py-1 rounded border border-[#F23645]/80 bg-white/95 dark:bg-[#0B0E14]/90 hover:bg-[#F23645] text-[#F23645] hover:text-white transition-colors font-mono-tabular text-[11px] font-bold leading-tight shadow-sm cursor-pointer"
            >
              <span className="block text-[9px] font-medium opacity-85">
                {t(lang, 'replaySellBtn')}
              </span>
              {formatPrice(quickSellPrice, effectivePrecision)}
            </button>
            <span className="font-mono-tabular text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-0.5">
              {Math.max(0, (quickBuyPrice - quickSellPrice) * Math.pow(10, Math.min(2, effectivePrecision))).toFixed(1)}
            </span>
            <button
              type="button"
              onClick={() => onQuickTrade('long')}
              className="px-2.5 py-1 rounded border border-[#2962FF]/80 bg-white/95 dark:bg-[#0B0E14]/90 hover:bg-[#2962FF] text-[#2962FF] hover:text-white transition-colors font-mono-tabular text-[11px] font-bold leading-tight shadow-sm cursor-pointer"
            >
              <span className="block text-[9px] font-medium opacity-85">
                {t(lang, 'replayBuyBtn')}
              </span>
              {formatPrice(quickBuyPrice, effectivePrecision)}
            </button>
          </div>
        )}

        {/* Jump to Latest (>>) Button when scrolled back in history */}
        {rightOffset < -2 && (
          <button
            type="button"
            onClick={() => setRightOffset(marginRightBars)}
            title={t(lang, 'jumpToLatest')}
            className={`absolute bottom-9 z-10 w-8 h-8 rounded-full bg-white/95 dark:bg-[#18202F]/95 border border-slate-300 dark:border-[#2962FF]/50 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-100 hover:bg-[#2962FF] hover:text-white transition-colors cursor-pointer ${
              layout.isLeftAxis ? 'left-[94px]' : 'right-[94px]'
            }`}
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        )}

        {/* Subtle M-5 Mark in Bottom-Left */}
        {chartSettings.showWatermark && (
          <div
            className={`absolute bottom-[64px] pointer-events-none select-none opacity-45 font-bold text-xs tracking-tight text-slate-500 dark:text-sky-400/70 ${
              layout.isLeftAxis ? 'left-[92px]' : 'left-3'
            }`}
          >
            M-5
          </div>
        )}

        {/* Quick Desktop Zoom Out / Zoom In / Reset Controls (hidden on mobile to keep chart clean like TradingView) */}
        {chartSettings.navButtonsMode !== 'never' && (
          <div
            className={`hidden md:flex absolute bottom-[34px] items-center gap-0.5 z-10 transition-opacity ${
              layout.isLeftAxis ? 'left-[92px]' : 'left-2.5'
            } ${chartSettings.navButtonsMode === 'hover' ? 'opacity-0 group-hover:opacity-100' : ''}`}
          >
            <button
              type="button"
              onClick={() => zoomAroundX(visibleCount * 1.22, layout.plotStartX + layout.plotW * 0.85)}
              title={t(lang, 'toolZoomOut')}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/90 dark:bg-[#121722]/90 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-[#1E2638] hover:border-[#2962FF] hover:text-[#2962FF] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => zoomAroundX(visibleCount * 0.82, layout.plotStartX + layout.plotW * 0.85)}
              title={t(lang, 'toolZoomIn')}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/90 dark:bg-[#121722]/90 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-[#1E2638] hover:border-[#2962FF] hover:text-[#2962FF] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                stopKinetic();
                setVisibleCount(86);
                setRightOffset(marginRightBars);
                setPricePaddingScale(1);
                setVerticalShiftRatio(0);
                if (!autoScale) onToggleAutoScale();
              }}
              title={t(lang, 'resetZoom')}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/90 dark:bg-[#121722]/90 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-[#1E2638] hover:border-[#2962FF] hover:text-[#2962FF] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Auto (A), Logarithmic (L) & Percentage (%) Price Axis Toggle Buttons */}
        {chartSettings.scaleModesVisibility !== 'hidden' && (
          <div
            className={`absolute bottom-[34px] flex items-center gap-1 z-10 transition-opacity ${
              layout.isLeftAxis ? 'left-1.5' : 'right-1.5'
            } ${chartSettings.scaleModesVisibility === 'hover' ? 'opacity-0 group-hover:opacity-100' : ''}`}
          >
            <button
              type="button"
              onClick={onToggleAutoScale}
              title={t(lang, 'autoScale')}
              className={`w-6 h-6 rounded-md text-[10px] font-mono-tabular font-bold border shadow-sm cursor-pointer transition-colors ${
                autoScale
                  ? 'bg-[#2962FF] text-white border-[#2962FF]'
                  : 'bg-white/95 dark:bg-[#121722]/95 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#1E2638]'
              }`}
            >
              A
            </button>
            <button
              type="button"
              onClick={onToggleLogScale}
              title={t(lang, 'logScale')}
              className={`w-6 h-6 rounded-md text-[10px] font-mono-tabular font-bold border shadow-sm cursor-pointer transition-colors ${
                logScale
                  ? 'bg-[#2962FF] text-white border-[#2962FF]'
                  : 'bg-white/95 dark:bg-[#121722]/95 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#1E2638]'
              }`}
            >
              L
            </button>
            {onTogglePercentScale && (
              <button
                type="button"
                onClick={onTogglePercentScale}
                title={t(lang, 'percentScale')}
                className={`w-6 h-6 rounded-md text-[10px] font-mono-tabular font-bold border shadow-sm cursor-pointer transition-colors ${
                  percentScale
                    ? 'bg-[#2962FF] text-white border-[#2962FF]'
                    : 'bg-white/95 dark:bg-[#121722]/95 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#1E2638]'
                }`}
              >
                %
              </button>
            )}
          </div>
        )}

        {/* Inline Floating Text Annotation Box */}
        {textPrompt && (
          <form
            onSubmit={submitTextAnnotation}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            style={{
              left: Math.min(Math.max(12, textPrompt.x), size.width - 240),
              top: Math.min(Math.max(12, textPrompt.y), size.height - 90),
            }}
            className="absolute z-30 w-56 p-2.5 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-xl space-y-2"
          >
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {t(lang, 'textPromptLabel')}
            </label>
            <input
              type="text"
              autoFocus
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setTextPrompt(null)}
                className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="submit"
                className="px-2.5 py-1 text-[11px] font-semibold bg-[#2962FF] text-white rounded-md cursor-pointer"
              >
                {t(lang, 'addTextBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  })
);
