import React, { useState } from 'react';
import {
  Activity,
  BellPlus,
  Camera,
  CandlestickChart,
  CloudUpload,
  Code2,
  FastForward,
  Gauge,
  Grid2x2,
  Info,
  Layers,
  LayoutGrid,
  Lightbulb,
  PlusCircle,
  RotateCcw,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ChartType, IndicatorConfig, Language, LayoutMode } from '../../types/market';
import { t } from '../../i18n/translations';

interface ChartHubSheetProps {
  isOpen: boolean;
  onClose: () => void;
  chartType: ChartType;
  indicators: IndicatorConfig;
  layoutMode: LayoutMode;
  compareSymbol: string | null | undefined;
  onSelectChartType: (ct: ChartType) => void;
  onToggleIndicator: (key: keyof IndicatorConfig) => void;
  onApplyTemplate: (preset: IndicatorConfig) => void;
  onSelectLayout: (mode: LayoutMode) => void;
  onOpenSettings: () => void;
  onSaveLayout: () => void;
  onResetView: () => void;
  onExportPng: () => void;
  onOpenPaperTrading: () => void;
  onOpenComparePicker: () => void;
  onClearCompare: () => void;
  onStartReplay: () => void;
  onOpenAlerts: () => void;
  onOpenObjectTree: () => void;
  onOpenSymbolInfo: () => void;
  onOpenIndicatorsModal?: () => void;
  onOpenTechnicalsModal?: () => void;
  onOpenPineEditor?: () => void;
  onOpenPublishAnalysis?: () => void;
  lang: Language;
}

export const ChartHubSheet: React.FC<ChartHubSheetProps> = ({
  isOpen,
  onClose,
  chartType,
  indicators,
  layoutMode,
  compareSymbol,
  onSelectChartType,
  onToggleIndicator,
  onApplyTemplate,
  onSelectLayout,
  onOpenSettings,
  onSaveLayout,
  onResetView,
  onExportPng,
  onOpenPaperTrading,
  onOpenComparePicker,
  onClearCompare,
  onStartReplay,
  onOpenAlerts,
  onOpenObjectTree,
  onOpenSymbolInfo,
  onOpenIndicatorsModal,
  onOpenTechnicalsModal,
  onOpenPineEditor,
  onOpenPublishAnalysis,
  lang,
}) => {
  const [subPanel, setSubPanel] = useState<'main' | 'indicators' | 'chartType' | 'templates' | 'layout'>('main');

  React.useEffect(() => {
    if (isOpen) setSubPanel('main');
  }, [isOpen]);

  if (!isOpen) return null;

  const chartTypes: { id: ChartType; label: string }[] = [
    { id: 'candles', label: t(lang, 'candles') },
    { id: 'hollow', label: t(lang, 'hollow') },
    { id: 'bars', label: t(lang, 'bars') },
    { id: 'heikin', label: t(lang, 'heikin') },
    { id: 'line', label: t(lang, 'line') },
    { id: 'area', label: t(lang, 'area') },
  ];

  const layouts: { id: LayoutMode; label: string }[] = [
    { id: 'single', label: t(lang, 'layoutSingle') },
    { id: 'split-h', label: t(lang, 'layoutSplitH') },
    { id: 'split-v', label: t(lang, 'layoutSplitV') },
    { id: 'quad', label: t(lang, 'layoutQuad') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-5 max-h-[86vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {subPanel === 'main'
              ? t(lang, 'chartHubTitle')
              : subPanel === 'indicators'
                ? t(lang, 'indicators')
                : subPanel === 'chartType'
                  ? t(lang, 'chartStyle')
                  : subPanel === 'templates'
                    ? t(lang, 'indicatorTemplates')
                    : t(lang, 'layoutMode')}
          </h2>
          {subPanel !== 'main' ? (
            <button
              type="button"
              onClick={() => setSubPanel('main')}
              className="px-3 py-1 rounded-lg text-xs font-semibold text-[#2962FF] bg-[#2962FF]/10 cursor-pointer"
            >
              {t(lang, 'chartHubTitle')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {subPanel === 'main' && (
          <>
            {/* Top 6 Quick Chart Tiles */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setSubPanel('layout')}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <Grid2x2 className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'layoutMode')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <Settings className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'chartSettingsTitle')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSaveLayout();
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <CloudUpload className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'saveLayout')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetView();
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'resetZoom')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onExportPng();
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <Camera className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'snapshot')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSymbolInfo();
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/60 hover:border-[#2962FF] transition-colors cursor-pointer"
              >
                <Info className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 text-center">
                  {t(lang, 'symbolInfo')}
                </span>
              </button>
            </div>

            {/* Prominent Trade CTA Card */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPaperTrading();
              }}
              className="w-full py-3.5 px-4 rounded-2xl border-2 border-[#2962FF]/70 bg-[#2962FF]/5 hover:bg-[#2962FF]/10 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <TrendingUp className="w-5 h-5 text-[#2962FF]" />
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {t(lang, 'tradeWithBroker')}
              </span>
            </button>

            {/* Tools Grid Section */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t(lang, 'hubToolsSection')}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (compareSymbol) {
                      onClearCompare();
                    } else {
                      onClose();
                      onOpenComparePicker();
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl border cursor-pointer ${
                    compareSymbol
                      ? 'bg-[#2962FF]/10 border-[#2962FF] text-[#2962FF]'
                      : 'bg-slate-50 dark:bg-[#0B0E14] border-slate-200/80 dark:border-[#1E2638] text-slate-800 dark:text-slate-200 hover:border-[#2962FF]'
                  }`}
                >
                  <PlusCircle className="w-5 h-5" />
                  <span className="text-xs font-semibold">
                    {compareSymbol ? `${t(lang, 'clearCompare')} (${compareSymbol})` : t(lang, 'compareSymbol')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onOpenIndicatorsModal) {
                      onClose();
                      onOpenIndicatorsModal();
                    } else {
                      setSubPanel('indicators');
                    }
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <Activity className="w-5 h-5 text-[#2962FF]" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'indicators')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartReplay();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <FastForward className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'barReplay')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAlerts();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <BellPlus className="w-5 h-5 text-amber-500" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'navAlerts')}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenObjectTree();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 text-center">
                    {t(lang, 'objectTree')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPanel('chartType')}
                  className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <CandlestickChart className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 text-center">
                    {t(lang, 'chartStyle')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPanel('templates')}
                  className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <LayoutGrid className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 text-center">
                    {t(lang, 'indicatorTemplates')}
                  </span>
                </button>
              </div>
            </div>

            {/* Info Section */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t(lang, 'hubInfoSection')}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSymbolInfo();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <Info className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'symbolInfo')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenTechnicalsModal) onOpenTechnicalsModal();
                    else if (onOpenIndicatorsModal) onOpenIndicatorsModal();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                >
                  <Gauge className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'technicalsSummaryLabel')}
                  </span>
                </button>
              </div>
            </div>

            {/* More Section: Pine Editor & Publish Analysis (matches Screenshot 1) */}
            {(onOpenPineEditor || onOpenPublishAnalysis) && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t(lang, 'hubMoreSection')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {onOpenPineEditor && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPineEditor();
                      }}
                      className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-[#2962FF]/10 border border-[#2962FF]/40 hover:border-[#2962FF] cursor-pointer"
                    >
                      <Code2 className="w-5 h-5 text-[#2962FF]" />
                      <span className="text-xs font-bold text-[#2962FF] text-center">
                        {t(lang, 'pineEditorTitle')}
                      </span>
                    </button>
                  )}

                  {onOpenPublishAnalysis && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPublishAnalysis();
                      }}
                      className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] hover:border-[#2962FF] cursor-pointer"
                    >
                      <Lightbulb className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 text-center">
                        {t(lang, 'publishAnalysisBtn')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {subPanel === 'indicators' && (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { key: 'sma20', label: 'SMA (20)' },
                { key: 'ema50', label: 'EMA (50)' },
                { key: 'ema200', label: 'EMA (200)' },
                { key: 'bollinger', label: 'Bollinger (20,2)' },
                { key: 'vwap', label: 'VWAP' },
                { key: 'supertrend', label: 'Supertrend (10,3)' },
                { key: 'volume', label: t(lang, 'volume') },
                { key: 'rsi', label: 'RSI (14)' },
                { key: 'macd', label: 'MACD (12,26,9)' },
                { key: 'stochRsi', label: 'StochRSI (14,3,3)' },
                { key: 'atr', label: 'ATR (14)' },
              ] as const
            ).map((ind) => (
              <button
                key={ind.key}
                type="button"
                onClick={() => onToggleIndicator(ind.key)}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-start cursor-pointer ${
                  indicators[ind.key]
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-300'
                }`}
              >
                {ind.label}
              </button>
            ))}
          </div>
        )}

        {subPanel === 'chartType' && (
          <div className="grid grid-cols-2 gap-2">
            {chartTypes.map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => {
                  onSelectChartType(ct.id);
                  onClose();
                }}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-start cursor-pointer ${
                  chartType === ct.id
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-300'
                }`}
              >
                {ct.label}
              </button>
            ))}
          </div>
        )}

        {subPanel === 'layout' && (
          <div className="grid grid-cols-2 gap-2">
            {layouts.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  onSelectLayout(l.id);
                  onClose();
                }}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-start cursor-pointer ${
                  layoutMode === l.id
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] text-slate-700 dark:text-slate-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}

        {subPanel === 'templates' && (
          <div className="space-y-2">
            {[
              {
                label: t(lang, 'templateSwing'),
                preset: { sma20: false, ema50: true, ema200: true, bollinger: false, vwap: false, supertrend: true, volume: true, rsi: true, macd: false, stochRsi: false, atr: false },
              },
              {
                label: t(lang, 'templateMomentum'),
                preset: { sma20: true, ema50: false, ema200: false, bollinger: false, vwap: true, supertrend: false, volume: true, rsi: false, macd: true, stochRsi: true, atr: false },
              },
              {
                label: t(lang, 'templateBollinger'),
                preset: { sma20: false, ema50: false, ema200: false, bollinger: true, vwap: false, supertrend: false, volume: true, rsi: true, macd: false, stochRsi: false, atr: true },
              },
              {
                label: t(lang, 'templateClean'),
                preset: { sma20: false, ema50: false, ema200: false, bollinger: false, vwap: false, supertrend: false, volume: false, rsi: false, macd: false, stochRsi: false, atr: false },
              },
            ].map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  onApplyTemplate(tpl.preset);
                  onClose();
                }}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] hover:border-[#2962FF] text-xs font-semibold text-start text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
