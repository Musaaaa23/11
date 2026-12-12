import React, { useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type {
  Language,
  PaperPosition,
  PaperTradeHistory,
  SymbolMeta,
  TickerQuote,
} from '../../types/market';
import { t } from '../../i18n/translations';
import { formatPrice } from '../../utils/indicators';

interface PaperTradingPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeMeta: SymbolMeta;
  quotes: Record<string, TickerQuote>;
  balance: number;
  positions: PaperPosition[];
  history: PaperTradeHistory[];
  onPlaceOrder: (payload: {
    symbol: string;
    side: 'long' | 'short';
    qty: number;
    stopLoss?: number;
    takeProfit?: number;
  }) => void;
  onClosePosition: (id: string) => void;
  onResetAccount: () => void;
  lang: Language;
}

export const PaperTradingPanel: React.FC<PaperTradingPanelProps> = ({
  isOpen,
  onClose,
  activeMeta,
  quotes,
  balance,
  positions,
  history,
  onPlaceOrder,
  onClosePosition,
  onResetAccount,
  lang,
}) => {
  const [subTab, setSubTab] = useState<'order' | 'positions' | 'history'>('order');
  const [qtyStr, setQtyStr] = useState('1');
  const [slStr, setSlStr] = useState('');
  const [tpStr, setTpStr] = useState('');

  const activeQuote = quotes[activeMeta.symbol];
  const livePrice = activeQuote?.price ?? activeMeta.basePrice;
  const spread = Math.max(
    livePrice * (activeMeta.category === 'forex' ? 0.00018 : 0.00012),
    Math.pow(10, -activeMeta.precision)
  );
  const askPrice = livePrice + spread * 0.5;
  const bidPrice = livePrice - spread * 0.5;

  const unrealizedPnl = useMemo(() => {
    return positions.reduce((sum, p) => {
      const cur = quotes[p.symbol]?.price ?? p.entryPrice;
      const diff = p.side === 'long' ? cur - p.entryPrice : p.entryPrice - cur;
      return sum + diff * p.qty;
    }, 0);
  }, [positions, quotes]);

  const equity = balance + unrealizedPnl;

  const hasValidInstrument = Boolean(activeMeta.symbol) && activeMeta.symbol !== '__EMPTY__';

  if (!isOpen) return null;

  const submitSide = (side: 'long' | 'short') => {
    if (!hasValidInstrument) return;
    const qty = Number(qtyStr);
    if (!Number.isFinite(qty) || qty <= 0) return;
    const stopLoss = slStr.trim() ? Number(slStr) : undefined;
    const takeProfit = tpStr.trim() ? Number(tpStr) : undefined;
    onPlaceOrder({
      symbol: activeMeta.symbol,
      side,
      qty,
      stopLoss: Number.isFinite(stopLoss) ? stopLoss : undefined,
      takeProfit: Number.isFinite(takeProfit) ? takeProfit : undefined,
    });
    setSubTab('positions');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full md:w-[400px] md:h-full max-h-[82vh] md:max-h-none bg-white dark:bg-[#121722] border-t md:border-t-0 md:border-s border-slate-200 dark:border-[#1E2638] rounded-t-3xl md:rounded-none shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2.5 pb-1 flex justify-center md:hidden">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'paperTrading')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeMeta.displaySymbol} · {activeMeta.exchange}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetAccount}
              title={t(lang, 'resetAccount')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Account Summary Strip */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-[#0B0E14] border-b border-slate-200 dark:border-[#1E2638] grid grid-cols-3 gap-2 text-xs">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(lang, 'balance')}
            </div>
            <div dir="ltr" className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
              ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(lang, 'equity')}
            </div>
            <div dir="ltr" className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
              ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(lang, 'unrealizedPnl')}
            </div>
            <div
              dir="ltr"
              className={`font-mono-tabular font-bold ${
                unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
              }`}
            >
              {unrealizedPnl >= 0 ? '+' : ''}${unrealizedPnl.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-1">
          {[
            { id: 'order' as const, label: t(lang, 'startTrading') },
            { id: 'positions' as const, label: `${t(lang, 'openPositions')} (${positions.length})` },
            { id: 'history' as const, label: `${t(lang, 'tradeHistory')} (${history.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#2962FF] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {subTab === 'order' && (
            <div className="space-y-4">
              {/* Live Bid / Ask Cards */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!hasValidInstrument}
                  onClick={() => submitSide('short')}
                  className="p-3 rounded-xl border border-[#F23645]/40 bg-[#F23645]/10 hover:bg-[#F23645]/15 disabled:opacity-40 disabled:cursor-not-allowed text-center transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#F23645]">
                    {t(lang, 'sellShort')}
                  </div>
                  <div dir="ltr" className="font-mono-tabular text-base font-bold text-[#F23645] mt-1">
                    {hasValidInstrument ? formatPrice(bidPrice, activeMeta.precision) : '—'}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!hasValidInstrument}
                  onClick={() => submitSide('long')}
                  className="p-3 rounded-xl border border-[#2962FF]/40 bg-[#2962FF]/10 hover:bg-[#2962FF]/15 disabled:opacity-40 disabled:cursor-not-allowed text-center transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#2962FF]">
                    {t(lang, 'buyLong')}
                  </div>
                  <div dir="ltr" className="font-mono-tabular text-base font-bold text-[#2962FF] mt-1">
                    {hasValidInstrument ? formatPrice(askPrice, activeMeta.precision) : '—'}
                  </div>
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t(lang, 'quantity')}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  dir="ltr"
                  value={qtyStr}
                  onChange={(e) => setQtyStr(e.target.value)}
                  className="w-full px-3 py-2 font-mono-tabular text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {t(lang, 'takeProfit')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    placeholder={formatPrice(livePrice * 1.02, activeMeta.precision)}
                    value={tpStr}
                    onChange={(e) => setTpStr(e.target.value)}
                    className="w-full px-3 py-2 font-mono-tabular text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#089981]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {t(lang, 'stopLoss')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    placeholder={formatPrice(livePrice * 0.99, activeMeta.precision)}
                    value={slStr}
                    onChange={(e) => setSlStr(e.target.value)}
                    className="w-full px-3 py-2 font-mono-tabular text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#F23645]"
                  />
                </div>
              </div>
            </div>
          )}

          {subTab === 'positions' && (
            <div className="space-y-2.5">
              {positions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'noOpenPositions')}
                </div>
              ) : (
                positions.map((pos) => {
                  const cur = quotes[pos.symbol]?.price ?? pos.entryPrice;
                  const diff = pos.side === 'long' ? cur - pos.entryPrice : pos.entryPrice - cur;
                  const pnl = diff * pos.qty;
                  return (
                    <div
                      key={pos.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span dir="ltr" className="font-mono-tabular font-bold">
                            {pos.symbol}
                          </span>
                          <span
                            className={`font-semibold ${
                              pos.side === 'long' ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {pos.side.toUpperCase()} {pos.qty}
                          </span>
                        </div>
                        <div dir="ltr" className="font-mono-tabular text-[11px] text-slate-500">
                          Entry {pos.entryPrice} → {cur}
                        </div>
                      </div>

                      <div className="text-end space-y-1">
                        <div
                          dir="ltr"
                          className={`font-mono-tabular text-xs font-bold ${
                            pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                        </div>
                        <button
                          type="button"
                          onClick={() => onClosePosition(pos.id)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-slate-200 dark:bg-[#1E2638] hover:bg-slate-300 dark:hover:bg-[#2A354D] cursor-pointer"
                        >
                          {t(lang, 'closePosition')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {subTab === 'history' && (
            <div className="space-y-2.5">
              {history.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'noTradeHistory')}
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] flex items-center justify-between text-xs"
                  >
                    <div>
                      <div dir="ltr" className="font-mono-tabular font-bold">
                        {h.symbol} · {h.side.toUpperCase()} {h.qty}
                      </div>
                      <div dir="ltr" className="font-mono-tabular text-[11px] text-slate-500">
                        {h.entryPrice} → {h.exitPrice}
                      </div>
                    </div>
                    <div
                      dir="ltr"
                      className={`font-mono-tabular font-bold ${
                        h.pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {h.pnl >= 0 ? '+' : ''}${h.pnl.toFixed(2)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
