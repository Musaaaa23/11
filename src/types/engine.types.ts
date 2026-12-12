import type { Candle } from './market';

export type ScriptInputType =
  | 'int'
  | 'float'
  | 'bool'
  | 'string'
  | 'color'
  | 'source'
  | 'text_area'
  | 'timeframe'
  | 'symbol'
  | 'session'
  | 'time'
  | 'price';

export interface ScriptInputDef {
  id: string;
  varName: string;
  type: ScriptInputType;
  title: string;
  defval: number | boolean | string;
  value: number | boolean | string;
  minval?: number;
  maxval?: number;
  step?: number;
  options?: string[];
  group?: string;
  tooltip?: string;
  inline?: string;
}

export type ScriptPlotStyle =
  | 'line'
  | 'histogram'
  | 'columns'
  | 'circles'
  | 'area'
  | 'stepline';

export type ScriptHlineStyle = 'solid' | 'dashed' | 'dotted';

export type ScriptShapeType =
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

export interface ScriptPlotOutput {
  id: string;
  title: string;
  color: string;
  lineWidth: number;
  values: (number | null)[];
  style: ScriptPlotStyle;
  isHline?: boolean;
  hlineStyle?: ScriptHlineStyle;
}

export interface ScriptPlotCandleBar {
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  color?: string;
  wickcolor?: string;
  bordercolor?: string;
}

export interface ScriptPlotCandleOutput {
  id: string;
  title: string;
  isBar?: boolean;
  bars: (ScriptPlotCandleBar | null)[];
}

export interface ScriptFillOutput {
  id: string;
  plot1Id: string;
  plot2Id: string;
  color: string;
  title?: string;
}

export interface ScriptShapeOutput {
  index: number;
  type: 'buy' | 'sell';
  shape: ScriptShapeType;
  location: 'belowbar' | 'abovebar' | 'top' | 'bottom' | 'absolute';
  text: string;
  color: string;
  textcolor?: string;
  charText?: string;
  price?: number;
}

export type ScriptLineStyle = 'solid' | 'dashed' | 'dotted';
export type ScriptExtendMode = 'none' | 'right' | 'left' | 'both';

export interface ScriptLineObject {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  style: ScriptLineStyle;
  extend: ScriptExtendMode;
}

export interface ScriptBoxObject {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  bgcolor: string;
  borderColor: string;
  borderWidth: number;
  borderStyle: ScriptLineStyle;
  extend: ScriptExtendMode;
  text: string;
  textColor: string;
  textSize?: 'tiny' | 'small' | 'normal' | 'large' | 'huge';
  textHalign?: 'left' | 'center' | 'right';
  textValign?: 'top' | 'center' | 'bottom';
}

export type ScriptLabelStyle =
  | 'label_up'
  | 'label_down'
  | 'label_left'
  | 'label_right'
  | 'label_center'
  | 'none';

export interface ScriptLabelObject {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  textcolor: string;
  style: ScriptLabelStyle;
  size: 'tiny' | 'small' | 'normal' | 'large' | 'huge';
}

export interface ScriptPolylinePoint {
  x: number;
  y: number;
  time?: number;
}

export interface ScriptPolylineObject {
  id: string;
  points: ScriptPolylinePoint[];
  curved: boolean;
  closed: boolean;
  lineColor: string;
  fillColor?: string;
  lineStyle: ScriptLineStyle;
  lineWidth: number;
}

export interface ScriptTableCell {
  text: string;
  bgcolor?: string;
  textColor?: string;
  textSize?: 'tiny' | 'small' | 'normal' | 'large' | 'huge';
  textHalign?: 'left' | 'center' | 'right';
  textValign?: 'top' | 'center' | 'bottom';
  width?: number;
  height?: number;
}

export type ScriptTablePosition =
  | 'top_left'
  | 'top_center'
  | 'top_right'
  | 'middle_left'
  | 'middle_center'
  | 'middle_right'
  | 'bottom_left'
  | 'bottom_center'
  | 'bottom_right';

export interface ScriptTableObject {
  id: string;
  position: ScriptTablePosition;
  columns: number;
  rows: number;
  bgcolor: string;
  borderColor: string;
  borderWidth: number;
  frameColor: string;
  frameWidth: number;
  cells: (ScriptTableCell | null)[][];
}

export interface StrategyTradeRecord {
  id: string;
  entryId: string;
  direction: 'long' | 'short';
  entryIndex: number;
  exitIndex: number;
  entryPrice: number;
  exitPrice: number;
  qty: number;
  pnl: number;
  pnlPct: number;
  commission: number;
  reason: string;
}

export interface StrategyReport {
  title: string;
  initialCapital: number;
  finalEquity: number;
  netProfit: number;
  netProfitPct: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  avgTradePnl: number;
  grossProfit: number;
  grossLoss: number;
  openPosition?: {
    direction: 'long' | 'short';
    entryIndex: number;
    entryPrice: number;
    qty: number;
    unrealizedPnl: number;
  } | null;
  trades: StrategyTradeRecord[];
  equityCurve: number[];
}

export interface EngineEvaluatedScript {
  id: string;
  name: string;
  shortTitle?: string;
  version?: number;
  overlay: boolean;
  isStrategy: boolean;
  plots: ScriptPlotOutput[];
  plotcandles?: ScriptPlotCandleOutput[];
  fills: ScriptFillOutput[];
  signals: ScriptShapeOutput[];
  bgcolors: (string | null)[];
  barcolors: (string | null)[];
  boxes: ScriptBoxObject[];
  lines: ScriptLineObject[];
  labels: ScriptLabelObject[];
  polylines?: ScriptPolylineObject[];
  tables?: ScriptTableObject[];
  inputs: ScriptInputDef[];
  strategyReport?: StrategyReport;
}

export interface EngineCompileResult {
  ok: boolean;
  evaluated: EngineEvaluatedScript;
  errorLine?: number;
  errorMessage?: string;
  logs: string[];
  executionMs: number;
  sandboxed: boolean;
}

export interface WorkerExecuteRequest {
  requestId: number;
  script: {
    id: string;
    name: string;
    code: string;
    protectedOps?: string[];
    overlay: boolean;
    inputValues?: Record<string, number | boolean | string>;
  };
  candles: Candle[];
  symbol?: string;
  timeframe?: string;
}

export interface WorkerExecuteResponse {
  requestId: number;
  result: EngineCompileResult;
}
