import type { Candle } from '../types/market';

export function calculateSMA(candles: Candle[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < period) return result;
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result[i] = sum / period;
    }
  }
  return result;
}

export function calculateEMA(candles: Candle[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  result[period - 1] = ema;

  const k = 2 / (period + 1);
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    result[i] = ema;
  }
  return result;
}

export interface BollingerPoint {
  upper: number | null;
  middle: number | null;
  lower: number | null;
}

export function calculateBollinger(
  candles: Candle[],
  period = 20,
  multiplier = 2
): BollingerPoint[] {
  const sma = calculateSMA(candles, period);
  return candles.map((_, idx) => {
    const mid = sma[idx];
    if (mid === null || idx < period - 1) {
      return { upper: null, middle: null, lower: null };
    }
    let variance = 0;
    for (let j = idx - period + 1; j <= idx; j++) {
      const diff = candles[j].close - mid;
      variance += diff * diff;
    }
    const stdDev = Math.sqrt(variance / period);
    return {
      upper: mid + multiplier * stdDev,
      middle: mid,
      lower: mid - multiplier * stdDev,
    };
  });
}

export function calculateRSI(candles: Candle[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = 100 - 100 / (1 + rs);
    }
  }
  return result;
}

export interface MACDPoint {
  macd: number | null;
  signal: number | null;
  histogram: number | null;
}

export function calculateMACD(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MACDPoint[] {
  const fastEma = calculateEMA(candles, fastPeriod);
  const slowEma = calculateEMA(candles, slowPeriod);
  const macdLine: (number | null)[] = candles.map((_, i) => {
    const f = fastEma[i];
    const s = slowEma[i];
    return f !== null && s !== null ? f - s : null;
  });

  const result: MACDPoint[] = candles.map(() => ({
    macd: null,
    signal: null,
    histogram: null,
  }));

  const validStart = macdLine.findIndex((v) => v !== null);
  if (validStart === -1 || candles.length - validStart < signalPeriod) {
    return result;
  }

  let signalSum = 0;
  for (let i = validStart; i < validStart + signalPeriod; i++) {
    signalSum += macdLine[i] ?? 0;
  }
  let signalEma = signalSum / signalPeriod;
  const k = 2 / (signalPeriod + 1);

  for (let i = validStart; i < candles.length; i++) {
    const m = macdLine[i];
    if (m === null) continue;
    if (i < validStart + signalPeriod - 1) {
      result[i] = { macd: m, signal: null, histogram: null };
    } else if (i === validStart + signalPeriod - 1) {
      result[i] = { macd: m, signal: signalEma, histogram: m - signalEma };
    } else {
      signalEma = m * k + signalEma * (1 - k);
      result[i] = { macd: m, signal: signalEma, histogram: m - signalEma };
    }
  }

  return result;
}

export function calculateVWAP(candles: Candle[]): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumV = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const tp = (c.high + c.low + c.close) / 3;
    cumPV += tp * c.volume;
    cumV += c.volume;
    result[i] = cumV > 0 ? cumPV / cumV : c.close;
  }
  return result;
}

export function calculateATR(candles: Candle[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < period + 1) return result;
  const trs: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      trs.push(candles[i].high - candles[i].low);
    } else {
      const c = candles[i];
      const prevClose = candles[i - 1].close;
      trs.push(
        Math.max(
          c.high - c.low,
          Math.abs(c.high - prevClose),
          Math.abs(c.low - prevClose)
        )
      );
    }
  }
  let sum = 0;
  for (let i = 1; i <= period; i++) sum += trs[i];
  let atr = sum / period;
  result[period] = atr;
  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    result[i] = atr;
  }
  return result;
}

export interface SupertrendPoint {
  value: number | null;
  trend: 1 | -1;
  flip: 'buy' | 'sell' | null;
}

export function calculateSupertrend(
  candles: Candle[],
  period = 10,
  multiplier = 3
): SupertrendPoint[] {
  const atrArr = calculateATR(candles, period);
  const result: SupertrendPoint[] = candles.map(() => ({
    value: null,
    trend: 1,
    flip: null,
  }));

  let finalUpper = 0;
  let finalLower = 0;
  let trend: 1 | -1 = 1;

  for (let i = 0; i < candles.length; i++) {
    const atr = atrArr[i];
    if (atr === null) continue;
    const c = candles[i];
    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;

    if (result[i - 1]?.value === null) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      trend = c.close >= hl2 ? 1 : -1;
      result[i] = {
        value: trend === 1 ? finalLower : finalUpper,
        trend,
        flip: null,
      };
      continue;
    }

    const prevClose = candles[i - 1].close;
    finalUpper =
      basicUpper < finalUpper || prevClose > finalUpper ? basicUpper : finalUpper;
    finalLower =
      basicLower > finalLower || prevClose < finalLower ? basicLower : finalLower;

    const prevTrend = trend;
    if (trend === 1 && c.close < finalLower) trend = -1;
    else if (trend === -1 && c.close > finalUpper) trend = 1;

    result[i] = {
      value: trend === 1 ? finalLower : finalUpper,
      trend,
      flip: trend !== prevTrend ? (trend === 1 ? 'buy' : 'sell') : null,
    };
  }
  return result;
}

export interface StochRSIPoint {
  k: number | null;
  d: number | null;
}

export function calculateStochRSI(
  candles: Candle[],
  rsiPeriod = 14,
  stochPeriod = 14,
  kSmooth = 3,
  dSmooth = 3
): StochRSIPoint[] {
  const rsi = calculateRSI(candles, rsiPeriod);
  const rawK: (number | null)[] = new Array(candles.length).fill(null);

  for (let i = 0; i < candles.length; i++) {
    if (i < rsiPeriod + stochPeriod - 1) continue;
    let minR = Infinity;
    let maxR = -Infinity;
    let valid = true;
    for (let j = i - stochPeriod + 1; j <= i; j++) {
      const v = rsi[j];
      if (v === null) {
        valid = false;
        break;
      }
      if (v < minR) minR = v;
      if (v > maxR) maxR = v;
    }
    if (!valid || rsi[i] === null) continue;
    const span = maxR - minR;
    rawK[i] = span < 1e-9 ? 50 : ((rsi[i]! - minR) / span) * 100;
  }

  const smoothArr = (arr: (number | null)[], win: number) =>
    arr.map((_, i) => {
      if (i < win - 1) return null;
      let sum = 0;
      for (let j = i - win + 1; j <= i; j++) {
        if (arr[j] === null) return null;
        sum += arr[j]!;
      }
      return sum / win;
    });

  const kLine = smoothArr(rawK, kSmooth);
  const dLine = smoothArr(kLine, dSmooth);
  return candles.map((_, i) => ({ k: kLine[i], d: dLine[i] }));
}

export function toHeikinAshi(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const ha: Candle[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const close = (c.open + c.high + c.low + c.close) / 4;
    const open = i === 0 ? (c.open + c.close) / 2 : (ha[i - 1].open + ha[i - 1].close) / 2;
    const high = Math.max(c.high, open, close);
    const low = Math.min(c.low, open, close);
    ha.push({
      time: c.time,
      open,
      high,
      low,
      close,
      volume: c.volume,
    });
  }
  return ha;
}

const PRICE_FORMATTER_CACHE = new Map<number, Intl.NumberFormat>();

export function formatPrice(value: number, precision: number): string {
  if (!Number.isFinite(value)) return '—';
  const p = Math.max(0, Math.min(20, Number.isFinite(precision) ? Math.floor(precision) : 2));
  let fmt = PRICE_FORMATTER_CACHE.get(p);
  if (!fmt) {
    fmt = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: p,
      maximumFractionDigits: p,
    });
    PRICE_FORMATTER_CACHE.set(p, fmt);
  }
  return fmt.format(value);
}

export function formatVolume(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(0);
}
