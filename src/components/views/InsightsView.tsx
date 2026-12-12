import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Language } from '../../types/market';
import { ECONOMIC_EVENTS, MARKET_INSIGHTS, SYMBOLS_CATALOG } from '../../services/marketData';
import { t } from '../../i18n/translations';

interface InsightsViewProps {
  onOpenChart: (symbol: string) => void;
  lang: Language;
}

export const InsightsView: React.FC<InsightsViewProps> = ({ onOpenChart, lang }) => {
  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0B0E14]">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Market Technical Briefs */}
        <section className="lg:col-span-7 space-y-4">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'marketBriefs')}
          </h1>

          <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl bg-white dark:bg-[#121722] divide-y divide-slate-200 dark:divide-[#1E2638]">
            {MARKET_INSIGHTS.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'noResults')}
              </div>
            ) : (
              MARKET_INSIGHTS.map((item) => {
                const meta = SYMBOLS_CATALOG.find((s) => s.symbol === item.symbol);
                return (
                  <article
                    key={item.id}
                    onClick={() => onOpenChart(item.symbol)}
                    className="p-5 hover:bg-slate-50 dark:hover:bg-[#18202F] transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span dir="ltr" className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {meta?.displaySymbol ?? item.symbol}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{lang === 'ar' ? item.categoryAr : item.categoryEn}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono-tabular">
                          {item.timeframe}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            item.bias === 'bullish'
                              ? 'text-[#089981]'
                              : item.bias === 'bearish'
                                ? 'text-[#F23645]'
                                : 'text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {t(lang, item.bias)}
                        </span>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </h2>

                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {lang === 'ar' ? item.summaryAr : item.summaryEn}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Economic Calendar */}
        <section className="lg:col-span-5 space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'economicCalendar')}
          </h2>

          <div className="border border-slate-200 dark:border-[#1E2638] rounded-xl bg-white dark:bg-[#121722] overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0F141E] text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوقت' : 'Time'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحدث' : 'Event'}</th>
                  <th className="py-3 px-4 text-end">{t(lang, 'actual')}</th>
                  <th className="py-3 px-4 text-end">{t(lang, 'forecast')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                {ECONOMIC_EVENTS.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#18202F] transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div dir="ltr" className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {ev.time}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ev.currency}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {lang === 'ar' ? ev.titleAr : ev.titleEn}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 font-medium ${
                          ev.impact === 'high'
                            ? 'text-[#F23645]'
                            : ev.impact === 'medium'
                              ? 'text-amber-500'
                              : 'text-slate-400'
                        }`}
                      >
                        {ev.impact === 'high'
                          ? t(lang, 'impactHigh')
                          : ev.impact === 'medium'
                            ? t(lang, 'impactMedium')
                            : t(lang, 'impactLow')}
                      </div>
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 text-end font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                    >
                      {ev.actual}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 text-end font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      {ev.forecast}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
