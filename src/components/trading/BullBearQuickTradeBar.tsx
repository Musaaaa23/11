import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp } from 'lucide-react';
import type { Candle, Language, SymbolMeta, TickerQuote } from '../../types/market';
import { t } from '../../i18n/translations';
import { calculateEMA, calculateMACD, calculateRSI, formatPrice } from '../../utils/indicators';
import { InstrumentIcon } from '../common/MarketIcons';

interface BullBearQuickTradeBarProps {
  activeMeta: SymbolMeta;
  activeQuote?: TickerQuote;
  activeCandles: Candle[];
  quickSymbols: SymbolMeta[];
  onSelectSymbol: (symbol: string) => void;
  onPlaceOrder: (payload: {
    symbol: string;
    side: 'long' | 'short';
    qty: number;
  }) => void;
  lang: Language;
}

export const BullBearQuickTradeBar: React.FC<BullBearQuickTradeBarProps> = React.memo(({
  activeMeta,
  activeQuote,
  activeCandles,
  quickSymbols,
  onSelectSymbol,
  onPlaceOrder,
  lang,
}) => {
  const [expanded, setExpanded] = useState(false);

  const strength = useMemo(() => {
    if (activeCandles.length < 25) {
      return { bullPct: 50, bearPct: 50 };
    }
    const lastIdx = activeCandles.length - 1;
    const rsiArr = calculateRSI(activeCandles, 14);
    const ema20Arr = calculateEMA(activeCandles, 20);
    const ema50Arr = calculateEMA(activeCandles, 50);
    const macdArr = calculateMACD(activeCandles, 12, 26, 9);

    const close = activeCandles[lastIdx].close;
    const prev5Close = activeCandles[Math.max(0, lastIdx - 5)].close;
    const rsi = rsiArr[lastIdx] ?? 50;
    const ema20 = ema20Arr[lastIdx];
    const ema50 = ema50Arr[lastIdx];
    const macd = macdArr[lastIdx];

    let score = (rsi - 50) * 0.55;
    if (ema20 !== null) {
      score += close >= ema20 ? 12 : -12;
    }
    if (ema20 !== null && ema50 !== null) {
      score += ema20 >= ema50 ? 10 : -10;
    }
    if (macd && macd.macd !== null && macd.signal !== null) {
      score += macd.macd >= macd.signal ? 8 : -8;
    }
    if (prev5Close > 0) {
      score += close >= prev5Close ? 6 : -6;
    }

    const bullPct = Math.round(Math.max(15, Math.min(85, 50 + score)));
    return { bullPct, bearPct: 100 - bullPct };
  }, [activeCandles]);

  const isValidSymbol = Boolean(activeMeta.symbol) && activeMeta.symbol !== '__EMPTY__';
  const livePrice = activeQuote?.price ?? activeMeta.basePrice;

  return (
    <div className="md:hidden shrink-0 border-t border-slate-200 dark:border-[#1B2845] bg-slate-50 dark:bg-[#080E1B] select-none">
      {/* Compact 1-Line Strength & Toggle Strip (keeps chart height maximized until tapped) */}
      <div className="h-9 px-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex-1 min-w-0 flex items-center gap-2 text-start cursor-pointer"
        >
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate">
            {t(lang, 'powerMeterTitle')}
          </span>
          <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold shrink-0" dir="ltr">
            <span className="text-[#089981]">{strength.bullPct}%</span>
            <span className="w-12 h-1.5 rounded-full bg-[#F23645]/80 overflow-hidden flex">
              <span
                className="h-full bg-[#089981] transition-all duration-200"
                style={{ width: `${strength.bullPct}%` }}
              />
            </span>
            <span className="text-[#F23645]">{strength.bearPct}%</span>
          </div>
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!isValidSymbol}
            onClick={() => onPlaceOrder({ symbol: activeMeta.symbol, side: 'long', qty: 1 })}
            className="h-7 px-2.5 rounded-md bg-[#089981] hover:bg-[#07826D] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
          >
            {t(lang, 'buyActionLabel')}
          </button>
          <button
            type="button"
            disabled={!isValidSymbol}
            onClick={() => onPlaceOrder({ symbol: activeMeta.symbol, side: 'short', qty: 1 })}
            className="h-7 px-2.5 rounded-md bg-[#F23645] hover:bg-[#D92D3B] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
          >
            {t(lang, 'sellActionLabel')}
          </button>
        </div>
      </div>

      {/* Expandable Full M-5 Bull vs Bear + Execution + Quick Symbols Drawer */}
      {expanded && (
        <div className="px-2.5 pb-2.5 pt-1 border-t border-slate-200/80 dark:border-[#1B2845] space-y-2">
          <div className="grid grid-cols-2 gap-2 items-stretch">
            {/* Bull vs Bear Meter Card */}
            <div className="rounded-xl m5-surface p-2.5 flex flex-col justify-between gap-2">
              <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-tight">
                {t(lang, 'powerMeterTitle')}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-tabular text-xs font-extrabold" dir="ltr">
                  <span className="text-[#089981]">{strength.bullPct}%</span>
                  <span className="text-[#F23645]">{strength.bearPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F23645]/85 overflow-hidden flex">
                  <div
                    className="h-full bg-[#089981] transition-all duration-300"
                    style={{ width: `${strength.bullPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  <span className="text-[#089981]">{t(lang, 'bullLabel')}</span>
                  <span className="text-[#F23645]">{t(lang, 'bearLabel')}</span>
                </div>
              </div>
            </div>

            {/* Buy / Sell Instant Execution Cards */}
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={!isValidSymbol}
                onClick={() => onPlaceOrder({ symbol: activeMeta.symbol, side: 'long', qty: 1 })}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#089981]/18 to-[#089981]/30 border border-[#089981]/50 hover:border-[#089981] px-3 py-1.5 flex items-center justify-between text-start cursor-pointer disabled:opacity-40"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#066D5B] dark:text-emerald-300">
                    {t(lang, 'buyActionLabel')}
                  </div>
                  <div dir="ltr" className="text-[10px] font-mono-tabular text-slate-600 dark:text-emerald-200/80 truncate">
                    {formatPrice(livePrice, activeMeta.precision)}
                  </div>
                </div>
                <TrendingUp className="w-4 h-4 text-[#089981] shrink-0" />
              </button>

              <button
                type="button"
                disabled={!isValidSymbol}
                onClick={() => onPlaceOrder({ symbol: activeMeta.symbol, side: 'short', qty: 1 })}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#F23645]/18 to-[#F23645]/30 border border-[#F23645]/50 hover:border-[#F23645] px-3 py-1.5 flex items-center justify-between text-start cursor-pointer disabled:opacity-40"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#B71D2A] dark:text-rose-300">
                    {t(lang, 'sellActionLabel')}
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-rose-200/80 truncate">
                    {t(lang, 'instantExecutionSub')}
                  </div>
                </div>
                <TrendingDown className="w-4 h-4 text-[#F23645] shrink-0" />
              </button>
            </div>
          </div>

          {/* Quick Asset Switcher Row */}
          {quickSymbols.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5" dir="ltr">
              {quickSymbols.map((sym) => {
                const isSelected = sym.symbol === activeMeta.symbol;
                return (
                  <button
                    key={sym.symbol}
                    type="button"
                    onClick={() => onSelectSymbol(sym.symbol)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono-tabular font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#2962FF]/15 border-[#2962FF] text-[#2962FF] dark:text-sky-300'
                        : 'bg-white dark:bg-[#0D1528] border-slate-200 dark:border-[#1B2845] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <InstrumentIcon
                      symbol={sym.symbol}
                      displaySymbol={sym.displaySymbol}
                      badgeColor={sym.badgeColor}
                      sizeClass="w-4 h-4"
                    />
                    <span>{sym.displaySymbol}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
