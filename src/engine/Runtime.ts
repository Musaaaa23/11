import type { Candle } from '../types/market';
import type {
  EngineCompileResult,
  EngineEvaluatedScript,
  ScriptFillOutput,
  ScriptHlineStyle,
  ScriptPlotCandleOutput,
  ScriptPlotOutput,
  ScriptPlotStyle,
  ScriptShapeOutput,
  ScriptShapeType,
} from '../types/engine.types';
import { SeriesStore, toBool, toNum } from './Series';
import { transpileScript } from './Transpiler';
import { makeColorNamespace, resolveScriptColor } from './stdlib/color';
import {
  makeArrayNamespace,
  makeMapNamespace,
  makeMatrixNamespace,
  orderConstants,
} from './stdlib/collections';
import { DrawingsRegistry, positionConstants } from './stdlib/drawings';
import { InputRegistry } from './stdlib/inputs';
import { StrategyEngine } from './stdlib/strategy';
import { TaRuntime } from './stdlib/ta';

const MAX_OPS_PER_BAR = 40000;
const DEFAULT_PALETTE = ['#2962FF', '#FF6D00', '#38BDF8', '#A855F7', '#089981', '#EC4899'];
const COMPILED_FN_CACHE_LIMIT = 64;
type CompiledBarFn = (...args: unknown[]) => void;
const compiledBarFnCache = new Map<string, CompiledBarFn>();

function extractKw(args: unknown[]): { pos: unknown[]; kw: Record<string, unknown> } {
  const last = args[args.length - 1];
  if (last && typeof last === 'object' && !Array.isArray(last)) {
    const rec = last as Record<string, unknown>;
    if (
      '__kw' in rec ||
      'title' in rec ||
      'color' in rec ||
      'linewidth' in rec ||
      'style' in rec ||
      'location' in rec ||
      'bgcolor' in rec ||
      'text' in rec
    ) {
      return { pos: args.slice(0, -1), kw: rec };
    }
  }
  return { pos: args, kw: {} };
}

function parsePlotStyle(raw: unknown): ScriptPlotStyle {
  const s = String(raw || '').toLowerCase();
  if (s.includes('histogram')) return 'histogram';
  if (s.includes('column')) return 'columns';
  if (s.includes('circle')) return 'circles';
  if (s.includes('area')) return 'area';
  if (s.includes('step')) return 'stepline';
  return 'line';
}

function parseHlineStyle(raw: unknown): ScriptHlineStyle {
  const s = String(raw || '').toLowerCase();
  if (s.includes('solid')) return 'solid';
  if (s.includes('dot')) return 'dotted';
  return 'dashed';
}

function parseShape(raw: unknown, isSell: boolean): ScriptShapeType {
  const s = String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('arrowup')) return 'arrowup';
  if (s.includes('arrowdown')) return 'arrowdown';
  if (s.includes('circle')) return 'circle';
  if (s.includes('diamond')) return 'diamond';
  if (s.includes('labelup')) return 'labelup';
  if (s.includes('labeldown')) return 'labeldown';
  if (s.includes('xcross')) return 'xcross';
  if (s.includes('cross')) return 'cross';
  if (s.includes('triangledown')) return 'triangledown';
  if (s.includes('triangleup')) return 'triangleup';
  return isSell ? 'triangledown' : 'triangleup';
}

function timeframeToSeconds(tfRaw: unknown): number {
  const s = String(tfRaw || '60').trim().toUpperCase();
  if (/^\d+$/.test(s)) return Math.max(60, Number(s) * 60);
  if (s.endsWith('S')) return Math.max(1, Number(s.slice(0, -1)) || 60);
  if (s.endsWith('H')) return Math.max(3600, (Number(s.slice(0, -1)) || 1) * 3600);
  if (s === 'D' || s === '1D') return 86400;
  if (s === 'W' || s === '1W') return 604800;
  if (s === 'M' || s === '1M') return 2592000;
  const num = parseInt(s, 10);
  return Number.isFinite(num) && num > 0 ? num * 60 : 3600;
}

function secondsToTimeframeStr(secRaw: unknown): string {
  const sec = Math.max(1, Math.round(Number(secRaw) || 60));
  if (sec < 60) return `${sec}S`;
  if (sec % 604800 === 0) return sec === 604800 ? 'W' : `${sec / 604800}W`;
  if (sec % 86400 === 0) return sec === 86400 ? 'D' : `${sec / 86400}D`;
  return String(Math.round(sec / 60));
}

function toPineDayOfWeek(jsDay: number): number {
  // Pine: sunday=1 .. saturday=7 (matches Date.getUTCDay() + 1)
  return (jsDay % 7) + 1;
}

function runProtectedOpsFallback(
  script: { id: string; name: string; overlay: boolean; protectedOps: string[] },
  candles: Candle[],
  t0: number
): EngineCompileResult {
  const n = candles.length;
  const env = new Map<string, (number | null)[]>();
  env.set('close', candles.map((c) => c.close));
  env.set('open', candles.map((c) => c.open));
  env.set('high', candles.map((c) => c.high));
  env.set('low', candles.map((c) => c.low));
  env.set('volume', candles.map((c) => c.volume));
  env.set('hl2', candles.map((c) => (c.high + c.low) / 2));
  env.set('hlc3', candles.map((c) => (c.high + c.low + c.close) / 3));
  env.set('ohlc4', candles.map((c) => (c.open + c.high + c.low + c.close) / 4));
  env.set('na', new Array<number | null>(n).fill(null));
  env.set('true', new Array<number | null>(n).fill(1));
  env.set('false', new Array<number | null>(n).fill(0));

  let overlay = script.overlay;
  const plots: ScriptPlotOutput[] = [];
  const signals: ScriptShapeOutput[] = [];
  const ta = new TaRuntime(candles);

  const evalSimple = (expr: string): (number | null)[] => {
    const trimmed = expr.trim();
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return new Array<number | null>(n).fill(Number(trimmed));
    if (env.has(trimmed)) return env.get(trimmed)!;
    const m = trimmed.match(/^([a-zA-Z_.]+)\((.*)\)$/);
    if (m) {
      const fn = m[1];
      const args = m[2].split(',').map((s) => s.trim());
      if (fn === 'ta.ema' || fn === 'ema') {
        const src = evalSimple(args[0] || 'close');
        const len = Number(args[1] || 14);
        return candles.map((_, i) => {
          ta.setBar(i);
          return ta.ema(`p_${fn}_${args[0]}_${len}`, src[i], len);
        });
      }
      if (fn === 'ta.sma' || fn === 'sma') {
        const src = evalSimple(args[0] || 'close');
        const len = Number(args[1] || 14);
        return candles.map((_, i) => {
          ta.setBar(i);
          return ta.sma(`p_${fn}_${args[0]}_${len}`, src[i], len);
        });
      }
      if (fn === 'ta.rsi' || fn === 'rsi') {
        const src = evalSimple(args[0] || 'close');
        const len = Number(args[1] || 14);
        return candles.map((_, i) => {
          ta.setBar(i);
          return ta.rsi(`p_${fn}_${args[0]}_${len}`, src[i], len);
        });
      }
      if (fn === 'ta.crossover' || fn === 'crossover') {
        const a = evalSimple(args[0] || 'close');
        const b = evalSimple(args[1] || 'close');
        return candles.map((_, i) => {
          ta.setBar(i);
          return ta.crossover(`p_xo_${trimmed}`, a[i], b[i]) ? 1 : 0;
        });
      }
      if (fn === 'ta.crossunder' || fn === 'crossunder') {
        const a = evalSimple(args[0] || 'close');
        const b = evalSimple(args[1] || 'close');
        return candles.map((_, i) => {
          ta.setBar(i);
          return ta.crossunder(`p_xu_${trimmed}`, a[i], b[i]) ? 1 : 0;
        });
      }
    }
    return candles.map((c) => c.close);
  };

  for (const opLine of script.protectedOps) {
    const parts = opLine.split('|');
    const kind = parts[0];
    if (kind === 'IND') overlay = parts[1] === '1';
    else if (kind === 'LET' && parts[1] && parts[2]) env.set(parts[1], evalSimple(parts[2]));
    else if (kind === 'PLT' && parts[1]) {
      plots.push({
        id: `${script.id}-p${plots.length}`,
        title: parts[5] || `Plot ${plots.length + 1}`,
        color: parts[2] || DEFAULT_PALETTE[plots.length % DEFAULT_PALETTE.length],
        lineWidth: Math.max(1, Math.min(4, Number(parts[3]) || 2)),
        values: evalSimple(parts[1]),
        style: parsePlotStyle(parts[4]),
      });
    } else if (kind === 'HLN' && parts[1]) {
      const pv = Number(evalSimple(parts[1])[0] ?? 0);
      plots.push({
        id: `${script.id}-h${plots.length}`,
        title: `${pv}`,
        color: parts[2] || '#64748B',
        lineWidth: 1,
        values: new Array<number | null>(n).fill(pv),
        style: 'line',
        isHline: true,
        hlineStyle: 'dashed',
      });
    } else if (kind === 'SHP' && parts[1]) {
      const cond = evalSimple(parts[1]);
      const isSell = parts[2] === '1';
      cond.forEach((v, idx) => {
        if (v !== null && v !== 0) {
          signals.push({
            index: idx,
            type: isSell ? 'sell' : 'buy',
            shape: isSell ? 'triangledown' : 'triangleup',
            location: isSell ? 'abovebar' : 'belowbar',
            text: parts[3] || (isSell ? 'SELL' : 'BUY'),
            color: parts[4] || (isSell ? '#F23645' : '#089981'),
          });
        }
      });
    }
  }

  return {
    ok: true,
    evaluated: {
      id: script.id,
      name: script.name,
      version: 6,
      overlay,
      isStrategy: false,
      plots,
      plotcandles: [],
      fills: [],
      signals,
      bgcolors: new Array(n).fill(null),
      barcolors: new Array(n).fill(null),
      boxes: [],
      lines: [],
      labels: [],
      polylines: [],
      tables: [],
      inputs: [],
    },
    logs: [`"${script.name}" [Protected] — ${plots.length} plots`],
    executionMs: Math.round(performance.now() - t0),
    sandboxed: true,
  };
}

export function executeCustomScript(params: {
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
}): EngineCompileResult {
  const t0 = performance.now();
  const { script, candles, symbol = 'BTCUSDT', timeframe = '1H' } = params;
  const n = candles.length;

  if (!script.code.trim() && script.protectedOps && script.protectedOps.length > 0) {
    return runProtectedOpsFallback(
      {
        id: script.id,
        name: script.name,
        overlay: script.overlay,
        protectedOps: script.protectedOps,
      },
      candles,
      t0
    );
  }

  const transpiled = transpileScript(script.code);
  const emptyEval: EngineEvaluatedScript = {
    id: script.id,
    name: script.name,
    version: transpiled.version,
    overlay: script.overlay,
    isStrategy: false,
    plots: [],
    plotcandles: [],
    fills: [],
    signals: [],
    bgcolors: [],
    barcolors: [],
    boxes: [],
    lines: [],
    labels: [],
    polylines: [],
    tables: [],
    inputs: [],
  };

  if (!transpiled.ok) {
    return {
      ok: false,
      evaluated: emptyEval,
      errorLine: transpiled.errorLine ?? 1,
      errorMessage: transpiled.errorMessage ?? 'Transpilation error',
      logs: [`Line ${transpiled.errorLine ?? 1}: ${transpiled.errorMessage}`],
      executionMs: Math.round(performance.now() - t0),
      sandboxed: true,
    };
  }

  let title = script.name;
  let shortTitle: string | undefined;
  let overlay = script.overlay;
  const tfSec = timeframeToSeconds(timeframe);

  const seriesStore = new SeriesStore(n);
  const sOpen = seriesStore.ensureSlot('open');
  const sHigh = seriesStore.ensureSlot('high');
  const sLow = seriesStore.ensureSlot('low');
  const sClose = seriesStore.ensureSlot('close');
  const sVolume = seriesStore.ensureSlot('volume');
  const sTime = seriesStore.ensureSlot('time');
  const sTimeClose = seriesStore.ensureSlot('time_close');
  const sHl2 = seriesStore.ensureSlot('hl2');
  const sHlc3 = seriesStore.ensureSlot('hlc3');
  const sOhlc4 = seriesStore.ensureSlot('ohlc4');
  const sHlcc4 = seriesStore.ensureSlot('hlcc4');
  const sBarIdx = seriesStore.ensureSlot('bar_index');
  const sHour = seriesStore.ensureSlot('hour');
  const sMinute = seriesStore.ensureSlot('minute');
  const sSecond = seriesStore.ensureSlot('second');
  const sDom = seriesStore.ensureSlot('dayofmonth');
  const sDow = seriesStore.ensureSlot('dayofweek');
  const sMonth = seriesStore.ensureSlot('month');
  const sYear = seriesStore.ensureSlot('year');
  const tfMs = tfSec * 1000;

  for (let idx = 0; idx < n; idx++) {
    const c = candles[idx];
    const dt = new Date(c.time);
    sOpen[idx] = c.open;
    sHigh[idx] = c.high;
    sLow[idx] = c.low;
    sClose[idx] = c.close;
    sVolume[idx] = c.volume;
    sTime[idx] = c.time;
    sTimeClose[idx] = c.time + tfMs;
    sHl2[idx] = (c.high + c.low) / 2;
    sHlc3[idx] = (c.high + c.low + c.close) / 3;
    sOhlc4[idx] = (c.open + c.high + c.low + c.close) / 4;
    sHlcc4[idx] = (c.high + c.low + c.close * 2) / 4;
    sBarIdx[idx] = idx;
    sHour[idx] = dt.getUTCHours();
    sMinute[idx] = dt.getUTCMinutes();
    sSecond[idx] = dt.getUTCSeconds();
    sDom[idx] = dt.getUTCDate();
    sDow[idx] = toPineDayOfWeek(dt.getUTCDay());
    sMonth[idx] = dt.getUTCMonth() + 1;
    sYear[idx] = dt.getUTCFullYear();
  }

  const taRuntime = new TaRuntime(candles);
  const drawings = new DrawingsRegistry();
  const strategyEngine = new StrategyEngine(candles);

  let currentBar = 0;
  let barOpsCount = 0;

  const inputRegistry = new InputRegistry({
    overrides: script.inputValues,
    getSourceValue: (srcName: string) => seriesStore.get(srcName, currentBar, 0),
  });

  const plotMap = new Map<string, ScriptPlotOutput>();
  const plotOrder: string[] = [];
  const plotCandleMap = new Map<string, ScriptPlotCandleOutput>();
  const plotCandleOrder: string[] = [];
  const fills: ScriptFillOutput[] = [];
  const fillKeys = new Set<string>();
  const signals: ScriptShapeOutput[] = [];
  const bgcolors = new Array<string | null>(n).fill(null);
  const barcolors = new Array<string | null>(n).fill(null);
  const logs: string[] = [];
  const alertFiredKeys = new Set<string>();
  const varStore = new Map<string, unknown>();
  const udtMethods = new Map<string, Map<string, (...args: unknown[]) => unknown>>();
  const fallbackMethods = new Map<string, (...args: unknown[]) => unknown>();

  const colorNs = makeColorNamespace();
  const arrayNs = makeArrayNamespace();
  const mapNs = makeMapNamespace();
  const matrixNs = makeMatrixNamespace();

  const boxNs = drawings.createBoxNamespace();
  const lineNs = drawings.createLineNamespace();
  const labelNs = drawings.createLabelNamespace();
  const polylineNs = drawings.createPolylineNamespace();
  const tableNs = drawings.createTableNamespace();
  const linefillNs = drawings.createLinefillNamespace();
  const chartNs = drawings.createChartNamespace(
    () => currentBar,
    () => candles[currentBar]?.time ?? 0
  );

  const taNs = {
    sma: (id: string, s: unknown, l: unknown) => taRuntime.sma(id, s, l),
    ema: (id: string, s: unknown, l: unknown) => taRuntime.ema(id, s, l),
    rma: (id: string, s: unknown, l: unknown) => taRuntime.rma(id, s, l),
    wma: (id: string, s: unknown, l: unknown) => taRuntime.wma(id, s, l),
    vwma: (id: string, s: unknown, l: unknown) => taRuntime.vwma(id, s, l),
    hma: (id: string, s: unknown, l: unknown) => taRuntime.hma(id, s, l),
    swma: (id: string, s: unknown) => taRuntime.swma(id, s),
    alma: (id: string, s: unknown, l?: unknown, o?: unknown, sig?: unknown) =>
      taRuntime.alma(id, s, l, o, sig),
    cog: (id: string, s: unknown, l?: unknown) => taRuntime.cog(id, s, l),
    rsi: (id: string, s: unknown, l: unknown) => taRuntime.rsi(id, s, l),
    tr: (id: string, h?: boolean) => taRuntime.tr(id, h),
    atr: (id: string, l: unknown) => taRuntime.atr(id, l),
    macd: (id: string, s: unknown, f?: unknown, sl?: unknown, sg?: unknown) =>
      taRuntime.macd(id, s, f, sl, sg),
    stdev: (id: string, s: unknown, l: unknown) => taRuntime.stdev(id, s, l),
    variance: (id: string, s: unknown, l: unknown) => taRuntime.variance(id, s, l),
    dev: (id: string, s: unknown, l: unknown) => taRuntime.dev(id, s, l),
    median: (id: string, s: unknown, l: unknown) => taRuntime.median(id, s, l),
    mode: (id: string, s: unknown, l: unknown) => taRuntime.mode(id, s, l),
    percentile_linear_interpolation: (id: string, s: unknown, l: unknown, p: unknown) =>
      taRuntime.percentile_linear_interpolation(id, s, l, p),
    percentile_nearest_rank: (id: string, s: unknown, l: unknown, p: unknown) =>
      taRuntime.percentile_nearest_rank(id, s, l, p),
    percentrank: (id: string, s: unknown, l: unknown) => taRuntime.percentrank(id, s, l),
    correlation: (id: string, a: unknown, b: unknown, l: unknown) =>
      taRuntime.correlation(id, a, b, l),
    bb: (id: string, s: unknown, l?: unknown, m?: unknown) => taRuntime.bb(id, s, l, m),
    kc: (id: string, s: unknown, l?: unknown, m?: unknown) => taRuntime.kc(id, s, l, m),
    stoch: (id: string, c: unknown, h: unknown, l: unknown, len?: unknown) =>
      taRuntime.stoch(id, c, h, l, len),
    highest: (id: string, a: unknown, b?: unknown) => taRuntime.highest(id, a, b),
    lowest: (id: string, a: unknown, b?: unknown) => taRuntime.lowest(id, a, b),
    highestbars: (id: string, a: unknown, b?: unknown) => taRuntime.highestbars(id, a, b),
    lowestbars: (id: string, a: unknown, b?: unknown) => taRuntime.lowestbars(id, a, b),
    range: (id: string, s: unknown, l: unknown) => taRuntime.range(id, s, l),
    max: (id: string, s: unknown) => taRuntime.max(id, s),
    min: (id: string, s: unknown) => taRuntime.min(id, s),
    pivothigh: (id: string, a: unknown, b: unknown, c?: unknown) =>
      taRuntime.pivothigh(id, a, b, c),
    pivotlow: (id: string, a: unknown, b: unknown, c?: unknown) =>
      taRuntime.pivotlow(id, a, b, c),
    crossover: (id: string, a: unknown, b: unknown) => taRuntime.crossover(id, a, b),
    crossunder: (id: string, a: unknown, b: unknown) => taRuntime.crossunder(id, a, b),
    cross: (id: string, a: unknown, b: unknown) => taRuntime.cross(id, a, b),
    change: (id: string, s: unknown, l?: unknown) => taRuntime.change(id, s, l),
    valuewhen: (id: string, c: unknown, s: unknown, o?: unknown) =>
      taRuntime.valuewhen(id, c, s, o),
    barssince: (id: string, c: unknown) => taRuntime.barssince(id, c),
    rising: (id: string, s: unknown, l?: unknown) => taRuntime.rising(id, s, l),
    falling: (id: string, s: unknown, l?: unknown) => taRuntime.falling(id, s, l),
    cum: (id: string, s: unknown) => taRuntime.cum(id, s),
    fixnan: (id: string, s: unknown) => taRuntime.fixnan(id, s),
    vwap: (id: string, s?: unknown) => taRuntime.vwap(id, s),
    supertrend: (id: string, f?: unknown, a?: unknown) => taRuntime.supertrend(id, f, a),
    dmi: (id: string, d?: unknown, s?: unknown) => taRuntime.dmi(id, d, s),
    sar: (id: string, st?: unknown, inc?: unknown, mx?: unknown) =>
      taRuntime.sar(id, st, inc, mx),
    mfi: (id: string, s: unknown, l?: unknown) => taRuntime.mfi(id, s, l),
    obv: (id: string) => taRuntime.obv(id),
    pvt: (id: string) => taRuntime.pvt(id),
    accdist: (id: string) => taRuntime.accdist(id),
    wad: (id: string) => taRuntime.wad(id),
    tsi: (id: string, s: unknown, sh?: unknown, lo?: unknown) => taRuntime.tsi(id, s, sh, lo),
    cmo: (id: string, s: unknown, l?: unknown) => taRuntime.cmo(id, s, l),
    wpr: (id: string, l?: unknown) => taRuntime.wpr(id, l),
    cci: (id: string, s: unknown, l?: unknown) => taRuntime.cci(id, s, l),
    mom: (id: string, s: unknown, l?: unknown) => taRuntime.mom(id, s, l),
    roc: (id: string, s: unknown, l?: unknown) => taRuntime.roc(id, s, l),
    linreg: (id: string, s: unknown, l?: unknown, o?: unknown) =>
      taRuntime.linreg(id, s, l, o),
    nz: (v: unknown, r?: unknown) => taRuntime.nz(v, r),
    na: (v: unknown) => taRuntime.na(v),
  };

  let randSeed = 42;
  const mathNs = {
    abs: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.abs(v);
    },
    sqrt: (x: unknown) => {
      const v = toNum(x);
      return v === null || v < 0 ? null : Math.sqrt(v);
    },
    pow: (a: unknown, b: unknown) => {
      const x = toNum(a);
      const y = toNum(b);
      return x === null || y === null ? null : Math.pow(x, y);
    },
    round: (x: unknown, precision?: unknown) => {
      const v = toNum(x);
      if (v === null) return null;
      if (precision === undefined || precision === null) return Math.round(v);
      const p = Math.pow(10, Math.max(0, Math.min(10, Math.round(Number(precision) || 0))));
      return Math.round(v * p) / p;
    },
    round_to_mintick: (x: unknown) => {
      const v = toNum(x);
      if (v === null) return null;
      const tick = symbol.includes('JPY') ? 0.001 : symbol.includes('XAU') ? 0.01 : 0.01;
      return Math.round(v / tick) * tick;
    },
    floor: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.floor(v);
    },
    ceil: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.ceil(v);
    },
    max: (...xs: unknown[]) => {
      const nums = xs.map(toNum).filter((v): v is number => v !== null);
      return nums.length > 0 ? Math.max(...nums) : null;
    },
    min: (...xs: unknown[]) => {
      const nums = xs.map(toNum).filter((v): v is number => v !== null);
      return nums.length > 0 ? Math.min(...nums) : null;
    },
    avg: (...xs: unknown[]) => {
      const nums = xs.map(toNum).filter((v): v is number => v !== null);
      return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    },
    sum: (...xs: unknown[]) => {
      const nums = xs.map(toNum).filter((v): v is number => v !== null);
      return nums.reduce((a, b) => a + b, 0);
    },
    log: (x: unknown) => {
      const v = toNum(x);
      return v === null || v <= 0 ? null : Math.log(v);
    },
    log10: (x: unknown) => {
      const v = toNum(x);
      return v === null || v <= 0 ? null : Math.log10(v);
    },
    exp: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.exp(v);
    },
    sign: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.sign(v);
    },
    sin: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.sin(v);
    },
    cos: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.cos(v);
    },
    tan: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.tan(v);
    },
    asin: (x: unknown) => {
      const v = toNum(x);
      return v === null || v < -1 || v > 1 ? null : Math.asin(v);
    },
    acos: (x: unknown) => {
      const v = toNum(x);
      return v === null || v < -1 || v > 1 ? null : Math.acos(v);
    },
    atan: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : Math.atan(v);
    },
    todegrees: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : (v * 180) / Math.PI;
    },
    toradians: (x: unknown) => {
      const v = toNum(x);
      return v === null ? null : (v * Math.PI) / 180;
    },
    random: (minRaw?: unknown, maxRaw?: unknown, seedRaw?: unknown) => {
      if (seedRaw !== undefined && Number.isFinite(Number(seedRaw))) {
        randSeed = Math.trunc(Number(seedRaw)) + currentBar;
      }
      randSeed = (randSeed * 1664525 + 1013904223) >>> 0;
      const r = randSeed / 4294967296;
      const mn = minRaw !== undefined ? Number(minRaw) : 0;
      const mx = maxRaw !== undefined ? Number(maxRaw) : 1;
      return mn + r * (mx - mn);
    },
    pi: Math.PI,
    e: Math.E,
    phi: 1.618033988749895,
    rphi: 0.6180339887498949,
  };

  const strNs = {
    tostring: (v: unknown, fmt?: unknown): string => {
      if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return 'na';
      if (typeof v === 'number' && typeof fmt === 'string') {
        if (fmt === formatConstants.percent) return `${v.toFixed(2)}%`;
        if (fmt === formatConstants.mintick || fmt === formatConstants.price) return v.toFixed(2);
        if (fmt === formatConstants.volume) {
          if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
          if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
          if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(2)}K`;
          return v.toFixed(0);
        }
        const dotMatch = fmt.match(/\.([0#]+)/);
        if (dotMatch) return v.toFixed(dotMatch[1].length);
      }
      return String(v);
    },
    tonumber: (s: unknown): number | null => {
      if (s === null || s === undefined) return null;
      const num = Number(String(s).trim());
      return Number.isFinite(num) ? num : null;
    },
    length: (s: unknown) => String(s ?? '').length,
    upper: (s: unknown) => String(s ?? '').toUpperCase(),
    lower: (s: unknown) => String(s ?? '').toLowerCase(),
    contains: (s: unknown, sub: unknown) => String(s ?? '').includes(String(sub ?? '')),
    startswith: (s: unknown, pre: unknown) => String(s ?? '').startsWith(String(pre ?? '')),
    endswith: (s: unknown, suf: unknown) => String(s ?? '').endsWith(String(suf ?? '')),
    pos: (s: unknown, sub: unknown) => String(s ?? '').indexOf(String(sub ?? '')),
    substring: (s: unknown, begin: number, end?: number) =>
      String(s ?? '').slice(Math.max(0, begin), end),
    replace: (s: unknown, target: unknown, rep: unknown, occ = 0) => {
      const str = String(s ?? '');
      const t = String(target ?? '');
      const r = String(rep ?? '');
      if (occ <= 0) return str.replace(t, r);
      let count = 0;
      let idx = 0;
      while (count <= occ) {
        const found = str.indexOf(t, idx);
        if (found === -1) return str;
        if (count === occ) return str.slice(0, found) + r + str.slice(found + t.length);
        idx = found + t.length;
        count++;
      }
      return str;
    },
    replace_all: (s: unknown, target: unknown, rep: unknown) =>
      String(s ?? '').split(String(target ?? '')).join(String(rep ?? '')),
    trim: (s: unknown) => String(s ?? '').trim(),
    split: (s: unknown, sep: unknown) => String(s ?? '').split(String(sep ?? '')),
    match: (s: unknown, regex: unknown) => {
      try {
        const m = String(s ?? '').match(new RegExp(String(regex ?? '')));
        return m ? m[0] : '';
      } catch {
        return '';
      }
    },
    format: (tpl: string, ...args: unknown[]) =>
      String(tpl).replace(/\{(\d+)(?:,[^}]*)?\}/g, (_m, i) => {
        const val = args[Number(i)];
        return val === null || val === undefined ? 'na' : String(val);
      }),
    format_time: (ms: unknown, fmt?: unknown) => {
      const d = new Date(Number(ms ?? 0));
      if (Number.isNaN(d.getTime())) return '';
      if (typeof fmt === 'string' && fmt.includes('HH:mm')) {
        return d.toISOString().slice(0, 16).replace('T', ' ');
      }
      return d.toISOString().slice(0, 10);
    },
  };

  const logNs = {
    info: (...args: unknown[]) => {
      if (logs.length < 50) logs.push(`[Bar ${currentBar}] ${args.map(String).join(' ')}`);
    },
    warning: (...args: unknown[]) => {
      if (logs.length < 50) logs.push(`[WARN Bar ${currentBar}] ${args.map(String).join(' ')}`);
    },
    error: (...args: unknown[]) => {
      if (logs.length < 50) logs.push(`[ERR Bar ${currentBar}] ${args.map(String).join(' ')}`);
    },
  };

  const htfHoldMap = new Map<string, { bucket: number; value: unknown }>();
  const requestNs = {
    security(_sym: unknown, tf: unknown, expr: unknown) {
      const sec = timeframeToSeconds(tf);
      const tMs = candles[currentBar]?.time ?? 0;
      const bucket = Math.floor(tMs / (sec * 1000));
      const key = `${String(_sym)}_${String(tf)}`;
      const prev = htfHoldMap.get(key);
      if (!prev || prev.bucket !== bucket) {
        htfHoldMap.set(key, { bucket, value: expr });
        return expr;
      }
      // Update intra-bucket live value cleanly
      prev.value = expr;
      return expr;
    },
    security_lower_tf(_sym: unknown, _tf: unknown, expr: unknown) {
      return expr === null || expr === undefined ? [] : [expr];
    },
  };

  const runtimeNs = {
    error(msg?: unknown) {
      throw new Error(String(msg ?? 'Script aborted via runtime.error()'));
    },
  };

  const formatConstants = {
    inherit: 'inherit',
    price: 'price',
    volume: 'volume',
    percent: 'percent',
    mintick: 'mintick',
  };

  const displayConstants = {
    none: 0,
    all: 15,
    pane: 1,
    price_scale: 2,
    status_line: 4,
    data_window: 8,
  };

  const scaleConstants = {
    right: 'right',
    left: 'left',
    none: 'none',
  };

  const sizeConstants = {
    auto: 'small',
    tiny: 'tiny',
    small: 'small',
    normal: 'normal',
    large: 'large',
    huge: 'huge',
  };

  const textConstants = {
    align_left: 'left',
    align_center: 'center',
    align_right: 'right',
    align_top: 'top',
    align_bottom: 'bottom',
    wrap_none: 'none',
    wrap_auto: 'auto',
  };

  const xlocConstants = {
    bar_index: 'bar_index',
    bar_time: 'bar_time',
  };

  const ylocConstants = {
    price: 'price',
    abovebar: 'abovebar',
    belowbar: 'belowbar',
  };

  const alertConstants = {
    freq_once_per_bar: 'freq_once_per_bar',
    freq_once_per_bar_close: 'freq_once_per_bar_close',
    freq_all: 'freq_all',
  };

  const currencyConstants = { USD: 'USD', EUR: 'EUR', GBP: 'GBP', JPY: 'JPY', BTC: 'BTC', NONE: 'NONE' };
  const adjustmentConstants = { none: 'none', splits: 'splits', dividends: 'dividends' };
  const barmergeConstants = { gaps_off: 'gaps_off', gaps_on: 'gaps_on', lookahead_off: 'lookahead_off', lookahead_on: 'lookahead_on' };
  const dividendsConstants = { gross: 'gross', net: 'net' };
  const earningsConstants = { actual: 'actual', estimate: 'estimate', standardized: 'standardized' };
  const splitsConstants = { denominator: 'denominator', numerator: 'numerator' };

  const __dowConst = {
    sunday: 1,
    monday: 2,
    tuesday: 3,
    wednesday: 4,
    thursday: 5,
    friday: 6,
    saturday: 7,
  };

  const __rt = {
    indicator(...rawArgs: unknown[]) {
      if (currentBar !== 0) return;
      const { pos, kw } = extractKw(rawArgs);
      if (kw.title) title = String(kw.title);
      else if (typeof pos[0] === 'string') title = pos[0];
      if (kw.shorttitle) shortTitle = String(kw.shorttitle);
      else if (typeof pos[1] === 'string') shortTitle = pos[1];
      if (kw.overlay !== undefined) overlay = Boolean(kw.overlay);
    },
    study(...rawArgs: unknown[]) {
      this.indicator(...rawArgs);
    },
    strategy(...rawArgs: unknown[]) {
      if (currentBar !== 0) return;
      const { pos, kw } = extractKw(rawArgs);
      const stTitle = String(kw.title ?? pos[0] ?? title);
      title = stTitle;
      if (kw.shorttitle) shortTitle = String(kw.shorttitle);
      if (kw.overlay !== undefined) overlay = Boolean(kw.overlay);
      strategyEngine.configure({
        title: stTitle,
        initialCapital: kw.initial_capital !== undefined ? Number(kw.initial_capital) : 10000,
        commission: kw.commission !== undefined ? Number(kw.commission) : 0.05,
        defaultQtyValue: kw.default_qty_value !== undefined ? Number(kw.default_qty_value) : 1,
      });
    },
    plot(siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const val = toNum(kw.series ?? pos[0]);
      if (kw.display === displayConstants.none) return { __plotId: undefined };
      let pl = plotMap.get(siteId);
      if (!pl) {
        const plotId = `${script.id}-p${plotOrder.length}`;
        const pTitle = String(
          kw.title ?? (typeof pos[1] === 'string' ? pos[1] : `Plot ${plotOrder.length + 1}`)
        );
        const pColor = resolveScriptColor(
          kw.color ?? pos[2],
          DEFAULT_PALETTE[plotOrder.length % DEFAULT_PALETTE.length]
        );
        const lw = Math.max(1, Math.min(4, Number(kw.linewidth ?? pos[3] ?? 2)));
        const style = parsePlotStyle(kw.style ?? pos[4]);
        pl = {
          id: plotId,
          title: pTitle,
          color: pColor,
          lineWidth: lw,
          values: new Array<number | null>(n).fill(null),
          style,
        };
        plotMap.set(siteId, pl);
        plotOrder.push(siteId);
      }
      pl.values[currentBar] = val;
      return { __plotId: pl.id };
    },
    hline(siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const priceVal = Number(kw.price ?? pos[0] ?? 0);
      let pl = plotMap.get(siteId);
      if (!pl) {
        const plotId = `${script.id}-h${plotOrder.length}`;
        pl = {
          id: plotId,
          title: String(kw.title ?? pos[1] ?? priceVal),
          color: resolveScriptColor(kw.color ?? pos[2], '#64748B'),
          lineWidth: Math.max(1, Math.min(3, Number(kw.linewidth ?? 1))),
          values: new Array<number | null>(n).fill(Number.isFinite(priceVal) ? priceVal : 0),
          style: 'line',
          isHline: true,
          hlineStyle: parseHlineStyle(kw.linestyle ?? pos[3]),
        };
        plotMap.set(siteId, pl);
        plotOrder.push(siteId);
      }
      return { __plotId: pl.id };
    },
    plotcandle(siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      if (kw.display === displayConstants.none) return;
      let pc = plotCandleMap.get(siteId);
      if (!pc) {
        pc = {
          id: `${script.id}-pc${plotCandleOrder.length}`,
          title: String(kw.title ?? pos[4] ?? `Candles ${plotCandleOrder.length + 1}`),
          isBar: false,
          bars: new Array(n).fill(null),
        };
        plotCandleMap.set(siteId, pc);
        plotCandleOrder.push(siteId);
      }
      const o = toNum(kw.open ?? pos[0]);
      const h = toNum(kw.high ?? pos[1]);
      const l = toNum(kw.low ?? pos[2]);
      const c = toNum(kw.close ?? pos[3]);
      if (o !== null && h !== null && l !== null && c !== null) {
        const defCol = c >= o ? '#089981' : '#F23645';
        const bodyCol = resolveScriptColor(kw.color ?? pos[5], defCol);
        pc.bars[currentBar] = {
          open: o,
          high: h,
          low: l,
          close: c,
          color: bodyCol,
          wickcolor: resolveScriptColor(kw.wickcolor ?? pos[6], bodyCol),
          bordercolor: resolveScriptColor(kw.bordercolor ?? pos[7], bodyCol),
        };
      }
    },
    plotbar(siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      let pc = plotCandleMap.get(siteId);
      if (!pc) {
        pc = {
          id: `${script.id}-pb${plotCandleOrder.length}`,
          title: String(kw.title ?? pos[4] ?? `Bars ${plotCandleOrder.length + 1}`),
          isBar: true,
          bars: new Array(n).fill(null),
        };
        plotCandleMap.set(siteId, pc);
        plotCandleOrder.push(siteId);
      }
      const o = toNum(kw.open ?? pos[0]);
      const h = toNum(kw.high ?? pos[1]);
      const l = toNum(kw.low ?? pos[2]);
      const c = toNum(kw.close ?? pos[3]);
      if (o !== null && h !== null && l !== null && c !== null) {
        const defCol = c >= o ? '#089981' : '#F23645';
        const col = resolveScriptColor(kw.color ?? pos[5], defCol);
        pc.bars[currentBar] = { open: o, high: h, low: l, close: c, color: col, wickcolor: col, bordercolor: col };
      }
    },
    fill(...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const p1 = (kw.plot1 ?? pos[0]) as { __plotId?: string } | undefined;
      const p2 = (kw.plot2 ?? pos[1]) as { __plotId?: string } | undefined;
      if (!p1?.__plotId || !p2?.__plotId) return;
      const key = `${p1.__plotId}__${p2.__plotId}`;
      if (fillKeys.has(key)) return;
      fillKeys.add(key);
      fills.push({
        id: `fill_${fills.length}`,
        plot1Id: p1.__plotId,
        plot2Id: p2.__plotId,
        color: resolveScriptColor(kw.color ?? pos[2], 'rgba(41, 98, 255, 0.14)'),
        title: kw.title ? String(kw.title) : undefined,
      });
    },
    plotshape(_siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      if (!toBool(kw.series ?? pos[0])) return;
      const locRaw = String(kw.location ?? '').toLowerCase();
      const isSell = locRaw.includes('above') || locRaw.includes('top');
      const location: ScriptShapeOutput['location'] = locRaw.includes('above')
        ? 'abovebar'
        : locRaw.includes('top')
          ? 'top'
          : locRaw.includes('bottom')
            ? 'bottom'
            : locRaw.includes('absolute')
              ? 'absolute'
              : 'belowbar';
      const shape = parseShape(kw.style ?? kw.shape, isSell);
      const text = String(kw.text ?? (isSell ? 'SELL' : 'BUY')).slice(0, 20);
      const color = resolveScriptColor(kw.color, isSell ? '#F23645' : '#089981');
      signals.push({
        index: currentBar,
        type: isSell ? 'sell' : 'buy',
        shape,
        location,
        text,
        color,
        textcolor: kw.textcolor ? resolveScriptColor(kw.textcolor, color) : undefined,
      });
    },
    plotchar(_siteId: string, ...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      if (!toBool(kw.series ?? pos[0])) return;
      const locRaw = String(kw.location ?? '').toLowerCase();
      const isSell = locRaw.includes('above') || locRaw.includes('top');
      const charText = String(kw.char ?? pos[2] ?? '★').slice(0, 4);
      const color = resolveScriptColor(kw.color, '#F59E0B');
      signals.push({
        index: currentBar,
        type: isSell ? 'sell' : 'buy',
        shape: 'char',
        location: isSell ? 'abovebar' : 'belowbar',
        text: String(kw.text ?? charText),
        charText,
        color,
      });
    },
    bgcolor(...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const raw = kw.color ?? pos[0];
      if (raw === null || raw === undefined) return;
      bgcolors[currentBar] = resolveScriptColor(raw, '');
    },
    barcolor(...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const raw = kw.color ?? pos[0];
      if (raw === null || raw === undefined) return;
      barcolors[currentBar] = resolveScriptColor(raw, '');
    },
    alert(...rawArgs: unknown[]) {
      const msg = String(rawArgs[0] ?? 'Alert triggered');
      if (currentBar === n - 1 && logs.length < 50) {
        logs.push(`[ALERT] ${msg}`);
      }
    },
    alertcondition(...rawArgs: unknown[]) {
      const { pos, kw } = extractKw(rawArgs);
      const cond = toBool(kw.condition ?? pos[0]);
      const alTitle = String(kw.title ?? pos[1] ?? 'Alert Condition');
      if (cond && currentBar === n - 1 && !alertFiredKeys.has(alTitle) && logs.length < 50) {
        alertFiredKeys.add(alTitle);
        logs.push(`[ALERTCOND] ${alTitle}: ${String(kw.message ?? pos[2] ?? 'Triggered')}`);
      }
    },
    nz: (v: unknown, r?: unknown) => taRuntime.nz(v, r ?? 0),
    na: (v: unknown) => taRuntime.na(v),
    fixnan: (siteId: string, v: unknown) => taRuntime.fixnan(siteId, v),
    timestamp(y: unknown, mo: unknown = 1, d: unknown = 1, h: unknown = 0, mi: unknown = 0, s: unknown = 0) {
      return Date.UTC(Number(y) || 1970, (Number(mo) || 1) - 1, Number(d) || 1, Number(h) || 0, Number(mi) || 0, Number(s) || 0);
    },
    toInt: (v: unknown) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'boolean') return v ? 1 : 0;
      const num = Math.trunc(Number(v));
      return Number.isFinite(num) ? num : null;
    },
    toFloat: (v: unknown) => toNum(v),
    toBool: (v: unknown) => toBool(v),
    toString: (v: unknown) => (v === null || v === undefined ? 'na' : String(v)),
    toColor: (v: unknown) => resolveScriptColor(v, '#2962FF'),
    timeFn: (_tf?: unknown, _session?: unknown, _tz?: unknown) => candles[currentBar]?.time ?? 0,
    dayofweekFn: (tVal?: unknown) => {
      const d = new Date(Number(tVal ?? candles[currentBar]?.time ?? 0));
      return toPineDayOfWeek(d.getUTCDay());
    },
    hour: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCHours(),
    minute: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCMinutes(),
    second: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCSeconds(),
    dayofmonth: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCDate(),
    month: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCMonth() + 1,
    year: (tVal?: unknown) => new Date(Number(tVal ?? candles[currentBar]?.time ?? 0)).getUTCFullYear(),
  };

  const strategyNs = Object.assign(
    (...rawArgs: unknown[]) => __rt.strategy(...rawArgs),
    {
      long: 'long',
      short: 'short',
      cash: 'cash',
      percent_of_equity: 'percent_of_equity',
      entry(...rawArgs: unknown[]) {
        const { pos, kw } = extractKw(rawArgs);
        const id = String(kw.id ?? pos[0] ?? 'Entry');
        const dirRaw = String(kw.direction ?? pos[1] ?? 'long').toLowerCase();
        const dir: 'long' | 'short' = dirRaw.includes('short') ? 'short' : 'long';
        const qty = kw.qty !== undefined ? Number(kw.qty) : pos[2] !== undefined ? Number(pos[2]) : undefined;
        strategyEngine.entry(id, dir, qty, kw.comment ? String(kw.comment) : undefined);
      },
      order(...rawArgs: unknown[]) {
        this.entry(...rawArgs);
      },
      exit(...rawArgs: unknown[]) {
        const { pos, kw } = extractKw(rawArgs);
        const id = String(kw.id ?? pos[0] ?? 'Exit');
        const fromEntry = String(kw.from_entry ?? pos[1] ?? '');
        strategyEngine.exit(id, fromEntry, {
          stop: kw.stop !== undefined ? Number(kw.stop) : undefined,
          limit: kw.limit !== undefined ? Number(kw.limit) : undefined,
          profit: kw.profit !== undefined ? Number(kw.profit) : undefined,
          loss: kw.loss !== undefined ? Number(kw.loss) : undefined,
        });
      },
      close(...rawArgs: unknown[]) {
        const { pos, kw } = extractKw(rawArgs);
        const id = kw.id !== undefined ? String(kw.id) : pos[0] !== undefined ? String(pos[0]) : undefined;
        strategyEngine.close(id, kw.comment ? String(kw.comment) : undefined);
      },
      close_all(...rawArgs: unknown[]) {
        const { pos, kw } = extractKw(rawArgs);
        strategyEngine.closeAll(kw.comment ? String(kw.comment) : pos[0] ? String(pos[0]) : undefined);
      },
      cancel(id?: unknown) {
        strategyEngine.cancel(id !== undefined ? String(id) : undefined);
      },
      cancel_all() {
        strategyEngine.cancelAll();
      },
      opentrades_entry_price: (idx = 0) => strategyEngine.getOpenTradeEntryPrice(Number(idx) || 0),
      opentrades_profit: (idx = 0) => strategyEngine.getOpenTradeProfit(Number(idx) || 0),
      opentrades_size: (idx = 0) => strategyEngine.getOpenTradeSize(Number(idx) || 0),
      closedtrades_entry_price: (idx = 0) => strategyEngine.getClosedTradeEntryPrice(Number(idx) || 0),
      closedtrades_exit_price: (idx = 0) => strategyEngine.getClosedTradeExitPrice(Number(idx) || 0),
      closedtrades_profit: (idx = 0) => strategyEngine.getClosedTradeProfit(Number(idx) || 0),
      closedtrades_size: (idx = 0) => strategyEngine.getClosedTradeSize(Number(idx) || 0),
      get position_size() {
        return strategyEngine.getPositionSize();
      },
      get position_avg_price() {
        return strategyEngine.getPositionAvgPrice();
      },
      get opentrades() {
        return strategyEngine.getOpenTradesCount();
      },
      get closedtrades() {
        return strategyEngine.getClosedTradesCount();
      },
      get wintrades() {
        return strategyEngine.getWinTradesCount();
      },
      get losstrades() {
        return strategyEngine.getLossTradesCount();
      },
      get eventrades() {
        return strategyEngine.getEvenTradesCount();
      },
      get grossprofit() {
        return strategyEngine.getGrossProfit();
      },
      get grossloss() {
        return strategyEngine.getGrossLoss();
      },
      get netprofit() {
        return strategyEngine.getNetProfit();
      },
      get equity() {
        return strategyEngine.getEquity();
      },
      get initial_capital() {
        return strategyEngine.getInitialCapital();
      },
      get max_drawdown() {
        return strategyEngine.getMaxDrawdown();
      },
    }
  );

  const plotConstants = {
    style_line: 'line',
    style_linebr: 'line',
    style_histogram: 'histogram',
    style_columns: 'columns',
    style_circles: 'circles',
    style_cross: 'circles',
    style_area: 'area',
    style_areabr: 'area',
    style_stepline: 'stepline',
    style_stepline_diamond: 'stepline',
  };

  const hlineConstants = {
    style_solid: 'solid',
    style_dashed: 'dashed',
    style_dotted: 'dotted',
  };

  const locationNs = {
    belowbar: 'belowbar',
    abovebar: 'abovebar',
    top: 'top',
    bottom: 'bottom',
    absolute: 'absolute',
  };

  const shapeNs = {
    triangleup: 'triangleup',
    triangledown: 'triangledown',
    arrowup: 'arrowup',
    arrowdown: 'arrowdown',
    circle: 'circle',
    diamond: 'diamond',
    labelup: 'labelup',
    labeldown: 'labeldown',
    cross: 'cross',
    xcross: 'xcross',
    square: 'diamond',
    flag: 'diamond',
  };

  const extendNs = {
    none: 'none',
    right: 'right',
    left: 'left',
    both: 'both',
  };

  const __get = (val: unknown, idx: unknown, slotName: string): unknown => {
    if (Array.isArray(val) || (val !== null && typeof val === 'object')) {
      return (val as Record<string | number, unknown>)[idx as string | number];
    }
    const shift = Math.max(0, Math.floor(Number(idx) || 0));
    return seriesStore.get(slotName, currentBar, shift);
  };

  const __setSlot = (name: string, val: unknown): void => {
    seriesStore.set(name, currentBar, val);
  };

  const __varGet = (name: string, initFn: () => unknown): unknown => {
    if (!varStore.has(name)) {
      varStore.set(name, initFn());
    }
    return varStore.get(name);
  };

  const __varSet = (name: string, val: unknown): void => {
    varStore.set(name, val);
  };

  const __tick = (): void => {
    barOpsCount++;
    if (barOpsCount > MAX_OPS_PER_BAR) {
      throw new Error('Infinite loop detected: execution exceeded max operations per bar');
    }
  };

  const __sc = <T>(callSiteId: string, fn: () => T): T => {
    taRuntime.pushCall(callSiteId);
    try {
      return fn();
    } finally {
      taRuntime.popCall();
    }
  };

  const __regMethod = (typeName: string | null, methodName: string, fn: (...args: unknown[]) => unknown): void => {
    if (typeName) {
      let map = udtMethods.get(typeName);
      if (!map) {
        map = new Map();
        udtMethods.set(typeName, map);
      }
      map.set(methodName, fn);
    } else {
      fallbackMethods.set(methodName, fn);
    }
  };

  const __callMethod = (receiver: unknown, methodName: string, args: unknown[] = []): unknown => {
    if (receiver === null || receiver === undefined) return null;

    if (typeof receiver === 'object' && receiver !== null && '__type' in receiver) {
      const tName = String((receiver as { __type: string }).__type);
      const customFn = udtMethods.get(tName)?.get(methodName);
      if (customFn) return customFn(receiver, ...args);
    }

    if (Array.isArray(receiver)) {
      const arrCustom = udtMethods.get('array')?.get(methodName);
      if (arrCustom) return arrCustom(receiver, ...args);
      const arrBuilt = (arrayNs as Record<string, (...a: unknown[]) => unknown>)[methodName];
      if (typeof arrBuilt === 'function') return arrBuilt(receiver, ...args);
    }

    if (typeof receiver === 'string') {
      const strBuilt = (strNs as Record<string, (...a: unknown[]) => unknown>)[methodName];
      if (typeof strBuilt === 'function') return strBuilt(receiver, ...args);
    }

    if (typeof receiver === 'object' && receiver !== null) {
      if ('__isPineMap' in receiver) {
        const customMap = udtMethods.get('map')?.get(methodName);
        if (customMap) return customMap(receiver, ...args);
        const fn = (mapNs as Record<string, (...a: unknown[]) => unknown>)[methodName];
        if (typeof fn === 'function') return fn(receiver, ...args);
      }
      if ('__isPineMatrix' in receiver) {
        const customMat = udtMethods.get('matrix')?.get(methodName);
        if (customMat) return customMat(receiver, ...args);
        const fn = (matrixNs as Record<string, (...a: unknown[]) => unknown>)[methodName];
        if (typeof fn === 'function') return fn(receiver, ...args);
      }
      if ('__isLinefill' in receiver) {
        const fn = (linefillNs as Record<string, (...a: unknown[]) => unknown>)[methodName];
        if (typeof fn === 'function') return fn(receiver, ...args);
      }
      if ('id' in receiver) {
        const objId = String((receiver as { id: string }).id);
        if (objId.startsWith('box_')) {
          const fn = (boxNs as unknown as Record<string, (...a: unknown[]) => unknown>)[methodName];
          if (typeof fn === 'function') return fn(receiver, ...args);
        } else if (objId.startsWith('line_')) {
          const fn = (lineNs as unknown as Record<string, (...a: unknown[]) => unknown>)[methodName];
          if (typeof fn === 'function') return fn(receiver, ...args);
        } else if (objId.startsWith('lbl_')) {
          const fn = (labelNs as unknown as Record<string, (...a: unknown[]) => unknown>)[methodName];
          if (typeof fn === 'function') return fn(receiver, ...args);
        } else if (objId.startsWith('poly_')) {
          const fn = (polylineNs as unknown as Record<string, (...a: unknown[]) => unknown>)[methodName];
          if (typeof fn === 'function') return fn(receiver, ...args);
        } else if (objId.startsWith('tbl_')) {
          const fn = (tableNs as unknown as Record<string, (...a: unknown[]) => unknown>)[methodName];
          if (typeof fn === 'function') return fn(receiver, ...args);
        }
      }
      const direct = (receiver as Record<string, unknown>)[methodName];
      if (typeof direct === 'function') return direct.apply(receiver, args);
    }

    const fb = fallbackMethods.get(methodName);
    if (fb) return fb(receiver, ...args);
    return null;
  };

  const __iter = (val: unknown): Iterable<unknown> => {
    if (Array.isArray(val)) return val;
    if (val && typeof val === 'object' && '__isPineMap' in val) {
      return (val as unknown as { store: Map<unknown, unknown> }).store.keys();
    }
    return [];
  };

  const __entries = (val: unknown): Iterable<[unknown, unknown]> => {
    if (Array.isArray(val)) return val.entries();
    if (val && typeof val === 'object' && '__isPineMap' in val) {
      return (val as unknown as { store: Map<unknown, unknown> }).store.entries();
    }
    return [];
  };

  const inputNs = inputRegistry.createNamespace();
  const syminfoNs = {
    ticker: symbol,
    tickerid: `NEXTICK:${symbol}`,
    prefix: 'NEXTICK',
    root: symbol.replace(/(USDT|USD|PERP)$/, ''),
    currency: symbol.includes('USDT') ? 'USDT' : 'USD',
    basecurrency: symbol.replace(/(USDT|USD|PERP)$/, ''),
    description: symbol,
    type: symbol.includes('XAU') || symbol.includes('XAG') ? 'commodity' : symbol.includes('USDT') ? 'crypto' : 'forex',
    mintick: symbol.includes('JPY') ? 0.001 : 0.01,
    pointvalue: 1,
    timezone: 'UTC',
  };
  const timeframeNs = {
    period: timeframe,
    main_period: timeframe,
    multiplier: Math.max(1, parseInt(timeframe, 10) || 1),
    isseconds: timeframe.toUpperCase().endsWith('S'),
    isminutes: /^\d+$/.test(timeframe) || timeframe.toUpperCase().endsWith('H'),
    isintraday: !['D', 'W', 'M', '1D', '1W', '1M'].includes(timeframe.toUpperCase()),
    isdaily: timeframe.toUpperCase() === 'D' || timeframe.toUpperCase() === '1D',
    isweekly: timeframe.toUpperCase() === 'W' || timeframe.toUpperCase() === '1W',
    ismonthly: timeframe.toUpperCase() === 'M' || timeframe.toUpperCase() === '1M',
    isdwm: ['D', 'W', 'M', '1D', '1W', '1M'].includes(timeframe.toUpperCase()),
    in_seconds: (tf?: unknown) => (tf !== undefined ? timeframeToSeconds(tf) : tfSec),
    from_seconds: (sec: unknown) => secondsToTimeframeStr(sec),
    change: (tf?: unknown) => {
      if (currentBar === 0) return true;
      const bucketSec = tf !== undefined ? timeframeToSeconds(tf) : tfSec;
      const curB = Math.floor((candles[currentBar]?.time ?? 0) / (bucketSec * 1000));
      const prevB = Math.floor((candles[currentBar - 1]?.time ?? 0) / (bucketSec * 1000));
      return curB !== prevB;
    },
  };
  const sessionNs = {
    ismarket: true,
    ispremarket: false,
    ispostmarket: false,
    get isfirstbar() {
      return currentBar === 0;
    },
    get islastbar() {
      return currentBar === n - 1;
    },
    isfirstbar_regular: false,
    islastbar_regular: false,
  };

  let barFn = compiledBarFnCache.get(transpiled.jsBody);
  if (barFn) {
    compiledBarFnCache.delete(transpiled.jsBody);
    compiledBarFnCache.set(transpiled.jsBody, barFn);
  } else {
    const wrappedCode = `
      "use strict";
      let __line = 1;
      try {
        ${transpiled.jsBody}
      } catch (e) {
        const msg = e && e.message ? e.message : String(e);
        throw { __scriptLine: __line, message: msg };
      }
    `;

    try {
      barFn = new Function(
        'open',
        'high',
        'low',
        'close',
        'volume',
        'time',
        'time_close',
        'last_bar_time',
        'timenow',
        'hl2',
        'hlc3',
        'ohlc4',
        'hlcc4',
        'bar_index',
        'last_bar_index',
        'hour',
        'minute',
        'second',
        'dayofmonth',
        'dayofweek',
        'month',
        'year',
        'barstate',
        'na',
        'ta',
        'math',
        'str',
        'color',
        'input',
        'box',
        'line',
        'label',
        'polyline',
        'table',
        'linefill',
        'chart',
        'array',
        'map',
        'matrix',
        'order',
        'position',
        'strategy',
        'log',
        'request',
        'runtime',
        'location',
        'shape',
        'extend',
        'syminfo',
        'timeframe',
        'session',
        'plot',
        'hline',
        'display',
        'format',
        'scale',
        'size',
        'text',
        'xloc',
        'yloc',
        'alert',
        'currency',
        'adjustment',
        'barmerge',
        'dividends',
        'earnings',
        'splits',
        '__dowConst',
        '__rt',
        '__get',
        '__setSlot',
        '__varGet',
        '__varSet',
        '__tick',
        '__sc',
        '__regMethod',
        '__callMethod',
        '__extractKw',
        '__iter',
        '__entries',
        'fetch',
        'XMLHttpRequest',
        'WebSocket',
        'EventSource',
        'Worker',
        'SharedWorker',
        'indexedDB',
        'localStorage',
        'sessionStorage',
        'caches',
        'cookieStore',
        'importScripts',
        'window',
        'document',
        'globalThis',
        'self',
        'navigator',
        'postMessage',
        wrappedCode
      ) as CompiledBarFn;
      if (compiledBarFnCache.size >= COMPILED_FN_CACHE_LIMIT) {
        const oldest = compiledBarFnCache.keys().next().value;
        if (oldest !== undefined) compiledBarFnCache.delete(oldest);
      }
      compiledBarFnCache.set(transpiled.jsBody, barFn);
    } catch (syntaxErr) {
      const msg = syntaxErr instanceof Error ? syntaxErr.message : 'Syntax Error';
      return {
        ok: false,
        evaluated: emptyEval,
        errorLine: 1,
        errorMessage: msg,
        logs: [`Syntax Error: ${msg}`],
        executionMs: Math.round(performance.now() - t0),
        sandboxed: true,
      };
    }
  }

  const lastBarTime = candles[n - 1]?.time ?? 0;
  const execNow = Date.now();
  const lastBarIdx = Math.max(0, n - 1);

  for (let i = 0; i < n; i++) {
    currentBar = i;
    barOpsCount = 0;
    taRuntime.setBar(i);
    inputRegistry.resetCallCounter();
    strategyEngine.onBarStart(i);

    const c = candles[i];

    try {
      barFn(
        c.open,
        c.high,
        c.low,
        c.close,
        c.volume,
        c.time,
        sTimeClose[i],
        lastBarTime,
        execNow,
        sHl2[i],
        sHlc3[i],
        sOhlc4[i],
        sHlcc4[i],
        i,
        lastBarIdx,
        sHour[i],
        sMinute[i],
        sSecond[i],
        sDom[i],
        sDow[i],
        sMonth[i],
        sYear[i],
        {
          isfirst: i === 0,
          islast: i === n - 1,
          isconfirmed: true,
          isrealtime: i === n - 1,
          ishistory: i < n - 1,
          isnew: true,
          islastconfirmedhistory: i === Math.max(0, n - 2),
        },
        null,
        taNs,
        mathNs,
        strNs,
        colorNs,
        inputNs,
        boxNs,
        lineNs,
        labelNs,
        polylineNs,
        tableNs,
        linefillNs,
        chartNs,
        arrayNs,
        mapNs,
        matrixNs,
        orderConstants,
        positionConstants,
        strategyNs,
        logNs,
        requestNs,
        runtimeNs,
        locationNs,
        shapeNs,
        extendNs,
        syminfoNs,
        timeframeNs,
        sessionNs,
        plotConstants,
        hlineConstants,
        displayConstants,
        formatConstants,
        scaleConstants,
        sizeConstants,
        textConstants,
        xlocConstants,
        ylocConstants,
        alertConstants,
        currencyConstants,
        adjustmentConstants,
        barmergeConstants,
        dividendsConstants,
        earningsConstants,
        splitsConstants,
        __dowConst,
        __rt,
        __get,
        __setSlot,
        __varGet,
        __varSet,
        __tick,
        __sc,
        __regMethod,
        __callMethod,
        extractKw,
        __iter,
        __entries,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
      );
    } catch (rtErr: unknown) {
      const errObj =
        rtErr && typeof rtErr === 'object'
          ? (rtErr as { __scriptLine?: number; message?: string })
          : null;
      const errLine = errObj?.__scriptLine ?? 1;
      const errMsg = errObj?.message ?? (rtErr instanceof Error ? rtErr.message : String(rtErr));
      return {
        ok: false,
        evaluated: emptyEval,
        errorLine: errLine,
        errorMessage: errMsg,
        logs: [`Line ${errLine}: ${errMsg}`],
        executionMs: Math.round(performance.now() - t0),
        sandboxed: true,
      };
    }

    strategyEngine.onBarEnd(i);
  }

  const plots = plotOrder.map((k) => plotMap.get(k)!).filter(Boolean);
  const plotcandles = plotCandleOrder.map((k) => plotCandleMap.get(k)!).filter(Boolean);
  const { boxes, lines, labels, polylines, tables } = drawings.getOutputs();
  const strategyReport = strategyEngine.buildReport();

  const elapsed = Math.max(1, Math.round(performance.now() - t0));
  logs.push(
    `"${title}" [v${transpiled.version}] — ${plots.length} plots, ${signals.length} signals, ${boxes.length} boxes, ${lines.length} lines, ${tables.length} tables (${elapsed}ms)`
  );

  return {
    ok: true,
    evaluated: {
      id: script.id,
      name: title,
      shortTitle,
      version: transpiled.version,
      overlay,
      isStrategy: strategyEngine.isEnabled(),
      plots,
      plotcandles,
      fills,
      signals,
      bgcolors,
      barcolors,
      boxes,
      lines,
      labels,
      polylines,
      tables,
      inputs: inputRegistry.getInputs(),
      strategyReport,
    },
    logs,
    executionMs: elapsed,
    sandboxed: true,
  };
}
