import type {
  AdvancedFibGannType,
  DrawingLevelConfig,
  DrawingObject,
  DrawingTool,
  DrawingVisibilityConfig,
  MultiPointDrawingType,
  OnePointAnnotationType,
  Timeframe,
  TrendlineStatKey,
  TwoPointLineDrawingType,
} from '../types/market';

export const THREE_POINT_TOOLS = new Set<DrawingTool>([
  'channel',
  'fibext',
  'fib_channel',
  'fib_trend_time',
  'pitchfork',
  'schiff_pitchfork',
  'modified_schiff_pitchfork',
  'inside_pitchfork',
  'pitchfan',
  'flat_top_bottom',
  'disjoint_channel',
  'rotated_rect',
  'triangle',
  'arc',
  'curve',
  'projection',
]);

export const ADVANCED_FIB_GANN_TYPES = new Set<AdvancedFibGannType>([
  'fibonacci',
  'fibext',
  'fib_channel',
  'fib_timezone',
  'fib_trend_time',
  'fib_speed_fan',
  'fib_arcs',
  'fib_circles',
  'fib_spiral',
  'fib_wedge',
  'pitchfork',
  'schiff_pitchfork',
  'modified_schiff_pitchfork',
  'inside_pitchfork',
  'pitchfan',
  'gann_box',
  'gann_square',
  'gann_square_fixed',
  'gann_fan',
]);

export const ONE_POINT_TOOLS = new Set<DrawingTool>([
  'hline',
  'vline',
  'crossline',
  'text',
  'pricelabel',
  'anchored_text',
  'note',
  'pin',
  'table_annotation',
  'comment',
  'signpost',
  'flag_mark',
  'arrow_up',
  'arrow_down',
  'marker_x',
  'idea',
  'anchored_vwap',
  'anchored_vp',
  'visual_icon',
  'visual_sticker',
  'visual_emoji',
  'stamp',
]);

export const TWO_POINT_LINE_TYPES = new Set<TwoPointLineDrawingType>([
  'trendline',
  'ray',
  'infoline',
  'extended',
  'hray',
  'arrow',
  'trend_angle',
  'arrow_marker',
  'regression_trend',
  'forecast',
  'bars_pattern',
  'ghost_feed',
  'cyclic_lines',
  'time_cycles',
  'sine_line',
  'date_price_range',
  'fixed_range_vp',
  'ellipse',
  'price_note',
  'callout',
  'image_annotation',
]);

export const MULTI_POINT_TYPES = new Set<MultiPointDrawingType>([
  'brush',
  'highlighter',
  'path',
  'polyline',
  'flat_top_bottom',
  'disjoint_channel',
  'rotated_rect',
  'triangle',
  'arc',
  'curve',
  'double_curve',
  'projection',
  'xabcd',
  'cypher',
  'head_shoulders',
  'abcd',
  'triangle_pattern',
  'three_drives',
  'elliott_12345',
  'elliott_abc',
  'elliott_abcde',
  'elliott_wxy',
  'elliott_wxyxz',
]);

export const PATTERN_VERTEX_LABELS: Partial<Record<MultiPointDrawingType, string[]>> = {
  xabcd: ['X', 'A', 'B', 'C', 'D'],
  cypher: ['X', 'A', 'B', 'C', 'D'],
  head_shoulders: ['1', 'LS', '2', 'H', '3', 'RS', '4'],
  abcd: ['A', 'B', 'C', 'D'],
  triangle_pattern: ['A', 'B', 'C', 'D'],
  three_drives: ['1', 'A', '2', 'B', '3', 'C', 'D'],
  elliott_12345: ['(0)', '(1)', '(2)', '(3)', '(4)', '(5)'],
  elliott_abc: ['(0)', '(A)', '(B)', '(C)'],
  elliott_abcde: ['(0)', '(A)', '(B)', '(C)', '(D)', '(E)'],
  elliott_wxy: ['(0)', '(W)', '(X)', '(Y)'],
  elliott_wxyxz: ['(0)', '(W)', '(X)', '(Y)', '(X)', '(Z)'],
};

export function getRequiredPointsForTool(tool: DrawingTool): number | 'freehand' | 'poly' {
  if (tool === 'crosshair') return 0;
  if (tool === 'brush' || tool === 'highlighter') return 'freehand';
  if (tool === 'path' || tool === 'polyline') return 'poly';
  if (ONE_POINT_TOOLS.has(tool)) return 1;
  if (THREE_POINT_TOOLS.has(tool)) return 3;
  if (
    tool === 'abcd' ||
    tool === 'triangle_pattern' ||
    tool === 'elliott_abc' ||
    tool === 'elliott_wxy' ||
    tool === 'double_curve'
  ) {
    return 4;
  }
  if (tool === 'xabcd' || tool === 'cypher') return 5;
  if (tool === 'elliott_12345' || tool === 'elliott_abcde' || tool === 'elliott_wxyxz') return 6;
  if (tool === 'head_shoulders' || tool === 'three_drives') return 7;
  return 2;
}

export function isSingleClickTool(tool: DrawingTool): boolean {
  return ONE_POINT_TOOLS.has(tool);
}

export function isThreePointTool(tool: DrawingTool): boolean {
  return THREE_POINT_TOOLS.has(tool);
}

export function isTwoPointLineType(type: string): type is TwoPointLineDrawingType {
  return TWO_POINT_LINE_TYPES.has(type as TwoPointLineDrawingType);
}

export function isMultiPointDrawingType(type: string): type is MultiPointDrawingType {
  return MULTI_POINT_TYPES.has(type as MultiPointDrawingType);
}

export function isAdvancedFibGannType(type: string): type is AdvancedFibGannType {
  return ADVANCED_FIB_GANN_TYPES.has(type as AdvancedFibGannType);
}

export function isAdvancedFibGannDrawing(
  d: DrawingObject
): d is Extract<DrawingObject, { type: AdvancedFibGannType }> {
  return ADVANCED_FIB_GANN_TYPES.has(d.type as AdvancedFibGannType);
}

export function isPitchforkType(type: string): boolean {
  return (
    type === 'pitchfork' ||
    type === 'schiff_pitchfork' ||
    type === 'modified_schiff_pitchfork' ||
    type === 'inside_pitchfork' ||
    type === 'pitchfan'
  );
}

export function isPatternType(type: string): boolean {
  return type in PATTERN_VERTEX_LABELS;
}

export const ALL_TRENDLINE_STATS: TrendlineStatKey[] = [
  'price_range',
  'percent_change',
  'pips_change',
  'bars_range',
  'datetime_range',
  'distance',
  'angle',
];

export const DEFAULT_TRENDLINE_STATS: TrendlineStatKey[] = ['pips_change'];

export function isTrendlineFamilyType(type: string): boolean {
  return (
    type === 'trendline' ||
    type === 'ray' ||
    type === 'infoline' ||
    type === 'extended' ||
    type === 'hray' ||
    type === 'arrow' ||
    type === 'trend_angle' ||
    type === 'arrow_marker'
  );
}

export function isOnePointAnnotationType(type: string): type is OnePointAnnotationType {
  return (
    type === 'text' ||
    type === 'pricelabel' ||
    type === 'anchored_text' ||
    type === 'note' ||
    type === 'pin' ||
    type === 'table_annotation' ||
    type === 'comment' ||
    type === 'signpost' ||
    type === 'flag_mark' ||
    type === 'arrow_up' ||
    type === 'arrow_down' ||
    type === 'marker_x' ||
    type === 'idea' ||
    type === 'anchored_vwap' ||
    type === 'anchored_vp' ||
    type === 'stamp'
  );
}

export function createDefaultVisibility(): DrawingVisibilityConfig {
  return {
    ticks: true,
    seconds: { enabled: true, min: 1, max: 59 },
    minutes: { enabled: true, min: 1, max: 59 },
    hours: { enabled: true, min: 1, max: 24 },
    days: { enabled: true, min: 1, max: 366 },
    weeks: { enabled: true, min: 1, max: 52 },
    months: { enabled: true, min: 1, max: 12 },
    ranges: true,
  };
}

export function isDrawingVisibleOnTimeframe(
  d: DrawingObject,
  timeframe: Timeframe
): boolean {
  if (d.hidden) return false;
  const vis = d.visibility;
  if (!vis) return true;
  const match = String(timeframe).match(/^(\d+)([smHDWM])$/);
  if (!match) return true;
  const num = Number(match[1]);
  const unit = match[2];
  if (unit === 's') {
    return vis.seconds.enabled && num >= vis.seconds.min && num <= vis.seconds.max;
  }
  if (unit === 'm') {
    return vis.minutes.enabled && num >= vis.minutes.min && num <= vis.minutes.max;
  }
  if (unit === 'H') {
    return vis.hours.enabled && num >= vis.hours.min && num <= vis.hours.max;
  }
  if (unit === 'D') {
    return vis.days.enabled && num >= vis.days.min && num <= vis.days.max;
  }
  if (unit === 'W') {
    return vis.weeks.enabled && num >= vis.weeks.min && num <= vis.weeks.max;
  }
  if (unit === 'M') {
    return vis.months.enabled && num >= vis.months.min && num <= vis.months.max;
  }
  return true;
}

export function getDefaultLevelsForTool(type: AdvancedFibGannType): DrawingLevelConfig[] {
  switch (type) {
    case 'fibonacci':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 0.236, enabled: true, color: '#F23645' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 0.786, enabled: true, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 1.618, enabled: true, color: '#2962FF' },
        { value: 2.618, enabled: true, color: '#F23645' },
        { value: 3.618, enabled: true, color: '#9C27B0' },
        { value: 4.236, enabled: true, color: '#E91E63' },
        { value: 1.272, enabled: false, color: '#FF9800' },
        { value: 1.414, enabled: false, color: '#E91E63' },
        { value: 2, enabled: false, color: '#009688' },
      ];
    case 'fibext':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 0.236, enabled: true, color: '#F23645' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 0.786, enabled: true, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 1.618, enabled: true, color: '#2962FF' },
        { value: 2.618, enabled: true, color: '#F23645' },
        { value: 3.618, enabled: true, color: '#9C27B0' },
        { value: 4.236, enabled: true, color: '#E91E63' },
        { value: 1.272, enabled: false, color: '#FF9800' },
        { value: 1.414, enabled: false, color: '#E91E63' },
        { value: 2, enabled: false, color: '#009688' },
      ];
    case 'fib_channel':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 0.236, enabled: true, color: '#F23645' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 0.786, enabled: true, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 1.618, enabled: true, color: '#2962FF' },
        { value: 2.618, enabled: true, color: '#F23645' },
        { value: 3.618, enabled: false, color: '#9C27B0' },
        { value: 4.236, enabled: false, color: '#E91E63' },
      ];
    case 'fib_timezone':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 2, enabled: true, color: '#F23645' },
        { value: 3, enabled: true, color: '#FF9800' },
        { value: 5, enabled: true, color: '#4CAF50' },
        { value: 8, enabled: true, color: '#009688' },
        { value: 13, enabled: true, color: '#00BCD4' },
        { value: 21, enabled: true, color: '#2962FF' },
        { value: 34, enabled: true, color: '#9C27B0' },
        { value: 55, enabled: true, color: '#E91E63' },
        { value: 89, enabled: true, color: '#787B86' },
      ];
    case 'fib_trend_time':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 1.382, enabled: true, color: '#2962FF' },
        { value: 1.618, enabled: true, color: '#F23645' },
        { value: 2, enabled: true, color: '#9C27B0' },
        { value: 2.382, enabled: false, color: '#00BCD4' },
        { value: 2.618, enabled: true, color: '#E91E63' },
        { value: 3, enabled: false, color: '#787B86' },
      ];
    case 'fib_speed_fan':
    case 'gann_box':
      return [
        { value: 0, enabled: true, color: '#787B86' },
        { value: 0.25, enabled: true, color: '#F23645' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 0.75, enabled: true, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#787B86' },
      ];
    case 'fib_arcs':
    case 'fib_circles':
    case 'fib_wedge':
      return [
        { value: 0.236, enabled: true, color: '#F23645' },
        { value: 0.382, enabled: true, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: true, color: '#009688' },
        { value: 0.786, enabled: true, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#787B86' },
        { value: 1.618, enabled: true, color: '#2962FF' },
        { value: 2.618, enabled: true, color: '#9C27B0' },
      ];
    case 'pitchfork':
    case 'schiff_pitchfork':
    case 'modified_schiff_pitchfork':
    case 'inside_pitchfork':
    case 'pitchfan':
      return [
        { value: 0.25, enabled: false, color: '#F23645' },
        { value: 0.382, enabled: false, color: '#FF9800' },
        { value: 0.5, enabled: true, color: '#4CAF50' },
        { value: 0.618, enabled: false, color: '#009688' },
        { value: 0.75, enabled: false, color: '#00BCD4' },
        { value: 1, enabled: true, color: '#2962FF' },
        { value: 1.5, enabled: false, color: '#9C27B0' },
        { value: 2, enabled: false, color: '#E91E63' },
      ];
    case 'gann_square':
    case 'gann_square_fixed':
      return [
        { value: 0, enabled: true, color: '#787B86', label: '0' },
        { value: 0.25, enabled: true, color: '#F23645', label: '0.25' },
        { value: 0.382, enabled: true, color: '#FF9800', label: '0.382' },
        { value: 0.5, enabled: true, color: '#4CAF50', label: '0.5' },
        { value: 0.618, enabled: true, color: '#009688', label: '0.618' },
        { value: 0.75, enabled: true, color: '#00BCD4', label: '0.75' },
        { value: 1, enabled: true, color: '#2962FF', label: '1' },
      ];
    case 'gann_fan':
      return [
        { value: 8, enabled: true, color: '#F23645', label: '1/8' },
        { value: 4, enabled: true, color: '#FF9800', label: '1/4' },
        { value: 3, enabled: true, color: '#FDD835', label: '1/3' },
        { value: 2, enabled: true, color: '#4CAF50', label: '1/2' },
        { value: 1, enabled: true, color: '#009688', label: '1/1' },
        { value: 0.5, enabled: true, color: '#00BCD4', label: '2/1' },
        { value: 0.333, enabled: true, color: '#2962FF', label: '3/1' },
        { value: 0.25, enabled: true, color: '#9C27B0', label: '4/1' },
        { value: 0.125, enabled: true, color: '#E91E63', label: '8/1' },
      ];
    case 'fib_spiral':
    default:
      return [];
  }
}

export function getDefaultTimeLevelsForTool(type: AdvancedFibGannType): DrawingLevelConfig[] {
  if (type === 'fib_speed_fan' || type === 'gann_box') {
    return [
      { value: 0, enabled: true, color: '#787B86' },
      { value: 0.25, enabled: true, color: '#F23645' },
      { value: 0.382, enabled: true, color: '#FF9800' },
      { value: 0.5, enabled: true, color: '#4CAF50' },
      { value: 0.618, enabled: true, color: '#009688' },
      { value: 0.75, enabled: true, color: '#00BCD4' },
      { value: 1, enabled: true, color: '#787B86' },
    ];
  }
  return [];
}

export function buildDefaultAdvancedDrawingProps(type: AdvancedFibGannType) {
  return {
    levelsConfig: getDefaultLevelsForTool(type),
    timeLevelsConfig: getDefaultTimeLevelsForTool(type),
    useSingleColor: false,
    singleColor: '#2962FF',
    backgroundEnabled: true,
    backgroundOpacity: 15,
    showTrendline: true,
    trendlineColor: '#787B86',
    trendlineStyle: 'dashed' as const,
    trendlineWidth: 1 as const,
    showPrices: true,
    showLevels: true,
    levelsFormat: 'values' as const,
    labelsAlignH: 'left' as const,
    labelsAlignV: 'middle' as const,
    topLabels: true,
    bottomLabels: true,
    leftLabels: true,
    rightLabels: true,
    invert: false,
    reverse: false,
    logScaleFib: false,
    showGrid: true,
    showAngles: true,
    fullCircles: false,
    counterclockwise: false,
    percentCoeffs: false,
    priceBarRatio: 1,
    visibility: createDefaultVisibility(),
  };
}

export function getDefaultChannelLevels(): DrawingLevelConfig[] {
  return [
    { value: -0.25, enabled: false, color: '#2962FF', lineStyle: 'solid', lineWidth: 1 },
    { value: 0, enabled: true, color: '#2962FF', lineStyle: 'solid', lineWidth: 2 },
    { value: 0.25, enabled: true, color: '#2962FF', lineStyle: 'solid', lineWidth: 1 },
    { value: 0.5, enabled: true, color: '#2962FF', lineStyle: 'dashed', lineWidth: 1 },
    { value: 0.75, enabled: true, color: '#2962FF', lineStyle: 'solid', lineWidth: 1 },
    { value: 1, enabled: true, color: '#2962FF', lineStyle: 'solid', lineWidth: 2 },
    { value: 1.25, enabled: false, color: '#2962FF', lineStyle: 'solid', lineWidth: 1 },
  ];
}

export function buildDefaultChannelProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    extendLeft: false,
    extendRight: false,
    backgroundEnabled: true,
    backgroundColor: '#2962FF',
    backgroundOpacity: 12,
    levelsConfig: getDefaultChannelLevels(),
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultRectProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    extendLeft: false,
    extendRight: false,
    showMiddleLine: false,
    middleLineColor: '#2962FF',
    middleLineStyle: 'dashed' as const,
    middleLineWidth: 1 as const,
    backgroundEnabled: true,
    backgroundColor: '#2962FF',
    backgroundOpacity: 18,
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultTrendlineProps(type: DrawingTool = 'trendline') {
  return {
    color: type === 'arrow_marker' ? '#2962FF' : type === 'infoline' ? '#2962FF' : '#2962FF',
    lineWidth: (type === 'arrow_marker' ? 4 : 2) as 1 | 2 | 3 | 4,
    lineStyle: 'solid' as const,
    leftEndCap: 'normal' as const,
    rightEndCap: (type === 'arrow' || type === 'arrow_marker' ? 'arrow' : 'normal') as 'normal' | 'arrow',
    extendLeft: type === 'extended',
    extendRight: type === 'ray' || type === 'extended' || type === 'hray',
    showMidpoint: false,
    showPriceTag: false,
    showStats: type === 'infoline' || type === 'trend_angle',
    statsItems: (type === 'trend_angle'
      ? ['angle', 'price_range', 'bars_range']
      : type === 'infoline'
        ? ['price_range', 'percent_change', 'bars_range', 'angle']
        : ['pips_change']) as TrendlineStatKey[],
    statsPosition: 'right' as const,
    alwaysShowStats: type === 'infoline' || type === 'trend_angle',
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultRegressionProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    extendLeft: false,
    extendRight: false,
    regUpperMult: 2,
    regLowerMult: -2,
    regShowUpper: true,
    regShowLower: true,
    regShowPearson: true,
    backgroundEnabled: true,
    backgroundColor: '#2962FF',
    backgroundOpacity: 10,
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultAnchoredVwapProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    vwapSource: 'hlc3' as const,
    vwapShowBands: false,
    vwapBandMult1: 1,
    vwapBandMult2: 2,
    vwapBandColor: '#089981',
    backgroundEnabled: true,
    backgroundOpacity: 10,
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultVolumeProfileProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    vpRowCount: 24,
    vpValueAreaPct: 70,
    vpShowPoc: true,
    vpPocColor: '#F23645',
    vpUpColor: '#2962FF',
    vpDownColor: '#F59E0B',
    vpVaUpColor: '#2962FF',
    vpVaDownColor: '#F59E0B',
    vpWidthPct: 34,
    vpPlacement: 'left' as const,
    backgroundEnabled: true,
    backgroundOpacity: 28,
    visibility: createDefaultVisibility(),
  };
}

export function buildDefaultPatternProps() {
  return {
    color: '#2962FF',
    lineWidth: 2 as const,
    lineStyle: 'solid' as const,
    backgroundEnabled: true,
    backgroundColor: '#2962FF',
    backgroundOpacity: 16,
    showWaveLabels: true,
    showRatios: true,
    waveDegree: 'minor' as const,
    waveLabelColor: '#2962FF',
    textSize: 11,
    visibility: createDefaultVisibility(),
  };
}


