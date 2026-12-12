import React, { useMemo } from 'react';
import { Gauge, Info, X } from 'lucide-react';
import type { Candle, Language, SymbolMeta, TickerQuote } from '../../types/market';
import {
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateSupertrend,
  formatPrice,
  formatVolume,
} from '../../utils/indicators';
import { t } from '../../i18n/translations';

interface SymbolInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  meta: SymbolMeta;
  quote?: TickerQuote;
  candles: Candle[];
  lang: Language;
}

export const SymbolInfoModal: React.FC<SymbolInfoModalProps> = ({
  isOpen,
  onClose,
  meta,
  quote,
  candles,
  lang,
}) => {
  const analysis = useMemo(() => {
    if (candles.length < 30) {
      return {
        score: 0,
        buyVotes: 0,
        sellVotes: 0,
        neutralVotes: 0,
        rsiVal: null as number | null,
        verdictKey: 'neutral',
        signals: [] as { name: string; value: string; bias: 'buy' | 'sell' | 'neutral' }[],
      };
    }

    const lastIdx = candles.length - 1;
    const price = candles[lastIdx].close;
    const rsiArr = calculateRSI(candles, 14);
    const sma20Arr = calculateSMA(candles, 20);
    const ema50Arr = calculateEMA(candles, 50);
    const macdArr = calculateMACD(candles, 12, 26, 9);
    const stArr = calculateSupertrend(candles, 10, 3);

    const rsiVal = rsiArr[lastIdx];
    const sma20 = sma20Arr[lastIdx];
    const ema50 = ema50Arr[lastIdx];
    const macd = macdArr[lastIdx];
    const st = stArr[lastIdx];

    const signals: { name: string; value: string; bias: 'buy' | 'sell' | 'neutral' }[] = [];

    if (rsiVal !== null) {
      const bias: 'buy' | 'sell' | 'neutral' =
        rsiVal < 35 ? 'buy' : rsiVal > 65 ? 'sell' : rsiVal >= 52 ? 'buy' : rsiVal <= 48 ? 'sell' : 'neutral';
      signals.push({ name: 'RSI (14)', value: rsiVal.toFixed(1), bias });
    }
    if (sma20 !== null) {
      signals.push({
        name: 'SMA (20)',
        value: formatPrice(sma20, meta.precision),
        bias: price > sma20 ? 'buy' : 'sell',
      });
    }
    if (ema50 !== null) {
      signals.push({
        name: 'EMA (50)',
        value: formatPrice(ema50, meta.precision),
        bias: price > ema50 ? 'buy' : 'sell',
      });
    }
    if (macd && macd.macd !== null && macd.signal !== null) {
      signals.push({
        name: 'MACD (12,26)',
        value: macd.macd.toFixed(meta.precision > 2 ? 4 : 2),
        bias: macd.macd > macd.signal ? 'buy' : 'sell',
      });
    }
    if (st && st.value !== null) {
      signals.push({
        name: 'Supertrend (10,3)',
        value: formatPrice(st.value, meta.precision),
        bias: st.trend === 1 ? 'buy' : 'sell',
      });
    }

    let buyVotes = 0;
    let sellVotes = 0;
    let neutralVotes = 0;
    for (const s of signals) {
      if (s.bias === 'buy') buyVotes++;
      else if (s.bias === 'sell') sellVotes++;
      else neutralVotes++;
    }

    const total = Math.max(signals.length, 1);
    const score = (buyVotes - sellVotes) / total; // -1..+1
    let verdictKey = 'neutral';
    if (score >= 0.6) verdictKey = 'strongBuy';
    else if (score >= 0.2) verdictKey = 'bullish';
    else if (score <= -0.6) verdictKey = 'strongSell';
    else if (score <= -0.2) verdictKey = 'bearish';

    return { score, buyVotes, sellVotes, neutralVotes, rsiVal, verdictKey, signals };
  }, [candles, meta.precision]);

  if (!isOpen) return null;

  const livePrice = quote?.price ?? meta.basePrice;
  const wLow = meta.week52Low;
  const wHigh = meta.week52High;
  const wPct = Math.max(0, Math.min(100, ((livePrice - wLow) / Math.max(wHigh - wLow, 1e-9)) * 100));
  const gaugeAngle = analysis.score * 75; // -75deg to +75deg

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
              style={{ backgroundColor: meta.badgeColor }}
            >
              {meta.symbol.slice(0, 2)}
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ar' ? meta.nameAr : meta.nameEn}
              </h2>
              <div dir="ltr" className="font-mono-tabular text-[11px] text-slate-500">
                {meta.displaySymbol} · {meta.provider ?? meta.exchange}
                {meta.instrumentType ? ` · ${meta.instrumentType}` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Key Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]">
              <div className="text-[10px] text-slate-400">{t(lang, 'lastPrice')}</div>
              <div dir="ltr" className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatPrice(livePrice, meta.precision)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]">
              <div className="text-[10px] text-slate-400">{t(lang, 'liquidityProvider')}</div>
              <div dir="ltr" className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                {meta.provider ?? meta.exchange}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]">
              <div className="text-[10px] text-slate-400">{t(lang, 'currencyLabel')}</div>
              <div dir="ltr" className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 dark:text-slate-100">
                {meta.currency}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638]">
              <div className="text-[10px] text-slate-400">{t(lang, 'marketCapVol')}</div>
              <div dir="ltr" className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 dark:text-slate-100">
                {quote ? formatVolume(quote.volume24h) : meta.marketCapOrVol}
              </div>
            </div>
          </div>

          {/* 52-Week Range Gauge */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#2962FF]" />
                {t(lang, 'range52w')}
              </span>
              <span dir="ltr" className="font-mono-tabular text-[11px] text-slate-500">
                {wPct.toFixed(0)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1E2638] relative overflow-hidden">
              <div
                className="absolute inset-y-0 start-0 bg-gradient-to-r from-[#F23645] via-amber-400 to-[#089981]"
                style={{ width: `${wPct}%` }}
              />
            </div>
            <div dir="ltr" className="flex items-center justify-between font-mono-tabular text-[11px] text-slate-500">
              <span>{formatPrice(wLow, meta.precision)}</span>
              <span>{formatPrice(wHigh, meta.precision)}</span>
            </div>
          </div>

          {/* Technical Summary Speedometer Gauge */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Gauge className="w-4 h-4 text-[#2962FF]" />
                {t(lang, 'technicalSummary')}
              </span>
              <span
                className={`text-xs font-bold ${
                  analysis.score > 0.15
                    ? 'text-[#089981]'
                    : analysis.score < -0.15
                      ? 'text-[#F23645]'
                      : 'text-amber-500'
                }`}
              >
                {t(lang, analysis.verdictKey)}
              </span>
            </div>

            {/* Semi-circle SVG Gauge */}
            <div className="flex flex-col items-center">
              <svg viewBox="0 0 200 110" className="w-48 h-28 overflow-visible">
                <path
                  d="M 20 95 A 80 80 0 0 1 180 95"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-slate-200 dark:text-[#1E2638]"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 95 A 80 80 0 0 1 70 28"
                  fill="none"
                  stroke="#F23645"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 76 24 A 80 80 0 0 1 124 24"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="12"
                />
                <path
                  d="M 130 28 A 80 80 0 0 1 180 95"
                  fill="none"
                  stroke="#089981"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <g transform={`translate(100, 95) rotate(${gaugeAngle})`}>
                  <line x1="0" y1="0" x2="0" y2="-62" stroke="#2962FF" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="6" fill="#2962FF" />
                </g>
              </svg>
              <div className="flex items-center gap-6 text-[11px] font-semibold mt-1">
                <span className="text-[#F23645]">
                  {t(lang, 'sellShort')}: {analysis.sellVotes}
                </span>
                <span className="text-slate-500">
                  {t(lang, 'neutral')}: {analysis.neutralVotes}
                </span>
                <span className="text-[#089981]">
                  {t(lang, 'buyLong')}: {analysis.buyVotes}
                </span>
              </div>
            </div>

            {/* Individual Indicator Breakdown */}
            <div className="divide-y divide-slate-200/70 dark:divide-[#1E2638]">
              {analysis.signals.map((sig) => (
                <div key={sig.name} className="py-2 flex items-center justify-between text-xs">
                  <span dir="ltr" className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
                    {sig.name}
                  </span>
                  <div className="flex items-center gap-3">
                    <span dir="ltr" className="font-mono-tabular text-slate-500">
                      {sig.value}
                    </span>
                    <span
                      className={`font-semibold w-14 text-end ${
                        sig.bias === 'buy'
                          ? 'text-[#089981]'
                          : sig.bias === 'sell'
                            ? 'text-[#F23645]'
                            : 'text-slate-400'
                      }`}
                    >
                      {sig.bias === 'buy'
                        ? t(lang, 'bullish')
                        : sig.bias === 'sell'
                          ? t(lang, 'bearish')
                          : t(lang, 'neutral')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
