import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlignLeft,
  Calendar,
  CandlestickChart,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ChartSettings, Language } from '../../types/market';
import { t } from '../../i18n/translations';
import { DEFAULT_CHART_SETTINGS } from './ChartCanvas';
import { TradingColorPicker } from './TradingColorPicker';

interface ChartSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ChartSettings;
  onSave: (next: ChartSettings) => void;
  onResetToast?: () => void;
  lang: Language;
}

type CategoryId = 'symbol' | 'status' | 'scales' | 'canvas' | 'trading' | 'alerts' | 'events';

const ColorSwatchBtn: React.FC<{
  value: string;
  onChange: (next: string) => void;
  allowThemeDefault?: boolean;
  lang: Language;
}> = ({ value, onChange, allowThemeDefault, lang }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-9 h-9 rounded-xl border border-slate-300 dark:border-[#2A344B] flex items-center justify-center overflow-hidden shadow-xs cursor-pointer"
        style={
          value
            ? { backgroundColor: value }
            : {
                backgroundImage:
                  'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                backgroundSize: '10px 10px',
                backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
              }
        }
      />
      {open && (
        <div className="absolute z-40 mt-1.5 end-0">
          <TradingColorPicker
            color={value}
            onChange={onChange}
            allowThemeDefault={allowThemeDefault}
            onSelectDefault={() => onChange('')}
            onClose={() => setOpen(false)}
            lang={lang}
            compact
          />
        </div>
      )}
    </div>
  );
};

const CheckboxBox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ checked, onChange }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
      checked
        ? 'bg-[#131722] dark:bg-[#2962FF] border-[#131722] dark:border-[#2962FF] text-white'
        : 'bg-white dark:bg-[#0B0E14] border-slate-300 dark:border-[#2A344B]'
    }`}
  >
    {checked && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
  </button>
);

const SelectPill: React.FC<{
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
}> = ({ value, onChange, options }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="min-w-[140px] max-w-[205px] px-3 py-2 rounded-xl bg-white dark:bg-[#1A2130] border border-slate-200 dark:border-[#263147] text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#2962FF] cursor-pointer"
  >
    {options.map((opt) => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    ))}
  </select>
);

export const ChartSettingsModal: React.FC<ChartSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  onResetToast,
  lang,
}) => {
  const [draft, setDraft] = useState<ChartSettings>(settings);
  const [activePage, setActivePage] = useState<CategoryId | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setActivePage(null);
      setMoreMenuOpen(false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const categories: { id: CategoryId; label: string; icon: React.ReactNode }[] = [
    { id: 'symbol', label: t(lang, 'settingsSymbol'), icon: <CandlestickChart className="w-5 h-5" /> },
    { id: 'status', label: t(lang, 'settingsStatusLine'), icon: <AlignLeft className="w-5 h-5" /> },
    { id: 'scales', label: t(lang, 'settingsScales'), icon: <Activity className="w-5 h-5" /> },
    { id: 'canvas', label: t(lang, 'settingsCanvas'), icon: <Pencil className="w-5 h-5" /> },
    { id: 'trading', label: t(lang, 'settingsTrading'), icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'alerts', label: t(lang, 'settingsAlerts'), icon: <Clock className="w-5 h-5" /> },
    { id: 'events', label: t(lang, 'settingsEvents'), icon: <Calendar className="w-5 h-5" /> },
  ];

  const activeCategory = categories.find((c) => c.id === activePage) ?? null;
  const TrailingArrow = lang === 'ar' ? ChevronLeft : ChevronRight;
  const BackArrow = lang === 'ar' ? ChevronRight : ChevronLeft;

  const updateDraft = <K extends keyof ChartSettings>(key: K, val: ChartSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg h-[92vh] sm:h-[84vh] bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => {
          e.stopPropagation();
          setMoreMenuOpen(false);
        }}
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1E2638] flex items-center justify-between shrink-0">
          {activeCategory ? (
            <button
              type="button"
              onClick={() => setActivePage(null)}
              className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <BackArrow className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              <span>{activeCategory.label}</span>
            </button>
          ) : (
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'settingsModalTitle')}
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Main 7-Row List OR Drill-Down Subpage */}
        <div className="flex-1 overflow-y-auto">
          {activePage === null ? (
            <div className="divide-y divide-slate-100 dark:divide-[#1E2638]">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActivePage(cat.id)}
                  className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-[#18202F] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span className="text-slate-700 dark:text-slate-300">{cat.icon}</span>
                    <span>{cat.label}</span>
                  </span>
                  <TrailingArrow className="w-4 h-4 text-slate-400" />
                </button>
              ))}
            </div>
          ) : (
            <div className="p-5 space-y-6">
              {/* 1. SYMBOL ("رمز") */}
              {activePage === 'symbol' && (
                <>
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'candlesGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'colorByPrevCloseLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.colorBasedOnPrevClose}
                        onChange={(v) => updateDraft('colorBasedOnPrevClose', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showCandleBody}
                          onChange={(v) => updateDraft('showCandleBody', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'bodyLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.upColor}
                          onChange={(c) => updateDraft('upColor', c)}
                          lang={lang}
                        />
                        <ColorSwatchBtn
                          value={draft.downColor}
                          onChange={(c) => updateDraft('downColor', c)}
                          lang={lang}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showCandleBorders}
                          onChange={(v) => updateDraft('showCandleBorders', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'bordersLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.upBorderColor}
                          onChange={(c) => updateDraft('upBorderColor', c)}
                          lang={lang}
                        />
                        <ColorSwatchBtn
                          value={draft.downBorderColor}
                          onChange={(c) => updateDraft('downBorderColor', c)}
                          lang={lang}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showCandleWicks}
                          onChange={(v) => updateDraft('showCandleWicks', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'wickLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.upWickColor}
                          onChange={(c) => updateDraft('upWickColor', c)}
                          lang={lang}
                        />
                        <ColorSwatchBtn
                          value={draft.downWickColor}
                          onChange={(c) => updateDraft('downWickColor', c)}
                          lang={lang}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'dataModificationLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'precisionLabel')}
                      </span>
                      <SelectPill
                        value={draft.pricePrecisionMode}
                        onChange={(v) =>
                          updateDraft(
                            'pricePrecisionMode',
                            v as ChartSettings['pricePrecisionMode']
                          )
                        }
                        options={[
                          { value: 'default', label: t(lang, 'precisionDefault') },
                          { value: '0', label: '1' },
                          { value: '1', label: '1/10' },
                          { value: '2', label: '1/100' },
                          { value: '3', label: '1/1000' },
                          { value: '4', label: '1/10000' },
                          { value: '5', label: '1/100000' },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'timezoneLabel')}
                      </span>
                      <SelectPill
                        value={draft.timezoneOffset}
                        onChange={(v) =>
                          updateDraft('timezoneOffset', v as ChartSettings['timezoneOffset'])
                        }
                        options={[
                          { value: 'local', label: t(lang, 'timezoneLocal') },
                          { value: 'UTC', label: '(UTC) London' },
                          { value: 'UTC+3', label: '(UTC+3) Riyadh / Baghdad' },
                          { value: 'UTC+4', label: '(UTC+4) Dubai' },
                          { value: 'UTC-5', label: '(UTC-5) New York' },
                          { value: 'UTC+1', label: '(UTC+1) Frankfurt' },
                          { value: 'UTC+9', label: '(UTC+9) Tokyo' },
                        ]}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* 2. STATUS LINE ("خط الحالة") */}
              {activePage === 'status' && (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showStatusTitle}
                          onChange={(v) => updateDraft('showStatusTitle', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'statusTitleLabel')}
                        </span>
                      </div>
                      <SelectPill
                        value={draft.statusTitleMode}
                        onChange={(v) =>
                          updateDraft('statusTitleMode', v as ChartSettings['statusTitleMode'])
                        }
                        options={[
                          { value: 'name', label: t(lang, 'statusTitleName') },
                          { value: 'symbol', label: t(lang, 'statusTitleSymbol') },
                          { value: 'desc', label: t(lang, 'statusTitleDesc') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'openMarketStatusLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showOpenMarketStatus}
                        onChange={(v) => updateDraft('showOpenMarketStatus', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'chartValuesLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showStatusLine}
                        onChange={(v) => updateDraft('showStatusLine', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'barChangeValuesLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showBarChange}
                        onChange={(v) => updateDraft('showBarChange', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'volumeStatusLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showVolumeInStatus}
                        onChange={(v) => updateDraft('showVolumeInStatus', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'lastDayChangeLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showLastDayChange}
                        onChange={(v) => updateDraft('showLastDayChange', v)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'indicatorsGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'indTitlesLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showIndicatorTitles}
                        onChange={(v) => updateDraft('showIndicatorTitles', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 ps-5">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'indInputsLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showIndicatorInputs}
                        onChange={(v) => updateDraft('showIndicatorInputs', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'indValuesLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showIndicatorValues}
                        onChange={(v) => updateDraft('showIndicatorValues', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showStatusBg}
                          onChange={(v) => updateDraft('showStatusBg', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'backgroundLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 w-40">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={draft.statusBgOpacity}
                          disabled={!draft.showStatusBg}
                          onChange={(e) => updateDraft('statusBgOpacity', Number(e.target.value))}
                          className="w-full accent-[#2962FF] cursor-pointer"
                        />
                        <span dir="ltr" className="text-[11px] font-mono-tabular text-slate-500 w-8 text-end">
                          {draft.statusBgOpacity}%
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* 3. SCALES AND LINES ("المقاييس والخطوط") */}
              {activePage === 'scales' && (
                <>
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'priceScaleGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'currencyUnitLabel')}
                      </span>
                      <SelectPill
                        value={draft.currencyUnitDisplay}
                        onChange={(v) =>
                          updateDraft(
                            'currencyUnitDisplay',
                            v as ChartSettings['currencyUnitDisplay']
                          )
                        }
                        options={[
                          { value: 'always', label: t(lang, 'alwaysVisibleOpt') },
                          { value: 'hover', label: t(lang, 'hoverVisibleOpt') },
                          { value: 'hidden', label: t(lang, 'hiddenOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'scaleModesLabel')}
                      </span>
                      <SelectPill
                        value={draft.scaleModesVisibility}
                        onChange={(v) =>
                          updateDraft(
                            'scaleModesVisibility',
                            v as ChartSettings['scaleModesVisibility']
                          )
                        }
                        options={[
                          { value: 'always', label: t(lang, 'alwaysVisibleOpt') },
                          { value: 'hover', label: t(lang, 'hoverVisibleOpt') },
                          { value: 'hidden', label: t(lang, 'hiddenOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'lockPriceBarRatioLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.lockPriceToBarRatio}
                        onChange={(v) => updateDraft('lockPriceToBarRatio', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'scalesPlacementLabel')}
                      </span>
                      <SelectPill
                        value={draft.scalePlacement}
                        onChange={(v) =>
                          updateDraft('scalePlacement', v as ChartSettings['scalePlacement'])
                        }
                        options={[
                          { value: 'auto', label: t(lang, 'placementAuto') },
                          { value: 'right', label: t(lang, 'placementRight') },
                          { value: 'left', label: t(lang, 'placementLeft') },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'priceLabelsGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'noOverlapLabels')}
                      </span>
                      <CheckboxBox
                        checked={draft.noOverlappingLabels}
                        onChange={(v) => updateDraft('noOverlappingLabels', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'plusButtonLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showPlusButton}
                        onChange={(v) => updateDraft('showPlusButton', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'countdownLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showCountdown}
                        onChange={(v) => updateDraft('showCountdown', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'settingsSymbol')}
                      </span>
                      <SelectPill
                        value={draft.symbolLabelMode}
                        onChange={(v) =>
                          updateDraft('symbolLabelMode', v as ChartSettings['symbolLabelMode'])
                        }
                        options={[
                          { value: 'value_line', label: t(lang, 'symbolValueLineOpt') },
                          { value: 'value', label: t(lang, 'symbolValueOnlyOpt') },
                          { value: 'hidden', label: t(lang, 'hiddenOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'indFinancialsLabel')}
                      </span>
                      <SelectPill
                        value={draft.indicatorScaleLabels}
                        onChange={(v) =>
                          updateDraft(
                            'indicatorScaleLabels',
                            v as ChartSettings['indicatorScaleLabels']
                          )
                        }
                        options={[
                          { value: 'value', label: t(lang, 'symbolValueOnlyOpt') },
                          { value: 'hidden', label: t(lang, 'hiddenOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showHighLowTags}
                          onChange={(v) => updateDraft('showHighLowTags', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'highLowLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.highTagColor}
                          onChange={(c) => updateDraft('highTagColor', c)}
                          allowThemeDefault
                          lang={lang}
                        />
                        <ColorSwatchBtn
                          value={draft.lowTagColor}
                          onChange={(c) => updateDraft('lowTagColor', c)}
                          allowThemeDefault
                          lang={lang}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showBidAsk}
                          onChange={(v) => updateDraft('showBidAsk', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'bidAskLabel')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.askColor}
                          onChange={(c) => updateDraft('askColor', c)}
                          lang={lang}
                        />
                        <ColorSwatchBtn
                          value={draft.bidColor}
                          onChange={(c) => updateDraft('bidColor', c)}
                          lang={lang}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'timeScaleGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'dayOfWeekLabels')}
                      </span>
                      <CheckboxBox
                        checked={draft.showDayOfWeekOnLabels}
                        onChange={(v) => updateDraft('showDayOfWeekOnLabels', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'dateFormatLabel')}
                      </span>
                      <SelectPill
                        value={draft.dateFormat}
                        onChange={(v) =>
                          updateDraft('dateFormat', v as ChartSettings['dateFormat'])
                        }
                        options={[
                          { value: 'dd MMM yy', label: '29 Sep 26' },
                          { value: 'yyyy-MM-dd', label: '2026-09-29' },
                          { value: 'MM/dd/yyyy', label: '09/29/2026' },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'hoursFormatLabel')}
                      </span>
                      <SelectPill
                        value={draft.timeFormat}
                        onChange={(v) =>
                          updateDraft('timeFormat', v as ChartSettings['timeFormat'])
                        }
                        options={[
                          { value: '12h', label: t(lang, 'hours12') },
                          { value: '24h', label: t(lang, 'hours24') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'preserveLeftEdgeLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.preserveLeftEdge}
                        onChange={(v) => updateDraft('preserveLeftEdge', v)}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* 4. CANVAS ("لوحة") */}
              {activePage === 'canvas' && (
                <>
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'canvasBasicStylesLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'backgroundLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.canvasBgColor1}
                          onChange={(c) => updateDraft('canvasBgColor1', c)}
                          allowThemeDefault
                          lang={lang}
                        />
                        {draft.canvasBgType === 'gradient' && (
                          <ColorSwatchBtn
                            value={draft.canvasBgColor2}
                            onChange={(c) => updateDraft('canvasBgColor2', c)}
                            allowThemeDefault
                            lang={lang}
                          />
                        )}
                        <SelectPill
                          value={draft.canvasBgType}
                          onChange={(v) =>
                            updateDraft('canvasBgType', v as ChartSettings['canvasBgType'])
                          }
                          options={[
                            { value: 'solid', label: t(lang, 'bgSolidOpt') },
                            { value: 'gradient', label: t(lang, 'bgGradientOpt') },
                          ]}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showVertGrid && draft.showGrid}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              showVertGrid: v,
                              showGrid: v || prev.showHorzGrid,
                            }))
                          }
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'vertGridLinesLabel')}
                        </span>
                      </div>
                      <ColorSwatchBtn
                        value={draft.vertGridColor}
                        onChange={(c) => updateDraft('vertGridColor', c)}
                        allowThemeDefault
                        lang={lang}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showHorzGrid && draft.showGrid}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              showHorzGrid: v,
                              showGrid: v || prev.showVertGrid,
                            }))
                          }
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'horzGridLinesLabel')}
                        </span>
                      </div>
                      <ColorSwatchBtn
                        value={draft.horzGridColor}
                        onChange={(c) => updateDraft('horzGridColor', c)}
                        allowThemeDefault
                        lang={lang}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'crosshairLabel')}
                      </span>
                      <ColorSwatchBtn
                        value={draft.crosshairColor}
                        onChange={(c) => updateDraft('crosshairColor', c)}
                        allowThemeDefault
                        lang={lang}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showWatermark}
                          onChange={(v) => updateDraft('showWatermark', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'watermarkLabel')}
                        </span>
                      </div>
                      <ColorSwatchBtn
                        value={draft.watermarkColor}
                        onChange={(c) => updateDraft('watermarkColor', c)}
                        allowThemeDefault
                        lang={lang}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showDragonBackdrop ?? true}
                          onChange={(v) => updateDraft('showDragonBackdrop', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'dragonBackdropLabel')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'scalesGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'textLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <ColorSwatchBtn
                          value={draft.scaleTextColor}
                          onChange={(c) => updateDraft('scaleTextColor', c)}
                          allowThemeDefault
                          lang={lang}
                        />
                        <SelectPill
                          value={String(draft.scaleFontSize)}
                          onChange={(v) => updateDraft('scaleFontSize', Number(v))}
                          options={[10, 11, 12, 13, 14, 16].map((sz) => ({
                            value: String(sz),
                            label: String(sz),
                          }))}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'linesLabel')}
                      </span>
                      <ColorSwatchBtn
                        value={draft.scaleLineColor}
                        onChange={(c) => updateDraft('scaleLineColor', c)}
                        allowThemeDefault
                        lang={lang}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'buttonsGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'navigationLabel')}
                      </span>
                      <SelectPill
                        value={draft.navButtonsMode}
                        onChange={(v) =>
                          updateDraft('navButtonsMode', v as ChartSettings['navButtonsMode'])
                        }
                        options={[
                          { value: 'always', label: t(lang, 'alwaysVisibleOpt') },
                          { value: 'hover', label: t(lang, 'hoverVisibleOpt') },
                          { value: 'never', label: t(lang, 'neverOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'paneLabel')}
                      </span>
                      <SelectPill
                        value={draft.paneButtonsMode}
                        onChange={(v) =>
                          updateDraft('paneButtonsMode', v as ChartSettings['paneButtonsMode'])
                        }
                        options={[
                          { value: 'always', label: t(lang, 'alwaysVisibleOpt') },
                          { value: 'hover', label: t(lang, 'hoverVisibleOpt') },
                          { value: 'never', label: t(lang, 'neverOpt') },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'marginsGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'marginTopLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={draft.marginTopPct}
                          onChange={(e) =>
                            updateDraft(
                              'marginTopPct',
                              Math.max(0, Math.min(40, Number(e.target.value) || 0))
                            )
                          }
                          className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-[#1A2130] border border-slate-200 dark:border-[#263147] text-xs font-mono-tabular text-center"
                        />
                        <span className="text-xs text-slate-500 w-10">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'marginBottomLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={draft.marginBottomPct}
                          onChange={(e) =>
                            updateDraft(
                              'marginBottomPct',
                              Math.max(0, Math.min(40, Number(e.target.value) || 0))
                            )
                          }
                          className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-[#1A2130] border border-slate-200 dark:border-[#263147] text-xs font-mono-tabular text-center"
                        />
                        <span className="text-xs text-slate-500 w-10">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'marginRightLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={draft.marginRightBars}
                          onChange={(e) =>
                            updateDraft(
                              'marginRightBars',
                              Math.max(0, Math.min(50, Number(e.target.value) || 0))
                            )
                          }
                          className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-[#1A2130] border border-slate-200 dark:border-[#263147] text-xs font-mono-tabular text-center"
                        />
                        <span className="text-[11px] text-slate-500 w-16 leading-tight">
                          {t(lang, 'barsUnitLabel')}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* 5. TRADING ("تداول") */}
              {activePage === 'trading' && (
                <>
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'generalGroupLabel')}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'oneClickTradeLabel')}
                        </span>
                        <CheckboxBox
                          checked={draft.showQuickTrade}
                          onChange={(v) => updateDraft('showQuickTrade', v)}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t(lang, 'oneClickTradeDesc')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'rejectionOnlyLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showRejectionOnly}
                        onChange={(v) => updateDraft('showRejectionOnly', v)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'appearanceGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'positionsOrdersLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showPositions}
                        onChange={(v) => updateDraft('showPositions', v)}
                      />
                    </div>

                    <div className="space-y-1 ps-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'reversePositionBtnLabel')}
                        </span>
                        <CheckboxBox
                          checked={draft.showReversePositionBtn}
                          onChange={(v) => updateDraft('showReversePositionBtn', v)}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t(lang, 'reversePositionBtnDesc')}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'tradingControlsLabel')}
                        </span>
                        <SelectPill
                          value={draft.tradingControlsMode}
                          onChange={(v) =>
                            updateDraft(
                              'tradingControlsMode',
                              v as ChartSettings['tradingControlsMode']
                            )
                          }
                          options={[
                            { value: 'always', label: t(lang, 'alwaysVisibleOpt') },
                            { value: 'hover', label: t(lang, 'hoverVisibleOpt') },
                            { value: 'never', label: t(lang, 'neverOpt') },
                          ]}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t(lang, 'tradingControlsDesc')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showPnL}
                          onChange={(v) => updateDraft('showPnL', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'pnlValueLabel')}
                        </span>
                      </div>
                      <SelectPill
                        value={draft.pnlDisplayMode}
                        onChange={(v) =>
                          updateDraft('pnlDisplayMode', v as ChartSettings['pnlDisplayMode'])
                        }
                        options={[
                          { value: 'money', label: t(lang, 'pnlMoneyOpt') },
                          { value: 'ticks', label: t(lang, 'pnlTicksOpt') },
                          { value: 'percent', label: t(lang, 'pnlPercentOpt') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'executionsLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showExecutionMarkers}
                        onChange={(v) => updateDraft('showExecutionMarkers', v)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'bracketsLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.showBrackets}
                        onChange={(v) => updateDraft('showBrackets', v)}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* 6. ALERTS ("تنبيهات") */}
              {activePage === 'alerts' && (
                <>
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'chartLineVisLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckboxBox
                          checked={draft.showAlerts}
                          onChange={(v) => updateDraft('showAlerts', v)}
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {t(lang, 'alertLinesLabel')}
                        </span>
                      </div>
                      <ColorSwatchBtn
                        value={draft.alertLineColor}
                        onChange={(c) => updateDraft('alertLineColor', c)}
                        lang={lang}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'activeAlertsOnlyLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.activeAlertsOnly}
                        onChange={(v) => updateDraft('activeAlertsOnly', v)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-[#1E2638] pt-5 space-y-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t(lang, 'notificationsGroupLabel')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'autoHideToastLabel')}
                      </span>
                      <CheckboxBox
                        checked={draft.autoHideToast}
                        onChange={(v) => updateDraft('autoHideToast', v)}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* 7. EVENTS ("أحداث") */}
              {activePage === 'events' && (
                <div className="space-y-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t(lang, 'settingsEvents')}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {t(lang, 'ideasEventLabel')}
                    </span>
                    <CheckboxBox
                      checked={draft.showIdeasOnChart}
                      onChange={(v) => updateDraft('showIdeasOnChart', v)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CheckboxBox
                        checked={draft.showSessionBreaks}
                        onChange={(v) => updateDraft('showSessionBreaks', v)}
                      />
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'sessionBreaksLabel')}
                      </span>
                    </div>
                    <ColorSwatchBtn
                      value={draft.sessionBreakColor}
                      onChange={(c) => updateDraft('sessionBreakColor', c)}
                      lang={lang}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {t(lang, 'economicEventsLabel')}
                    </span>
                    <CheckboxBox
                      checked={draft.showEconomicEvents}
                      onChange={(v) => updateDraft('showEconomicEvents', v)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 ps-4">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {t(lang, 'upcomingEventsOnlyLabel')}
                    </span>
                    <CheckboxBox
                      checked={draft.showUpcomingEventsOnly}
                      onChange={(v) => updateDraft('showUpcomingEventsOnly', v)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CheckboxBox
                        checked={draft.showEventBreaks}
                        onChange={(v) => updateDraft('showEventBreaks', v)}
                      />
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {t(lang, 'eventBreaksLabel')}
                      </span>
                    </div>
                    <ColorSwatchBtn
                      value={draft.eventBreakColor}
                      onChange={(c) => updateDraft('eventBreakColor', c)}
                      lang={lang}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {t(lang, 'latestNewsLabel')}
                    </span>
                    <CheckboxBox
                      checked={draft.showLatestNewsOnChart}
                      onChange={(v) => updateDraft('showLatestNewsOnChart', v)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom OK / Cancel / More (...) Footer matching Video */}
        <div className="relative px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-6 py-2.5 rounded-xl bg-[#131722] dark:bg-[#2962FF] hover:opacity-95 text-white text-sm font-bold cursor-pointer"
            >
              {t(lang, 'applySettings')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-[#2A344B] text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2130] cursor-pointer"
            >
              {t(lang, 'cancel')}
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              aria-label={t(lang, 'moreOptions')}
              onClick={(e) => {
                e.stopPropagation();
                setMoreMenuOpen((v) => !v);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#242E42] bg-slate-50 dark:bg-[#1A2130] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#232D42] cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {moreMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full end-0 mb-2 w-56 p-1.5 rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] shadow-2xl z-40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...DEFAULT_CHART_SETTINGS });
                    setMoreMenuOpen(false);
                    onResetToast?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#2962FF]" />
                  <span>{t(lang, 'resetDefaultsAction')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
