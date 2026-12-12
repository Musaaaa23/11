export type AssetCategory =
  | 'crypto'
  | 'stocks'
  | 'forex'
  | 'commodities'
  | 'indices'
  | 'futures'
  | 'bonds'
  | 'etfs'
  | 'economy'
  | 'options';

export type BuiltinTimeframe =
  | '1s'
  | '5s'
  | '10s'
  | '15s'
  | '30s'
  | '45s'
  | '1m'
  | '2m'
  | '3m'
  | '5m'
  | '10m'
  | '15m'
  | '30m'
  | '45m'
  | '1H'
  | '2H'
  | '3H'
  | '4H'
  | '1D'
  | '1W'
  | '1M'
  | '3M'
  | '6M'
  | '12M';

export type Timeframe = BuiltinTimeframe | (string & {});

export type ChartType = 'candles' | 'hollow' | 'bars' | 'heikin' | 'line' | 'area';

export type DrawingTool =
  | 'crosshair'
  | 'measure'
  // Trend Line Tools (17)
  | 'trendline'
  | 'ray'
  | 'infoline'
  | 'extended'
  | 'trend_angle'
  | 'hline'
  | 'hray'
  | 'vline'
  | 'crossline'
  | 'channel'
  | 'regression_trend'
  | 'flat_top_bottom'
  | 'disjoint_channel'
  | 'pitchfork'
  | 'schiff_pitchfork'
  | 'modified_schiff_pitchfork'
  | 'inside_pitchfork'
  // Gann & Fibonacci (15 + pitchfan)
  | 'fibonacci'
  | 'fibext'
  | 'fib_channel'
  | 'fib_timezone'
  | 'fib_trend_time'
  | 'fib_speed_fan'
  | 'fib_arcs'
  | 'fib_circles'
  | 'fib_spiral'
  | 'fib_wedge'
  | 'pitchfan'
  | 'gann_box'
  | 'gann_square'
  | 'gann_square_fixed'
  | 'gann_fan'
  // Patterns (14)
  | 'xabcd'
  | 'cypher'
  | 'head_shoulders'
  | 'abcd'
  | 'triangle_pattern'
  | 'three_drives'
  | 'elliott_12345'
  | 'elliott_abc'
  | 'elliott_abcde'
  | 'elliott_wxy'
  | 'elliott_wxyxz'
  | 'cyclic_lines'
  | 'time_cycles'
  | 'sine_line'
  // Forecast & Measure (12)
  | 'longpos'
  | 'shortpos'
  | 'forecast'
  | 'bars_pattern'
  | 'ghost_feed'
  | 'projection'
  | 'anchored_vwap'
  | 'fixed_range_vp'
  | 'anchored_vp'
  | 'pricerange'
  | 'daterange'
  | 'date_price_range'
  // Geometric Shapes (16)
  | 'brush'
  | 'highlighter'
  | 'arrow_marker'
  | 'arrow'
  | 'arrow_up'
  | 'arrow_down'
  | 'rect'
  | 'rotated_rect'
  | 'path'
  | 'circle'
  | 'ellipse'
  | 'polyline'
  | 'triangle'
  | 'arc'
  | 'curve'
  | 'double_curve'
  // Annotations (14)
  | 'text'
  | 'anchored_text'
  | 'note'
  | 'price_note'
  | 'pin'
  | 'table_annotation'
  | 'callout'
  | 'comment'
  | 'pricelabel'
  | 'signpost'
  | 'flag_mark'
  | 'image_annotation'
  | 'marker_x'
  | 'idea'
  // Visuals / Stickers (3)
  | 'visual_icon'
  | 'visual_sticker'
  | 'visual_emoji'
  | 'stamp';

export type WorkspaceTab =
  | 'charts'
  | 'watchlist'
  | 'markets'
  | 'community'
  | 'alerts'
  | 'insights'
  | 'menu'
  | 'profile';

export type AuthProviderType = 'google';

export interface AccountProfile {
  uid: string;
  provider: AuthProviderType;
  displayName: string;
  username: string;
  telegramUsername?: string;
  photoURL?: string;
  avatarPreset?: string;
  localAvatarDataUrl?: string;
  bio?: string;
  joinedAt?: string;
}

export type AnalysisDirection = 'long' | 'short' | 'edu';
export type AnalysisVisibility = 'public' | 'private';

export interface TradingAnalysisItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  authorAvatarPreset: string;
  symbol: string;
  timeframe: Timeframe;
  direction: AnalysisDirection;
  title: string;
  body: string;
  visibility: AnalysisVisibility;
  isEditorsPick?: boolean;
  isStarterPick?: boolean;
  chartBars: number[];
  boostsCount: number;
  commentsCount: number;
  lastCommentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AnalysisCommentItem {
  id: string;
  analysisId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  authorAvatarPreset: string;
  text: string;
  createdAt: number;
}

export interface FollowRecord {
  followerId: string;
  targetId: string;
  targetName: string;
  targetUsername: string;
  createdAt: number;
}

export type GroupCategory =
  | 'smc'
  | 'scalping'
  | 'swing'
  | 'crypto'
  | 'gold_fx'
  | 'education';

export type GroupJoinPolicy = 'approval_required' | 'open';

export type GroupRole = 'admin' | 'member';

export type GroupEmblem =
  | 'compass'
  | 'trending'
  | 'shield'
  | 'flame'
  | 'gem'
  | 'graduation';

export interface TradingGroupItem {
  id: string;
  name: string;
  description: string;
  category: GroupCategory;
  emblem: GroupEmblem;
  accentColor: string;
  joinPolicy: GroupJoinPolicy;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  ownerPhotoURL: string;
  pinnedNote: string;
  membersCount: number;
  analysesCount: number;
  messagesCount: number;
  lastMemberId?: string;
  lastMessageId?: string;
  lastAnalysisId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface GroupMemberItem {
  groupId: string;
  userId: string;
  displayName: string;
  username: string;
  photoURL: string;
  avatarPreset: string;
  role: GroupRole;
  joinedAt: number;
}

export interface GroupJoinRequestItem {
  groupId: string;
  userId: string;
  displayName: string;
  username: string;
  photoURL: string;
  avatarPreset: string;
  note: string;
  createdAt: number;
}

export interface JoinedGroupMembership {
  groupId: string;
  userId: string;
  groupName: string;
  role: GroupRole;
  joinedAt: number;
}

export interface GroupMessageItem {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  authorAvatarPreset: string;
  authorRole: GroupRole;
  text: string;
  attachedSymbol: string;
  attachedTimeframe: string;
  attachedDirection: '' | AnalysisDirection;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface GroupAnalysisItem {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  authorAvatarPreset: string;
  symbol: string;
  timeframe: Timeframe;
  direction: AnalysisDirection;
  title: string;
  body: string;
  entryPrice: string;
  stopLoss: string;
  takeProfit: string;
  chartBars: number[];
  mentorApproved: boolean;
  mentorFeedback: string;
  createdAt: number;
  updatedAt: number;
}

export interface GroupSkillDrillItem {
  id: string;
  groupId: string;
  authorId: string;
  symbol: string;
  timeframe: Timeframe;
  chartBars: number[];
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  votesCount: number;
  lastVoterId?: string;
  createdAt: number;
  updatedAt: number;
}

export type ReportTargetType =
  | 'analysis'
  | 'comment'
  | 'indicator'
  | 'group_message'
  | 'group_analysis'
  | 'user';

export type ReportReason =
  | 'spam'
  | 'abuse'
  | 'misleading'
  | 'inappropriate'
  | 'scam'
  | 'other';

export type ReportStatus = 'pending' | 'resolved' | 'dismissed';

export interface ContentReportItem {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  parentGroupId: string;
  parentAnalysisId: string;
  targetAuthorId: string;
  targetAuthorName: string;
  targetAuthorUsername: string;
  targetTitle: string;
  targetExcerpt: string;
  reason: ReportReason;
  details: string;
  reporterId: string;
  reporterName: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReportTargetDraft {
  targetType: ReportTargetType;
  targetId: string;
  parentGroupId?: string;
  parentAnalysisId?: string;
  targetAuthorId: string;
  targetAuthorName: string;
  targetAuthorUsername?: string;
  targetTitle?: string;
  targetExcerpt?: string;
}

export interface BannedUserItem {
  userId: string;
  displayName: string;
  username: string;
  reason: string;
  bannedBy: string;
  bannedAt: number;
}


export type LayoutMode = 'single' | 'split-h' | 'split-v' | 'quad';

export type Language = 'ar' | 'en';

export interface ChartSettings {
  // Symbol
  upColor: string;
  downColor: string;
  colorBasedOnPrevClose: boolean;
  showCandleBody: boolean;
  showCandleBorders: boolean;
  upBorderColor: string;
  downBorderColor: string;
  showCandleWicks: boolean;
  upWickColor: string;
  downWickColor: string;
  pricePrecisionMode: 'default' | '0' | '1' | '2' | '3' | '4' | '5';
  timezoneOffset: 'local' | 'UTC' | 'UTC+3' | 'UTC+4' | 'UTC-5' | 'UTC+1' | 'UTC+9';

  // Status Line
  showStatusTitle: boolean;
  statusTitleMode: 'name' | 'symbol' | 'desc';
  showOpenMarketStatus: boolean;
  showStatusLine: boolean;
  showBarChange: boolean;
  showVolumeInStatus: boolean;
  showLastDayChange: boolean;
  showIndicatorTitles: boolean;
  showIndicatorInputs: boolean;
  showIndicatorValues: boolean;
  showStatusBg: boolean;
  statusBgOpacity: number;

  // Scales & Lines
  currencyUnitDisplay: 'always' | 'hover' | 'hidden';
  scaleModesVisibility: 'always' | 'hover' | 'hidden';
  lockPriceToBarRatio: boolean;
  scalePlacement: 'auto' | 'right' | 'left';
  noOverlappingLabels: boolean;
  showPlusButton: boolean;
  showCountdown: boolean;
  symbolLabelMode: 'value_line' | 'value' | 'hidden';
  indicatorScaleLabels: 'value' | 'hidden';
  showHighLowTags: boolean;
  highTagColor: string;
  lowTagColor: string;
  showBidAsk: boolean;
  askColor: string;
  bidColor: string;
  showDayOfWeekOnLabels: boolean;
  dateFormat: 'dd MMM yy' | 'yyyy-MM-dd' | 'MM/dd/yyyy';
  timeFormat: '12h' | '24h';
  preserveLeftEdge: boolean;

  // Canvas
  canvasBgType: 'solid' | 'gradient';
  canvasBgColor1: string;
  canvasBgColor2: string;
  showGrid: boolean;
  showVertGrid: boolean;
  vertGridColor: string;
  showHorzGrid: boolean;
  horzGridColor: string;
  crosshairColor: string;
  showWatermark: boolean;
  watermarkColor: string;
  showDragonBackdrop?: boolean;
  scaleFontSize: number;
  scaleTextColor: string;
  scaleLineColor: string;
  navButtonsMode: 'hover' | 'always' | 'never';
  paneButtonsMode: 'hover' | 'always' | 'never';
  marginTopPct: number;
  marginBottomPct: number;
  marginRightBars: number;

  // Trading
  showQuickTrade: boolean;
  showRejectionOnly: boolean;
  showPositions: boolean;
  showReversePositionBtn: boolean;
  tradingControlsMode: 'hover' | 'always' | 'never';
  showPnL: boolean;
  pnlDisplayMode: 'money' | 'ticks' | 'percent';
  showExecutionMarkers: boolean;
  showBrackets: boolean;

  // Alerts
  showAlerts: boolean;
  alertLineColor: string;
  activeAlertsOnly: boolean;
  autoHideToast: boolean;

  // Events
  showIdeasOnChart: boolean;
  showSessionBreaks: boolean;
  sessionBreakColor: string;
  showEconomicEvents: boolean;
  showUpcomingEventsOnly: boolean;
  showEventBreaks: boolean;
  eventBreakColor: string;
  showLatestNewsOnChart: boolean;
}

export interface ChartPaneState {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  indicators: IndicatorConfig;
  autoScale: boolean;
  logScale: boolean;
  percentScale?: boolean;
  compareSymbol?: string | null;
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookSnapshot {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  spread: number;
  spreadPct: number;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  qty: number;
  entryPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: number;
}

export interface PaperTradeHistory {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  closedAt: number;
}

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolMeta {
  symbol: string;
  displaySymbol: string;
  nameAr: string;
  nameEn: string;
  exchange: string;
  provider?: string;
  instrumentType?: string;
  category: AssetCategory;
  basePrice: number;
  precision: number;
  binanceSymbol?: string;
  liveSource?: 'binance' | 'xauusd_oanda' | 'usoil_direct';
  currency: string;
  week52Low: number;
  week52High: number;
  marketCapOrVol: string;
  volatility: number;
  badgeColor: string;
}

export interface TickerQuote {
  symbol: string;
  price: number;
  bid?: number;
  ask?: number;
  prevClose: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  sparkline: number[];
  isLiveApi?: boolean;
}

export interface ChartPoint {
  time: number;
  price: number;
}

export type LineDashStyle = 'solid' | 'dashed' | 'dotted';

export type MagnetMode = 'off' | 'weak' | 'strong';

export interface DrawingLevelConfig {
  value: number;
  enabled: boolean;
  color: string;
  label?: string;
  lineStyle?: LineDashStyle;
  lineWidth?: 1 | 2 | 3 | 4;
}

export interface VisibilityRangeSetting {
  enabled: boolean;
  min: number;
  max: number;
}

export interface DrawingVisibilityConfig {
  ticks: boolean;
  seconds: VisibilityRangeSetting;
  minutes: VisibilityRangeSetting;
  hours: VisibilityRangeSetting;
  days: VisibilityRangeSetting;
  weeks: VisibilityRangeSetting;
  months: VisibilityRangeSetting;
  ranges: boolean;
}

export type AdvancedFibGannType =
  | 'fibonacci'
  | 'fibext'
  | 'fib_channel'
  | 'fib_timezone'
  | 'fib_trend_time'
  | 'fib_speed_fan'
  | 'fib_arcs'
  | 'fib_circles'
  | 'fib_spiral'
  | 'fib_wedge'
  | 'pitchfork'
  | 'schiff_pitchfork'
  | 'modified_schiff_pitchfork'
  | 'inside_pitchfork'
  | 'pitchfan'
  | 'gann_box'
  | 'gann_square'
  | 'gann_square_fixed'
  | 'gann_fan';

export type TrendlineStatKey =
  | 'price_range'
  | 'percent_change'
  | 'pips_change'
  | 'bars_range'
  | 'datetime_range'
  | 'distance'
  | 'angle';

export type StatsPositionOption = 'left' | 'center' | 'right' | 'auto';
export type LineEndCap = 'normal' | 'arrow';

export type TwoPointLineDrawingType =
  | 'trendline'
  | 'ray'
  | 'infoline'
  | 'extended'
  | 'hray'
  | 'arrow'
  | 'trend_angle'
  | 'arrow_marker'
  | 'regression_trend'
  | 'forecast'
  | 'bars_pattern'
  | 'ghost_feed'
  | 'cyclic_lines'
  | 'time_cycles'
  | 'sine_line'
  | 'date_price_range'
  | 'fixed_range_vp'
  | 'ellipse'
  | 'price_note'
  | 'callout'
  | 'image_annotation';

export type MultiPointDrawingType =
  | 'brush'
  | 'highlighter'
  | 'path'
  | 'polyline'
  | 'flat_top_bottom'
  | 'disjoint_channel'
  | 'rotated_rect'
  | 'triangle'
  | 'arc'
  | 'curve'
  | 'double_curve'
  | 'projection'
  | 'xabcd'
  | 'cypher'
  | 'head_shoulders'
  | 'abcd'
  | 'triangle_pattern'
  | 'three_drives'
  | 'elliott_12345'
  | 'elliott_abc'
  | 'elliott_abcde'
  | 'elliott_wxy'
  | 'elliott_wxyxz';

export type OnePointAnnotationType =
  | 'text'
  | 'pricelabel'
  | 'anchored_text'
  | 'note'
  | 'pin'
  | 'table_annotation'
  | 'comment'
  | 'signpost'
  | 'flag_mark'
  | 'arrow_up'
  | 'arrow_down'
  | 'marker_x'
  | 'idea'
  | 'anchored_vwap'
  | 'anchored_vp'
  | 'stamp';

export interface DrawingStyleMeta {
  lineWidth?: 1 | 2 | 3 | 4;
  lineStyle?: LineDashStyle;
  opacity?: number;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  leftEndCap?: LineEndCap;
  rightEndCap?: LineEndCap;
  showMidpoint?: boolean;
  showPriceTag?: boolean;
  showMiddleLine?: boolean;
  middleLineColor?: string;
  middleLineStyle?: LineDashStyle;
  middleLineWidth?: 1 | 2 | 3 | 4;
  middleLineOpacity?: number;
  backgroundColor?: string;
  borderColor?: string;
  showBorder?: boolean;
  customTitle?: string;
  showStats?: boolean;
  statsItems?: TrendlineStatKey[];
  statsPosition?: StatsPositionOption;
  labelText?: string;
  textColor?: string;
  textSize?: number;
  textBold?: boolean;
  textItalic?: boolean;
  textAlignH?: 'left' | 'center' | 'right';
  textAlignV?: 'top' | 'middle' | 'bottom';
  // Fib / Gann / Pitchfork options (from TradingView spec PDF)
  levelsConfig?: DrawingLevelConfig[];
  timeLevelsConfig?: DrawingLevelConfig[];
  useSingleColor?: boolean;
  singleColor?: string;
  backgroundEnabled?: boolean;
  backgroundOpacity?: number; // 0..100
  showTrendline?: boolean;
  trendlineColor?: string;
  trendlineStyle?: LineDashStyle;
  trendlineWidth?: 1 | 2 | 3 | 4;
  showPrices?: boolean;
  showLevels?: boolean;
  levelsFormat?: 'values' | 'percent';
  labelsAlignH?: 'left' | 'center' | 'right';
  labelsAlignV?: 'top' | 'middle' | 'bottom';
  topLabels?: boolean;
  bottomLabels?: boolean;
  leftLabels?: boolean;
  rightLabels?: boolean;
  invert?: boolean;
  reverse?: boolean;
  logScaleFib?: boolean;
  showGrid?: boolean;
  showAngles?: boolean;
  fullCircles?: boolean;
  counterclockwise?: boolean;
  percentCoeffs?: boolean;
  priceBarRatio?: number;
  // Regression Trend
  regUpperMult?: number;
  regLowerMult?: number;
  regShowUpper?: boolean;
  regShowLower?: boolean;
  regShowPearson?: boolean;
  // Patterns & Elliott Waves
  showWaveLabels?: boolean;
  showRatios?: boolean;
  waveDegree?: 'subminuette' | 'minuette' | 'minute' | 'minor' | 'intermediate' | 'primary';
  waveLabelColor?: string;
  filled?: boolean;
  // Anchored VWAP & Volume Profile & Bars Pattern / Forecast
  vwapSource?: 'hlc3' | 'close' | 'ohlc4' | 'hl2';
  vwapShowBands?: boolean;
  vwapBandMult1?: number;
  vwapBandMult2?: number;
  vwapBandColor?: string;
  vpRowCount?: number;
  vpValueAreaPct?: number;
  vpShowPoc?: boolean;
  vpPocColor?: string;
  vpUpColor?: string;
  vpDownColor?: string;
  vpVaUpColor?: string;
  vpVaDownColor?: string;
  vpWidthPct?: number;
  vpPlacement?: 'left' | 'right';
  invertedPattern?: boolean;
  mirroredPattern?: boolean;
  barsPatternMode?: 'candles' | 'bars' | 'line';
  forecastSuccessColor?: string;
  forecastFailColor?: string;
  // Visual Stamps / Image / Table / Anchored Text
  stampKind?: 'icon' | 'sticker' | 'emoji';
  stampValue?: string;
  stampSize?: number;
  imageDataUrl?: string;
  tableData?: string[][];
  screenXRatio?: number;
  screenYRatio?: number;
  closedPath?: boolean;
  // Long / Short Position options (from PDF 1 pp 1-3)
  accountSize?: number;
  riskPct?: number;
  qty?: number;
  lotSize?: number;
  lineColor?: string;
  stopColor?: string;
  targetColor?: string;
  showPriceLabel?: boolean;
  statsMode?: 'tp_sl_offset' | 'full' | 'ticks_only';
  compactStats?: boolean;
  alwaysShowStats?: boolean;
  // Granular timeframe visibility
  visibility?: DrawingVisibilityConfig;
}

export type DrawingObject = DrawingStyleMeta &
  (
    | {
        id: string;
        type: TwoPointLineDrawingType;
        p1: ChartPoint;
        p2: ChartPoint;
        color: string;
      }
    | {
        id: string;
        type: 'hline';
        price: number;
        color: string;
      }
    | {
        id: string;
        type: 'vline';
        time: number;
        color: string;
      }
    | {
        id: string;
        type: 'crossline';
        p1: ChartPoint;
        color: string;
      }
    | {
        id: string;
        type: 'channel';
        p1: ChartPoint;
        p2: ChartPoint;
        offsetPrice: number;
        color: string;
      }
    | {
        id: string;
        type: AdvancedFibGannType;
        p1: ChartPoint;
        p2: ChartPoint;
        p3?: ChartPoint;
        color: string;
      }
    | {
        id: string;
        type: 'longpos' | 'shortpos';
        entry: ChartPoint;
        endTime: number;
        targetPrice: number;
        stopPrice: number;
        color?: string;
      }
    | {
        id: string;
        type: 'pricerange' | 'daterange' | 'rect' | 'circle' | 'measure';
        p1: ChartPoint;
        p2: ChartPoint;
        color: string;
      }
    | {
        id: string;
        type: MultiPointDrawingType;
        points: ChartPoint[];
        color: string;
      }
    | {
        id: string;
        type: OnePointAnnotationType;
        p1: ChartPoint;
        text: string;
        color: string;
      }
  );

export interface IndicatorConfig {
  sma20: boolean;
  ema50: boolean;
  ema200: boolean;
  bollinger: boolean;
  vwap: boolean;
  supertrend: boolean;
  volume: boolean;
  rsi: boolean;
  macd: boolean;
  stochRsi: boolean;
  atr: boolean;
}

export interface PinePlotSeries {
  id: string;
  title: string;
  color: string;
  lineWidth: number;
  values: (number | null)[];
  style: 'line' | 'histogram' | 'columns' | 'circles' | 'area' | 'stepline';
  isHline?: boolean;
  hlineStyle?: 'solid' | 'dashed' | 'dotted';
}

export interface PineSignalMarker {
  index: number;
  type: 'buy' | 'sell';
  text: string;
  color: string;
  shape?:
    | 'triangleup'
    | 'triangledown'
    | 'arrowup'
    | 'arrowdown'
    | 'circle'
    | 'diamond'
    | 'labelup'
    | 'labeldown'
    | 'cross'
    | 'xcross'
    | 'char';
  location?: 'belowbar' | 'abovebar' | 'top' | 'bottom' | 'absolute';
  textcolor?: string;
  charText?: string;
  price?: number;
}

export type IndicatorVisibility = 'private' | 'public_protected' | 'public_open';

export type IndicatorScriptCategory =
  | 'trend'
  | 'momentum'
  | 'volatility'
  | 'volume'
  | 'strategy';

export interface PineScriptItem {
  id: string;
  name: string;
  description?: string;
  code: string;
  protectedOps?: string[];
  inputValues?: Record<string, number | boolean | string>;
  overlay: boolean;
  enabled: boolean;
  author?: string;
  authorId?: string;
  visibility?: IndicatorVisibility;
  scriptCategory?: IndicatorScriptCategory;
  publishedId?: string;
  category?: 'user' | 'community_published' | 'editors' | 'top' | 'trending';
  likes?: number;
  updatedAt: number;
}

export interface EvaluatedPineScript {
  id: string;
  name: string;
  shortTitle?: string;
  version?: number;
  overlay: boolean;
  isStrategy?: boolean;
  plots: PinePlotSeries[];
  plotcandles?: import('./engine.types').ScriptPlotCandleOutput[];
  fills?: import('./engine.types').ScriptFillOutput[];
  signals: PineSignalMarker[];
  bgcolors?: (string | null)[];
  barcolors?: (string | null)[];
  boxes?: import('./engine.types').ScriptBoxObject[];
  lines?: import('./engine.types').ScriptLineObject[];
  labels?: import('./engine.types').ScriptLabelObject[];
  polylines?: import('./engine.types').ScriptPolylineObject[];
  tables?: import('./engine.types').ScriptTableObject[];
  inputs?: import('./engine.types').ScriptInputDef[];
  strategyReport?: import('./engine.types').StrategyReport;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  condition: 'above' | 'below';
  targetPrice: number;
  note: string;
  active: boolean;
  triggeredAt?: number;
  createdAt: number;
}

export interface EconomicEvent {
  id: string;
  time: string;
  currency: string;
  titleAr: string;
  titleEn: string;
  impact: 'high' | 'medium' | 'low';
  actual: string;
  forecast: string;
  previous: string;
}

export interface MarketInsight {
  id: string;
  symbol: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  bias: 'bullish' | 'bearish' | 'neutral';
  timeframe: string;
  publishedAt: string;
  source?: string;
}

export interface IndicatorParams {
  sma20: { length: number; color: string; lineWidth: number };
  ema50: { length: number; color: string; lineWidth: number };
  ema200: { length: number; color: string; lineWidth: number };
  bollinger: { length: number; mult: number; color: string; lineWidth: number };
  vwap: { color: string; lineWidth: number };
  supertrend: { atrLength: number; factor: number; upColor: string; downColor: string; lineWidth: number };
  volume: { upColor: string; downColor: string };
  rsi: { length: number; overbought: number; oversold: number; color: string; lineWidth: number };
  macd: { fast: number; slow: number; signal: number; macdColor: string; signalColor: string };
  stochRsi: { rsiLen: number; stochLen: number; kSmooth: number; dSmooth: number; kColor: string; dColor: string };
  atr: { length: number; color: string; lineWidth: number };
}

export const DEFAULT_INDICATOR_PARAMS: IndicatorParams = {
  sma20: { length: 20, color: '#F59E0B', lineWidth: 1.5 },
  ema50: { length: 50, color: '#38BDF8', lineWidth: 1.5 },
  ema200: { length: 200, color: '#A855F7', lineWidth: 1.5 },
  bollinger: { length: 20, mult: 2, color: '#38BDF8', lineWidth: 1.25 },
  vwap: { color: '#EC4899', lineWidth: 1.6 },
  supertrend: { atrLength: 10, factor: 3, upColor: '#089981', downColor: '#F23645', lineWidth: 1.8 },
  volume: { upColor: '#089981', downColor: '#F23645' },
  rsi: { length: 14, overbought: 70, oversold: 30, color: '#A855F7', lineWidth: 1.5 },
  macd: { fast: 12, slow: 26, signal: 9, macdColor: '#2962FF', signalColor: '#F59E0B' },
  stochRsi: { rsiLen: 14, stochLen: 14, kSmooth: 3, dSmooth: 3, kColor: '#2962FF', dColor: '#F59E0B' },
  atr: { length: 14, color: '#14B8A6', lineWidth: 1.5 },
};

export interface DrawingTemplate {
  id: string;
  name: string;
  isBuiltin?: boolean;
  color: string;
  lineWidth: 1 | 2 | 3 | 4;
  lineStyle: LineDashStyle;
  opacity: number;
  labelText?: string;
  textBold?: boolean;
  textItalic?: boolean;
  textSize?: number;
  textAlignH?: 'left' | 'center' | 'right';
  textAlignV?: 'top' | 'middle' | 'bottom';
  extendLeft?: boolean;
  extendRight?: boolean;
}
