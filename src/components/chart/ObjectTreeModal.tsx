import React from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Settings,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { DrawingObject, IndicatorConfig, Language } from '../../types/market';
import { t } from '../../i18n/translations';

interface ObjectTreeModalProps {
  isOpen: boolean;
  onClose: () => void;
  drawings: DrawingObject[];
  indicators: IndicatorConfig;
  compareSymbol?: string | null;
  onToggleIndicator: (key: keyof IndicatorConfig) => void;
  onClearCompare: () => void;
  onUpdateDrawing: (drawing: DrawingObject) => void;
  onEditDrawingSettings: (id: string) => void;
  onDeleteDrawing: (id: string) => void;
  lang: Language;
}

export const ObjectTreeModal: React.FC<ObjectTreeModalProps> = ({
  isOpen,
  onClose,
  drawings,
  indicators,
  compareSymbol,
  onToggleIndicator,
  onClearCompare,
  onUpdateDrawing,
  onEditDrawingSettings,
  onDeleteDrawing,
  lang,
}) => {
  if (!isOpen) return null;

  const activeIndicators = (
    [
      { key: 'sma20', label: 'SMA (20)' },
      { key: 'ema50', label: 'EMA (50)' },
      { key: 'ema200', label: 'EMA (200)' },
      { key: 'bollinger', label: 'Bollinger Bands (20,2)' },
      { key: 'vwap', label: 'VWAP' },
      { key: 'supertrend', label: 'Supertrend (10,3)' },
      { key: 'volume', label: t(lang, 'volume') },
      { key: 'rsi', label: 'RSI (14)' },
      { key: 'macd', label: 'MACD (12,26,9)' },
      { key: 'stochRsi', label: 'StochRSI (14,3,3)' },
      { key: 'atr', label: 'ATR (14)' },
    ] as const
  ).filter((item) => indicators[item.key]);

  const isEmpty = activeIndicators.length === 0 && drawings.length === 0 && !compareSymbol;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#2962FF]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'objectTree')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {isEmpty ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'noObjectsTree')}
            </div>
          ) : (
            <>
              {compareSymbol && (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'compareActive')}: <span dir="ltr" className="font-mono-tabular text-[#A855F7]">{compareSymbol}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onClearCompare}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#F23645] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {activeIndicators.map((ind) => (
                <div
                  key={ind.key}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <Activity className="w-3.5 h-3.5 text-[#2962FF]" />
                    <span>{ind.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleIndicator(ind.key)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#F23645] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {drawings.map((drw) => {
                const labelKey = `tool${drw.type.charAt(0).toUpperCase()}${drw.type.slice(1)}`;
                const color = ('color' in drw && drw.color) || '#2962FF';
                return (
                  <div
                    key={drw.id}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {t(lang, labelKey)}
                        {drw.labelText ? ` · ${drw.labelText}` : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateDrawing({ ...drw, hidden: !drw.hidden })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        {drw.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateDrawing({ ...drw, locked: !drw.locked })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        {drw.locked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditDrawingSettings(drw.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#2962FF] cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDrawing(drw.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#F23645] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
