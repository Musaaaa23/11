import type {
  Candle,
  EconomicEvent,
  MarketInsight,
  SymbolMeta,
  TickerQuote,
  Timeframe,
} from '../types/market';

export const FALLBACK_SYMBOL_META: SymbolMeta = {
  symbol: '__EMPTY__',
  displaySymbol: '—',
  nameAr: 'لا توجد أزواج أو أدوات حالياً',
  nameEn: 'No Instruments Added Yet',
  exchange: '—',
  provider: '—',
  instrumentType: '—',
  category: 'crypto',
  basePrice: 100,
  precision: 2,
  currency: '—',
  week52Low: 90,
  week52High: 110,
  marketCapOrVol: '—',
  volatility: 0.002,
  badgeColor: '#475569',
};

export const SYMBOLS_CATALOG: SymbolMeta[] = [
  {
    symbol: 'XAUUSD',
    displaySymbol: 'XAUUSD',
    nameAr: 'Gold',
    nameEn: 'Gold',
    exchange: 'OANDA',
    provider: 'OANDA',
    instrumentType: 'commodity cfd',
    category: 'commodities',
    basePrice: 3770.735,
    precision: 3,
    liveSource: 'xauusd_oanda',
    currency: 'USD',
    week52Low: 2280.0,
    week52High: 3823.34,
    marketCapOrVol: 'OANDA Liquidity',
    volatility: 0.0045,
    badgeColor: '#D99B06',
  },
  {
    symbol: 'BTCUSDT',
    displaySymbol: 'BTCUSDT',
    nameAr: 'Bitcoin / TetherUS',
    nameEn: 'Bitcoin / TetherUS',
    exchange: 'Binance',
    provider: 'Binance',
    instrumentType: 'spot crypto',
    category: 'crypto',
    basePrice: 47538.3,
    precision: 2,
    binanceSymbol: 'BTCUSDT',
    liveSource: 'binance',
    currency: 'USDT',
    week52Low: 38500.0,
    week52High: 108350.0,
    marketCapOrVol: 'Binance Spot',
    volatility: 0.011,
    badgeColor: '#F7931A',
  },
  {
    symbol: 'USOIL',
    displaySymbol: 'USOIL',
    nameAr: 'WTI CRUDE OIL',
    nameEn: 'WTI CRUDE OIL',
    exchange: 'NYMEX',
    provider: 'NYMEX',
    instrumentType: 'commodity cfd',
    category: 'commodities',
    basePrice: 81.68,
    precision: 2,
    liveSource: 'usoil_direct',
    currency: 'USD',
    week52Low: 55.0,
    week52High: 115.0,
    marketCapOrVol: 'NYMEX Liquidity',
    volatility: 0.0085,
    badgeColor: '#111827',
  },
];

const TIMEFRAME_SECONDS: Record<string, number> = {
  '1s': 1,
  '5s': 5,
  '10s': 10,
  '15s': 15,
  '30s': 30,
  '45s': 45,
  '1m': 60,
  '2m': 120,
  '3m': 180,
  '5m': 300,
  '10m': 600,
  '15m': 900,
  '30m': 1800,
  '45m': 2700,
  '1H': 3600,
  '2H': 7200,
  '3H': 10800,
  '4H': 14400,
  '1D': 86400,
  '1W': 604800,
  '1M': 2592000,
  '3M': 7776000,
  '6M': 15552000,
  '12M': 31104000,
};

const BINANCE_INTERVAL: Record<string, string | undefined> = {
  '1s': '1s',
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1H': '1h',
  '2H': '2h',
  '4H': '4h',
  '1D': '1d',
  '1W': '1w',
  '1M': '1M',
};

export function parseCustomTimeframeSeconds(tf: string): number {
  if (TIMEFRAME_SECONDS[tf]) return TIMEFRAME_SECONDS[tf];
  const m = tf.trim().match(/^(\d+)\s*([smHDWM])$/);
  if (!m) return 900;
  const val = Math.max(1, Number(m[1]));
  const unit = m[2];
  if (unit === 's') return val;
  if (unit === 'm') return val * 60;
  if (unit === 'H') return val * 3600;
  if (unit === 'D') return val * 86400;
  if (unit === 'W') return val * 604800;
  if (unit === 'M') return val * 2592000;
  return 900;
}

export function getTimeframeSeconds(tf: Timeframe): number {
  return parseCustomTimeframeSeconds(tf);
}

export function getHistoryLimitForTimeframe(tf: Timeframe): number {
  const sec = getTimeframeSeconds(tf);
  if (sec >= 2592000) return 500; // ~41+ years on 1M (back to 1985)
  if (sec >= 604800) return 1450; // ~27+ years on 1W (back to 1999)
  if (sec >= 86400) return 7500; // ~25+ years on 1D (back to 2000, full 2003+)
  if (sec >= 14400) return 6200; // max 4H depth (~6093 bars back to 2023)
  if (sec >= 3600) return 5000; // 1H deep history
  if (sec >= 900) return 5000; // 15m/30m/45m deep history
  return 5000; // 1m/5m/10m deep intraday
}

export function mergeCandleTail(existing: Candle[], tail: Candle[], maxKeep = 11000): Candle[] {
  if (existing.length === 0) return tail.slice(-maxKeep);
  if (tail.length === 0) return existing;
  const map = new Map<number, Candle>();
  for (const c of existing) map.set(c.time, c);
  for (const c of tail) map.set(c.time, c);
  const merged = Array.from(map.values()).sort((a, b) => a.time - b.time);
  return merged.length > maxKeep ? merged.slice(-maxKeep) : merged;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number) {
  let state = seed || 123456789;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function generateDeterministicCandles(
  meta: SymbolMeta,
  timeframe: Timeframe,
  count = 240
): Candle[] {
  const step = getTimeframeSeconds(timeframe);
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = Math.floor(nowSec / step) * step;
  const rng = createPrng(hashSeed(`${meta.symbol}-${timeframe}`));

  const tfMultiplier = Math.max(0.08, Math.min(4.8, Math.pow(step / 3600, 0.34)));

  const sigma = meta.volatility * tfMultiplier;

  const rawCloses: number[] = [1];
  let regime = (rng() - 0.48) * 0.0012;
  for (let i = 1; i < count; i++) {
    if (i % 28 === 0) {
      regime = (rng() - 0.48) * 0.0022;
    }
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const wave = Math.sin(i / 14) * sigma * 0.18;
    const ret = regime + wave + z * sigma;
    rawCloses.push(Math.max(0.15, rawCloses[i - 1] * (1 + ret)));
  }

  const lastRaw = rawCloses[rawCloses.length - 1];
  const scaleFactor = meta.basePrice / lastRaw;
  const candles: Candle[] = [];

  let prevClose = rawCloses[0] * scaleFactor;
  for (let i = 0; i < count; i++) {
    const time = alignedEnd - (count - 1 - i) * step;
    const close = Number((rawCloses[i] * scaleFactor).toFixed(meta.precision));
    const gap = (rng() - 0.5) * sigma * 0.18 * prevClose;
    const open = Number(Math.max(0.0001, prevClose + gap).toFixed(meta.precision));
    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const wickUp = Math.abs(rng() * sigma * 0.9 * close);
    const wickDown = Math.abs(rng() * sigma * 0.9 * close);
    const high = Number((bodyMax + wickUp).toFixed(meta.precision));
    const low = Number(Math.max(0.0001, bodyMin - wickDown).toFixed(meta.precision));

    const rangeRatio = Math.abs(close - open) / Math.max(close * sigma, 1e-6);
    const baseVol = meta.category === 'crypto' ? 4200 : meta.category === 'stocks' ? 1850000 : 34000;
    const volume = Math.round(baseVol * (0.4 + rng() * 1.1 + rangeRatio * 0.45));

    candles.push({ time, open, high, low, close, volume });
    prevClose = close;
  }

  return candles;
}

export interface FetchCandlesResult {
  candles: Candle[];
  isLiveApi: boolean;
  isHistoricalBridge?: boolean;
}

const CANDLE_CACHE = new Map<
  string,
  { candles: Candle[]; isLiveApi: boolean; isHistoricalBridge?: boolean; fetchedAt: number }
>();
const CACHE_TTL_MS = 2_500;

export function getInstantCandles(
  meta: SymbolMeta,
  timeframe: Timeframe,
  limit = 240
): FetchCandlesResult {
  if (!meta || meta.symbol === FALLBACK_SYMBOL_META.symbol) {
    return { candles: [], isLiveApi: false };
  }
  const key = `${meta.symbol}:${timeframe}`;
  const cached = CANDLE_CACHE.get(key);
  if (cached && cached.candles.length > 0 && (cached.isLiveApi || (!meta.binanceSymbol && !meta.liveSource))) {
    return { candles: cached.candles, isLiveApi: cached.isLiveApi };
  }
  if (meta.binanceSymbol || meta.liveSource) {
    return { candles: [], isLiveApi: false };
  }
  const generated = generateDeterministicCandles(meta, timeframe, limit);
  CANDLE_CACHE.set(key, {
    candles: generated,
    isLiveApi: false,
    fetchedAt: 0,
  });
  return { candles: generated, isLiveApi: false };
}

export async function fetchSymbolCandles(
  meta: SymbolMeta,
  timeframe: Timeframe,
  limit = 240,
  forceRefresh = false,
  options?: { endTime?: number; windowForwardSec?: number }
): Promise<FetchCandlesResult> {
  if (!meta || meta.symbol === FALLBACK_SYMBOL_META.symbol) {
    return { candles: [], isLiveApi: false };
  }
  const hasEndTime = typeof options?.endTime === 'number' && Number.isFinite(options.endTime) && options.endTime > 946684800;
  const endBucket = hasEndTime ? Math.floor((options!.endTime as number) / Math.max(300, getTimeframeSeconds(timeframe))) : 'live';
  const key = hasEndTime ? `${meta.symbol}:${timeframe}:hist:${endBucket}` : `${meta.symbol}:${timeframe}`;
  const cached = CANDLE_CACHE.get(key);
  if (
    !forceRefresh &&
    cached &&
    cached.isLiveApi &&
    Date.now() - cached.fetchedAt < (hasEndTime ? 30_000 : CACHE_TTL_MS) &&
    cached.candles.length > 0
  ) {
    return {
      candles: cached.candles,
      isLiveApi: true,
      isHistoricalBridge: cached.isHistoricalBridge,
    };
  }

  if (meta.liveSource === 'xauusd_oanda' || meta.liveSource === 'usoil_direct') {
    const endpoint =
      meta.liveSource === 'usoil_direct'
        ? '/api/market/usoil/candles'
        : '/api/market/xauusd/candles';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), limit > 1000 || hasEndTime ? 12500 : 7000);
        const endQs = hasEndTime
          ? `&endTime=${Math.floor(options!.endTime as number)}${
              options?.windowForwardSec ? `&windowForwardSec=${Math.floor(options.windowForwardSec)}` : ''
            }`
          : '';
        const url = `${endpoint}?interval=${encodeURIComponent(timeframe)}&limit=${limit}${endQs}${
          forceRefresh || attempt > 0 ? '&fresh=1' : ''
        }`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (res.ok) {
          const json = (await res.json()) as {
            candles?: Candle[];
            isLiveApi?: boolean;
            isHistoricalBridge?: boolean;
          };
          if (Array.isArray(json.candles) && json.candles.length > 0) {
            const existingCached = !hasEndTime ? CANDLE_CACHE.get(key) : undefined;
            const finalCandles =
              !hasEndTime &&
              existingCached &&
              existingCached.isLiveApi &&
              existingCached.candles.length > json.candles.length
                ? mergeCandleTail(existingCached.candles, json.candles)
                : json.candles;
            CANDLE_CACHE.set(key, {
              candles: finalCandles,
              isLiveApi: true,
              isHistoricalBridge: json.isHistoricalBridge,
              fetchedAt: Date.now(),
            });
            return {
              candles: finalCandles,
              isLiveApi: true,
              isHistoricalBridge: json.isHistoricalBridge,
            };
          }
        }
      } catch {
        // Retry once after brief pause
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }

  const binanceInt = BINANCE_INTERVAL[timeframe];
  if (meta.binanceSymbol && binanceInt) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const binanceLimit = Math.max(30, Math.min(1000, limit));
      const url = `https://data-api.binance.vision/api/v3/klines?symbol=${meta.binanceSymbol}&interval=${binanceInt}&limit=${binanceLimit}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (res.ok) {
        const raw = (await res.json()) as unknown[][];
        if (Array.isArray(raw) && raw.length > 20) {
          const candles: Candle[] = raw.map((row) => ({
            time: Math.floor(Number(row[0]) / 1000),
            open: Number(row[1]),
            high: Number(row[2]),
            low: Number(row[3]),
            close: Number(row[4]),
            volume: Number(row[5]),
          }));
          CANDLE_CACHE.set(key, {
            candles,
            isLiveApi: true,
            fetchedAt: Date.now(),
          });
          return { candles, isLiveApi: true };
        }
      }
    } catch {
      // Fall back gracefully
    }
  }

  const existing = CANDLE_CACHE.get(key);
  if (existing && existing.candles.length > 0) {
    return { candles: existing.candles, isLiveApi: existing.isLiveApi };
  }

  if (meta.liveSource === 'xauusd_oanda' || meta.liveSource === 'usoil_direct' || meta.binanceSymbol) {
    return { candles: [], isLiveApi: false };
  }

  const generated = generateDeterministicCandles(meta, timeframe, limit);
  CANDLE_CACHE.set(key, {
    candles: generated,
    isLiveApi: false,
    fetchedAt: Date.now(),
  });
  return { candles: generated, isLiveApi: false };
}

export function buildInitialQuotes(): Record<string, TickerQuote> {
  const quotes: Record<string, TickerQuote> = {};
  for (const meta of SYMBOLS_CATALOG) {
    const sample = generateDeterministicCandles(meta, '1H', 36);
    const latest = sample[sample.length - 1];
    const open24 = sample[Math.max(0, sample.length - 25)].open;
    const high24h = Math.max(...sample.slice(-24).map((c) => c.high));
    const low24h = Math.min(...sample.slice(-24).map((c) => c.low));
    const volume24h = sample.slice(-24).reduce((acc, c) => acc + c.volume, 0);
    const change = latest.close - open24;
    const changePercent = (change / open24) * 100;

    quotes[meta.symbol] = {
      symbol: meta.symbol,
      price: latest.close,
      prevClose: open24,
      change,
      changePercent,
      high24h,
      low24h,
      volume24h,
      sparkline: sample.slice(-20).map((c) => c.close),
      isLiveApi: false,
    };
  }
  return quotes;
}

export interface LiveXauQuoteResponse {
  price: number;
  bid: number;
  ask: number;
  open: number;
  prevClose?: number;
  high24h: number;
  low24h: number;
  change: number;
  changePercent: number;
  source: string;
}

export async function fetchLiveXauQuoteClient(): Promise<LiveXauQuoteResponse | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2800);
    const res = await fetch('/api/market/xauusd/quote', { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as LiveXauQuoteResponse;
    if (!data || !Number.isFinite(data.price)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchLiveOilQuoteClient(): Promise<LiveXauQuoteResponse | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2800);
    const res = await fetch('/api/market/usoil/quote', { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as LiveXauQuoteResponse;
    if (!data || !Number.isFinite(data.price)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function refreshLiveCryptoQuotes(
  current: Record<string, TickerQuote>
): Promise<Record<string, TickerQuote>> {
  const next = { ...current };

  const cryptoSymbols = Array.from(
    new Set(
      SYMBOLS_CATALOG.filter((s) => s.binanceSymbol).map((s) => s.binanceSymbol as string)
    )
  );

  const [binanceRes, xauRes, oilRes] = await Promise.allSettled([
    cryptoSymbols.length > 0
      ? (async () => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 3000);
          const query = encodeURIComponent(JSON.stringify(cryptoSymbols));
          const res = await fetch(
            `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${query}`,
            { signal: controller.signal }
          );
          clearTimeout(timeout);
          if (!res.ok) return null;
          return (await res.json()) as Array<{
            symbol: string;
            lastPrice: string;
            prevClosePrice: string;
            priceChange: string;
            priceChangePercent: string;
            highPrice: string;
            lowPrice: string;
            quoteVolume: string;
          }>;
        })()
      : Promise.resolve(null),
    SYMBOLS_CATALOG.some((s) => s.liveSource === 'xauusd_oanda')
      ? fetchLiveXauQuoteClient()
      : Promise.resolve(null),
    SYMBOLS_CATALOG.some((s) => s.liveSource === 'usoil_direct')
      ? fetchLiveOilQuoteClient()
      : Promise.resolve(null),
  ]);

  if (binanceRes.status === 'fulfilled' && Array.isArray(binanceRes.value)) {
    for (const item of binanceRes.value) {
      const price = Number(item.lastPrice);
      if (!Number.isFinite(price)) continue;
      const targets = SYMBOLS_CATALOG.filter((s) => s.binanceSymbol === item.symbol);
      for (const target of targets) {
        const existing = next[target.symbol];
        if (!existing) continue;
        next[target.symbol] = {
          ...existing,
          price,
          prevClose: Number(item.prevClosePrice) || existing.prevClose,
          change: Number(item.priceChange) || 0,
          changePercent: Number(item.priceChangePercent) || 0,
          high24h: Number(item.highPrice) || existing.high24h,
          low24h: Number(item.lowPrice) || existing.low24h,
          volume24h: Number(item.quoteVolume) || existing.volume24h,
          sparkline: [...existing.sparkline.slice(1), price],
          isLiveApi: true,
        };
      }
    }
  }

  if (xauRes.status === 'fulfilled' && xauRes.value) {
    const xau = xauRes.value;
    const xauTargets = SYMBOLS_CATALOG.filter((s) => s.liveSource === 'xauusd_oanda');
    for (const target of xauTargets) {
      const existing = next[target.symbol];
      if (!existing) continue;
      next[target.symbol] = {
        ...existing,
        price: xau.price,
        bid: xau.bid,
        ask: xau.ask,
        prevClose: xau.prevClose || xau.open || existing.prevClose,
        change: xau.change,
        changePercent: xau.changePercent,
        high24h: xau.high24h || existing.high24h,
        low24h: xau.low24h || existing.low24h,
        sparkline: [...existing.sparkline.slice(1), xau.price],
        isLiveApi: true,
      };
    }
  }

  if (oilRes.status === 'fulfilled' && oilRes.value) {
    const oil = oilRes.value;
    const oilTargets = SYMBOLS_CATALOG.filter((s) => s.liveSource === 'usoil_direct');
    for (const target of oilTargets) {
      const existing = next[target.symbol];
      if (!existing) continue;
      next[target.symbol] = {
        ...existing,
        price: oil.price,
        bid: oil.bid,
        ask: oil.ask,
        prevClose: oil.prevClose || oil.open || existing.prevClose,
        change: oil.change,
        changePercent: oil.changePercent,
        high24h: oil.high24h || existing.high24h,
        low24h: oil.low24h || existing.low24h,
        sparkline: [...existing.sparkline.slice(1), oil.price],
        isLiveApi: true,
      };
    }
  }

  return next;
}

export async function fetchOrderBook(
  meta: SymbolMeta,
  midPrice: number,
  levels = 12
): Promise<import('../types/market').OrderBookSnapshot> {
  if (meta.binanceSymbol) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(
        `https://data-api.binance.vision/api/v3/depth?symbol=${meta.binanceSymbol}&limit=${levels}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const raw = (await res.json()) as {
          bids: [string, string][];
          asks: [string, string][];
        };
        if (Array.isArray(raw.bids) && Array.isArray(raw.asks) && raw.bids.length > 0 && raw.asks.length > 0) {
          let bidTotal = 0;
          const bids = raw.bids.slice(0, levels).map(([p, q]) => {
            const size = Number(q);
            bidTotal += size;
            return { price: Number(p), size, total: bidTotal };
          });
          let askTotal = 0;
          const asks = raw.asks.slice(0, levels).map(([p, q]) => {
            const size = Number(q);
            askTotal += size;
            return { price: Number(p), size, total: askTotal };
          });
          const bestBid = bids[0].price;
          const bestAsk = asks[0].price;
          const spread = Math.max(0, bestAsk - bestBid);
          const spreadPct = bestBid > 0 ? (spread / bestBid) * 100 : 0;
          return { bids, asks, spread, spreadPct };
        }
      }
    } catch {
      // Fallback gracefully
    }
  }

  const tick = Math.max(midPrice * (meta.category === 'forex' ? 0.00012 : 0.00025), Math.pow(10, -meta.precision));
  const bids: import('../types/market').OrderBookLevel[] = [];
  const asks: import('../types/market').OrderBookLevel[] = [];
  let bidSum = 0;
  let askSum = 0;
  for (let i = 0; i < levels; i++) {
    const bPrice = Number((midPrice - tick * (i + 0.5)).toFixed(meta.precision));
    const aPrice = Number((midPrice + tick * (i + 0.5)).toFixed(meta.precision));
    const bSize = Number((1.2 + Math.abs(Math.sin(bPrice * 13.7 + i)) * 8.5).toFixed(3));
    const aSize = Number((1.2 + Math.abs(Math.cos(aPrice * 11.3 + i)) * 8.5).toFixed(3));
    bidSum += bSize;
    askSum += aSize;
    bids.push({ price: bPrice, size: bSize, total: Number(bidSum.toFixed(3)) });
    asks.push({ price: aPrice, size: aSize, total: Number(askSum.toFixed(3)) });
  }
  const spread = asks[0].price - bids[0].price;
  return {
    bids,
    asks,
    spread,
    spreadPct: midPrice > 0 ? (spread / midPrice) * 100 : 0,
  };
}

export function subscribeLiveCryptoWebSocket(
  onTick: (symbol: string, price: number, changePercent: number, high: number, low: number) => void
): () => void {
  const uniqueStreams = Array.from(
    new Set(
      SYMBOLS_CATALOG.filter((s) => s.binanceSymbol).map(
        (s) => `${s.binanceSymbol!.toLowerCase()}@ticker`
      )
    )
  ).join('/');
  if (!uniqueStreams || typeof WebSocket === 'undefined') return () => {};

  let ws: WebSocket | null = null;
  let closed = false;
  try {
    ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${uniqueStreams}`);
    ws.onmessage = (evt) => {
      if (closed) return;
      try {
        const parsed = JSON.parse(evt.data as string) as {
          data?: { s?: string; c?: string; P?: string; h?: string; l?: string };
        };
        const d = parsed.data;
        if (!d?.s || !d.c) return;
        const price = Number(d.c);
        const pct = Number(d.P ?? 0);
        const h = Number(d.h ?? price);
        const l = Number(d.l ?? price);
        if (Number.isFinite(price)) {
          const targets = SYMBOLS_CATALOG.filter((s) => s.binanceSymbol === d.s);
          for (const target of targets) {
            onTick(target.symbol, price, pct, h, l);
          }
        }
      } catch {
        // ignore malformed packets
      }
    };
    ws.onerror = () => {
      ws?.close();
    };
  } catch {
    // ignore WS block
  }

  return () => {
    closed = true;
    try {
      ws?.close();
    } catch {
      // ignore
    }
  };
}

export const ECONOMIC_EVENTS: EconomicEvent[] = [
  {
    id: 'ev-1',
    time: '16:30',
    currency: 'USD',
    titleAr: 'مؤشر أسعار المستهلكين الأساسي (شهرياً)',
    titleEn: 'Core CPI m/m',
    impact: 'high',
    actual: '0.3%',
    forecast: '0.3%',
    previous: '0.2%',
  },
  {
    id: 'ev-2',
    time: '16:30',
    currency: 'USD',
    titleAr: 'طلبات إعانة البطالة الأولية',
    titleEn: 'Initial Jobless Claims',
    impact: 'medium',
    actual: '218K',
    forecast: '222K',
    previous: '215K',
  },
  {
    id: 'ev-3',
    time: '18:00',
    currency: 'USD',
    titleAr: 'مخزونات النفط الخام الأمريكية',
    titleEn: 'Crude Oil Inventories',
    impact: 'medium',
    actual: '-1.8M',
    forecast: '-0.9M',
    previous: '0.5M',
  },
  {
    id: 'ev-4',
    time: '22:00',
    currency: 'USD',
    titleAr: 'قرار الفائدة الفيدرالية الأمريكية',
    titleEn: 'FOMC Federal Funds Rate',
    impact: 'high',
    actual: '—',
    forecast: '4.25%',
    previous: '4.50%',
  },
  {
    id: 'ev-5',
    time: '10:00',
    currency: 'EUR',
    titleAr: 'مؤشر مديري المشتريات الصناعي الألماني',
    titleEn: 'German Manufacturing PMI',
    impact: 'high',
    actual: '46.2',
    forecast: '45.8',
    previous: '45.1',
  },
  {
    id: 'ev-6',
    time: '11:30',
    currency: 'SAR',
    titleAr: 'الناتج المحلي الإجمالي للمملكة (سنوياً)',
    titleEn: 'Saudi Arabia GDP y/y',
    impact: 'medium',
    actual: '2.8%',
    forecast: '2.6%',
    previous: '2.3%',
  },
];

export const MARKET_INSIGHTS: MarketInsight[] = [];
