import React, { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp, X } from 'lucide-react';
import type {
  Language,
  PaperPosition,
  PaperTradeHistory,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { SYMBOLS_CATALOG } from '../../services/marketData';
import { formatPrice } from '../../utils/indicators';
import { t } from '../../i18n/translations';

interface BottomTradingDrawerProps {
  activeMeta: SymbolMeta;
  quotes: Record<string, TickerQuote>;
  balance: number;
  positions: PaperPosition[];
  history: PaperTradeHistory[];
  onPlaceOrder: (payload: {
    symbol: string;
    side: 'long' | 'short';
    qty: number;
  }) => void;
  onClosePosition: (id: string) => void;
  onOpenFullPanel: () => void;
  lang: Language;
}

export const BottomTradingDrawer: React.FC<BottomTradingDrawerProps> = ({
  activeMeta,
  quotes,
  balance,
  positions,
  history,
  onPlaceOrder,
  onClosePosition,
  onOpenFullPanel,
  lang,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<'positions' | 'history'>('positions');
  const [quickQty, setQuickQty] = useState('1');

  const unrealizedPnl = positions.reduce((acc, pos) => {
    const cur = quotes[pos.symbol]?.price ?? pos.entryPrice;
    const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
    return acc + diff * pos.qty;
  }, 0);

  const equity = balance + unrealizedPnl;
  const hasValidInstrument = Boolean(activeMeta.symbol) && activeMeta.symbol !== '__EMPTY__';
  const activePrice = quotes[activeMeta.symbol]?.price ?? activeMeta.basePrice;

  const submitQuick = (side: 'long' | 'short') => {
    if (!hasValidInstrument) return;
    const qty = Number(quickQty);
    if (!Number.isFinite(qty) || qty <= 0) return;
    onPlaceOrder({ symbol: activeMeta.symbol, side, qty });
  };

  return (
    <div className="hidden md:flex flex-col shrink-0 border-t border-slate-200 dark:border-[#1E2638] bg-slate-50/90 dark:bg-[#121722] select-none">
      {/* Collapsed / Dock Header Strip */}
      <div className="h-8 px-3 md:px-4 flex items-center justify-between gap-3 md:gap-4 text-xs overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 hover:text-[#2962FF] cursor-pointer"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{t(lang, 'paperTrading')}</span>
          </button>

          <div className="h-3.5 w-px bg-slate-200 dark:bg-[#1E2638]" />

          <div className="flex items-center gap-4 font-mono-tabular text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              {t(lang, 'balance')}:{' '}
              <strong dir="ltr" className="text-slate-800 dark:text-slate-100">
                ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {t(lang, 'equity')}:{' '}
              <strong dir="ltr" className="text-slate-800 dark:text-slate-100">
                ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {t(lang, 'unrealizedPnl')}:{' '}
              <strong
                dir="ltr"
                className={unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'}
              >
                {unrealizedPnl >= 0 ? '+' : ''}${unrealizedPnl.toFixed(2)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t(lang, 'openPositions')}:{' '}
            <strong dir="ltr" className="font-mono-tabular text-slate-800 dark:text-slate-100">
              {positions.length}
            </strong>
          </span>
          <button
            type="button"
            onClick={onOpenFullPanel}
            className="px-2 py-0.5 rounded bg-[#2962FF]/10 text-[#2962FF] hover:bg-[#2962FF]/20 text-[11px] font-semibold cursor-pointer"
          >
            {t(lang, 'startTrading')}
          </button>
        </div>
      </div>

      {/* Expanded Bottom Dock */}
      {expanded && (
        <div className="h-52 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#0B0E14] flex overflow-hidden">
          {/* Instant Quick Ticket */}
          <div className="w-56 lg:w-64 shrink-0 border-e border-slate-200 dark:border-[#1E2638] p-3 flex flex-col justify-between bg-slate-50/50 dark:bg-[#121722]/60">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span dir="ltr" className="font-mono-tabular font-bold text-slate-800 dark:text-slate-100">
                  {activeMeta.displaySymbol}
                </span>
                <span dir="ltr" className="font-mono-tabular font-semibold text-slate-600 dark:text-slate-300">
                  {formatPrice(activePrice, activeMeta.precision)}
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-medium text-slate-500 mb-1">
                  {t(lang, 'quantity')}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  dir="ltr"
                  value={quickQty}
                  onChange={(e) => setQuickQty(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg focus:outline-none focus:border-[#2962FF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!hasValidInstrument}
                onClick={() => submitQuick('long')}
                className="flex items-center justify-center gap-1 py-2 rounded-lg bg-[#089981] hover:bg-[#07826d] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{t(lang, 'quickBuy')}</span>
              </button>
              <button
                type="button"
                disabled={!hasValidInstrument}
                onClick={() => submitQuick('short')}
                className="flex items-center justify-center gap-1 py-2 rounded-lg bg-[#F23645] hover:bg-[#d92c3b] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>{t(lang, 'quickSell')}</span>
              </button>
            </div>
          </div>

          {/* Positions & History Table */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <div className="px-4 h-9 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTab('positions')}
                className={`text-xs font-semibold pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === 'positions'
                    ? 'border-[#2962FF] text-[#2962FF]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t(lang, 'openPositions')} ({positions.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`text-xs font-semibold pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === 'history'
                    ? 'border-[#2962FF] text-[#2962FF]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t(lang, 'tradeHistory')} ({history.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2">
              {tab === 'positions' ? (
                positions.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    {t(lang, 'noOpenPositions')}
                  </div>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[10px] text-slate-400 border-b border-slate-200 dark:border-[#1E2638]">
                        <th className="py-1.5 text-start">{t(lang, 'symbol')}</th>
                        <th className="py-1.5 text-start">{t(lang, 'quantity')}</th>
                        <th className="py-1.5 text-end">{t(lang, 'open')}</th>
                        <th className="py-1.5 text-end">{t(lang, 'lastPrice')}</th>
                        <th className="py-1.5 text-end">P&L</th>
                        <th className="py-1.5 text-end"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                      {positions.map((pos) => {
                        const meta = SYMBOLS_CATALOG.find((s) => s.symbol === pos.symbol);
                        const prec = meta?.precision ?? 2;
                        const cur = quotes[pos.symbol]?.price ?? pos.entryPrice;
                        const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
                        const pnl = diff * pos.qty;
                        return (
                          <tr key={pos.id} className="hover:bg-slate-50 dark:hover:bg-[#121722]">
                            <td className="py-1.5 font-mono-tabular font-bold">
                              <span dir="ltr">{meta?.displaySymbol ?? pos.symbol}</span>{' '}
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded ${
                                  pos.side === 'long'
                                    ? 'bg-[#089981]/15 text-[#089981]'
                                    : 'bg-[#F23645]/15 text-[#F23645]'
                                }`}
                              >
                                {pos.side.toUpperCase()}
                              </span>
                            </td>
                            <td dir="ltr" className="py-1.5 font-mono-tabular text-start">
                              {pos.qty}
                            </td>
                            <td dir="ltr" className="py-1.5 font-mono-tabular text-end">
                              {formatPrice(pos.entryPrice, prec)}
                            </td>
                            <td dir="ltr" className="py-1.5 font-mono-tabular text-end">
                              {formatPrice(cur, prec)}
                            </td>
                            <td
                              dir="ltr"
                              className={`py-1.5 font-mono-tabular text-end font-bold ${
                                pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                            </td>
                            <td className="py-1.5 text-end">
                              <button
                                type="button"
                                onClick={() => onClosePosition(pos.id)}
                                className="p-1 rounded text-slate-400 hover:text-[#F23645] cursor-pointer"
                                title={t(lang, 'closePosition')}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              ) : history.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  {t(lang, 'noTradeHistory')}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[10px] text-slate-400 border-b border-slate-200 dark:border-[#1E2638]">
                      <th className="py-1.5 text-start">{t(lang, 'symbol')}</th>
                      <th className="py-1.5 text-start">{t(lang, 'quantity')}</th>
                      <th className="py-1.5 text-end">{t(lang, 'open')}</th>
                      <th className="py-1.5 text-end">{t(lang, 'close')}</th>
                      <th className="py-1.5 text-end">P&L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                    {history.slice(0, 20).map((h) => (
                      <tr key={h.id}>
                        <td className="py-1.5 font-mono-tabular font-semibold">
                          <span dir="ltr">{h.symbol}</span> ({h.side.toUpperCase()})
                        </td>
                        <td dir="ltr" className="py-1.5 font-mono-tabular text-start">
                          {h.qty}
                        </td>
                        <td dir="ltr" className="py-1.5 font-mono-tabular text-end">
                          {h.entryPrice}
                        </td>
                        <td dir="ltr" className="py-1.5 font-mono-tabular text-end">
                          {h.exitPrice}
                        </td>
                        <td
                          dir="ltr"
                          className={`py-1.5 font-mono-tabular text-end font-bold ${
                            h.pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {h.pnl >= 0 ? '+' : ''}${h.pnl.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
