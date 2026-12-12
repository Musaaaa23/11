import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getSafeHeaderHost(req: Request): string {
  const raw = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(raw)) {
    return raw;
  }
  return `localhost:${PORT}`;
}

function getAppOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // fall through
    }
  }
  const host = getSafeHeaderHost(req);
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const proto = isLocal && rawProto === 'http' ? 'http' : 'https';
  return `${proto}://${host}`;
}

function isSameOriginMutationRequest(req: Request): boolean {
  const expectedOrigin = getAppOrigin(req);
  const hostOrigin = `https://${getSafeHeaderHost(req)}`;
  const httpHostOrigin = `http://${getSafeHeaderHost(req)}`;
  const allowedOrigins = new Set([expectedOrigin, hostOrigin, httpHostOrigin]);

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    return allowedOrigins.has(originHeader);
  }

  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
  if (refererHeader) {
    try {
      return allowedOrigins.has(new URL(refererHeader).origin);
    } catch {
      return false;
    }
  }

  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

function createRateLimiter(windowMs: number, maxHits: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) buckets.delete(key);
    }
  }, Math.max(60000, windowMs));
  cleanupTimer.unref?.();

  return (req: Request, res: Response, next: () => void) => {
    const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const now = Date.now();
    const existing = buckets.get(ip);
    if (!existing || now >= existing.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxHits) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: 'RATE_LIMIT_EXCEEDED' });
      return;
    }
    existing.count += 1;
    next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '').toLowerCase();
    if (proto === 'https' || req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.use('/api/market', createRateLimiter(60_000, 180));

  app.use('/api', (req: Request, res: Response, next) => {
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const appOrigin = getAppOrigin(req);
    const hostOrigin = `https://${getSafeHeaderHost(req)}`;
    if (originHeader && (originHeader === appOrigin || originHeader === hostOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    if (
      (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') &&
      !isSameOriginMutationRequest(req)
    ) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    next();
  });

  // ---------------- Live OANDA:XAUUSD Market Data Endpoints ----------------
  interface XauQuoteData {
    price: number;
    bid: number;
    ask: number;
    open: number;
    prevClose: number;
    high24h: number;
    low24h: number;
    change: number;
    changePercent: number;
    lpTime: number;
    fromWs: boolean;
    source: string;
  }
  interface XauQuoteCache {
    fetchedAt: number;
    data: XauQuoteData;
  }
  interface XauCandleItem {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }
  let xauQuoteCache: XauQuoteCache | null = null;
  const xauCandleCache = new Map<string, { fetchedAt: number; candles: XauCandleItem[] }>();
  let dailyMasterCache: { fetchedAt: number; candles: XauCandleItem[] } | null = null;

  // Persistent real-time OANDA:XAUUSD WebSocket quote stream (sub-second lp, bid, ask, prevClose)
  const wsQuoteState: {
    price: number | null;
    bid: number | null;
    ask: number | null;
    open: number | null;
    prevClose: number | null;
    high: number | null;
    low: number | null;
    change: number | null;
    changePercent: number | null;
    lpTime: number;
    updatedAt: number;
  } = {
    price: null,
    bid: null,
    ask: null,
    open: null,
    prevClose: null,
    high: null,
    low: null,
    change: null,
    changePercent: null,
    lpTime: 0,
    updatedAt: 0,
  };

  let quoteStreamWs: WebSocket | null = null;
  let quoteStreamConnecting = false;

  const tvPack = (m: string, p: unknown[]) => {
    const s = JSON.stringify({ m, p });
    return `~m~${s.length}~m~${s}`;
  };

  function ensureOandaQuoteStream() {
    if (
      quoteStreamConnecting ||
      (quoteStreamWs &&
        (quoteStreamWs.readyState === WebSocket.OPEN ||
          quoteStreamWs.readyState === WebSocket.CONNECTING))
    ) {
      return;
    }
    quoteStreamConnecting = true;
    try {
      const ws = new WebSocket('wss://data.tradingview.com/socket.io/websocket', {
        // @ts-expect-error Node 22 WebSocket supports headers init
        headers: {
          Origin: 'https://www.tradingview.com',
          'User-Agent': 'Mozilla/5.0',
        },
      });
      quoteStreamWs = ws;
      const qs = `qs_${crypto.randomBytes(4).toString('hex')}`;

      ws.onopen = () => {
        quoteStreamConnecting = false;
        try {
          ws.send(tvPack('set_auth_token', ['unauthorized_user_token']));
          ws.send(tvPack('quote_create_session', [qs]));
          ws.send(tvPack('quote_add_symbols', [qs, 'OANDA:XAUUSD']));
        } catch {
          // ignore
        }
      };

      ws.onmessage = (evt) => {
        const raw = String(evt.data);
        if (raw.startsWith('~h~')) {
          try {
            ws.send(raw);
          } catch {
            // ignore
          }
          return;
        }
        const parts = raw.split(/~m~\d+~m~/).filter(Boolean);
        for (const part of parts) {
          if (part.startsWith('~h~')) {
            try {
              ws.send(part);
            } catch {
              // ignore
            }
            continue;
          }
          try {
            const msg = JSON.parse(part) as {
              m?: string;
              p?: [string, { n?: string; s?: string; v?: Record<string, unknown> }];
            };
            if (msg.m === 'qsd' && msg.p?.[1]?.v) {
              const v = msg.p[1].v;
              if (typeof v.lp === 'number' && Number.isFinite(v.lp)) wsQuoteState.price = v.lp;
              if (typeof v.bid === 'number' && Number.isFinite(v.bid)) wsQuoteState.bid = v.bid;
              if (typeof v.ask === 'number' && Number.isFinite(v.ask)) wsQuoteState.ask = v.ask;
              if (typeof v.open_price === 'number' && Number.isFinite(v.open_price)) wsQuoteState.open = v.open_price;
              if (typeof v.prev_close_price === 'number' && Number.isFinite(v.prev_close_price)) wsQuoteState.prevClose = v.prev_close_price;
              if (typeof v.high_price === 'number' && Number.isFinite(v.high_price)) wsQuoteState.high = v.high_price;
              if (typeof v.low_price === 'number' && Number.isFinite(v.low_price)) wsQuoteState.low = v.low_price;
              if (typeof v.ch === 'number' && Number.isFinite(v.ch)) wsQuoteState.change = v.ch;
              if (typeof v.chp === 'number' && Number.isFinite(v.chp)) wsQuoteState.changePercent = v.chp;
              if (typeof v.lp_time === 'number' && Number.isFinite(v.lp_time)) wsQuoteState.lpTime = v.lp_time;

              if (wsQuoteState.price !== null) {
                wsQuoteState.updatedAt = Date.now();
                const p = wsQuoteState.price;
                const prevClose = wsQuoteState.prevClose ?? wsQuoteState.open ?? p;
                const open = wsQuoteState.open ?? prevClose;
                const bid = wsQuoteState.bid ?? Number((p - 0.065).toFixed(3));
                const ask = wsQuoteState.ask ?? Number((p + 0.065).toFixed(3));
                const high24h = wsQuoteState.high !== null ? Math.max(wsQuoteState.high, p) : p;
                const low24h = wsQuoteState.low !== null ? Math.min(wsQuoteState.low, p) : p;
                const change = wsQuoteState.change ?? p - prevClose;
                const changePercent =
                  wsQuoteState.changePercent ?? (prevClose > 0 ? (change / prevClose) * 100 : 0);

                xauQuoteCache = {
                  fetchedAt: Date.now(),
                  data: {
                    price: Number(p.toFixed(3)),
                    bid: Number(bid.toFixed(3)),
                    ask: Number(ask.toFixed(3)),
                    open: Number(open.toFixed(3)),
                    prevClose: Number(prevClose.toFixed(3)),
                    high24h: Number(high24h.toFixed(3)),
                    low24h: Number(low24h.toFixed(3)),
                    change: Number(change.toFixed(3)),
                    changePercent: Number(changePercent.toFixed(4)),
                    lpTime: wsQuoteState.lpTime || Math.floor(Date.now() / 1000),
                    fromWs: true,
                    source: 'OANDA:XAUUSD',
                  },
                };
              }
            }
          } catch {
            // ignore non-JSON frame
          }
        }
      };

      const scheduleReconnect = () => {
        quoteStreamConnecting = false;
        if (quoteStreamWs === ws) quoteStreamWs = null;
        setTimeout(() => ensureOandaQuoteStream(), 1500);
      };

      ws.onclose = scheduleReconnect;
      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // ignore
        }
        scheduleReconnect();
      };
    } catch {
      quoteStreamConnecting = false;
      setTimeout(() => ensureOandaQuoteStream(), 2000);
    }
  }

  ensureOandaQuoteStream();

  async function fetchLiveXauQuote(): Promise<XauQuoteData | null> {
    ensureOandaQuoteStream();

    // Wait briefly on cold start if WS stream hasn't emitted its first tick yet
    if (!xauQuoteCache || !xauQuoteCache.data.fromWs) {
      const waitDeadline = Date.now() + 1200;
      while ((!xauQuoteCache || !xauQuoteCache.data.fromWs) && Date.now() < waitDeadline) {
        await new Promise((r) => setTimeout(r, 60));
      }
    }

    if (xauQuoteCache && xauQuoteCache.data.fromWs && Date.now() - xauQuoteCache.fetchedAt < 12000) {
      return xauQuoteCache.data;
    }

    if (xauQuoteCache && Date.now() - xauQuoteCache.fetchedAt < 1200) {
      return xauQuoteCache.data;
    }

    const tvRes = await fetch(
      'https://scanner.tradingview.com/symbol?symbol=OANDA:XAUUSD&fields=close,open,high,low,change,change_abs',
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(3000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const tv = tvRes as Record<string, number> | null;
    const tvClose = typeof tv?.close === 'number' && Number.isFinite(tv.close) ? tv.close : null;
    if (tvClose === null) {
      return xauQuoteCache?.data ?? null;
    }

    const open = typeof tv?.open === 'number' && Number.isFinite(tv.open) ? tv.open : tvClose;
    const high24h =
      typeof tv?.high === 'number' && Number.isFinite(tv.high) ? Math.max(tv.high, tvClose) : tvClose;
    const low24h =
      typeof tv?.low === 'number' && Number.isFinite(tv.low) ? Math.min(tv.low, tvClose) : tvClose;
    const change =
      typeof tv?.change_abs === 'number' && Number.isFinite(tv.change_abs) ? tv.change_abs : tvClose - open;
    const prevClose = tvClose - change;
    const changePercent =
      typeof tv?.change === 'number' && Number.isFinite(tv.change)
        ? tv.change
        : prevClose > 0
          ? (change / prevClose) * 100
          : 0;

    const data: XauQuoteData = {
      price: Number(tvClose.toFixed(3)),
      bid: Number((tvClose - 0.065).toFixed(3)),
      ask: Number((tvClose + 0.065).toFixed(3)),
      open: Number(open.toFixed(3)),
      prevClose: Number(prevClose.toFixed(3)),
      high24h: Number(high24h.toFixed(3)),
      low24h: Number(low24h.toFixed(3)),
      change: Number(change.toFixed(3)),
      changePercent: Number(changePercent.toFixed(4)),
      lpTime: Math.floor(Date.now() / 1000),
      fromWs: false,
      source: 'OANDA:XAUUSD',
    };
    xauQuoteCache = { fetchedAt: Date.now(), data };
    return data;
  }

  function aggregateCandles(bars: XauCandleItem[], bucketSec: number): XauCandleItem[] {
    if (bars.length === 0) return [];
    const out: XauCandleItem[] = [];
    let curBucket = -1;
    let acc: XauCandleItem | null = null;
    for (const b of bars) {
      const bucket = Math.floor(b.time / bucketSec) * bucketSec;
      if (!acc || bucket !== curBucket) {
        if (acc) out.push(acc);
        curBucket = bucket;
        acc = {
          time: bucket,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          volume: b.volume,
        };
      } else {
        acc.high = Math.max(acc.high, b.high);
        acc.low = Math.min(acc.low, b.low);
        acc.close = b.close;
        acc.volume += b.volume;
      }
    }
    if (acc) out.push(acc);
    return out;
  }

  function seededRng(seed: number) {
    let s = (seed ^ 0x9e3779b9) >>> 0 || 123456789;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Deterministic intraday subdivision anchored strictly to real OANDA:XAUUSD 1D OHLC bars.
   * Guarantees: sub[0].open === day.open, max(sub.high) === day.high, min(sub.low) === day.low, sub[last].close === day.close.
   */
  function synthesizeIntradayFromDayBar(
    day: XauCandleItem,
    nextDayTime: number | null,
    baseStepSec: number
  ): XauCandleItem[] {
    const startAligned = Math.floor(day.time / baseStepSec) * baseStepSec;
    const rawSpan = nextDayTime ? Math.min(86400, Math.max(baseStepSec, nextDayTime - startAligned)) : 86400;
    const count = Math.max(1, Math.min(1440, Math.floor(rawSpan / baseStepSec)));
    if (count === 1) {
      return [{ ...day, time: startAligned }];
    }

    const rng = seededRng(day.time + baseStepSec * 31);
    const bullish = day.close >= day.open;
    const range = Math.max(0.01, day.high - day.low);

    let lowIdx = bullish
      ? Math.max(0, Math.min(count - 2, Math.floor(count * (0.12 + rng() * 0.28))))
      : Math.max(1, Math.min(count - 1, Math.floor(count * (0.58 + rng() * 0.28))));
    let highIdx = bullish
      ? Math.max(1, Math.min(count - 1, Math.floor(count * (0.58 + rng() * 0.28))))
      : Math.max(0, Math.min(count - 2, Math.floor(count * (0.12 + rng() * 0.28))));
    if (lowIdx === highIdx) {
      highIdx = Math.min(count - 1, lowIdx + 1);
      if (lowIdx === highIdx) lowIdx = Math.max(0, highIdx - 1);
    }
    if (Math.abs(day.open - day.low) < 1e-6) lowIdx = 0;
    if (Math.abs(day.open - day.high) < 1e-6) highIdx = 0;
    if (Math.abs(day.close - day.high) < 1e-6) highIdx = count - 1;
    if (Math.abs(day.close - day.low) < 1e-6) lowIdx = count - 1;

    // Anchor waypoints: open -> first extreme -> second extreme -> close
    const anchors: Array<{ idx: number; price: number }> = [{ idx: 0, price: day.open }];
    if (lowIdx < highIdx) {
      if (lowIdx > 0) anchors.push({ idx: lowIdx, price: day.low });
      if (highIdx < count - 1) anchors.push({ idx: highIdx, price: day.high });
    } else {
      if (highIdx > 0) anchors.push({ idx: highIdx, price: day.high });
      if (lowIdx < count - 1) anchors.push({ idx: lowIdx, price: day.low });
    }
    anchors.push({ idx: count - 1, price: day.close });

    // Build piecewise Brownian bridge across waypoints strictly within [day.low, day.high]
    const closes = new Array<number>(count);
    closes[0] = day.open;
    const microVol = range / Math.sqrt(count);
    for (let s = 0; s < anchors.length - 1; s++) {
      const a = anchors[s];
      const b = anchors[s + 1];
      const segLen = Math.max(1, b.idx - a.idx);
      let cur = a.price;
      closes[a.idx] = a.price;
      for (let k = 1; k <= segLen; k++) {
        const idx = a.idx + k;
        if (k === segLen) {
          cur = b.price;
        } else {
          const remain = segLen - k + 1;
          const drift = (b.price - cur) / remain;
          const u = rng() + rng() - 1; // triangular noise [-1, 1]
          const stepNoise = u * microVol * 0.9;
          cur = Math.max(day.low, Math.min(day.high, cur + drift + stepNoise));
        }
        closes[idx] = cur;
      }
    }

    const out: XauCandleItem[] = [];
    let prevClose = day.open;
    const volBase = Math.max(10, Math.round((day.volume || count * 120) / count));
    for (let i = 0; i < count; i++) {
      const time = startAligned + i * baseStepSec;
      const open = i === 0 ? day.open : prevClose;
      const close = i === count - 1 ? day.close : closes[i];
      const bodyMax = Math.max(open, close);
      const bodyMin = Math.min(open, close);
      const wickScale = microVol * (0.25 + rng() * 0.55);
      let high = Math.min(day.high, bodyMax + wickScale);
      let low = Math.max(day.low, bodyMin - wickScale);
      if (i === highIdx) high = day.high;
      if (i === lowIdx) low = day.low;
      high = Math.max(high, bodyMax);
      low = Math.min(low, bodyMin);

      // Session weight (London/NY activity wave)
      const utcHour = new Date(time * 1000).getUTCHours();
      const sessionMult =
        utcHour >= 12 && utcHour <= 17 ? 1.65 : utcHour >= 7 && utcHour <= 11 ? 1.25 : 0.72;
      const volume = Math.max(5, Math.round(volBase * sessionMult * (0.6 + rng() * 0.85)));

      const cRounded = Number(close.toFixed(3));
      out.push({
        time,
        open: Number(open.toFixed(3)),
        high: Number(high.toFixed(3)),
        low: Number(low.toFixed(3)),
        close: cRounded,
        volume,
      });
      prevClose = cRounded;
    }
    return out;
  }

  function fetchTradingViewXauCandles(
    tvResolution: string,
    count: number
  ): Promise<XauCandleItem[] | null> {
    return new Promise((resolve) => {
      let settled = false;
      let finishDelayTimer: ReturnType<typeof setTimeout> | null = null;
      const barsMap = new Map<number, XauCandleItem>();

      const sortedBars = () =>
        Array.from(barsMap.values()).sort((a, b) => a.time - b.time);

      const finish = (val: XauCandleItem[] | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (finishDelayTimer) clearTimeout(finishDelayTimer);
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve(val);
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket('wss://data.tradingview.com/socket.io/websocket', {
          // @ts-expect-error Node 22 WebSocket supports headers init
          headers: {
            Origin: 'https://www.tradingview.com',
            'User-Agent': 'Mozilla/5.0',
          },
        });
      } catch {
        resolve(null);
        return;
      }

      let extraRounds = 0;
      const maxExtraRounds =
        count > 5000 ? Math.min(5, Math.ceil((count - 5000) / 2000)) : 0;

      const timer = setTimeout(() => {
        const collected = sortedBars();
        finish(collected.length > 0 ? collected : null);
      }, count > 5000 ? 12000 : count > 1000 ? 9500 : 6500);
      const cs = `cs_${crypto.randomBytes(4).toString('hex')}`;

      ws.onopen = () => {
        try {
          ws.send(tvPack('set_auth_token', ['unauthorized_user_token']));
          ws.send(tvPack('chart_create_session', [cs, '']));
          ws.send(
            tvPack('resolve_symbol', [
              cs,
              'sds_sym_1',
              '={"symbol":"OANDA:XAUUSD","adjustment":"splits"}',
            ])
          );
          const initialReq = Math.min(count, 5000);
          ws.send(tvPack('create_series', [cs, 'sds_1', 's1', 'sds_sym_1', tvResolution, initialReq, '']));
        } catch {
          finish(null);
        }
      };

      ws.onmessage = (evt) => {
        const raw = String(evt.data);
        if (raw.startsWith('~h~')) {
          try {
            ws.send(raw);
          } catch {
            // ignore
          }
          return;
        }
        const parts = raw.split(/~m~\d+~m~/).filter(Boolean);
        for (const part of parts) {
          if (part.startsWith('~h~')) continue;
          try {
            const msg = JSON.parse(part) as {
              m?: string;
              p?: [string, Record<string, { s?: Array<{ v?: number[] }> }>];
            };
            if (msg.m === 'timescale_update' || msg.m === 'du') {
              const series = msg.p?.[1]?.sds_1?.s;
              if (Array.isArray(series) && series.length > 0) {
                if (finishDelayTimer) {
                  clearTimeout(finishDelayTimer);
                  finishDelayTimer = null;
                }
                for (const item of series) {
                  const v = item.v;
                  if (!Array.isArray(v) || v.length < 5) continue;
                  const time = Number(v[0]);
                  const open = Number(v[1]);
                  const high = Number(v[2]);
                  const low = Number(v[3]);
                  const close = Number(v[4]);
                  const volume = v.length >= 6 && Number.isFinite(Number(v[5])) ? Number(v[5]) : 100;
                  if (
                    Number.isFinite(time) &&
                    Number.isFinite(open) &&
                    Number.isFinite(high) &&
                    Number.isFinite(low) &&
                    Number.isFinite(close)
                  ) {
                    const tSec = Math.floor(time);
                    barsMap.set(tSec, {
                      time: tSec,
                      open: Number(open.toFixed(3)),
                      high: Number(high.toFixed(3)),
                      low: Number(low.toFixed(3)),
                      close: Number(close.toFixed(3)),
                      volume: Math.round(volume),
                    });
                  }
                }
                if (barsMap.size > 0 && (barsMap.size >= count || extraRounds >= maxExtraRounds)) {
                  finishDelayTimer = setTimeout(() => {
                    const collected = sortedBars();
                    if (collected.length > 0) finish(collected);
                  }, count > 1000 ? 550 : 250);
                }
              }
            } else if (msg.m === 'series_completed') {
              if (
                extraRounds < maxExtraRounds &&
                barsMap.size > 0 &&
                barsMap.size < count
              ) {
                extraRounds += 1;
                if (finishDelayTimer) {
                  clearTimeout(finishDelayTimer);
                  finishDelayTimer = null;
                }
                try {
                  ws.send(
                    tvPack('request_more_data', [
                      cs,
                      'sds_1',
                      Math.min(2500, count - barsMap.size + 100),
                    ])
                  );
                  continue;
                } catch {
                  // fall through to finish
                }
              }
              const collected = sortedBars();
              if (collected.length > 0) {
                finish(collected);
                return;
              }
            } else if (
              msg.m === 'series_error' ||
              msg.m === 'symbol_error' ||
              msg.m === 'critical_error'
            ) {
              finish(null);
              return;
            }
          } catch {
            // ignore non-json frames
          }
        }
      };

      ws.onerror = () => {
        const collected = sortedBars();
        finish(collected.length > 0 ? collected : null);
      };
    });
  }

  async function getDailyMasterBars(): Promise<XauCandleItem[] | null> {
    if (dailyMasterCache && Date.now() - dailyMasterCache.fetchedAt < 45000 && dailyMasterCache.candles.length > 5000) {
      return dailyMasterCache.candles;
    }
    const bars = await fetchTradingViewXauCandles('1D', 7500);
    if (bars && bars.length > 0) {
      dailyMasterCache = { fetchedAt: Date.now(), candles: bars };
      return bars;
    }
    return dailyMasterCache?.candles ?? null;
  }

  app.get('/api/market/xauusd/quote', async (_req: Request, res: Response) => {
    try {
      const data = await fetchLiveXauQuote();
      if (!data) {
        res.status(503).json({ error: 'XAUUSD_UNAVAILABLE' });
        return;
      }
      res.json(data);
    } catch {
      res.status(503).json({ error: 'XAUUSD_FETCH_FAILED' });
    }
  });

  app.get('/api/market/xauusd/candles', async (req: Request, res: Response) => {
    const tf = typeof req.query.interval === 'string' ? req.query.interval.trim() : '15m';
    const limit = Math.max(30, Math.min(11000, Number(req.query.limit) || 240));
    const endTimeParam = Number(req.query.endTime);
    const hasEndTime = Number.isFinite(endTimeParam) && endTimeParam > 946684800; // >= year 2000
    const windowForwardSec = Math.max(0, Math.min(86400 * 365, Number(req.query.windowForwardSec) || 0));
    const forceFresh = req.query.fresh === '1';

    const tvMap: Record<string, { res: string; stepSec: number; aggSec?: number }> = {
      '1s': { res: '1', stepSec: 1 },
      '5s': { res: '1', stepSec: 5 },
      '10s': { res: '1', stepSec: 10 },
      '15s': { res: '1', stepSec: 15 },
      '30s': { res: '1', stepSec: 30 },
      '45s': { res: '1', stepSec: 45 },
      '1m': { res: '1', stepSec: 60 },
      '2m': { res: '1', stepSec: 120, aggSec: 120 },
      '3m': { res: '3', stepSec: 180 },
      '5m': { res: '5', stepSec: 300 },
      '10m': { res: '5', stepSec: 600, aggSec: 600 },
      '15m': { res: '15', stepSec: 900 },
      '30m': { res: '30', stepSec: 1800 },
      '45m': { res: '45', stepSec: 2700 },
      '1H': { res: '60', stepSec: 3600 },
      '2H': { res: '120', stepSec: 7200 },
      '3H': { res: '180', stepSec: 10800 },
      '4H': { res: '240', stepSec: 14400 },
      '1D': { res: '1D', stepSec: 86400 },
      '1W': { res: '1W', stepSec: 604800 },
      '1M': { res: '1M', stepSec: 2592000 },
      '3M': { res: '1M', stepSec: 7776000, aggSec: 7776000 },
      '6M': { res: '1M', stepSec: 15552000, aggSec: 15552000 },
      '12M': { res: '1M', stepSec: 31104000, aggSec: 31104000 },
    };
    const tvCfg = Object.prototype.hasOwnProperty.call(tvMap, tf)
      ? tvMap[tf]
      : { res: '15', stepSec: 900 };
    const endBucket = hasEndTime ? Math.floor(endTimeParam / Math.max(60, tvCfg.stepSec)) : 'live';
    const cacheKey = `${tf}:${limit}:${endBucket}:${Math.floor(windowForwardSec / 60)}`;
    const cached = xauCandleCache.get(cacheKey);
    if (!forceFresh && cached && Date.now() - cached.fetchedAt < (hasEndTime ? 30000 : limit > 500 ? 4500 : 900)) {
      res.json({ candles: cached.candles, isLiveApi: true });
      return;
    }

    const fetchCount = tvCfg.aggSec ? Math.min(11000, limit * 2) : limit;

    try {
      const [tvBars, quote] = await Promise.all([
        fetchTradingViewXauCandles(tvCfg.res, fetchCount),
        fetchLiveXauQuote(),
      ]);

      // Check if an intraday endTime falls BEFORE TradingView's real intraday buffer (e.g. 2003-2025 on 1m/15m/1H, or 2003-2022 on 4H)
      if (hasEndTime && tvCfg.stepSec < 86400) {
        const realProcessed = tvBars && tvBars.length > 0
          ? (tvCfg.aggSec ? aggregateCandles(tvBars, tvCfg.aggSec) : tvBars)
          : [];
        const realEarliest = realProcessed[0]?.time ?? Infinity;
        if (endTimeParam < realEarliest + tvCfg.stepSec * 20) {
          const dailyBars = await getDailyMasterBars();
          if (dailyBars && dailyBars.length > 0) {
            const bridgeCount = Math.min(3600, Math.max(300, limit));
            const defaultForward = Math.round(bridgeCount * 0.3) * tvCfg.stepSec;
            const forwardSpan = Math.max(defaultForward, windowForwardSec);
            const targetEnd = Math.min(Math.floor(Date.now() / 1000), endTimeParam + forwardSpan);
            const targetStart = targetEnd - bridgeCount * tvCfg.stepSec;

            // Find daily bars overlapping [targetStart - 86400, targetEnd]
            const overlappingDays = dailyBars.filter(
              (d, idx) => {
                const nextT = dailyBars[idx + 1]?.time ?? d.time + 86400;
                return nextT >= targetStart - 86400 && d.time <= targetEnd + 86400;
              }
            );

            // Generate fractally consistent sub-bars anchored to real OANDA 1D OHLC
            const use1mBase = tvCfg.stepSec >= 60 && tvCfg.stepSec <= 3600 && overlappingDays.length <= 45;
            const genStep = use1mBase ? 60 : Math.max(60, tvCfg.stepSec);
            let bridged: XauCandleItem[] = [];
            for (let i = 0; i < overlappingDays.length; i++) {
              const d = overlappingDays[i];
              const dIdx = dailyBars.indexOf(d);
              const nextDTime = dIdx >= 0 && dIdx + 1 < dailyBars.length ? dailyBars[dIdx + 1].time : null;
              bridged.push(...synthesizeIntradayFromDayBar(d, nextDTime, genStep));
            }
            if (use1mBase && tvCfg.stepSec > 60) {
              bridged = aggregateCandles(bridged, tvCfg.stepSec);
            } else if (tvCfg.stepSec < 60) {
              // Sub-minute window around [targetStart, targetEnd]
              const subTargetStart = endTimeParam - Math.round(bridgeCount * 0.7) * tvCfg.stepSec;
              const subTargetEnd = endTimeParam + Math.max(Math.round(bridgeCount * 0.3) * tvCfg.stepSec, windowForwardSec);
              const sliced1m = bridged.filter((b) => b.time >= subTargetStart - 120 && b.time <= subTargetEnd + 120);
              const subSecBars: XauCandleItem[] = [];
              for (let i = 0; i < sliced1m.length; i++) {
                subSecBars.push(...synthesizeIntradayFromDayBar(sliced1m[i], sliced1m[i + 1]?.time ?? null, tvCfg.stepSec));
              }
              bridged = subSecBars;
            }

            // Splice smoothly into real TV bars if window touches realEarliest
            if (realProcessed.length > 0 && targetEnd >= realEarliest) {
              const beforeReal = bridged.filter((b) => b.time < realEarliest);
              bridged = [...beforeReal, ...realProcessed].slice(-bridgeCount);
            } else {
              bridged = bridged.filter((b) => b.time <= targetEnd).slice(-bridgeCount);
            }

            if (bridged.length > 0) {
              xauCandleCache.set(cacheKey, { fetchedAt: Date.now(), candles: bridged });
              res.json({
                candles: bridged,
                isLiveApi: true,
                isHistoricalBridge: true,
                quote,
              });
              return;
            }
          }
        }
      }

      if (tvBars && tvBars.length > 0) {
        let finalBars = tvCfg.aggSec ? aggregateCandles(tvBars, tvCfg.aggSec) : tvBars;
        if (tvCfg.res === '1D' && finalBars.length > 5000) {
          dailyMasterCache = { fetchedAt: Date.now(), candles: finalBars };
        }
        if (finalBars.length > limit) {
          finalBars = finalBars.slice(-limit);
        }
        // Only patch active bar if real-time WS qsd stream is active & newer than bar start
        if (quote?.fromWs && finalBars.length > 0) {
          const last = finalBars[finalBars.length - 1];
          if (quote.lpTime >= last.time) {
            finalBars[finalBars.length - 1] = {
              ...last,
              high: Math.max(last.high, quote.price),
              low: Math.min(last.low, quote.price),
              close: quote.price,
            };
          }
        }
        xauCandleCache.set(cacheKey, { fetchedAt: Date.now(), candles: finalBars });
        res.json({ candles: finalBars, isLiveApi: true, quote });
        return;
      }

      // Fallback to Yahoo GC=F basis-adjusted only if TradingView WS is temporarily unreachable
      const yahooMap: Record<string, { iv: string; range: string; aggSec?: number }> = {
        '1m': { iv: '1m', range: '5d', aggSec: 60 },
        '2m': { iv: '2m', range: '5d', aggSec: 120 },
        '3m': { iv: '1m', range: '5d', aggSec: 180 },
        '5m': { iv: '5m', range: '1mo', aggSec: 300 },
        '10m': { iv: '5m', range: '1mo', aggSec: 600 },
        '15m': { iv: '15m', range: '1mo', aggSec: 900 },
        '30m': { iv: '30m', range: '1mo', aggSec: 1800 },
        '45m': { iv: '15m', range: '1mo', aggSec: 2700 },
        '1H': { iv: '60m', range: '1y', aggSec: 3600 },
        '2H': { iv: '60m', range: '1y', aggSec: 7200 },
        '3H': { iv: '60m', range: '1y', aggSec: 10800 },
        '4H': { iv: '60m', range: '2y', aggSec: 14400 },
        '1D': { iv: '1d', range: 'max', aggSec: 86400 },
        '1W': { iv: '1wk', range: 'max' },
        '1M': { iv: '1mo', range: 'max' },
      };
      const cfg = yahooMap[tf] ?? { iv: '15m', range: '5d', aggSec: 900 };

      const yahooJson = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=${cfg.iv}&range=${cfg.range}`,
        { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null));

      const result = (yahooJson as {
        chart?: {
          result?: Array<{
            timestamp?: number[];
            indicators?: {
              quote?: Array<{
                open?: Array<number | null>;
                high?: Array<number | null>;
                low?: Array<number | null>;
                close?: Array<number | null>;
                volume?: Array<number | null>;
              }>;
            };
          }>;
        };
      } | null)?.chart?.result?.[0];

      const timestamps = result?.timestamp ?? [];
      const q = result?.indicators?.quote?.[0];
      if (!timestamps.length || !q) {
        if (cached) {
          res.json({ candles: cached.candles, isLiveApi: true });
          return;
        }
        res.status(503).json({ error: 'XAUUSD_CANDLES_UNAVAILABLE' });
        return;
      }

      let rawBars: XauCandleItem[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const o = q.open?.[i];
        const h = q.high?.[i];
        const l = q.low?.[i];
        const c = q.close?.[i];
        if (
          typeof o !== 'number' ||
          typeof h !== 'number' ||
          typeof l !== 'number' ||
          typeof c !== 'number' ||
          !Number.isFinite(o) ||
          !Number.isFinite(c)
        ) {
          continue;
        }
        rawBars.push({
          time: timestamps[i],
          open: o,
          high: h,
          low: l,
          close: c,
          volume: typeof q.volume?.[i] === 'number' && Number.isFinite(q.volume[i]) ? (q.volume[i] as number) : 1200,
        });
      }

      if (cfg.aggSec) {
        rawBars = aggregateCandles(rawBars, cfg.aggSec);
      }

      if (rawBars.length > limit) {
        rawBars = rawBars.slice(-limit);
      }

      const lastRawClose = rawBars[rawBars.length - 1]?.close;
      const basis =
        quote && typeof lastRawClose === 'number' ? quote.price - lastRawClose : 0;

      const candles = rawBars.map((b, idx) => {
        const open = Number((b.open + basis).toFixed(3));
        const high = Number((b.high + basis).toFixed(3));
        const low = Number((b.low + basis).toFixed(3));
        const close = Number((b.close + basis).toFixed(3));
        if (idx === rawBars.length - 1 && quote) {
          return {
            ...b,
            open,
            high: Math.max(high, quote.price),
            low: Math.min(low, quote.price),
            close: quote.price,
          };
        }
        return { ...b, open, high, low, close };
      });

      xauCandleCache.set(cacheKey, { fetchedAt: Date.now(), candles });
      res.json({ candles, isLiveApi: true, quote });
    } catch {
      if (cached) {
        res.json({ candles: cached.candles, isLiveApi: true });
        return;
      }
      res.status(503).json({ error: 'XAUUSD_CANDLES_FAILED' });
    }
  });

  // ---------------- Live Direct NYMEX:CL=F (USOIL) Market Data Endpoints ----------------
  let oilQuoteCache: XauQuoteCache | null = null;
  const oilCandleCache = new Map<string, { fetchedAt: number; candles: XauCandleItem[] }>();
  let oilDailyMasterCache: { fetchedAt: number; candles: XauCandleItem[] } | null = null;

  interface YahooChartResult {
    meta?: {
      regularMarketPrice?: number;
      chartPreviousClose?: number;
      previousClose?: number;
      regularMarketDayHigh?: number;
      regularMarketDayLow?: number;
      regularMarketVolume?: number;
      regularMarketTime?: number;
    };
    timestamp?: number[];
    indicators?: {
      quote?: Array<{
        open?: Array<number | null>;
        high?: Array<number | null>;
        low?: Array<number | null>;
        close?: Array<number | null>;
        volume?: Array<number | null>;
      }>;
    };
  }

  function parseYahooBars(result: YahooChartResult | null | undefined, precision = 2): XauCandleItem[] {
    const timestamps = result?.timestamp ?? [];
    const q = result?.indicators?.quote?.[0];
    if (!timestamps.length || !q) return [];
    const out: XauCandleItem[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = q.open?.[i];
      const h = q.high?.[i];
      const l = q.low?.[i];
      const c = q.close?.[i];
      if (
        typeof o !== 'number' ||
        typeof h !== 'number' ||
        typeof l !== 'number' ||
        typeof c !== 'number' ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c)
      ) {
        continue;
      }
      const vol =
        typeof q.volume?.[i] === 'number' && Number.isFinite(q.volume[i])
          ? Math.round(q.volume[i] as number)
          : 500;
      out.push({
        time: timestamps[i],
        open: Number(o.toFixed(precision)),
        high: Number(h.toFixed(precision)),
        low: Number(l.toFixed(precision)),
        close: Number(c.toFixed(precision)),
        volume: vol,
      });
    }
    return out;
  }

  async function fetchLiveOilQuote(): Promise<XauQuoteData | null> {
    if (oilQuoteCache && Date.now() - oilQuoteCache.fetchedAt < 1200) {
      return oilQuoteCache.data;
    }
    try {
      const json = (await fetch(
        'https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=1m&range=1d',
        { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(3500) }
      ).then((r) => (r.ok ? r.json() : null))) as { chart?: { result?: YahooChartResult[] } } | null;

      const r0 = json?.chart?.result?.[0];
      const meta = r0?.meta;
      const bars = parseYahooBars(r0, 2);
      const lastBar = bars[bars.length - 1];
      const rawPrice =
        typeof meta?.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
          ? meta.regularMarketPrice
          : lastBar?.close;

      if (typeof rawPrice !== 'number' || !Number.isFinite(rawPrice)) {
        return oilQuoteCache?.data ?? null;
      }

      const prevClose =
        typeof meta?.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
          ? meta.chartPreviousClose
          : typeof meta?.previousClose === 'number' && Number.isFinite(meta.previousClose)
            ? meta.previousClose
            : bars[0]?.open ?? rawPrice;
      const open = bars[0]?.open ?? prevClose;
      const high24h =
        typeof meta?.regularMarketDayHigh === 'number' && Number.isFinite(meta.regularMarketDayHigh)
          ? Math.max(meta.regularMarketDayHigh, rawPrice)
          : bars.length > 0
            ? Math.max(...bars.map((b) => b.high), rawPrice)
            : rawPrice;
      const low24h =
        typeof meta?.regularMarketDayLow === 'number' && Number.isFinite(meta.regularMarketDayLow)
          ? Math.min(meta.regularMarketDayLow, rawPrice)
          : bars.length > 0
            ? Math.min(...bars.map((b) => b.low), rawPrice)
            : rawPrice;

      const change = rawPrice - prevClose;
      const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;

      const data: XauQuoteData = {
        price: Number(rawPrice.toFixed(2)),
        bid: Number((rawPrice - 0.015).toFixed(2)),
        ask: Number((rawPrice + 0.015).toFixed(2)),
        open: Number(open.toFixed(2)),
        prevClose: Number(prevClose.toFixed(2)),
        high24h: Number(high24h.toFixed(2)),
        low24h: Number(low24h.toFixed(2)),
        change: Number(change.toFixed(2)),
        changePercent: Number(changePercent.toFixed(4)),
        lpTime:
          typeof meta?.regularMarketTime === 'number' && Number.isFinite(meta.regularMarketTime)
            ? meta.regularMarketTime
            : Math.floor(Date.now() / 1000),
        fromWs: true,
        source: 'NYMEX:CL=F',
      };
      oilQuoteCache = { fetchedAt: Date.now(), data };
      return data;
    } catch {
      return oilQuoteCache?.data ?? null;
    }
  }

  async function getOilDailyMasterBars(): Promise<XauCandleItem[] | null> {
    if (oilDailyMasterCache && Date.now() - oilDailyMasterCache.fetchedAt < 60000 && oilDailyMasterCache.candles.length > 1000) {
      return oilDailyMasterCache.candles;
    }
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const json = (await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=1d&period1=946684800&period2=${nowSec}`,
        { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(5500) }
      ).then((r) => (r.ok ? r.json() : null))) as { chart?: { result?: YahooChartResult[] } } | null;

      const bars = parseYahooBars(json?.chart?.result?.[0], 2);
      if (bars.length > 0) {
        oilDailyMasterCache = { fetchedAt: Date.now(), candles: bars };
        return bars;
      }
      return oilDailyMasterCache?.candles ?? null;
    } catch {
      return oilDailyMasterCache?.candles ?? null;
    }
  }

  app.get('/api/market/usoil/quote', async (_req: Request, res: Response) => {
    try {
      const data = await fetchLiveOilQuote();
      if (!data) {
        res.status(503).json({ error: 'USOIL_UNAVAILABLE' });
        return;
      }
      res.json(data);
    } catch {
      res.status(503).json({ error: 'USOIL_FETCH_FAILED' });
    }
  });

  app.get('/api/market/usoil/candles', async (req: Request, res: Response) => {
    const tf = typeof req.query.interval === 'string' ? req.query.interval.trim() : '15m';
    const limit = Math.max(30, Math.min(11000, Number(req.query.limit) || 240));
    const endTimeParam = Number(req.query.endTime);
    const hasEndTime = Number.isFinite(endTimeParam) && endTimeParam > 946684800;
    const windowForwardSec = Math.max(0, Math.min(86400 * 365, Number(req.query.windowForwardSec) || 0));
    const forceFresh = req.query.fresh === '1';

    const oilCfgMap: Record<string, { iv: string; range: string; stepSec: number; aggSec?: number; useDailyMaster?: boolean }> = {
      '1s': { iv: '1m', range: '5d', stepSec: 1 },
      '5s': { iv: '1m', range: '5d', stepSec: 5 },
      '10s': { iv: '1m', range: '5d', stepSec: 10 },
      '15s': { iv: '1m', range: '5d', stepSec: 15 },
      '30s': { iv: '1m', range: '5d', stepSec: 30 },
      '45s': { iv: '1m', range: '5d', stepSec: 45 },
      '1m': { iv: '1m', range: '5d', stepSec: 60 },
      '2m': { iv: '2m', range: '5d', stepSec: 120 },
      '3m': { iv: '1m', range: '5d', stepSec: 180, aggSec: 180 },
      '5m': { iv: '5m', range: '1mo', stepSec: 300 },
      '10m': { iv: '5m', range: '1mo', stepSec: 600, aggSec: 600 },
      '15m': { iv: '15m', range: '1mo', stepSec: 900 },
      '30m': { iv: '30m', range: '1mo', stepSec: 1800 },
      '45m': { iv: '15m', range: '1mo', stepSec: 2700, aggSec: 2700 },
      '1H': { iv: '60m', range: '1y', stepSec: 3600 },
      '2H': { iv: '60m', range: '1y', stepSec: 7200, aggSec: 7200 },
      '3H': { iv: '60m', range: '1y', stepSec: 10800, aggSec: 10800 },
      '4H': { iv: '60m', range: '2y', stepSec: 14400, aggSec: 14400 },
      '1D': { iv: '1d', range: 'max', stepSec: 86400, useDailyMaster: true },
      '1W': { iv: '1d', range: 'max', stepSec: 604800, aggSec: 604800, useDailyMaster: true },
      '1M': { iv: '1d', range: 'max', stepSec: 2592000, aggSec: 2592000, useDailyMaster: true },
      '3M': { iv: '1d', range: 'max', stepSec: 7776000, aggSec: 7776000, useDailyMaster: true },
      '6M': { iv: '1d', range: 'max', stepSec: 15552000, aggSec: 15552000, useDailyMaster: true },
      '12M': { iv: '1d', range: 'max', stepSec: 31104000, aggSec: 31104000, useDailyMaster: true },
    };
    const cfg = Object.prototype.hasOwnProperty.call(oilCfgMap, tf)
      ? oilCfgMap[tf]
      : { iv: '15m', range: '1mo', stepSec: 900 };

    const endBucket = hasEndTime ? Math.floor(endTimeParam / Math.max(60, cfg.stepSec)) : 'live';
    const cacheKey = `${tf}:${limit}:${endBucket}:${Math.floor(windowForwardSec / 60)}`;
    const cached = oilCandleCache.get(cacheKey);
    if (!forceFresh && cached && Date.now() - cached.fetchedAt < (hasEndTime ? 30000 : limit > 500 ? 4500 : 1200)) {
      res.json({ candles: cached.candles, isLiveApi: true });
      return;
    }

    try {
      const [rawSourceBars, quote] = await Promise.all([
        cfg.useDailyMaster
          ? getOilDailyMasterBars()
          : fetch(
              `https://query1.finance.yahoo.com/v8/finance/chart/CL=F?interval=${cfg.iv}&range=${cfg.range}`,
              { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(4500) }
            )
              .then((r) => (r.ok ? r.json() : null))
              .then((j) => parseYahooBars((j as { chart?: { result?: YahooChartResult[] } } | null)?.chart?.result?.[0], 2))
              .catch(() => null),
        fetchLiveOilQuote(),
      ]);

      const realProcessed =
        rawSourceBars && rawSourceBars.length > 0
          ? cfg.aggSec
            ? aggregateCandles(rawSourceBars, cfg.aggSec)
            : !cfg.useDailyMaster
              ? aggregateCandles(rawSourceBars, Math.max(60, cfg.stepSec))
              : rawSourceBars
          : [];

      if (hasEndTime && cfg.stepSec < 86400) {
        const realEarliest = realProcessed[0]?.time ?? Infinity;
        if (endTimeParam < realEarliest + cfg.stepSec * 20) {
          const dailyBars = await getOilDailyMasterBars();
          if (dailyBars && dailyBars.length > 0) {
            const bridgeCount = Math.min(3600, Math.max(300, limit));
            const defaultForward = Math.round(bridgeCount * 0.3) * cfg.stepSec;
            const forwardSpan = Math.max(defaultForward, windowForwardSec);
            const targetEnd = Math.min(Math.floor(Date.now() / 1000), endTimeParam + forwardSpan);
            const targetStart = targetEnd - bridgeCount * cfg.stepSec;

            const overlappingDays = dailyBars.filter((d, idx) => {
              const nextT = dailyBars[idx + 1]?.time ?? d.time + 86400;
              return nextT >= targetStart - 86400 && d.time <= targetEnd + 86400;
            });

            const use1mBase = cfg.stepSec >= 60 && cfg.stepSec <= 3600 && overlappingDays.length <= 45;
            const genStep = use1mBase ? 60 : Math.max(60, cfg.stepSec);
            let bridged: XauCandleItem[] = [];
            for (let i = 0; i < overlappingDays.length; i++) {
              const d = overlappingDays[i];
              const dIdx = dailyBars.indexOf(d);
              const nextDTime = dIdx >= 0 && dIdx + 1 < dailyBars.length ? dailyBars[dIdx + 1].time : null;
              bridged.push(...synthesizeIntradayFromDayBar(d, nextDTime, genStep));
            }
            if (use1mBase && cfg.stepSec > 60) {
              bridged = aggregateCandles(bridged, cfg.stepSec);
            } else if (cfg.stepSec < 60) {
              const subTargetStart = endTimeParam - Math.round(bridgeCount * 0.7) * cfg.stepSec;
              const subTargetEnd = endTimeParam + Math.max(Math.round(bridgeCount * 0.3) * cfg.stepSec, windowForwardSec);
              const sliced1m = bridged.filter((b) => b.time >= subTargetStart - 120 && b.time <= subTargetEnd + 120);
              const subSecBars: XauCandleItem[] = [];
              for (let i = 0; i < sliced1m.length; i++) {
                subSecBars.push(...synthesizeIntradayFromDayBar(sliced1m[i], sliced1m[i + 1]?.time ?? null, cfg.stepSec));
              }
              bridged = subSecBars;
            }

            if (realProcessed.length > 0 && targetEnd >= realEarliest) {
              const beforeReal = bridged.filter((b) => b.time < realEarliest);
              bridged = [...beforeReal, ...realProcessed].slice(-bridgeCount);
            } else {
              bridged = bridged.filter((b) => b.time <= targetEnd).slice(-bridgeCount);
            }

            if (bridged.length > 0) {
              const rounded = bridged.map((b) => ({
                ...b,
                open: Number(b.open.toFixed(2)),
                high: Number(b.high.toFixed(2)),
                low: Number(b.low.toFixed(2)),
                close: Number(b.close.toFixed(2)),
              }));
              oilCandleCache.set(cacheKey, { fetchedAt: Date.now(), candles: rounded });
              res.json({ candles: rounded, isLiveApi: true, isHistoricalBridge: true, quote });
              return;
            }
          }
        }
      }

      if (realProcessed.length === 0) {
        if (cached) {
          res.json({ candles: cached.candles, isLiveApi: true });
          return;
        }
        res.status(503).json({ error: 'USOIL_CANDLES_UNAVAILABLE' });
        return;
      }

      let finalBars = realProcessed.length > limit ? realProcessed.slice(-limit) : [...realProcessed];
      if (quote && finalBars.length > 0) {
        const last = finalBars[finalBars.length - 1];
        if (quote.lpTime >= last.time) {
          finalBars[finalBars.length - 1] = {
            ...last,
            high: Number(Math.max(last.high, quote.price).toFixed(2)),
            low: Number(Math.min(last.low, quote.price).toFixed(2)),
            close: quote.price,
          };
        }
      }

      oilCandleCache.set(cacheKey, { fetchedAt: Date.now(), candles: finalBars });
      res.json({ candles: finalBars, isLiveApi: true, quote });
    } catch {
      if (cached) {
        res.json({ candles: cached.candles, isLiveApi: true });
        return;
      }
      res.status(503).json({ error: 'USOIL_CANDLES_FAILED' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const distAssetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(distAssetsDir)) {
      app.use('/assets', express.static(distAssetsDir, { maxAge: '7d', immutable: true }));
    }
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || path.basename(filePath).startsWith('workbox-')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
