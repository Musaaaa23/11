import React from 'react';
import { BellPlus, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { Language, PriceAlert, SymbolMeta, TickerQuote } from '../../types/market';
import { t } from '../../i18n/translations';
import { formatPrice } from '../../utils/indicators';

interface AlertsViewProps {
  alerts: PriceAlert[];
  symbols: SymbolMeta[];
  quotes: Record<string, TickerQuote>;
  onOpenCreate: () => void;
  onToggleAlert: (id: string) => void;
  onResetAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onOpenChart: (symbol: string) => void;
  lang: Language;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  symbols,
  quotes,
  onOpenCreate,
  onToggleAlert,
  onResetAlert,
  onDeleteAlert,
  onOpenChart,
  lang,
}) => {
  const activeList = alerts.filter((a) => !a.triggeredAt);
  const triggeredList = alerts.filter((a) => Boolean(a.triggeredAt));

  const renderRow = (alert: PriceAlert) => {
    const meta = symbols.find((s) => s.symbol === alert.symbol);
    const quote = quotes[alert.symbol];
    const precision = meta?.precision ?? 2;

    return (
      <div
        key={alert.id}
        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#18202F] transition-colors"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenChart(alert.symbol)}
              dir="ltr"
              className="font-mono-tabular text-sm font-bold text-[#2962FF] hover:underline cursor-pointer"
            >
              {meta?.displaySymbol ?? alert.symbol}
            </button>
            <span className="text-xs text-slate-400">·</span>
            <span
              className={`text-xs font-semibold ${
                alert.condition === 'above' ? 'text-[#089981]' : 'text-[#F23645]'
              }`}
            >
              {alert.condition === 'above'
                ? t(lang, 'conditionAbove')
                : t(lang, 'conditionBelow')}
            </span>
            <span
              dir="ltr"
              className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              {formatPrice(alert.targetPrice, precision)}
            </span>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{lang === 'ar' ? meta?.nameAr : meta?.nameEn}</span>
            {quote && (
              <>
                <span>·</span>
                <span>
                  {t(lang, 'lastPrice')}:{' '}
                  <span dir="ltr" className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
                    {formatPrice(quote.price, precision)}
                  </span>
                </span>
              </>
            )}
            {alert.note && (
              <>
                <span>·</span>
                <span>{alert.note}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {alert.triggeredAt ? (
            <button
              type="button"
              onClick={() => onResetAlert(alert.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#1E2638] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t(lang, 'reset')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleAlert(alert.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#1E2638] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition-colors cursor-pointer"
            >
              {alert.active ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>{t(lang, 'pause')}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{t(lang, 'activate')}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteAlert(alert.id)}
            aria-label={t(lang, 'delete')}
            className="p-2 text-slate-400 hover:text-[#F23645] rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0B0E14]">
      <div className="max-w-[1040px] mx-auto px-4 lg:px-8 py-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'navAlerts')}
          </h1>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellPlus className="w-4 h-4" />
            <span>{t(lang, 'createAlert')}</span>
          </button>
        </div>

        {alerts.length === 0 ? (
          <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl bg-slate-50/50 dark:bg-[#121722] py-16 px-6 text-center space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'noAlertsTitle')}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t(lang, 'noAlertsDesc')}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] rounded-lg transition-colors cursor-pointer"
              >
                <BellPlus className="w-4 h-4" />
                <span>{t(lang, 'addFirstAlert')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl bg-white dark:bg-[#121722] overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0F141E] text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'activeAlerts')} ({activeList.length})
              </div>
              {activeList.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'noAlertsTitle')}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                  {activeList.map(renderRow)}
                </div>
              )}
            </div>

            {triggeredList.length > 0 && (
              <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl bg-white dark:bg-[#121722] overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0F141E] text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t(lang, 'triggeredAlerts')} ({triggeredList.length})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                  {triggeredList.map(renderRow)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
