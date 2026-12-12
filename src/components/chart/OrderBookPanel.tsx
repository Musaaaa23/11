import React, { useEffect, useState } from 'react';
import { BellPlus } from 'lucide-react';
import type { Language, OrderBookSnapshot, SymbolMeta } from '../../types/market';
import { fetchOrderBook } from '../../services/marketData';
import { formatPrice } from '../../utils/indicators';
import { t } from '../../i18n/translations';

interface OrderBookPanelProps {
  meta: SymbolMeta;
  midPrice: number;
  onQuickAlertAtPrice: (price: number) => void;
  lang: Language;
}

export const OrderBookPanel: React.FC<OrderBookPanelProps> = ({
  meta,
  midPrice,
  onQuickAlertAtPrice,
  lang,
}) => {
  const [snapshot, setSnapshot] = useState<OrderBookSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchOrderBook(meta, midPrice, 10).then((snap) => {
        if (active) setSnapshot(snap);
      });
    };
    load();
    const timer = setInterval(load, 1500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [meta, midPrice]);

  if (!snapshot) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-4">
        {t(lang, 'loadingChart')}
      </div>
    );
  }

  const maxAskTotal = Math.max(...snapshot.asks.map((a) => a.total), 1e-6);
  const maxBidTotal = Math.max(...snapshot.bids.map((b) => b.total), 1e-6);
  const asksDescending = [...snapshot.asks].reverse();

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden select-none">
      {/* Column Headers */}
      <div className="grid grid-cols-3 px-3 py-2 text-[10px] font-semibold text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-[#1E2638]">
        <span className="text-start">{t(lang, 'priceLabel')}</span>
        <span className="text-end">{t(lang, 'sizeLabel')}</span>
        <span className="text-end">{t(lang, 'totalLabel')}</span>
      </div>

      {/* Asks (Sell Ladder - Descending toward spread) */}
      <div className="flex-1 overflow-y-auto flex flex-col justify-end py-1">
        {asksDescending.map((lvl, idx) => {
          const depthPct = Math.min(100, (lvl.total / maxAskTotal) * 100);
          return (
            <button
              key={`ask-${idx}`}
              type="button"
              onClick={() => onQuickAlertAtPrice(lvl.price)}
              title={t(lang, 'quickAlertAtPrice')}
              className="relative grid grid-cols-3 items-center px-3 py-1 text-[11px] font-mono-tabular hover:bg-slate-100/70 dark:hover:bg-[#18202F] transition-colors cursor-pointer group"
            >
              <span
                className="absolute inset-y-0 end-0 bg-[#F23645]/12 pointer-events-none"
                style={{ width: `${depthPct}%` }}
              />
              <span dir="ltr" className="relative text-start font-semibold text-[#F23645]">
                {formatPrice(lvl.price, meta.precision)}
              </span>
              <span dir="ltr" className="relative text-end text-slate-700 dark:text-slate-300">
                {lvl.size.toFixed(3)}
              </span>
              <span dir="ltr" className="relative text-end text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                <BellPlus className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-amber-500 transition-opacity" />
                {lvl.total.toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Spread Divider */}
      <div className="px-3 py-1.5 border-y border-slate-200 dark:border-[#1E2638] bg-slate-50/90 dark:bg-[#0B0E14] flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-500 dark:text-slate-400">
          {t(lang, 'spreadLabel')}
        </span>
        <span dir="ltr" className="font-mono-tabular font-bold text-slate-800 dark:text-slate-100">
          {formatPrice(snapshot.spread, meta.precision)} ({snapshot.spreadPct.toFixed(3)}%)
        </span>
      </div>

      {/* Bids (Buy Ladder - Descending from spread) */}
      <div className="flex-1 overflow-y-auto py-1">
        {snapshot.bids.map((lvl, idx) => {
          const depthPct = Math.min(100, (lvl.total / maxBidTotal) * 100);
          return (
            <button
              key={`bid-${idx}`}
              type="button"
              onClick={() => onQuickAlertAtPrice(lvl.price)}
              title={t(lang, 'quickAlertAtPrice')}
              className="relative grid grid-cols-3 items-center px-3 py-1 text-[11px] font-mono-tabular hover:bg-slate-100/70 dark:hover:bg-[#18202F] transition-colors cursor-pointer group"
            >
              <span
                className="absolute inset-y-0 end-0 bg-[#089981]/12 pointer-events-none"
                style={{ width: `${depthPct}%` }}
              />
              <span dir="ltr" className="relative text-start font-semibold text-[#089981]">
                {formatPrice(lvl.price, meta.precision)}
              </span>
              <span dir="ltr" className="relative text-end text-slate-700 dark:text-slate-300">
                {lvl.size.toFixed(3)}
              </span>
              <span dir="ltr" className="relative text-end text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                <BellPlus className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-amber-500 transition-opacity" />
                {lvl.total.toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="px-3 py-1.5 border-t border-slate-200 dark:border-[#1E2638] text-[10px] text-slate-400 text-center">
        {t(lang, 'clickToAlertHint')}
      </div>
    </div>
  );
};
