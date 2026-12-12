import React, { useEffect, useState } from 'react';
import { Code2, RotateCcw, Shield, X } from 'lucide-react';
import type {
  EvaluatedPineScript,
  IndicatorConfig,
  IndicatorParams,
  Language,
  PineScriptItem,
} from '../../types/market';
import { DEFAULT_INDICATOR_PARAMS } from '../../types/market';
import { t } from '../../i18n/translations';
import { TradingColorPicker } from './TradingColorPicker';

export type IndicatorSettingsTarget =
  | { kind: 'builtin'; key: keyof IndicatorConfig }
  | { kind: 'pine'; script: PineScriptItem };

interface IndicatorSettingsModalProps {
  target: IndicatorSettingsTarget | null;
  params: IndicatorParams;
  isHidden: boolean;
  evaluatedPine?: EvaluatedPineScript;
  canEditSource?: boolean;
  onClose: () => void;
  onUpdateBuiltinParams: (key: keyof IndicatorConfig, value: IndicatorParams[keyof IndicatorConfig]) => void;
  onUpdatePineInputs: (script: PineScriptItem, inputValues: Record<string, number | boolean | string>) => void;
  onToggleVisibility: (id: string) => void;
  onOpenSourceEditor?: (script: PineScriptItem) => void;
  lang: Language;
}

const BUILTIN_TITLES: Record<keyof IndicatorConfig, { en: string; ar: string }> = {
  sma20: { en: 'Simple Moving Average (SMA)', ar: 'المتوسط البسيط (SMA)' },
  ema50: { en: 'Exponential Moving Average (EMA Fast)', ar: 'المتوسط الأسي السريع (EMA)' },
  ema200: { en: 'Exponential Moving Average (EMA Slow)', ar: 'المتوسط الأسي البطيء (EMA)' },
  bollinger: { en: 'Bollinger Bands', ar: 'نطاقات بولينجر (BB)' },
  vwap: { en: 'Volume Weighted Average Price (VWAP)', ar: 'متوسط السعر بالحجم (VWAP)' },
  supertrend: { en: 'Supertrend', ar: 'مؤشر سوبرترند (Supertrend)' },
  volume: { en: 'Volume Histogram', ar: 'أعمدة حجم التداول' },
  rsi: { en: 'Relative Strength Index (RSI)', ar: 'مؤشر القوة النسبية (RSI)' },
  macd: { en: 'MACD', ar: 'مؤشر الماكد (MACD)' },
  stochRsi: { en: 'Stochastic RSI', ar: 'مؤشر ستوكاستيك RSI' },
  atr: { en: 'Average True Range (ATR)', ar: 'متوسط المدى الحقيقي (ATR)' },
};

export const IndicatorSettingsModal: React.FC<IndicatorSettingsModalProps> = ({
  target,
  params,
  isHidden,
  evaluatedPine,
  canEditSource = false,
  onClose,
  onUpdateBuiltinParams,
  onUpdatePineInputs,
  onToggleVisibility,
  onOpenSourceEditor,
  lang,
}) => {
  const [tab, setTab] = useState<'inputs' | 'style' | 'visibility'>('inputs');
  const [draftParams, setDraftParams] = useState<IndicatorParams>(params);
  const [draftInputs, setDraftInputs] = useState<Record<string, number | boolean | string>>({});
  const [draftHidden, setDraftHidden] = useState<boolean>(isHidden);
  const [openColorLabel, setOpenColorLabel] = useState<string | null>(null);

  useEffect(() => {
    setDraftParams(params);
    setDraftHidden(isHidden);
    setOpenColorLabel(null);
    if (target?.kind === 'pine') {
      const seed: Record<string, number | boolean | string> = {
        ...(target.script.inputValues ?? {}),
      };
      for (const inp of evaluatedPine?.inputs ?? []) {
        if (seed[inp.id] === undefined) {
          seed[inp.id] = inp.value;
        }
      }
      setDraftInputs(seed);
      setTab((evaluatedPine?.inputs?.length ?? 0) > 0 ? 'inputs' : 'visibility');
    } else if (target?.kind === 'builtin') {
      setTab(target.key === 'volume' || target.key === 'vwap' ? 'style' : 'inputs');
    }
  }, [target, params, isHidden, evaluatedPine]);

  if (!target) return null;
  const isRtl = lang === 'ar';

  const indicatorId =
    target.kind === 'builtin' ? `ind:${target.key}` : `script:${target.script.id}`;

  const title =
    target.kind === 'builtin'
      ? isRtl
        ? BUILTIN_TITLES[target.key].ar
        : BUILTIN_TITLES[target.key].en
      : evaluatedPine?.name || target.script.name;

  const isProtectedClosed =
    target.kind === 'pine' &&
    target.script.visibility === 'public_protected' &&
    !target.script.code;

  const handleReset = () => {
    if (target.kind === 'builtin') {
      const k = target.key;
      setDraftParams((prev) => ({
        ...prev,
        [k]: DEFAULT_INDICATOR_PARAMS[k],
      }));
    } else if (target.kind === 'pine') {
      const defaults: Record<string, number | boolean | string> = {};
      for (const inp of evaluatedPine?.inputs ?? []) {
        defaults[inp.id] = inp.defval;
      }
      setDraftInputs(defaults);
    }
  };

  const handleApply = () => {
    if (target.kind === 'builtin') {
      const k = target.key;
      onUpdateBuiltinParams(k, draftParams[k]);
    } else {
      onUpdatePineInputs(target.script, draftInputs);
    }
    if (draftHidden !== isHidden) {
      onToggleVisibility(indicatorId);
    }
    onClose();
  };

  const renderColorRow = (label: string, value: string, onChange: (c: string) => void) => {
    const isExpanded = openColorLabel === label;
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
          <button
            type="button"
            onClick={() => setOpenColorLabel(isExpanded ? null : label)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] cursor-pointer"
          >
            <span
              className="w-5 h-5 rounded-md border border-black/15 dark:border-white/20"
              style={{ backgroundColor: value }}
            />
            <span dir="ltr" className="font-mono tabular-nums text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {value.toUpperCase()}
            </span>
          </button>
        </div>
        {isExpanded && (
          <div className="flex justify-center pt-1">
            <TradingColorPicker
              color={value}
              onChange={(c) => onChange(c)}
              onClose={() => setOpenColorLabel(null)}
              lang={lang}
            />
          </div>
        )}
      </div>
    );
  };

  const renderWidthRow = (value: number, onChange: (w: number) => void) => (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {t(lang, 'lineThickness')}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[1, 1.5, 2, 3].map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => onChange(w)}
            className={`py-2 rounded-lg border text-xs font-mono tabular-nums font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              Math.abs(value - w) < 0.15
                ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
            }`}
          >
            <span className="w-4 rounded-full bg-current" style={{ height: `${w}px` }} />
            <span>{w}px</span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderNumberField = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (n: number) => void
  ) => (
    <div className="flex items-center justify-between gap-3">
      <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <input
        type="number"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) {
            onChange(Math.max(min, Math.min(max, v)));
          }
        }}
        className="w-28 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
      />
    </div>
  );

  const renderBuiltinInputs = (key: keyof IndicatorConfig) => {
    if (key === 'sma20') {
      return renderNumberField(t(lang, 'lengthLabel'), draftParams.sma20.length, 2, 500, 1, (n) =>
        setDraftParams((p) => ({ ...p, sma20: { ...p.sma20, length: n } }))
      );
    }
    if (key === 'ema50') {
      return renderNumberField(t(lang, 'lengthLabel'), draftParams.ema50.length, 2, 500, 1, (n) =>
        setDraftParams((p) => ({ ...p, ema50: { ...p.ema50, length: n } }))
      );
    }
    if (key === 'ema200') {
      return renderNumberField(t(lang, 'lengthLabel'), draftParams.ema200.length, 2, 500, 1, (n) =>
        setDraftParams((p) => ({ ...p, ema200: { ...p.ema200, length: n } }))
      );
    }
    if (key === 'bollinger') {
      return (
        <div className="space-y-3">
          {renderNumberField(t(lang, 'lengthLabel'), draftParams.bollinger.length, 2, 200, 1, (n) =>
            setDraftParams((p) => ({ ...p, bollinger: { ...p.bollinger, length: n } }))
          )}
          {renderNumberField(t(lang, 'stdDevLabel'), draftParams.bollinger.mult, 0.5, 5, 0.1, (n) =>
            setDraftParams((p) => ({ ...p, bollinger: { ...p.bollinger, mult: n } }))
          )}
        </div>
      );
    }
    if (key === 'supertrend') {
      return (
        <div className="space-y-3">
          {renderNumberField(t(lang, 'atrLengthLabel'), draftParams.supertrend.atrLength, 2, 100, 1, (n) =>
            setDraftParams((p) => ({ ...p, supertrend: { ...p.supertrend, atrLength: n } }))
          )}
          {renderNumberField(t(lang, 'factorLabel'), draftParams.supertrend.factor, 0.5, 10, 0.5, (n) =>
            setDraftParams((p) => ({ ...p, supertrend: { ...p.supertrend, factor: n } }))
          )}
        </div>
      );
    }
    if (key === 'rsi') {
      return (
        <div className="space-y-3">
          {renderNumberField(t(lang, 'rsiLengthLabel'), draftParams.rsi.length, 2, 100, 1, (n) =>
            setDraftParams((p) => ({ ...p, rsi: { ...p.rsi, length: n } }))
          )}
          {renderNumberField(t(lang, 'overboughtLabel'), draftParams.rsi.overbought, 55, 95, 1, (n) =>
            setDraftParams((p) => ({ ...p, rsi: { ...p.rsi, overbought: n } }))
          )}
          {renderNumberField(t(lang, 'oversoldLabel'), draftParams.rsi.oversold, 5, 45, 1, (n) =>
            setDraftParams((p) => ({ ...p, rsi: { ...p.rsi, oversold: n } }))
          )}
        </div>
      );
    }
    if (key === 'macd') {
      return (
        <div className="space-y-3">
          {renderNumberField(t(lang, 'fastLengthLabel'), draftParams.macd.fast, 2, 100, 1, (n) =>
            setDraftParams((p) => ({ ...p, macd: { ...p.macd, fast: n } }))
          )}
          {renderNumberField(t(lang, 'slowLengthLabel'), draftParams.macd.slow, 4, 200, 1, (n) =>
            setDraftParams((p) => ({ ...p, macd: { ...p.macd, slow: n } }))
          )}
          {renderNumberField(t(lang, 'signalLengthLabel'), draftParams.macd.signal, 2, 50, 1, (n) =>
            setDraftParams((p) => ({ ...p, macd: { ...p.macd, signal: n } }))
          )}
        </div>
      );
    }
    if (key === 'stochRsi') {
      return (
        <div className="space-y-3">
          {renderNumberField(t(lang, 'rsiLengthLabel'), draftParams.stochRsi.rsiLen, 2, 100, 1, (n) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, rsiLen: n } }))
          )}
          {renderNumberField(t(lang, 'stochLengthLabel'), draftParams.stochRsi.stochLen, 2, 100, 1, (n) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, stochLen: n } }))
          )}
          {renderNumberField(t(lang, 'kSmoothLabel'), draftParams.stochRsi.kSmooth, 1, 20, 1, (n) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, kSmooth: n } }))
          )}
          {renderNumberField(t(lang, 'dSmoothLabel'), draftParams.stochRsi.dSmooth, 1, 20, 1, (n) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, dSmooth: n } }))
          )}
        </div>
      );
    }
    if (key === 'atr') {
      return renderNumberField(t(lang, 'atrLengthLabel'), draftParams.atr.length, 2, 100, 1, (n) =>
        setDraftParams((p) => ({ ...p, atr: { ...p.atr, length: n } }))
      );
    }
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
        {t(lang, 'noInputsHint')}
      </p>
    );
  };

  const renderBuiltinStyle = (key: keyof IndicatorConfig) => {
    if (key === 'sma20' || key === 'ema50' || key === 'ema200' || key === 'bollinger' || key === 'vwap' || key === 'rsi' || key === 'atr') {
      const cfg = draftParams[key];
      return (
        <div className="space-y-4">
          {renderColorRow(t(lang, 'colorLabel'), cfg.color, (c) =>
            setDraftParams((p) => ({ ...p, [key]: { ...p[key], color: c } }))
          )}
          {renderWidthRow(cfg.lineWidth, (w) =>
            setDraftParams((p) => ({ ...p, [key]: { ...p[key], lineWidth: w } }))
          )}
        </div>
      );
    }
    if (key === 'supertrend') {
      return (
        <div className="space-y-4">
          {renderColorRow(t(lang, 'upColorLabel'), draftParams.supertrend.upColor, (c) =>
            setDraftParams((p) => ({ ...p, supertrend: { ...p.supertrend, upColor: c } }))
          )}
          {renderColorRow(t(lang, 'downColorLabel'), draftParams.supertrend.downColor, (c) =>
            setDraftParams((p) => ({ ...p, supertrend: { ...p.supertrend, downColor: c } }))
          )}
          {renderWidthRow(draftParams.supertrend.lineWidth, (w) =>
            setDraftParams((p) => ({ ...p, supertrend: { ...p.supertrend, lineWidth: w } }))
          )}
        </div>
      );
    }
    if (key === 'volume') {
      return (
        <div className="space-y-4">
          {renderColorRow(t(lang, 'upColorLabel'), draftParams.volume.upColor, (c) =>
            setDraftParams((p) => ({ ...p, volume: { ...p.volume, upColor: c } }))
          )}
          {renderColorRow(t(lang, 'downColorLabel'), draftParams.volume.downColor, (c) =>
            setDraftParams((p) => ({ ...p, volume: { ...p.volume, downColor: c } }))
          )}
        </div>
      );
    }
    if (key === 'macd') {
      return (
        <div className="space-y-4">
          {renderColorRow('MACD', draftParams.macd.macdColor, (c) =>
            setDraftParams((p) => ({ ...p, macd: { ...p.macd, macdColor: c } }))
          )}
          {renderColorRow('Signal', draftParams.macd.signalColor, (c) =>
            setDraftParams((p) => ({ ...p, macd: { ...p.macd, signalColor: c } }))
          )}
        </div>
      );
    }
    if (key === 'stochRsi') {
      return (
        <div className="space-y-4">
          {renderColorRow('%K', draftParams.stochRsi.kColor, (c) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, kColor: c } }))
          )}
          {renderColorRow('%D', draftParams.stochRsi.dColor, (c) =>
            setDraftParams((p) => ({ ...p, stochRsi: { ...p.stochRsi, dColor: c } }))
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full sm:max-w-md bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {isProtectedClosed && (
              <Shield className="w-4 h-4 text-amber-500 shrink-0" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-5 shrink-0">
          {(
            [
              { id: 'inputs', label: t(lang, 'inputsTab') },
              ...(target.kind === 'builtin' ? [{ id: 'style' as const, label: t(lang, 'styleTab') }] : []),
              { id: 'visibility', label: t(lang, 'visibilityTabShort') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative py-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'text-[#2962FF]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
              {tab === item.id && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#2962FF]" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {tab === 'inputs' && target.kind === 'builtin' && renderBuiltinInputs(target.key)}

          {tab === 'inputs' && target.kind === 'pine' && (
            <div className="space-y-3">
              {(evaluatedPine?.inputs ?? []).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  {t(lang, 'noInputsHint')}
                </p>
              ) : (
                evaluatedPine?.inputs?.map((inp) => {
                  const val = draftInputs[inp.id] ?? inp.value;
                  if (inp.type === 'bool') {
                    return (
                      <label
                        key={inp.id}
                        className="flex items-center justify-between py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <span>{inp.title}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [inp.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-[#2962FF]"
                        />
                      </label>
                    );
                  }
                  if (inp.type === 'int' || inp.type === 'float') {
                    return renderNumberField(
                      inp.title,
                      Number(val) || 0,
                      inp.minval ?? -99999,
                      inp.maxval ?? 99999,
                      inp.step ?? (inp.type === 'float' ? 0.1 : 1),
                      (n) => setDraftInputs((prev) => ({ ...prev, [inp.id]: n }))
                    );
                  }
                  if (inp.type === 'color') {
                    return renderColorRow(inp.title, String(val || '#2962FF'), (c) =>
                      setDraftInputs((prev) => ({ ...prev, [inp.id]: c }))
                    );
                  }
                  return (
                    <div key={inp.id} className="flex items-center justify-between gap-3">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {inp.title}
                      </label>
                      {inp.options && inp.options.length > 0 ? (
                        <select
                          value={String(val)}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [inp.id]: e.target.value }))
                          }
                          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-xs"
                        >
                          {inp.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={String(val)}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [inp.id]: e.target.value }))
                          }
                          className="w-36 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-xs"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'style' && target.kind === 'builtin' && renderBuiltinStyle(target.key)}

          {tab === 'visibility' && (
            <div className="space-y-3">
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'showOnChartLabel')}</span>
                <input
                  type="checkbox"
                  checked={!draftHidden}
                  onChange={(e) => setDraftHidden(!e.target.checked)}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>

              {target.kind === 'pine' && !isProtectedClosed && canEditSource && onOpenSourceEditor && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSourceEditor(target.script);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#2962FF]/40 bg-[#2962FF]/10 text-[#2962FF] text-xs font-semibold cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  <span>{t(lang, 'sourceCodeEditBtn')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(lang, 'resetInputsBtn')}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-[#2962FF] text-white text-xs font-semibold cursor-pointer"
            >
              {t(lang, 'applySettings')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
