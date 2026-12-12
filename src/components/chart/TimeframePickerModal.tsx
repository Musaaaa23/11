import React, { useState } from 'react';
import { Calendar, Search, Star, Trash2, X } from 'lucide-react';
import type { Language, Timeframe } from '../../types/market';
import { formatTimeframeShort, t } from '../../i18n/translations';

export type DateRangePresetId = '1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '5Y' | 'ALL';

interface TimeframePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTimeframe: Timeframe;
  favoriteTimeframes: Timeframe[];
  customTimeframes: Timeframe[];
  onSelectTimeframe: (tf: Timeframe) => void;
  onToggleFavoriteTimeframe: (tf: Timeframe) => void;
  onAddCustomTimeframe: (tf: Timeframe) => void;
  onRemoveCustomTimeframe: (tf: Timeframe) => void;
  onSelectDateRange: (preset: DateRangePresetId) => void;
  onGoToTimestamp: (unixSec: number) => void;
  initialGoToOpen?: boolean;
  lang: Language;
}

const SECONDS_FRAMES: Timeframe[] = ['1s', '5s', '10s', '15s', '30s', '45s'];
const MINUTES_FRAMES: Timeframe[] = ['1m', '2m', '3m', '5m', '10m', '15m', '30m', '45m'];
const HOURS_FRAMES: Timeframe[] = ['1H', '2H', '3H', '4H'];
const DAYS_FRAMES: Timeframe[] = ['1D', '1W', '1M', '3M', '6M', '12M'];

export const TimeframePickerModal: React.FC<TimeframePickerModalProps> = ({
  isOpen,
  onClose,
  activeTimeframe,
  favoriteTimeframes,
  customTimeframes,
  onSelectTimeframe,
  onToggleFavoriteTimeframe,
  onAddCustomTimeframe,
  onRemoveCustomTimeframe,
  onSelectDateRange,
  onGoToTimestamp,
  initialGoToOpen = false,
  lang,
}) => {
  const [customOpen, setCustomOpen] = useState(false);
  const [customVal, setCustomVal] = useState('2');
  const [customUnit, setCustomUnit] = useState<'s' | 'm' | 'H' | 'D' | 'W' | 'M'>('H');
  const [goToOpen, setGoToOpen] = useState(initialGoToOpen);
  const [goToDateStr, setGoToDateStr] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });

  React.useEffect(() => {
    if (isOpen) {
      setGoToOpen(initialGoToOpen);
    }
  }, [isOpen, initialGoToOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const dateRanges: { id: DateRangePresetId; label: string }[] = [
    { id: '1D', label: t(lang, 'rangeDay') },
    { id: '5D', label: t(lang, 'range5Days') },
    { id: '1M', label: t(lang, 'range1Month') },
    { id: '3M', label: t(lang, 'range3Months') },
    { id: '6M', label: t(lang, 'range6Months') },
    { id: 'YTD', label: t(lang, 'rangeYtd') },
    { id: '1Y', label: t(lang, 'range1Year') },
    { id: '5Y', label: t(lang, 'range5Years') },
    { id: 'ALL', label: t(lang, 'rangeAll') },
  ];

  const categories: { id: string; label: string; items: Timeframe[]; isCustom?: boolean }[] = [
    ...(favoriteTimeframes.length > 0
      ? [{ id: 'favorites', label: t(lang, 'tfFavorites'), items: favoriteTimeframes }]
      : []),
    { id: 'seconds', label: t(lang, 'tfSeconds'), items: SECONDS_FRAMES },
    { id: 'minutes', label: t(lang, 'tfMinutes'), items: MINUTES_FRAMES },
    { id: 'hours', label: t(lang, 'tfHours'), items: HOURS_FRAMES },
    { id: 'days', label: t(lang, 'tfDays'), items: DAYS_FRAMES },
    ...(customTimeframes.length > 0
      ? [{ id: 'custom', label: t(lang, 'tfCustom'), items: customTimeframes, isCustom: true }]
      : []),
  ];

  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.max(1, Math.min(999, Math.round(Number(customVal) || 1)));
    const tf = `${n}${customUnit}` as Timeframe;
    onAddCustomTimeframe(tf);
    onSelectTimeframe(tf);
    setCustomOpen(false);
    onClose();
  };

  const handleGoToSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ts = Math.floor(new Date(goToDateStr).getTime() / 1000);
    if (Number.isFinite(ts)) {
      onGoToTimestamp(ts);
      setGoToOpen(false);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[86vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Grabber Bar */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-5">
          {/* Date Range Section ("المدى الزمني") */}
          <div className="space-y-2.5 pt-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'dateRangeSectionTitle')}
            </h3>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {dateRanges.map((dr) => (
                <button
                  key={dr.id}
                  type="button"
                  onClick={() => {
                    onSelectDateRange(dr.id);
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1A2130] hover:bg-slate-200 dark:hover:bg-[#232D42] text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {dr.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGoToOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  goToOpen
                    ? 'bg-[#2962FF] text-white'
                    : 'bg-slate-100 dark:bg-[#1A2130] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#232D42]'
                }`}
              >
                <Search className="w-4 h-4" />
                <span>{t(lang, 'goToDateBtn')}</span>
              </button>
            </div>

            {goToOpen && (
              <form
                onSubmit={handleGoToSubmit}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#2962FF] shrink-0" />
                  <input
                    type="date"
                    min="2000-01-01"
                    value={goToDateStr}
                    onChange={(e) => setGoToDateStr(e.target.value)}
                    className="flex-1 bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-[#2962FF] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t(lang, 'goToDateApply')}
                  </button>
                </div>
                <div dir="ltr" className="flex items-center gap-1.5 flex-wrap">
                  {(['2003-06-02', '2008-09-15', '2011-09-06', '2015-12-03', '2020-08-07', '2024-04-12'] as const).map(
                    (presetDate) => (
                      <button
                        key={presetDate}
                        type="button"
                        onClick={() => {
                          setGoToDateStr(presetDate);
                          const ts = Math.floor(new Date(presetDate).getTime() / 1000);
                          if (Number.isFinite(ts)) {
                            onGoToTimestamp(ts);
                            setGoToOpen(false);
                            onClose();
                          }
                        }}
                        className="px-2 py-1 rounded-md bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] hover:border-[#2962FF] text-[11px] font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {presetDate.slice(0, 4)}
                      </button>
                    )
                  )}
                </div>
              </form>
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-[#1E2638]" />

          {/* Timeframe Categories ("الفاصل الزمني") */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'timeframeSectionTitle')}
            </h3>

            {categories.map((cat) => (
              <div key={cat.id} className="space-y-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {cat.label}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {cat.items.map((tf) => {
                    const isActive = tf === activeTimeframe;
                    const isFav = favoriteTimeframes.includes(tf);
                    return (
                      <div key={`${cat.id}-${tf}`} className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTimeframe(tf);
                            onClose();
                          }}
                          className={`relative min-w-[74px] px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#131722] dark:bg-[#2962FF] text-white shadow-sm'
                              : 'bg-slate-100 dark:bg-[#1A2130] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#232D42]'
                          }`}
                        >
                          <span className="inline-block px-1">
                            {formatTimeframeShort(tf, lang)}
                          </span>
                        </button>

                        {/* Star Favorite Toggle Badge (top corner) */}
                        <button
                          type="button"
                          aria-label="Toggle favorite timeframe"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteTimeframe(tf);
                          }}
                          className="absolute -top-1 end-0.5 p-1 rounded-full cursor-pointer"
                        >
                          <Star
                            className={`w-3.5 h-3.5 transition-colors ${
                              isFav
                                ? 'text-amber-400 fill-amber-400 drop-shadow-sm'
                                : isActive
                                  ? 'text-white/40 hover:text-amber-300'
                                  : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                            }`}
                          />
                        </button>

                        {/* Remove button on custom timeframes */}
                        {cat.isCustom && (
                          <button
                            type="button"
                            aria-label="Remove custom timeframe"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveCustomTimeframe(tf);
                            }}
                            className="absolute -bottom-1 end-0.5 p-0.5 rounded-full bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Inline Custom Timeframe Creator */}
          {customOpen && (
            <form
              onSubmit={handleAddCustomSubmit}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'addCustomTimeframeBtn')}
                </span>
                <button
                  type="button"
                  onClick={() => setCustomOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {t(lang, 'customTfValueLabel')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={customVal}
                    onChange={(e) => setCustomVal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {t(lang, 'customTfUnitLabel')}
                  </label>
                  <select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value as typeof customUnit)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="s">{t(lang, 'tfSeconds')}</option>
                    <option value="m">{t(lang, 'tfMinutes')}</option>
                    <option value="H">{t(lang, 'tfHours')}</option>
                    <option value="D">{t(lang, 'tfDays')}</option>
                    <option value="W">{lang === 'ar' ? 'أسابيع' : 'Weeks'}</option>
                    <option value="M">{lang === 'ar' ? 'شهور' : 'Months'}</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold cursor-pointer"
              >
                {t(lang, 'customTfAddBtn')}
              </button>
            </form>
          )}
        </div>

        {/* Sticky Bottom CTA ("إضافة فاصل زمني مخصص") */}
        <div className="p-4 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] shrink-0">
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            className="w-full py-3.5 rounded-2xl bg-[#131722] dark:bg-[#2962FF] hover:opacity-95 text-white text-sm font-bold transition-opacity cursor-pointer"
          >
            {t(lang, 'addCustomTimeframeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
