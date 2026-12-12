import type {
  Candle,
  EvaluatedPineScript,
  PineScriptItem,
} from '../types/market';
import type { EngineCompileResult } from '../types/engine.types';
import { executeCustomScript } from '../engine/Runtime';
import { scriptWorkerRunner } from '../engine/WorkerRunner';

export interface PineCompileResult {
  ok: boolean;
  evaluated: EvaluatedPineScript;
  errorLine?: number;
  errorMessage?: string;
  logs: string[];
  executionMs?: number;
  sandboxed?: boolean;
}

const PINE_COLORS: Record<string, string> = {
  'color.blue': '#2962FF',
  'color.red': '#F23645',
  'color.green': '#089981',
  'color.lime': '#22C55E',
  'color.orange': '#F59E0B',
  'color.yellow': '#EAB308',
  'color.purple': '#A855F7',
  'color.fuchsia': '#EC4899',
  'color.aqua': '#38BDF8',
  'color.teal': '#14B8A6',
  'color.white': '#F8FAFC',
  'color.gray': '#94A3B8',
  'color.silver': '#CBD5E1',
};

export const DEFAULT_STARTER_PINE_CODE = `//@version=6
indicator("SMC FVG & EMA Sniper", overlay=true)

fastLen = input.int(9, title="Fast EMA", minval=2, maxval=100)
slowLen = input.int(21, title="Slow EMA", minval=5, maxval=250)
showFVG = input.bool(true, title="Show Fair Value Gaps")

fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)

p1 = plot(fast, title="EMA Fast", color=color.aqua, linewidth=2)
p2 = plot(slow, title="EMA Slow", color=color.orange, linewidth=2)
fill(p1, p2, color=fast > slow ? color.new(color.green, 88) : color.new(color.red, 88))

plotshape(ta.crossover(fast, slow), title="Buy", text="BUY", shape=shape.triangleup, location=location.belowbar, color=color.green)
plotshape(ta.crossunder(fast, slow), title="Sell", text="SELL", shape=shape.triangledown, location=location.abovebar, color=color.red)

// Fair Value Gap (FVG) Institutional Imbalance Boxes
if showFVG and bar_index >= 2
    if low[0] > high[2]
        box.new(left=bar_index - 2, top=low[0], right=bar_index + 8, bottom=high[2], bgcolor=color.new(color.green, 82), border_color=color.green, text="FVG+")
    if high[0] < low[2]
        box.new(left=bar_index - 2, top=low[2], right=bar_index + 8, bottom=high[0], bgcolor=color.new(color.red, 82), border_color=color.red, text="FVG-")
`;

export const PINE_TEMPLATES: { id: string; nameAr: string; nameEn: string; code: string }[] = [
  {
    id: 'tpl-smc-fvg',
    nameAr: 'مناطق الفجوة السعرية + EMA (SMC FVG)',
    nameEn: 'SMC FVG + EMA Ribbon',
    code: DEFAULT_STARTER_PINE_CODE,
  },
  {
    id: 'tpl-v6-dashboard',
    nameAr: 'لوحة بيانات v6 + UDT + جدول احترافي',
    nameEn: 'NexScript v6 Table Dashboard + UDT & Switch',
    code: `//@version=6
indicator("NexScript v6 Trend & RSI Dashboard", overlay=true)

type TrendInfo
    string regime
    color badgeColor
    float rsiVal

method formatScore(TrendInfo info) =>
    str.format("{0} ({1})", info.regime, str.tostring(math.round(info.rsiVal, 1)))

lenFast = input.int(20, title="EMA Fast", minval=5, maxval=100)
lenSlow = input.int(50, title="EMA Slow", minval=10, maxval=250)
rsiLen  = input.int(14, title="RSI Length", minval=5, maxval=50)

emaFast = ta.ema(close, lenFast)
emaSlow = ta.ema(close, lenSlow)
rsiNow  = nz(ta.rsi(close, rsiLen), 50)

plot(emaFast, title="EMA Fast", color=#38BDF8, linewidth=2)
plot(emaSlow, title="EMA Slow", color=#F59E0B, linewidth=2)

regime = switch
    emaFast > emaSlow and rsiNow > 55 => "BULLISH"
    emaFast < emaSlow and rsiNow < 45 => "BEARISH"
    => "NEUTRAL"

col = if regime == "BULLISH"
    #089981
else if regime == "BEARISH"
    #F23645
else
    #64748B

info = TrendInfo.new(regime, col, rsiNow)

var table dash = table.new(position.top_right, 2, 3, bgcolor=#0F172AE6, border_color=#334155, border_width=1, frame_color=#475569, frame_width=1)
if barstate.islast
    table.cell(dash, 0, 0, "SYSTEM", text_color=#E2E8F0, bgcolor=#1E293B, text_halign=text.align_left)
    table.cell(dash, 1, 0, syminfo.ticker, text_color=#38BDF8, bgcolor=#1E293B, text_halign=text.align_right)
    table.cell(dash, 0, 1, "Trend", text_color=#94A3B8, text_halign=text.align_left)
    table.cell(dash, 1, 1, info.formatScore(), text_color=color.white, bgcolor=info.badgeColor, text_halign=text.align_right)
    table.cell(dash, 0, 2, "RSI", text_color=#94A3B8, text_halign=text.align_left)
    table.cell(dash, 1, 2, str.tostring(math.round(rsiNow, 1)), text_color=#F59E0B, text_halign=text.align_right)
`,
  },
  {
    id: 'tpl-v6-polyline-candles',
    nameAr: 'شموع هايكن آشي + مسار Polyline (v6)',
    nameEn: 'NexScript v6 Plotcandle + Polyline Curve',
    code: `//@version=6
indicator("NexScript v6 Heikin Ashi & Wave", overlay=true)

haClose = (open + high + low + close) / 4
var float haOpen = na
haOpen := na(haOpen[1]) ? (open + close) / 2 : (haOpen[1] + haClose[1]) / 2
haHigh = math.max(high, haOpen, haClose)
haLow = math.min(low, haOpen, haClose)

col = haClose >= haOpen ? #08998199 : #F2364599
plotcandle(haOpen, haHigh, haLow, haClose, title="HA Overlay", color=col, wickcolor=col, bordercolor=col)

var array<chart.point> pts = array.new<chart.point>()
basis = ta.alma(close, 21, 0.85, 6)
if not na(basis) and bar_index % 4 == 0
    array.push(pts, chart.point.now(basis))
    if array.size(pts) > 35
        array.shift(pts)

if barstate.islast and array.size(pts) > 2
    polyline.new(pts, curved=true, closed=false, line_color=#38BDF8, line_width=2)
`,
  },
  {
    id: 'tpl-strategy-supertrend',
    nameAr: 'استراتيجية سوبرترند مع اختبار الأداء',
    nameEn: 'Supertrend Strategy Backtest',
    code: `//@version=6
strategy("Supertrend Pro Strategy", overlay=true, initial_capital=10000, commission=0.05, default_qty_value=1)

factor = input.float(3.0, title="ATR Factor", minval=1.0, maxval=8.0, step=0.5)
atrLen = input.int(10, title="ATR Length", minval=3, maxval=50)

[st, dir] = ta.supertrend(factor, atrLen)
plot(st, title="Supertrend", color=dir > 0 ? color.green : color.red, linewidth=2)
barcolor(dir > 0 ? color.new(color.green, 15) : color.new(color.red, 15))

longCond = ta.crossover(close, st)
shortCond = ta.crossunder(close, st)

if longCond
    strategy.entry("Long", strategy.long)
if shortCond
    strategy.entry("Short", strategy.short)
`,
  },
  {
    id: 'tpl-pivot-structure',
    nameAr: 'كشف القمم والقيعان ورسم خطوط السيولة',
    nameEn: 'Pivot High/Low Structure Lines',
    code: `//@version=6
indicator("Liquidity Pivot Structure", overlay=true)

leftBars = input.int(5, title="Left Bars", minval=2, maxval=20)
rightBars = input.int(5, title="Right Bars", minval=2, maxval=20)

ph = ta.pivothigh(high, leftBars, rightBars)
pl = ta.pivotlow(low, leftBars, rightBars)

if not na(ph)
    line.new(x1=bar_index - rightBars, y1=ph, x2=bar_index + 12, y2=ph, color=color.red, style=line.style_dashed, width=1.5)
    label.new(x=bar_index - rightBars, y=ph, text="HIGH", color=color.red, textcolor=color.white, style=label.style_label_down)
if not na(pl)
    line.new(x1=bar_index - rightBars, y1=pl, x2=bar_index + 12, y2=pl, color=color.green, style=line.style_dashed, width=1.5)
    label.new(x=bar_index - rightBars, y=pl, text="LOW", color=color.green, textcolor=color.white, style=label.style_label_up)
`,
  },
  {
    id: 'tpl-bb-squeeze',
    nameAr: 'بولينجر باندز وتظليل النطاق (Inputs + Fill)',
    nameEn: 'Bollinger Bands + Dynamic Fill',
    code: `//@version=6
indicator("Bollinger Bands Pro", overlay=true)

len = input.int(20, title="BB Length", minval=5, maxval=100)
mult = input.float(2.0, title="StdDev Mult", minval=0.5, maxval=5.0, step=0.25)

[mid, upper, lower] = ta.bb(close, len, mult)
pU = plot(upper, title="Upper", color=color.aqua, linewidth=1)
pM = plot(mid, title="Basis", color=color.orange, linewidth=1)
pL = plot(lower, title="Lower", color=color.aqua, linewidth=1)
fill(pU, pL, color=color.new(color.aqua, 90))
`,
  },
  {
    id: 'tpl-macd-osc',
    nameAr: 'الماكد المتطور (MACD + Histogram)',
    nameEn: 'MACD Ribbon & Histogram',
    code: `//@version=6
indicator("MACD Oscillator Pro", overlay=false)

fastLen = input.int(12, title="Fast", minval=2, maxval=50)
slowLen = input.int(26, title="Slow", minval=5, maxval=100)
sigLen = input.int(9, title="Signal", minval=2, maxval=40)

[macdLine, sigLine, hist] = ta.macd(close, fastLen, slowLen, sigLen)
plot(hist, title="Histogram", color=color.aqua, style=plot.style_histogram, linewidth=2)
plot(macdLine, title="MACD", color=color.blue, linewidth=2)
plot(sigLine, title="Signal", color=color.orange, linewidth=1)
hline(0, title="Zero", color=color.gray, linestyle=hline.style_dashed)
`,
  },
  {
    id: 'tpl-rsi-osc',
    nameAr: 'مؤشر القوة النسبية + مناطق التشبع',
    nameEn: 'RSI Momentum + Shading',
    code: `//@version=6
indicator("RSI Momentum Zone", overlay=false)

len = input.int(14, title="RSI Length", minval=2, maxval=50)
r = ta.rsi(close, len)
plot(r, title="RSI", color=color.purple, linewidth=2)
hline(70, title="Overbought", color=color.red, linestyle=hline.style_dashed)
hline(50, title="Mid", color=color.gray, linestyle=hline.style_dotted)
hline(30, title="Oversold", color=color.green, linestyle=hline.style_dashed)
bgcolor(r > 70 ? color.new(color.red, 86) : r < 30 ? color.new(color.green, 86) : na)
`,
  },
];

export const COMMUNITY_SCRIPTS: PineScriptItem[] = [
  {
    id: 'comm-smc-fvg',
    name: 'SMC Fair Value Gaps & EMA Sniper',
    author: 'QuantLab_Pro',
    category: 'editors',
    likes: 6420,
    overlay: true,
    enabled: false,
    updatedAt: 1,
    code: DEFAULT_STARTER_PINE_CODE,
  },
  {
    id: 'comm-v6-dashboard',
    name: 'NexScript v6 Trend & RSI Table Dashboard',
    author: 'NexScript_Architect',
    category: 'editors',
    likes: 8150,
    overlay: true,
    enabled: false,
    updatedAt: 2,
    code: PINE_TEMPLATES[1].code,
  },
  {
    id: 'comm-supertrend-strat',
    name: 'Supertrend Backtest Pro',
    author: 'AlphaDesk',
    category: 'editors',
    likes: 4910,
    overlay: true,
    enabled: false,
    updatedAt: 3,
    code: PINE_TEMPLATES[3].code,
  },
  {
    id: 'comm-pivot-liq',
    name: 'Institutional Pivot Liquidity Lines',
    author: 'OrderFlow_VIP',
    category: 'top',
    likes: 8910,
    overlay: true,
    enabled: false,
    updatedAt: 4,
    code: PINE_TEMPLATES[4].code,
  },
  {
    id: 'comm-macd-hist',
    name: 'Zero-Lag MACD Histogram',
    author: 'KaitoTrades',
    category: 'top',
    likes: 7120,
    overlay: false,
    enabled: false,
    updatedAt: 5,
    code: PINE_TEMPLATES[6].code,
  },
  {
    id: 'comm-rsi-trend',
    name: 'RSI Zone Shaded Oscillator',
    author: 'Noor_Analytics',
    category: 'trending',
    likes: 5340,
    overlay: false,
    enabled: false,
    updatedAt: 6,
    code: PINE_TEMPLATES[7].code,
  },
  {
    id: 'comm-bb-squeeze',
    name: 'Bollinger Volatility Cloud',
    author: 'TrendPulse',
    category: 'trending',
    likes: 3890,
    overlay: true,
    enabled: false,
    updatedAt: 7,
    code: PINE_TEMPLATES[5].code,
  },
];

function splitTopLevelArgs(str: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuote: string | null = null;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inQuote) {
      cur += ch;
      if (ch === inQuote && str[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      cur += ch;
    } else if (ch === '(' || ch === '[') {
      depth++;
      cur += ch;
    } else if (ch === ')' || ch === ']') {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function stripInlineComment(line: string): string {
  let inQuote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === inQuote && line[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i).trim();
    }
  }
  return line.trim();
}

function resolveColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (PINE_COLORS[cleaned]) return PINE_COLORS[cleaned];
  if (/^#[0-9a-fA-F]{3,8}$/.test(cleaned)) return cleaned;
  return fallback;
}

function unquote(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const t = raw.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function rewriteIdentifiersOutsideStrings(
  expr: string,
  renameMap: Map<string, string>
): string {
  if (renameMap.size === 0) return expr;
  let out = '';
  let i = 0;
  let inQuote: string | null = null;
  while (i < expr.length) {
    const ch = expr[i];
    if (inQuote) {
      out += ch;
      if (ch === inQuote && expr[i - 1] !== '\\') inQuote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
      i++;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const prevChar = i > 0 ? expr[i - 1] : '';
      let end = i + 1;
      while (end < expr.length && /[a-zA-Z0-9_]/.test(expr[end])) end++;
      const ident = expr.slice(i, end);
      const nextChar = end < expr.length ? expr[end] : '';
      if (prevChar !== '.' && nextChar !== '.' && renameMap.has(ident)) {
        out += renameMap.get(ident)!;
      } else {
        out += ident;
      }
      i = end;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

export function compilePineToProtectedOps(code: string): string[] {
  const ops: string[] = [];
  const renameMap = new Map<string, string>();
  let regCounter = 0;
  let plotCounter = 0;
  const lines = code.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const rawLine = stripInlineComment(lines[i]);
    if (!rawLine) continue;

    const indMatch = rawLine.match(/^(?:indicator|strategy|study)\((.*)\)$/);
    if (indMatch) {
      const args = splitTopLevelArgs(indMatch[1]);
      const ovArg = args.find((a) => a.replace(/\s+/g, '').startsWith('overlay='));
      const ov = ovArg ? ovArg.split('=')[1].trim() === 'true' : true;
      ops.push(`IND|${ov ? '1' : '0'}`);
      continue;
    }

    const plotMatch = rawLine.match(/^(?:[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*)?plot\((.*)\)$/);
    if (plotMatch) {
      const args = splitTopLevelArgs(plotMatch[1]);
      if (args.length === 0) continue;
      const seriesArg = args.find((a) => !a.includes('=') || a.startsWith('series='));
      const seriesExpr = seriesArg
        ? seriesArg.startsWith('series=')
          ? seriesArg.slice(7)
          : seriesArg
        : args[0];
      const colorArg = args.find((a) => a.replace(/\s+/g, '').startsWith('color='));
      const lwArg = args.find((a) => a.replace(/\s+/g, '').startsWith('linewidth='));
      const styleArg = args.find((a) => a.replace(/\s+/g, '').startsWith('style='));
      const colorVal = resolveColor(
        colorArg ? colorArg.split('=')[1] : args[2] && !args[2].includes('=') ? args[2] : undefined,
        '#2962FF'
      );
      const lw = lwArg ? Math.max(1, Math.min(4, Number(lwArg.split('=')[1]) || 2)) : 2;
      const styleRaw = styleArg ? styleArg.split('=')[1].trim() : '';
      const style = styleRaw.includes('histogram')
        ? 'histogram'
        : styleRaw.includes('circles')
          ? 'circles'
          : 'line';
      plotCounter++;
      const rewritten = rewriteIdentifiersOutsideStrings(seriesExpr, renameMap);
      ops.push(`PLT|${rewritten}|${colorVal}|${lw}|${style}|Line ${plotCounter}`.slice(0, 480));
      continue;
    }

    const hlineMatch = rawLine.match(/^hline\((.*)\)$/);
    if (hlineMatch) {
      const args = splitTopLevelArgs(hlineMatch[1]);
      const colorArg = args.find((a) => a.replace(/\s+/g, '').startsWith('color='));
      const colorVal = resolveColor(colorArg ? colorArg.split('=')[1] : undefined, '#64748B');
      const priceExpr = rewriteIdentifiersOutsideStrings(args[0] ?? '0', renameMap);
      ops.push(`HLN|${priceExpr}|${colorVal}`.slice(0, 480));
      continue;
    }

    const shapeMatch = rawLine.match(/^plotshape\((.*)\)$/);
    if (shapeMatch) {
      const args = splitTopLevelArgs(shapeMatch[1]);
      const locArg = args.find((a) => a.replace(/\s+/g, '').startsWith('location='));
      const colorArg = args.find((a) => a.replace(/\s+/g, '').startsWith('color='));
      const textArg = args.find((a) => a.replace(/\s+/g, '').startsWith('text='));
      const isSell = locArg ? locArg.includes('abovebar') : false;
      const label = textArg
        ? unquote(textArg.split('=')[1], isSell ? 'SELL' : 'BUY').slice(0, 16)
        : isSell
          ? 'SELL'
          : 'BUY';
      const sigColor = resolveColor(
        colorArg ? colorArg.split('=')[1] : undefined,
        isSell ? '#F23645' : '#089981'
      );
      const condExpr = rewriteIdentifiersOutsideStrings(args[0] ?? 'false', renameMap);
      ops.push(`SHP|${condExpr}|${isSell ? '1' : '0'}|${label}|${sigColor}`.slice(0, 480));
      continue;
    }

    const assignMatch = rawLine.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:?=\s*(.+)$/);
    if (assignMatch) {
      const origVar = assignMatch[1];
      const rhs = rewriteIdentifiersOutsideStrings(assignMatch[2], renameMap);
      if (!renameMap.has(origVar)) {
        renameMap.set(origVar, `_r${regCounter++}`);
      }
      const reg = renameMap.get(origVar)!;
      ops.push(`LET|${reg}|${rhs}`.slice(0, 480));
    }
  }

  if (ops.length === 0) {
    ops.push('IND|1', 'PLT|close|#2962FF|2|line|Line 1');
  }
  return ops.slice(0, 240);
}

function mapEngineResultToPine(res: EngineCompileResult): PineCompileResult {
  return {
    ok: res.ok,
    evaluated: {
      id: res.evaluated.id,
      name: res.evaluated.name,
      shortTitle: res.evaluated.shortTitle,
      version: res.evaluated.version,
      overlay: res.evaluated.overlay,
      isStrategy: res.evaluated.isStrategy,
      plots: res.evaluated.plots,
      plotcandles: res.evaluated.plotcandles,
      fills: res.evaluated.fills,
      signals: res.evaluated.signals,
      bgcolors: res.evaluated.bgcolors,
      barcolors: res.evaluated.barcolors,
      boxes: res.evaluated.boxes,
      lines: res.evaluated.lines,
      labels: res.evaluated.labels,
      polylines: res.evaluated.polylines,
      tables: res.evaluated.tables,
      inputs: res.evaluated.inputs,
      strategyReport: res.evaluated.strategyReport,
    },
    errorLine: res.errorLine,
    errorMessage: res.errorMessage,
    logs: res.logs,
    executionMs: res.executionMs,
    sandboxed: res.sandboxed,
  };
}

export function compileAndRunPineScript(
  script: PineScriptItem,
  candles: Candle[],
  symbol?: string,
  timeframe?: string
): PineCompileResult {
  const res = executeCustomScript({
    script: {
      id: script.id,
      name: script.name,
      code: script.code,
      protectedOps: script.protectedOps,
      overlay: script.overlay,
      inputValues: script.inputValues,
    },
    candles,
    symbol,
    timeframe,
  });
  return mapEngineResultToPine(res);
}

export async function compileAndRunPineScriptAsync(
  script: PineScriptItem,
  candles: Candle[],
  symbol?: string,
  timeframe?: string,
  jobKey?: string
): Promise<PineCompileResult> {
  const res = await scriptWorkerRunner.executeAsync({
    script: {
      id: script.id,
      name: script.name,
      code: script.code,
      protectedOps: script.protectedOps,
      overlay: script.overlay,
      inputValues: script.inputValues,
    },
    candles,
    symbol,
    timeframe,
    jobKey,
  });
  return mapEngineResultToPine(res);
}
