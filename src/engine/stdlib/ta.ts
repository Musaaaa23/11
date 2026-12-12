import type { Candle } from '../../types/market';
import { toBool, toNum } from '../Series';

interface CallSiteState {
  values: (number | null)[];
  bufA: (number | null)[];
  bufB: (number | null)[];
  bufC: (number | null)[];
  aux1: number;
  aux2: number;
  aux3: number;
  initialized: boolean;
}

export class TaRuntime {
  private sites = new Map<string, CallSiteState>();
  private currentBar = 0;
  private candles: Candle[];
  private autoCounter = 0;
  private callStack: string[] = [];

  constructor(candles: Candle[]) {
    this.candles = candles;
  }

  public setBar(barIndex: number): void {
    this.currentBar = barIndex;
    this.autoCounter = 0;
    this.callStack.length = 0;
  }

  public pushCall(scopeKey: string): void {
    this.callStack.push(scopeKey);
  }

  public popCall(): void {
    this.callStack.pop();
  }

  private getSite(siteId?: string): CallSiteState {
    const rawKey = siteId || `auto_${++this.autoCounter}`;
    const key = this.callStack.length > 0 ? `${this.callStack.join('>')}::${rawKey}` : rawKey;
    let st = this.sites.get(key);
    if (!st) {
      st = {
        values: [],
        bufA: [],
        bufB: [],
        bufC: [],
        aux1: 0,
        aux2: 0,
        aux3: 0,
        initialized: false,
      };
      this.sites.set(key, st);
    }
    return st;
  }

  private pushAndGet(arr: (number | null)[], val: number | null): void {
    arr[this.currentBar] = val;
  }

  public sma(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sum = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      sum += v;
    }
    const res = sum / len;
    this.pushAndGet(st.values, res);
    return res;
  }

  public ema(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (val === null) {
      this.pushAndGet(st.values, null);
      return null;
    }
    if (!st.initialized) {
      st.aux1 += val;
      st.aux2 += 1;
      if (st.aux2 >= len) {
        const seed = st.aux1 / len;
        st.aux3 = seed;
        st.initialized = true;
        this.pushAndGet(st.values, seed);
        return seed;
      }
      this.pushAndGet(st.values, null);
      return null;
    }
    const k = 2 / (len + 1);
    const prev = st.values[idx - 1];
    const base = prev !== null && prev !== undefined ? prev : st.aux3;
    const next = val * k + base * (1 - k);
    st.aux3 = next;
    this.pushAndGet(st.values, next);
    return next;
  }

  public rma(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    if (val === null) {
      this.pushAndGet(st.values, null);
      return null;
    }
    if (!st.initialized) {
      st.aux1 += val;
      st.aux2 += 1;
      if (st.aux2 >= len) {
        const seed = st.aux1 / len;
        st.aux3 = seed;
        st.initialized = true;
        this.pushAndGet(st.values, seed);
        return seed;
      }
      this.pushAndGet(st.values, null);
      return null;
    }
    const alpha = 1 / len;
    const next = alpha * val + (1 - alpha) * st.aux3;
    st.aux3 = next;
    this.pushAndGet(st.values, next);
    return next;
  }

  public wma(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let norm = 0;
    let sum = 0;
    for (let j = 0; j < len; j++) {
      const v = st.bufA[idx - j];
      if (v === null || v === undefined) return null;
      const w = len - j;
      norm += w;
      sum += v * w;
    }
    const res = sum / norm;
    this.pushAndGet(st.values, res);
    return res;
  }

  public vwma(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let num = 0;
    let den = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      const vol = this.candles[j]?.volume ?? 0;
      if (v === null || v === undefined) return null;
      num += v * vol;
      den += vol;
    }
    const res = den > 0 ? num / den : null;
    this.pushAndGet(st.values, res);
    return res;
  }

  public hma(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const len = Math.max(2, Math.round(Number(lenRaw) || 14));
    const halfLen = Math.max(1, Math.floor(len / 2));
    const sqrtLen = Math.max(1, Math.round(Math.sqrt(len)));
    const w1 = this.wma(`${siteId}_h`, srcRaw, halfLen);
    const w2 = this.wma(`${siteId}_f`, srcRaw, len);
    const diff = w1 !== null && w2 !== null ? 2 * w1 - w2 : null;
    return this.wma(`${siteId}_s`, diff, sqrtLen);
  }

  public swma(siteId: string, srcRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    if (idx < 3) return null;
    const v0 = st.bufA[idx];
    const v1 = st.bufA[idx - 1];
    const v2 = st.bufA[idx - 2];
    const v3 = st.bufA[idx - 3];
    if (v0 === null || v1 === null || v2 === null || v3 === null) return null;
    return (v3 + 2 * v2 + 2 * v1 + v0) / 6;
  }

  public alma(
    siteId: string,
    srcRaw: unknown,
    lenRaw: unknown = 9,
    offsetRaw: unknown = 0.85,
    sigmaRaw: unknown = 6
  ): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 9) || 9));
    const offset = Number(offsetRaw ?? 0.85);
    const sigma = Math.max(0.01, Number(sigmaRaw ?? 6) || 6);
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    const m = offset * (len - 1);
    const s = len / sigma;
    let norm = 0;
    let sum = 0;
    for (let j = 0; j < len; j++) {
      const v = st.bufA[idx - (len - 1 - j)];
      if (v === null || v === undefined) return null;
      const w = Math.exp(-Math.pow(j - m, 2) / (2 * s * s));
      norm += w;
      sum += v * w;
    }
    return norm > 0 ? sum / norm : null;
  }

  public cog(siteId: string, srcRaw: unknown, lenRaw: unknown = 10): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 10) || 10));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let num = 0;
    let den = 0;
    for (let j = 0; j < len; j++) {
      const v = st.bufA[idx - j];
      if (v === null || v === undefined) return null;
      num += v * (j + 1);
      den += v;
    }
    return den === 0 ? 0 : -num / den;
  }

  public rsi(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    if (idx === 0 || val === null) {
      this.pushAndGet(st.values, null);
      return null;
    }
    const prev = st.bufA[idx - 1];
    if (prev === null || prev === undefined) {
      this.pushAndGet(st.values, null);
      return null;
    }
    const diff = val - prev;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    const avgG = this.rma(`${siteId}_g`, gain, len);
    const avgL = this.rma(`${siteId}_l`, loss, len);
    if (avgG === null || avgL === null) {
      this.pushAndGet(st.values, null);
      return null;
    }
    const rsi = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
    this.pushAndGet(st.values, rsi);
    return rsi;
  }

  public tr(_siteId: string, handleNa = false): number | null {
    const i = this.currentBar;
    const c = this.candles[i];
    if (!c) return null;
    if (i === 0) {
      return handleNa ? c.high - c.low : c.high - c.low;
    }
    const pc = this.candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
  }

  public atr(siteId: string, lenRaw: unknown): number | null {
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const trVal = this.tr(`${siteId}_tr`, true);
    return this.rma(`${siteId}_atr`, trVal, len);
  }

  public macd(
    siteId: string,
    srcRaw: unknown,
    fastRaw: unknown = 12,
    slowRaw: unknown = 26,
    sigRaw: unknown = 9
  ): (number | null)[] & { macd: number | null; signal: number | null; hist: number | null } {
    const fast = this.ema(`${siteId}_f`, srcRaw, fastRaw);
    const slow = this.ema(`${siteId}_s`, srcRaw, slowRaw);
    const macd = fast !== null && slow !== null ? fast - slow : null;
    const signal = this.ema(`${siteId}_sig`, macd, sigRaw);
    const hist = macd !== null && signal !== null ? macd - signal : null;
    return Object.assign([macd, signal, hist], { macd, signal, hist });
  }

  public stdev(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 20));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sum = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      sum += v;
    }
    const mean = sum / len;
    let sq = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const d = st.bufA[j]! - mean;
      sq += d * d;
    }
    return Math.sqrt(sq / len);
  }

  public variance(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const sd = this.stdev(siteId, srcRaw, lenRaw);
    return sd === null ? null : sd * sd;
  }

  public dev(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sum = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      sum += v;
    }
    const mean = sum / len;
    let dSum = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      dSum += Math.abs(st.bufA[j]! - mean);
    }
    return dSum / len;
  }

  public median(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    const win: number[] = [];
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      win.push(v);
    }
    win.sort((a, b) => a - b);
    const m = Math.floor(win.length / 2);
    return win.length % 2 === 1 ? win[m] : (win[m - 1] + win[m]) / 2;
  }

  public mode(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    const counts = new Map<number, number>();
    let best = 0;
    let bestCnt = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      const c = (counts.get(v) ?? 0) + 1;
      counts.set(v, c);
      if (c >= bestCnt) {
        bestCnt = c;
        best = v;
      }
    }
    return best;
  }

  public percentile_linear_interpolation(
    siteId: string,
    srcRaw: unknown,
    lenRaw: unknown,
    pctRaw: unknown
  ): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    const win: number[] = [];
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      win.push(v);
    }
    win.sort((a, b) => a - b);
    const p = Math.max(0, Math.min(100, Number(pctRaw) || 50)) / 100;
    const pos = p * (win.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return win[lo] + (win[hi] - win[lo]) * (pos - lo);
  }

  public percentile_nearest_rank(
    siteId: string,
    srcRaw: unknown,
    lenRaw: unknown,
    pctRaw: unknown
  ): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    const win: number[] = [];
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      win.push(v);
    }
    win.sort((a, b) => a - b);
    const p = Math.max(0, Math.min(100, Number(pctRaw) || 50));
    const rankIdx = Math.max(0, Math.min(win.length - 1, Math.ceil((p / 100) * win.length) - 1));
    return win[rankIdx];
  }

  public percentrank(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len || val === null) return null;
    let count = 0;
    for (let j = idx - len; j < idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      if (v <= val) count++;
    }
    return (count / len) * 100;
  }

  public correlation(
    siteId: string,
    src1Raw: unknown,
    src2Raw: unknown,
    lenRaw: unknown
  ): number | null {
    const st = this.getSite(siteId);
    const a = toNum(src1Raw);
    const b = toNum(src2Raw);
    this.pushAndGet(st.bufA, a);
    this.pushAndGet(st.bufB, b);
    const len = Math.max(2, Math.round(Number(lenRaw) || 20));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sumA = 0;
    let sumB = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const va = st.bufA[j];
      const vb = st.bufB[j];
      if (va === null || vb === null || va === undefined || vb === undefined) return null;
      sumA += va;
      sumB += vb;
    }
    const mA = sumA / len;
    const mB = sumB / len;
    let num = 0;
    let denA = 0;
    let denB = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const da = st.bufA[j]! - mA;
      const db = st.bufB[j]! - mB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    const den = Math.sqrt(denA * denB);
    return den === 0 ? 0 : num / den;
  }

  public bb(
    siteId: string,
    srcRaw: unknown,
    lenRaw: unknown = 20,
    multRaw: unknown = 2
  ): (number | null)[] & { upper: number | null; middle: number | null; lower: number | null } {
    const middle = this.sma(`${siteId}_m`, srcRaw, lenRaw);
    const sd = this.stdev(`${siteId}_sd`, srcRaw, lenRaw);
    const mult = Number(multRaw ?? 2) || 2;
    const upper = middle !== null && sd !== null ? middle + sd * mult : null;
    const lower = middle !== null && sd !== null ? middle - sd * mult : null;
    return Object.assign([middle, upper, lower], { upper, middle, lower });
  }

  public kc(
    siteId: string,
    srcRaw: unknown,
    lenRaw: unknown = 20,
    multRaw: unknown = 1.5
  ): (number | null)[] & { upper: number | null; middle: number | null; lower: number | null } {
    const middle = this.ema(`${siteId}_m`, srcRaw, lenRaw);
    const range = this.atr(`${siteId}_a`, lenRaw);
    const mult = Number(multRaw ?? 1.5) || 1.5;
    const upper = middle !== null && range !== null ? middle + range * mult : null;
    const lower = middle !== null && range !== null ? middle - range * mult : null;
    return Object.assign([middle, upper, lower], { upper, middle, lower });
  }

  public stoch(
    siteId: string,
    closeRaw: unknown,
    highRaw: unknown,
    lowRaw: unknown,
    lenRaw: unknown = 14
  ): number | null {
    const st = this.getSite(siteId);
    const c = toNum(closeRaw);
    const h = toNum(highRaw);
    const l = toNum(lowRaw);
    this.pushAndGet(st.bufA, c);
    this.pushAndGet(st.bufB, h);
    this.pushAndGet(st.bufC, l);
    const len = Math.max(1, Math.round(Number(lenRaw) || 14));
    const idx = this.currentBar;
    if (idx < len - 1 || c === null) return null;
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = idx - len + 1; j <= idx; j++) {
      const hv = st.bufB[j];
      const lv = st.bufC[j];
      if (hv === null || hv === undefined || lv === null || lv === undefined) return null;
      if (hv > hh) hh = hv;
      if (lv < ll) ll = lv;
    }
    const span = hh - ll;
    return span === 0 ? 50 : ((c - ll) / span) * 100;
  }

  public highest(siteId: string, srcOrLen: unknown, maybeLen?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasTwo = maybeLen !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasTwo ? toNum(srcOrLen) : c ? c.high : null;
    const len = Math.max(1, Math.round(Number(hasTwo ? maybeLen : srcOrLen) || 20));
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let max = -Infinity;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      if (v > max) max = v;
    }
    return Number.isFinite(max) ? max : null;
  }

  public lowest(siteId: string, srcOrLen: unknown, maybeLen?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasTwo = maybeLen !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasTwo ? toNum(srcOrLen) : c ? c.low : null;
    const len = Math.max(1, Math.round(Number(hasTwo ? maybeLen : srcOrLen) || 20));
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let min = Infinity;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      if (v < min) min = v;
    }
    return Number.isFinite(min) ? min : null;
  }

  public range(siteId: string, srcRaw: unknown, lenRaw: unknown): number | null {
    const hi = this.highest(`${siteId}_h`, srcRaw, lenRaw);
    const lo = this.lowest(`${siteId}_l`, srcRaw, lenRaw);
    return hi !== null && lo !== null ? hi - lo : null;
  }

  public max(siteId: string, srcRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    if (v === null) return st.initialized ? st.aux1 : null;
    if (!st.initialized || v > st.aux1) {
      st.aux1 = v;
      st.initialized = true;
    }
    return st.aux1;
  }

  public min(siteId: string, srcRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    if (v === null) return st.initialized ? st.aux1 : null;
    if (!st.initialized || v < st.aux1) {
      st.aux1 = v;
      st.initialized = true;
    }
    return st.aux1;
  }

  public highestbars(siteId: string, srcOrLen: unknown, maybeLen?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasTwo = maybeLen !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasTwo ? toNum(srcOrLen) : c ? c.high : null;
    const len = Math.max(1, Math.round(Number(hasTwo ? maybeLen : srcOrLen) || 20));
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let max = -Infinity;
    let maxIdx = idx;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v !== null && v !== undefined && v >= max) {
        max = v;
        maxIdx = j;
      }
    }
    return maxIdx - idx;
  }

  public lowestbars(siteId: string, srcOrLen: unknown, maybeLen?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasTwo = maybeLen !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasTwo ? toNum(srcOrLen) : c ? c.low : null;
    const len = Math.max(1, Math.round(Number(hasTwo ? maybeLen : srcOrLen) || 20));
    this.pushAndGet(st.bufA, val);
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let min = Infinity;
    let minIdx = idx;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v !== null && v !== undefined && v <= min) {
        min = v;
        minIdx = j;
      }
    }
    return minIdx - idx;
  }

  public pivothigh(siteId: string, arg0: unknown, arg1: unknown, arg2?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasThree = arg2 !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasThree ? toNum(arg0) : c ? c.high : null;
    const left = Math.max(1, Math.round(Number(hasThree ? arg1 : arg0) || 5));
    const right = Math.max(1, Math.round(Number(hasThree ? arg2 : arg1) || 5));
    this.pushAndGet(st.bufA, val);

    const idx = this.currentBar;
    const pivotIdx = idx - right;
    if (pivotIdx < left) return null;
    const cand = st.bufA[pivotIdx];
    if (cand === null || cand === undefined) return null;

    for (let j = pivotIdx - left; j < pivotIdx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined || v >= cand) return null;
    }
    for (let j = pivotIdx + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined || v > cand) return null;
    }
    return cand;
  }

  public pivotlow(siteId: string, arg0: unknown, arg1: unknown, arg2?: unknown): number | null {
    const st = this.getSite(siteId);
    const hasThree = arg2 !== undefined;
    const c = this.candles[this.currentBar];
    const val = hasThree ? toNum(arg0) : c ? c.low : null;
    const left = Math.max(1, Math.round(Number(hasThree ? arg1 : arg0) || 5));
    const right = Math.max(1, Math.round(Number(hasThree ? arg2 : arg1) || 5));
    this.pushAndGet(st.bufA, val);

    const idx = this.currentBar;
    const pivotIdx = idx - right;
    if (pivotIdx < left) return null;
    const cand = st.bufA[pivotIdx];
    if (cand === null || cand === undefined) return null;

    for (let j = pivotIdx - left; j < pivotIdx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined || v <= cand) return null;
    }
    for (let j = pivotIdx + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined || v < cand) return null;
    }
    return cand;
  }

  public crossover(siteId: string, aRaw: unknown, bRaw: unknown): boolean {
    const st = this.getSite(siteId);
    const a = toNum(aRaw);
    const b = toNum(bRaw);
    this.pushAndGet(st.bufA, a);
    this.pushAndGet(st.bufB, b);
    const idx = this.currentBar;
    if (idx === 0 || a === null || b === null) return false;
    const pa = st.bufA[idx - 1];
    const pb = st.bufB[idx - 1];
    if (pa === null || pa === undefined || pb === null || pb === undefined) return false;
    return pa <= pb && a > b;
  }

  public crossunder(siteId: string, aRaw: unknown, bRaw: unknown): boolean {
    const st = this.getSite(siteId);
    const a = toNum(aRaw);
    const b = toNum(bRaw);
    this.pushAndGet(st.bufA, a);
    this.pushAndGet(st.bufB, b);
    const idx = this.currentBar;
    if (idx === 0 || a === null || b === null) return false;
    const pa = st.bufA[idx - 1];
    const pb = st.bufB[idx - 1];
    if (pa === null || pa === undefined || pb === null || pb === undefined) return false;
    return pa >= pb && a < b;
  }

  public cross(siteId: string, aRaw: unknown, bRaw: unknown): boolean {
    return this.crossover(`${siteId}_o`, aRaw, bRaw) || this.crossunder(`${siteId}_u`, aRaw, bRaw);
  }

  public change(siteId: string, srcRaw: unknown, lenRaw: unknown = 1): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    this.pushAndGet(st.bufA, v);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 1) || 1));
    const idx = this.currentBar;
    if (idx < len || v === null) return null;
    const pv = st.bufA[idx - len];
    return pv === null || pv === undefined ? null : v - pv;
  }

  public valuewhen(
    siteId: string,
    condRaw: unknown,
    srcRaw: unknown,
    occurrenceRaw: unknown = 0
  ): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    if (toBool(condRaw)) {
      st.bufA.push(val);
    }
    const occ = Math.max(0, Math.floor(Number(occurrenceRaw ?? 0) || 0));
    const idx = st.bufA.length - 1 - occ;
    if (idx < 0 || idx >= st.bufA.length) return null;
    return st.bufA[idx] ?? null;
  }

  public barssince(siteId: string, condRaw: unknown): number | null {
    const st = this.getSite(siteId);
    if (toBool(condRaw)) {
      st.aux1 = this.currentBar;
      st.initialized = true;
      return 0;
    }
    if (!st.initialized) return null;
    return this.currentBar - st.aux1;
  }

  public rising(siteId: string, srcRaw: unknown, lenRaw: unknown = 1): boolean {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    this.pushAndGet(st.bufA, v);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 1) || 1));
    const idx = this.currentBar;
    if (idx < len || v === null) return false;
    for (let j = idx - len; j < idx; j++) {
      const a = st.bufA[j];
      if (a === null || a === undefined || v <= a) return false;
    }
    return true;
  }

  public falling(siteId: string, srcRaw: unknown, lenRaw: unknown = 1): boolean {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    this.pushAndGet(st.bufA, v);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 1) || 1));
    const idx = this.currentBar;
    if (idx < len || v === null) return false;
    for (let j = idx - len; j < idx; j++) {
      const a = st.bufA[j];
      if (a === null || a === undefined || v >= a) return false;
    }
    return true;
  }

  public cum(siteId: string, srcRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    if (v === null) return st.initialized ? st.aux1 : null;
    st.aux1 += v;
    st.initialized = true;
    return st.aux1;
  }

  public fixnan(siteId: string, srcRaw: unknown): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    if (v !== null) {
      st.aux1 = v;
      st.initialized = true;
      return v;
    }
    return st.initialized ? st.aux1 : null;
  }

  public vwap(siteId: string, srcRaw?: unknown): number | null {
    const st = this.getSite(siteId);
    const c = this.candles[this.currentBar];
    if (!c) return null;
    const tp = srcRaw !== undefined ? toNum(srcRaw) : (c.high + c.low + c.close) / 3;
    if (tp === null) return null;
    st.aux1 += tp * c.volume;
    st.aux2 += c.volume;
    return st.aux2 > 0 ? st.aux1 / st.aux2 : c.close;
  }

  public supertrend(
    siteId: string,
    factorRaw: unknown = 3,
    atrLenRaw: unknown = 10
  ): (number | null)[] & { value: number | null; direction: number } {
    const st = this.getSite(siteId);
    const factor = Number(factorRaw ?? 3) || 3;
    const atrVal = this.atr(`${siteId}_atr`, atrLenRaw);
    const c = this.candles[this.currentBar];
    if (!c || atrVal === null) {
      return Object.assign([null, 1], { value: null, direction: 1 });
    }
    const hl2 = (c.high + c.low) / 2;
    let upper = hl2 + factor * atrVal;
    let lower = hl2 - factor * atrVal;

    const prevUpper = st.bufA[this.currentBar - 1];
    const prevLower = st.bufB[this.currentBar - 1];
    const prevClose = this.candles[this.currentBar - 1]?.close ?? c.close;
    const prevDir = st.bufC[this.currentBar - 1] ?? 1;

    if (prevLower !== null && prevLower !== undefined) {
      lower = lower > prevLower || prevClose < prevLower ? lower : prevLower;
    }
    if (prevUpper !== null && prevUpper !== undefined) {
      upper = upper < prevUpper || prevClose > prevUpper ? upper : prevUpper;
    }

    let dir = prevDir;
    if (prevDir === -1 && c.close > (prevUpper ?? upper)) {
      dir = 1;
    } else if (prevDir === 1 && c.close < (prevLower ?? lower)) {
      dir = -1;
    } else if (!st.initialized) {
      dir = c.close >= hl2 ? 1 : -1;
      st.initialized = true;
    }

    st.bufA[this.currentBar] = upper;
    st.bufB[this.currentBar] = lower;
    st.bufC[this.currentBar] = dir;
    const value = dir === 1 ? lower : upper;
    return Object.assign([value, dir], { value, direction: dir });
  }

  public dmi(
    siteId: string,
    diLenRaw: unknown = 14,
    adxSmoothRaw: unknown = 14
  ): (number | null)[] & { plusDI: number | null; minusDI: number | null; adx: number | null } {
    const i = this.currentBar;
    const cur = this.candles[i];
    const prev = this.candles[i - 1];
    let dmPlus = 0;
    let dmMinus = 0;
    if (cur && prev) {
      const upMove = cur.high - prev.high;
      const downMove = prev.low - cur.low;
      dmPlus = upMove > downMove && upMove > 0 ? upMove : 0;
      dmMinus = downMove > upMove && downMove > 0 ? downMove : 0;
    }
    const trSm = this.rma(`${siteId}_tr`, this.tr(`${siteId}_t`, true), diLenRaw);
    const pSm = this.rma(`${siteId}_p`, dmPlus, diLenRaw);
    const mSm = this.rma(`${siteId}_m`, dmMinus, diLenRaw);
    const plusDI = trSm && pSm !== null && trSm > 0 ? (100 * pSm) / trSm : null;
    const minusDI = trSm && mSm !== null && trSm > 0 ? (100 * mSm) / trSm : null;
    const dx =
      plusDI !== null && minusDI !== null && plusDI + minusDI > 0
        ? (100 * Math.abs(plusDI - minusDI)) / (plusDI + minusDI)
        : null;
    const adx = this.rma(`${siteId}_adx`, dx, adxSmoothRaw);
    return Object.assign([plusDI, minusDI, adx], { plusDI, minusDI, adx });
  }

  public sar(
    siteId: string,
    startRaw: unknown = 0.02,
    incRaw: unknown = 0.02,
    maxRaw: unknown = 0.2
  ): number | null {
    const st = this.getSite(siteId);
    const start = Number(startRaw ?? 0.02) || 0.02;
    const inc = Number(incRaw ?? 0.02) || 0.02;
    const maxAf = Number(maxRaw ?? 0.2) || 0.2;
    const i = this.currentBar;
    const cur = this.candles[i];
    const prev = this.candles[i - 1];
    if (!cur) return null;
    if (!prev || !st.initialized) {
      const isUp = cur.close >= cur.open ? 1 : -1;
      st.aux1 = isUp === 1 ? cur.low : cur.high; // sar
      st.aux2 = isUp === 1 ? cur.high : cur.low; // ep
      st.aux3 = start; // af
      st.bufA[i] = isUp;
      st.initialized = true;
      return st.aux1;
    }
    let dir = st.bufA[i - 1] ?? 1;
    let sar = st.aux1;
    let ep = st.aux2;
    let af = st.aux3;
    sar = sar + af * (ep - sar);
    if (dir === 1) {
      sar = Math.min(sar, prev.low, cur.low);
      if (cur.low < sar) {
        dir = -1;
        sar = ep;
        ep = cur.low;
        af = start;
      } else if (cur.high > ep) {
        ep = cur.high;
        af = Math.min(maxAf, af + inc);
      }
    } else {
      sar = Math.max(sar, prev.high, cur.high);
      if (cur.high > sar) {
        dir = 1;
        sar = ep;
        ep = cur.high;
        af = start;
      } else if (cur.low < ep) {
        ep = cur.low;
        af = Math.min(maxAf, af + inc);
      }
    }
    st.aux1 = sar;
    st.aux2 = ep;
    st.aux3 = af;
    st.bufA[i] = dir;
    return sar;
  }

  public mfi(siteId: string, srcRaw: unknown, lenRaw: unknown = 14): number | null {
    const st = this.getSite(siteId);
    const c = this.candles[this.currentBar];
    const tp = toNum(srcRaw) ?? (c ? (c.high + c.low + c.close) / 3 : null);
    this.pushAndGet(st.bufA, tp);
    const idx = this.currentBar;
    const len = Math.max(1, Math.round(Number(lenRaw ?? 14) || 14));
    if (idx === 0 || tp === null || !c) return null;
    const prev = st.bufA[idx - 1];
    if (prev === null || prev === undefined) return null;
    const mf = tp * c.volume;
    st.bufB[idx] = tp > prev ? mf : 0;
    st.bufC[idx] = tp < prev ? mf : 0;
    if (idx < len) return null;
    let pos = 0;
    let neg = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      pos += st.bufB[j] ?? 0;
      neg += st.bufC[j] ?? 0;
    }
    if (neg === 0) return 100;
    const ratio = pos / neg;
    return 100 - 100 / (1 + ratio);
  }

  public obv(siteId: string): number | null {
    const st = this.getSite(siteId);
    const i = this.currentBar;
    const cur = this.candles[i];
    const prev = this.candles[i - 1];
    if (!cur) return null;
    if (prev) {
      if (cur.close > prev.close) st.aux1 += cur.volume;
      else if (cur.close < prev.close) st.aux1 -= cur.volume;
    }
    return st.aux1;
  }

  public pvt(siteId: string): number | null {
    const st = this.getSite(siteId);
    const i = this.currentBar;
    const cur = this.candles[i];
    const prev = this.candles[i - 1];
    if (!cur) return null;
    if (prev && prev.close !== 0) {
      st.aux1 += ((cur.close - prev.close) / prev.close) * cur.volume;
    }
    return st.aux1;
  }

  public accdist(siteId: string): number | null {
    const st = this.getSite(siteId);
    const c = this.candles[this.currentBar];
    if (!c) return null;
    const range = c.high - c.low;
    const mfm = range === 0 ? 0 : (c.close - c.low - (c.high - c.close)) / range;
    st.aux1 += mfm * c.volume;
    return st.aux1;
  }

  public wad(siteId: string): number | null {
    const st = this.getSite(siteId);
    const i = this.currentBar;
    const cur = this.candles[i];
    const prev = this.candles[i - 1];
    if (!cur) return null;
    if (prev) {
      const trh = Math.max(cur.high, prev.close);
      const trl = Math.min(cur.low, prev.close);
      if (cur.close > prev.close) st.aux1 += cur.close - trl;
      else if (cur.close < prev.close) st.aux1 += cur.close - trh;
    }
    return st.aux1;
  }

  public tsi(
    siteId: string,
    srcRaw: unknown,
    shortLenRaw: unknown = 13,
    longLenRaw: unknown = 25
  ): number | null {
    const pc = this.change(`${siteId}_chg`, srcRaw, 1);
    const absPc = pc === null ? null : Math.abs(pc);
    const dsPc = this.ema(`${siteId}_s1`, this.ema(`${siteId}_l1`, pc, longLenRaw), shortLenRaw);
    const dsAbs = this.ema(`${siteId}_s2`, this.ema(`${siteId}_l2`, absPc, longLenRaw), shortLenRaw);
    if (dsPc === null || dsAbs === null || dsAbs === 0) return null;
    return 100 * (dsPc / dsAbs);
  }

  public cmo(siteId: string, srcRaw: unknown, lenRaw: unknown = 14): number | null {
    const st = this.getSite(siteId);
    const v = toNum(srcRaw);
    this.pushAndGet(st.bufA, v);
    const idx = this.currentBar;
    const len = Math.max(1, Math.round(Number(lenRaw ?? 14) || 14));
    if (idx < len || v === null) return null;
    let sumUp = 0;
    let sumDown = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const cur = st.bufA[j];
      const prev = st.bufA[j - 1];
      if (cur === null || prev === null || cur === undefined || prev === undefined) return null;
      const d = cur - prev;
      if (d > 0) sumUp += d;
      else sumDown += Math.abs(d);
    }
    const total = sumUp + sumDown;
    return total === 0 ? 0 : (100 * (sumUp - sumDown)) / total;
  }

  public wpr(siteId: string, lenRaw: unknown = 14): number | null {
    const c = this.candles[this.currentBar];
    if (!c) return null;
    const len = Math.max(1, Math.round(Number(lenRaw ?? 14) || 14));
    const hh = this.highest(`${siteId}_h`, c.high, len);
    const ll = this.lowest(`${siteId}_l`, c.low, len);
    if (hh === null || ll === null) return null;
    const span = hh - ll;
    return span === 0 ? -50 : ((hh - c.close) / span) * -100;
  }

  public cci(siteId: string, srcRaw: unknown, lenRaw: unknown = 20): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 20) || 20));
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sum = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      const v = st.bufA[j];
      if (v === null || v === undefined) return null;
      sum += v;
    }
    const mean = sum / len;
    let dev = 0;
    for (let j = idx - len + 1; j <= idx; j++) {
      dev += Math.abs(st.bufA[j]! - mean);
    }
    const md = dev / len;
    return md === 0 || val === null ? 0 : (val - mean) / (0.015 * md);
  }

  public mom(siteId: string, srcRaw: unknown, lenRaw: unknown = 10): number | null {
    return this.change(siteId, srcRaw, lenRaw);
  }

  public roc(siteId: string, srcRaw: unknown, lenRaw: unknown = 9): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(1, Math.round(Number(lenRaw ?? 9) || 9));
    const idx = this.currentBar;
    if (idx < len || val === null) return null;
    const prev = st.bufA[idx - len];
    if (prev === null || prev === undefined || prev === 0) return null;
    return ((val - prev) / prev) * 100;
  }

  public linreg(siteId: string, srcRaw: unknown, lenRaw: unknown = 14, offsetRaw: unknown = 0): number | null {
    const st = this.getSite(siteId);
    const val = toNum(srcRaw);
    this.pushAndGet(st.bufA, val);
    const len = Math.max(2, Math.round(Number(lenRaw ?? 14) || 14));
    const offset = Number(offsetRaw ?? 0) || 0;
    const idx = this.currentBar;
    if (idx < len - 1) return null;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let j = 0; j < len; j++) {
      const y = st.bufA[idx - len + 1 + j];
      if (y === null || y === undefined) return null;
      sumX += j;
      sumY += y;
      sumXY += j * y;
      sumXX += j * j;
    }
    const denom = len * sumXX - sumX * sumX;
    if (denom === 0) return null;
    const slope = (len * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / len;
    return intercept + slope * (len - 1 - offset);
  }

  public nz(val: unknown, replacement: unknown = 0): unknown {
    if (val === null || val === undefined) return replacement;
    if (typeof val === 'number' && !Number.isFinite(val)) return replacement;
    return val;
  }

  public na(val: unknown): boolean {
    if (val === null || val === undefined) return true;
    if (typeof val === 'number') return !Number.isFinite(val);
    return false;
  }
}
