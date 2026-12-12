import React from 'react';
import { ArrowUpRight, ShieldCheck, X } from 'lucide-react';
import type { Language, SymbolMeta, TickerQuote } from '../../types/market';
import { t } from '../../i18n/translations';
import { formatPrice } from '../../utils/indicators';
import { InstrumentIcon, ProviderIcon } from '../common/MarketIcons';
import { M5BrandMark } from '../common/M5BrandMark';

interface VerifiedBrokersModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbols: SymbolMeta[];
  quotes: Record<string, TickerQuote>;
  onOpenChart: (symbol: string) => void;
  onOpenPaperTrading: () => void;
  lang: Language;
}

export const VerifiedBrokersModal: React.FC<VerifiedBrokersModalProps> = ({
  isOpen,
  onClose,
  symbols,
  quotes,
  onOpenChart,
  onOpenPaperTrading,
  lang,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] bg-white dark:bg-[#0B1120] border-t sm:border border-slate-200 dark:border-amber-500/35 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1B2845] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <M5BrandMark size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {t(lang, 'verifiedBrokersTitle')}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t(lang, 'verifiedBrokersSub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'cancel')}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          <div className="rounded-2xl m5-surface-gold p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="text-sm font-bold text-slate-900 dark:text-amber-100">
                {t(lang, 'paperTrading')} · M-5
              </div>
              <p className="text-xs text-slate-600 dark:text-amber-200/80 leading-relaxed">
                {lang === 'ar'
                  ? 'حساب تنفيذ ورقي مباشر مرتبط بأسعار السوق لتجربة استراتيجياتك بأمان.'
                  : 'Real-time paper execution desk connected directly to live feeds.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPaperTrading();
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'startTrading')}
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#1B2845] rounded-2xl m5-surface overflow-hidden">
            {symbols.map((item) => {
              const q = quotes[item.symbol];
              const providerName = item.provider ?? item.exchange;
              const isUp = (q?.changePercent ?? 0) >= 0;
              return (
                <div
                  key={item.symbol}
                  className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#111A30] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <InstrumentIcon
                      symbol={item.symbol}
                      displaySymbol={item.displaySymbol}
                      badgeColor={item.badgeColor}
                      sizeClass="w-9 h-9"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        <ProviderIcon provider={providerName} sizeClass="w-4 h-4" />
                        <span className="truncate">{providerName}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span dir="ltr" className="font-mono-tabular text-xs text-[#2962FF] dark:text-sky-400">
                          {item.displaySymbol}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span>{item.marketCapOrVol}</span>
                        {q && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr" className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                              {formatPrice(q.price, item.precision)}
                            </span>
                            <span
                              dir="ltr"
                              className={`font-mono-tabular font-semibold ${
                                isUp ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {isUp ? '+' : ''}
                              {q.changePercent.toFixed(2)}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChart(item.symbol);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#2962FF]/12 hover:bg-[#2962FF]/20 text-[#2962FF] dark:text-sky-400 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{t(lang, 'openOnChartBtn')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
