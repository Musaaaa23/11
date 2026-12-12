import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  EyeOff,
  Layers,
  MoreHorizontal,
  Settings,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  Candle,
  ChartSettings,
  EvaluatedPineScript,
  IndicatorConfig,
  IndicatorParams,
  Language,
  PineScriptItem,
} from '../../types/market';
import { DEFAULT_INDICATOR_PARAMS } from '../../types/market';
import {
  calculateATR,
  calculateBollinger,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateStochRSI,
  calculateSupertrend,
  calculateVWAP,
  formatPrice,
  formatVolume,
} from '../../utils/indicators';
import { t } from '../../i18n/translations';
import type { IndicatorSettingsTarget } from './IndicatorSettingsModal';

export interface LegendItem {
  id: string;
  kind: 'builtin' | 'pine';
  builtinKey?: keyof IndicatorConfig;
  pineScript?: PineScriptItem;
  shortTitle: string;
  fullTitle: string;
  color: string;
  valueText: string;
  hidden: boolean;
}

interface ChartIndicatorLegendProps {
  indicators: IndicatorConfig;
  indicatorParams?: IndicatorParams;
  activePineScripts: PineScriptItem[];
  evaluatedPineScripts?: EvaluatedPineScript[];
  hiddenIds: string[];
  favoriteIndicators: string[];
  candles: Candle[];
  precision: number;
  isFocusedPane: boolean;
  onToggleHidden: (id: string) => void;
  onRemoveBuiltin: (key: keyof IndicatorConfig) => void;
  onRemovePineScript: (script: PineScriptItem) => void;
  onEditPineScript: (script: PineScriptItem) => void;
  onOpenIndicatorSettings?: (target: IndicatorSettingsTarget) => void;
  onToggleFavorite: (id: string) => void;
  onOpenObjectTree: () => void;
  onHideAll: (ids: string[]) => void;
  onShowAll: () => void;
  chartSettings?: ChartSettings;
  lang: Language;
}

export const ChartIndicatorLegend: React.FC<ChartIndicatorLegendProps> = React.memo(({
  indicators,
  indicatorParams = DEFAULT_INDICATOR_PARAMS,
  activePineScripts,
  evaluatedPineScripts,
  hiddenIds,
  favoriteIndicators,
  candles,
  precision,
  isFocusedPane,
  onToggleHidden,
  onRemoveBuiltin,
  onRemovePineScript,
  onEditPineScript,
  onOpenIndicatorSettings,
  onToggleFavorite,
  onOpenObjectTree,
  onHideAll,
  onShowAll,
  chartSettings,
  lang,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [moreMenuId, setMoreMenuId] = useState<string | null>(null);
  const [infoItemId, setInfoItemId] = useState<string | null>(null);

  const items: LegendItem[] = useMemo(() => {
    const lastIdx = candles.length - 1;
    const list: LegendItem[] = [];
    const p = indicatorParams;

    const builtinMeta: {
      key: keyof IndicatorConfig;
      shortTitle: string;
      fullEn: string;
      fullAr: string;
      color: string;
    }[] = [
      { key: 'sma20', shortTitle: `SMA ${p.sma20.length}`, fullEn: `Simple Moving Average (${p.sma20.length})`, fullAr: `المتوسط البسيط SMA (${p.sma20.length})`, color: p.sma20.color },
      { key: 'ema50', shortTitle: `EMA ${p.ema50.length}`, fullEn: `Exponential Moving Average (${p.ema50.length})`, fullAr: `المتوسط الأسي EMA (${p.ema50.length})`, color: p.ema50.color },
      { key: 'ema200', shortTitle: `EMA ${p.ema200.length}`, fullEn: `Exponential Moving Average (${p.ema200.length})`, fullAr: `المتوسط الأسي EMA (${p.ema200.length})`, color: p.ema200.color },
      { key: 'bollinger', shortTitle: `BB ${p.bollinger.length} ${p.bollinger.mult}`, fullEn: `Bollinger Bands (${p.bollinger.length}, ${p.bollinger.mult})`, fullAr: `بولينجر باندز (${p.bollinger.length}, ${p.bollinger.mult})`, color: p.bollinger.color },
      { key: 'vwap', shortTitle: 'VWAP', fullEn: 'Volume Weighted Average Price', fullAr: 'متوسط السعر بالحجم VWAP', color: p.vwap.color },
      { key: 'supertrend', shortTitle: `ST ${p.supertrend.atrLength} ${p.supertrend.factor}`, fullEn: `Supertrend (${p.supertrend.atrLength}, ${p.supertrend.factor})`, fullAr: `سوبرترند (${p.supertrend.atrLength}, ${p.supertrend.factor})`, color: p.supertrend.upColor },
      { key: 'volume', shortTitle: 'Vol', fullEn: 'Volume Histogram', fullAr: 'حجم التداول', color: p.volume.upColor },
      { key: 'rsi', shortTitle: `RSI ${p.rsi.length}`, fullEn: `Relative Strength Index (${p.rsi.length})`, fullAr: `مؤشر القوة النسبية RSI (${p.rsi.length})`, color: p.rsi.color },
      { key: 'macd', shortTitle: `MACD ${p.macd.fast} ${p.macd.slow} ${p.macd.signal}`, fullEn: `MACD (${p.macd.fast}, ${p.macd.slow}, ${p.macd.signal})`, fullAr: `الماكد MACD (${p.macd.fast}, ${p.macd.slow}, ${p.macd.signal})`, color: p.macd.macdColor },
      { key: 'stochRsi', shortTitle: `StochRSI ${p.stochRsi.rsiLen}`, fullEn: `Stochastic RSI (${p.stochRsi.rsiLen}, ${p.stochRsi.stochLen}, ${p.stochRsi.kSmooth}, ${p.stochRsi.dSmooth})`, fullAr: `ستوكاستيك RSI (${p.stochRsi.rsiLen})`, color: p.stochRsi.kColor },
      { key: 'atr', shortTitle: `ATR ${p.atr.length}`, fullEn: `Average True Range (${p.atr.length})`, fullAr: `المدى الحقيقي ATR (${p.atr.length})`, color: p.atr.color },
    ];

    for (const meta of builtinMeta) {
      if (!indicators[meta.key]) continue;
      const id = `ind:${meta.key}`;
      let valueText = '';
      if (lastIdx >= 0) {
        if (meta.key === 'sma20') {
          const v = calculateSMA(candles, p.sma20.length)[lastIdx];
          if (v !== null) valueText = formatPrice(v, precision);
        } else if (meta.key === 'ema50') {
          const v = calculateEMA(candles, p.ema50.length)[lastIdx];
          if (v !== null) valueText = formatPrice(v, precision);
        } else if (meta.key === 'ema200') {
          const v = calculateEMA(candles, p.ema200.length)[lastIdx];
          if (v !== null) valueText = formatPrice(v, precision);
        } else if (meta.key === 'bollinger') {
          const bb = calculateBollinger(candles, p.bollinger.length, p.bollinger.mult)[lastIdx];
          if (bb?.middle !== null && bb?.middle !== undefined) {
            valueText = formatPrice(bb.middle, precision);
          }
        } else if (meta.key === 'vwap') {
          const v = calculateVWAP(candles)[lastIdx];
          if (v !== null) valueText = formatPrice(v, precision);
        } else if (meta.key === 'supertrend') {
          const st = calculateSupertrend(candles, p.supertrend.atrLength, p.supertrend.factor)[lastIdx];
          if (st?.value !== null && st?.value !== undefined) {
            valueText = formatPrice(st.value, precision);
          }
        } else if (meta.key === 'volume') {
          valueText = formatVolume(candles[lastIdx].volume);
        } else if (meta.key === 'rsi') {
          const v = calculateRSI(candles, p.rsi.length)[lastIdx];
          if (v !== null) valueText = v.toFixed(1);
        } else if (meta.key === 'macd') {
          const m = calculateMACD(candles, p.macd.fast, p.macd.slow, p.macd.signal)[lastIdx]?.macd ?? null;
          if (m !== null) valueText = m.toFixed(2);
        } else if (meta.key === 'stochRsi') {
          const k = calculateStochRSI(candles, p.stochRsi.rsiLen, p.stochRsi.stochLen, p.stochRsi.kSmooth, p.stochRsi.dSmooth)[lastIdx]?.k ?? null;
          if (k !== null) valueText = k.toFixed(1);
        } else if (meta.key === 'atr') {
          const v = calculateATR(candles, p.atr.length)[lastIdx];
          if (v !== null) valueText = formatPrice(v, precision);
        }
      }
      list.push({
        id,
        kind: 'builtin',
        builtinKey: meta.key,
        shortTitle: meta.shortTitle,
        fullTitle: lang === 'ar' ? meta.fullAr : meta.fullEn,
        color: meta.color,
        valueText,
        hidden: hiddenIds.includes(id),
      });
    }

    for (const sc of activePineScripts) {
      const id = `script:${sc.id}`;
      const ev = evaluatedPineScripts?.find((e) => e.id === sc.id);
      const firstPlot = ev?.plots.find((pl) => !pl.isHline) ?? ev?.plots[0];
      const lastPlotVal = firstPlot?.values[firstPlot.values.length - 1];
      const valDisplay =
        sc.visibility === 'public_protected' && !sc.code
          ? '🛡️'
          : lastPlotVal !== null && lastPlotVal !== undefined && Number.isFinite(lastPlotVal)
            ? formatPrice(lastPlotVal, precision)
            : ev?.isStrategy && ev.strategyReport
              ? `${ev.strategyReport.totalTrades}T`
              : 'Script';
      list.push({
        id,
        kind: 'pine',
        pineScript: sc,
        shortTitle: ev?.shortTitle || ev?.name || sc.name,
        fullTitle: ev?.name || sc.name,
        color: firstPlot?.color || '#2962FF',
        valueText: valDisplay,
        hidden: hiddenIds.includes(id),
      });
    }

    return list;
  }, [indicators, indicatorParams, activePineScripts, evaluatedPineScripts, hiddenIds, candles, precision, lang]);

  const showTitles = chartSettings?.showIndicatorTitles ?? true;
  const showValues = chartSettings?.showIndicatorValues ?? true;
  const showBg = chartSettings?.showStatusBg ?? true;
  if (items.length === 0 || (!showTitles && !showValues)) return null;

  const isRtl = lang === 'ar';
  const selectedItem = items.find((it) => it.id === selectedId) ?? null;
  const infoItem = items.find((it) => it.id === infoItemId) ?? null;
  const hiddenCount = items.filter((it) => it.hidden).length;

  return (
    <div
      dir="ltr"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={`absolute left-2.5 z-10 flex flex-col items-start gap-0.5 max-w-[calc(100%-96px)] ${
        isFocusedPane
          ? chartSettings?.showQuickTrade
            ? 'top-[52px] md:top-[84px]'
            : 'top-[52px] md:top-[44px]'
          : 'top-1 md:top-7'
      }`}
    >
      {!collapsed && (
        <div className="flex flex-col items-start gap-0.5 w-full">
          {items.map((item) => {
            const isSelected = selectedId === item.id;
            const isMoreOpen = moreMenuId === item.id;
            const isFav = favoriteIndicators.includes(item.id);

            return (
              <div key={item.id} className="relative max-w-full">
                {isSelected ? (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#2962FF] bg-white/95 dark:bg-[#121722]/95 backdrop-blur-md shadow-md max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(null);
                        setMoreMenuId(null);
                      }}
                      className="flex items-center gap-1.5 min-w-0 cursor-pointer"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span
                        className={`text-[11px] font-semibold truncate max-w-[110px] sm:max-w-[160px] ${
                          item.hidden
                            ? 'text-slate-400 line-through'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {item.shortTitle}
                      </span>
                    </button>

                    <div className="h-3.5 w-px bg-slate-200 dark:bg-[#1E2638] mx-0.5 shrink-0" />

                    {/* Eye Toggle Hide/Show */}
                    <button
                      type="button"
                      title={item.hidden ? t(lang, 'showIndicator') : t(lang, 'hideIndicator')}
                      onClick={() => onToggleHidden(item.id)}
                      className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0 ${
                        item.hidden
                          ? 'text-slate-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {item.hidden ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Settings Gear (opens IndicatorSettingsModal matching TradingView) */}
                    <button
                      type="button"
                      title={t(lang, 'indicatorSettingsTitle')}
                      onClick={() => {
                        if (onOpenIndicatorSettings) {
                          if (item.kind === 'builtin' && item.builtinKey) {
                            onOpenIndicatorSettings({ kind: 'builtin', key: item.builtinKey });
                          } else if (item.kind === 'pine' && item.pineScript) {
                            onOpenIndicatorSettings({ kind: 'pine', script: item.pineScript });
                          }
                        } else if (item.kind === 'pine' && item.pineScript) {
                          onEditPineScript(item.pineScript);
                        } else {
                          setInfoItemId((prev) => (prev === item.id ? null : item.id));
                        }
                        setMoreMenuId(null);
                      }}
                      className="p-1 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] hover:text-[#2962FF] cursor-pointer shrink-0"
                    >
                      {item.kind === 'pine' &&
                      item.pineScript?.visibility === 'public_protected' &&
                      !item.pineScript.code ? (
                        <Shield className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <Settings className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Delete / Remove */}
                    <button
                      type="button"
                      title={t(lang, 'delete')}
                      onClick={() => {
                        if (item.kind === 'builtin' && item.builtinKey) {
                          onRemoveBuiltin(item.builtinKey);
                        } else if (item.kind === 'pine' && item.pineScript) {
                          onRemovePineScript(item.pineScript);
                        }
                        setSelectedId(null);
                        setMoreMenuId(null);
                      }}
                      className="p-1 rounded text-slate-700 dark:text-slate-200 hover:text-[#F23645] hover:bg-red-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* More (...) */}
                    <button
                      type="button"
                      title={t(lang, 'moreOptions')}
                      onClick={() => setMoreMenuId((prev) => (prev === item.id ? null : item.id))}
                      className="p-1 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] cursor-pointer shrink-0"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    className={`inline-flex items-center gap-1.5 px-1 py-0.5 rounded transition-colors max-w-full ${
                      showBg
                        ? 'bg-white/65 dark:bg-[#0B0E14]/65 backdrop-blur-[1px]'
                        : 'bg-transparent'
                    } ${item.hidden ? 'opacity-60' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setMoreMenuId(null);
                        setInfoItemId(null);
                      }}
                      className="inline-flex items-center gap-1.5 min-w-0 cursor-pointer hover:opacity-85"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {showTitles && (
                        <span
                          className={`text-[11px] font-medium truncate max-w-[125px] sm:max-w-[180px] ${
                            item.hidden
                              ? 'text-slate-400'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {item.shortTitle}
                        </span>
                      )}
                      {!item.hidden && showValues && item.valueText && (
                        <span
                          className="text-[11px] font-mono-tabular font-semibold shrink-0"
                          style={{ color: item.color }}
                        >
                          {item.valueText}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      title={item.hidden ? t(lang, 'showIndicator') : t(lang, 'hideIndicator')}
                      onClick={() => onToggleHidden(item.id)}
                      className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    >
                      {item.hidden ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Eye className="w-3 h-3 opacity-60" />
                      )}
                    </button>
                  </div>
                )}

                {/* More Actions Popover */}
                {isSelected && isMoreOpen && (
                  <div
                    dir={isRtl ? 'rtl' : 'ltr'}
                    className="absolute top-full left-0 mt-1 w-48 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-2xl p-1 z-30 space-y-0.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onToggleHidden(item.id);
                        setMoreMenuId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                    >
                      {item.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{item.hidden ? t(lang, 'showIndicator') : t(lang, 'hideIndicator')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleFavorite(item.id);
                        setMoreMenuId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'text-amber-400 fill-amber-400' : ''}`} />
                      <span>{t(lang, 'catFavorites')}</span>
                    </button>

                    {item.kind === 'pine' &&
                      item.pineScript &&
                      !(item.pineScript.visibility === 'public_protected' && !item.pineScript.code) && (
                        <button
                          type="button"
                          onClick={() => {
                            onEditPineScript(item.pineScript!);
                            setMoreMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                        >
                          <Code2 className="w-3.5 h-3.5 text-[#2962FF]" />
                          <span>{t(lang, 'sourceCodeEditBtn')}</span>
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => {
                        onOpenObjectTree();
                        setMoreMenuId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{t(lang, 'objectTree')}</span>
                    </button>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (hiddenCount === items.length) {
                            onShowAll();
                          } else {
                            onHideAll(items.map((x) => x.id));
                          }
                          setMoreMenuId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                      >
                        {hiddenCount === items.length ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {hiddenCount === items.length
                            ? t(lang, 'showAllIndicators')
                            : t(lang, 'hideAllIndicators')}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (item.kind === 'builtin' && item.builtinKey) {
                          onRemoveBuiltin(item.builtinKey);
                        } else if (item.kind === 'pine' && item.pineScript) {
                          onRemovePineScript(item.pineScript);
                        }
                        setSelectedId(null);
                        setMoreMenuId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[#F23645] hover:bg-red-500/10 border-t border-slate-200 dark:border-[#1E2638] mt-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'delete')}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Info Card when tapping Settings on a built-in or protected indicator */}
      {infoItem && !collapsed && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="mt-1 w-60 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#1E2638] shadow-xl p-3 space-y-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: infoItem.color }}
              />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {infoItem.fullTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInfoItemId(null)}
              className="text-slate-400 hover:text-slate-200 text-xs cursor-pointer"
            >
              ×
            </button>
          </div>
          {infoItem.valueText && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(lang, 'priceLabel')}:{' '}
              <span dir="ltr" className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                {infoItem.valueText}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleHidden(infoItem.id)}
              className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {infoItem.hidden ? t(lang, 'showIndicator') : t(lang, 'hideIndicator')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (infoItem.kind === 'builtin' && infoItem.builtinKey) {
                  onRemoveBuiltin(infoItem.builtinKey);
                } else if (infoItem.kind === 'pine' && infoItem.pineScript) {
                  onRemovePineScript(infoItem.pineScript);
                }
                setInfoItemId(null);
                setSelectedId(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-[#F23645] font-semibold cursor-pointer"
            >
              {t(lang, 'delete')}
            </button>
          </div>
        </div>
      )}

      {/* Collapse / Expand Chevron Pill (matches TradingView [^] button) */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            setCollapsed((v) => !v);
            setSelectedId(null);
            setMoreMenuId(null);
            setInfoItemId(null);
          }}
          title={collapsed ? t(lang, 'showAllIndicators') : t(lang, 'hideAllIndicators')}
          className="inline-flex items-center gap-1 px-2 h-6 rounded-md bg-white/90 dark:bg-[#121722]/90 border border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300 hover:border-[#2962FF] shadow-sm cursor-pointer"
        >
          {collapsed ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span className="text-[10px] font-mono-tabular font-bold">{items.length}</span>
            </>
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>

        {selectedItem && !collapsed && (
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setMoreMenuId(null);
              setInfoItemId(null);
            }}
            className="px-1.5 h-6 rounded-md bg-white/80 dark:bg-[#121722]/80 border border-slate-200 dark:border-[#1E2638] text-[10px] text-slate-500 cursor-pointer"
          >
            ✓
          </button>
        )}
      </div>
    </div>
  );
});
