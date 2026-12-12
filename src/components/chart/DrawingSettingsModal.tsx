import React, { useMemo, useState } from 'react';
import { Bold, ChevronDown, Italic, MoreHorizontal, Pencil, RotateCcw, Upload, X } from 'lucide-react';
import type {
  Candle,
  ChartPoint,
  DrawingLevelConfig,
  DrawingObject,
  DrawingVisibilityConfig,
  Language,
  LineDashStyle,
  LineEndCap,
  StatsPositionOption,
  TrendlineStatKey,
  VisibilityRangeSetting,
} from '../../types/market';
import { t } from '../../i18n/translations';
import { TradingColorPicker } from './TradingColorPicker';
import {
  ALL_TRENDLINE_STATS,
  DEFAULT_TRENDLINE_STATS,
  PATTERN_VERTEX_LABELS,
  buildDefaultAdvancedDrawingProps,
  buildDefaultAnchoredVwapProps,
  buildDefaultChannelProps,
  buildDefaultPatternProps,
  buildDefaultRectProps,
  buildDefaultRegressionProps,
  buildDefaultTrendlineProps,
  buildDefaultVolumeProfileProps,
  createDefaultVisibility,
  getDefaultChannelLevels,
  isAdvancedFibGannType,
  isPatternType,
  isPitchforkType,
  isThreePointTool,
  isTrendlineFamilyType,
} from '../../utils/drawingDefaults';
import { VISUAL_EMOJIS, VISUAL_ICONS, VISUAL_STICKERS } from '../../utils/visualStamps';

type ModalTabId = 'inputs' | 'style' | 'text' | 'coords' | 'visibility';
type SheetPickerKey =
  | null
  | 'leftCap'
  | 'rightCap'
  | 'extend'
  | 'stats'
  | 'statsPos'
  | 'textAlignV'
  | 'textAlignH';

interface DrawingSettingsModalProps {
  drawing: DrawingObject | null;
  initialTab?: ModalTabId;
  candles?: Candle[];
  precision?: number;
  onClose: () => void;
  onUpdate: (updated: DrawingObject) => void;
  lang: Language;
}

const STAT_LABEL_KEYS: Record<TrendlineStatKey, string> = {
  price_range: 'statPriceRange',
  percent_change: 'statPercentChange',
  pips_change: 'statPipsChange',
  bars_range: 'statBarsRange',
  datetime_range: 'statDatetimeRange',
  distance: 'statDistance',
  angle: 'statAngle',
};

function getToolTranslationKey(type: string): string {
  return `tool${type.charAt(0).toUpperCase()}${type.slice(1)}`;
}

function getCandleStepSec(candles: Candle[]): number {
  if (candles.length >= 2) {
    const diff = candles[candles.length - 1].time - candles[candles.length - 2].time;
    if (diff > 0) return diff;
  }
  return 60;
}

function timeToBarIndex(time: number, candles: Candle[]): number {
  if (!candles.length) return 0;
  const first = candles[0].time;
  const last = candles[candles.length - 1].time;
  const step = getCandleStepSec(candles);
  if (time <= first) {
    return Math.round((time - first) / step);
  }
  if (time >= last) {
    return candles.length - 1 + Math.round((time - last) / step);
  }
  let lo = 0;
  let hi = candles.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time === time) return mid;
    if (candles[mid].time < time) lo = mid + 1;
    else hi = mid - 1;
  }
  const idxA = Math.max(0, hi);
  const idxB = Math.min(candles.length - 1, lo);
  return Math.abs(candles[idxA].time - time) <= Math.abs(candles[idxB].time - time)
    ? idxA
    : idxB;
}

function barIndexToTime(barIndex: number, candles: Candle[]): number {
  if (!candles.length) return Math.floor(Date.now() / 1000);
  const idx = Math.round(barIndex);
  if (idx >= 0 && idx < candles.length) {
    return candles[idx].time;
  }
  const step = getCandleStepSec(candles);
  if (idx < 0) {
    return candles[0].time + idx * step;
  }
  return candles[candles.length - 1].time + (idx - (candles.length - 1)) * step;
}

interface InlineSwatchProps {
  color: string;
  opacity?: number;
  active: boolean;
  onClick: () => void;
}

const InlineSwatch: React.FC<InlineSwatchProps> = ({ color, opacity = 1, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-transform ${
      active
        ? 'ring-2 ring-[#2962FF] border-white dark:border-slate-900 scale-105'
        : 'border-slate-300 dark:border-[#2A344B] hover:scale-105'
    }`}
    style={{ backgroundColor: color || '#2962FF', opacity }}
  />
);

const LineEndCapIcon: React.FC<{ side: 'left' | 'right'; cap: LineEndCap }> = ({ side, cap }) => {
  if (side === 'left') {
    return cap === 'arrow' ? (
      <svg viewBox="0 0 28 14" className="w-6 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="5" y1="7" x2="22" y2="7" />
        <polyline points="10,3 5,7 10,11" />
        <circle cx="23.5" cy="7" r="2" fill="currentColor" stroke="none" />
      </svg>
    ) : (
      <svg viewBox="0 0 28 14" className="w-6 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="7" cy="7" r="2.3" />
        <line x1="9.5" y1="7" x2="23" y2="7" />
      </svg>
    );
  }
  return cap === 'arrow' ? (
    <svg viewBox="0 0 28 14" className="w-6 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="4.5" cy="7" r="2" fill="currentColor" stroke="none" />
      <line x1="6" y1="7" x2="23" y2="7" />
      <polyline points="18,3 23,7 18,11" />
    </svg>
  ) : (
    <svg viewBox="0 0 28 14" className="w-6 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <line x1="5" y1="7" x2="18.5" y2="7" />
      <circle cx="21" cy="7" r="2.3" />
    </svg>
  );
};

export const DrawingSettingsModal: React.FC<DrawingSettingsModalProps> = ({
  drawing,
  initialTab = 'style',
  candles = [],
  precision = 2,
  onClose,
  onUpdate,
  lang,
}) => {
  const [draft, setDraft] = useState<DrawingObject | null>(drawing);
  const [activeColorSlot, setActiveColorSlot] = useState<string | null>(null);
  const [sheetPicker, setSheetPicker] = useState<SheetPickerKey>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);

  const hasInputsTab = (d: DrawingObject | null): boolean => {
    if (!d) return false;
    return (
      d.type === 'longpos' ||
      d.type === 'shortpos' ||
      d.type === 'anchored_vwap' ||
      d.type === 'fixed_range_vp' ||
      d.type === 'anchored_vp' ||
      d.type === 'regression_trend' ||
      d.type === 'bars_pattern'
    );
  };

  const availableTabs = useMemo<{ id: ModalTabId; label: string }[]>(() => {
    if (!draft) return [];
    if (draft.type === 'longpos' || draft.type === 'shortpos') {
      return [
        { id: 'inputs', label: t(lang, 'tabInputs') },
        { id: 'style', label: t(lang, 'styleTab') },
        { id: 'visibility', label: t(lang, 'visibilityTab') },
      ];
    }
    if (isAdvancedFibGannType(draft.type)) {
      return [
        { id: 'style', label: t(lang, 'styleTab') },
        { id: 'coords', label: t(lang, 'coordsTab') },
        { id: 'visibility', label: t(lang, 'visibilityTab') },
      ];
    }
    if (hasInputsTab(draft)) {
      return [
        { id: 'inputs', label: t(lang, 'tabInputs') },
        { id: 'style', label: t(lang, 'styleTab') },
        { id: 'coords', label: t(lang, 'coordsTab') },
        { id: 'visibility', label: t(lang, 'visibilityTab') },
      ];
    }
    return [
      { id: 'style', label: t(lang, 'styleTab') },
      { id: 'text', label: t(lang, 'textTab') },
      { id: 'coords', label: t(lang, 'coordsTab') },
      { id: 'visibility', label: t(lang, 'visibilityTab') },
    ];
  }, [draft, lang]);

  const resolveValidTab = React.useCallback(
    (requested: ModalTabId, d: DrawingObject | null): ModalTabId => {
      if (!d) return 'style';
      if (d.type === 'longpos' || d.type === 'shortpos') {
        if (requested === 'inputs' || requested === 'style' || requested === 'visibility') {
          return requested;
        }
        return 'inputs';
      }
      if (isAdvancedFibGannType(d.type)) {
        if (requested === 'style' || requested === 'coords' || requested === 'visibility') {
          return requested;
        }
        return 'style';
      }
      if (hasInputsTab(d)) {
        if (requested === 'text') return 'style';
        return requested;
      }
      if (requested === 'inputs') return 'style';
      return requested;
    },
    []
  );

  const [tab, setTab] = useState<ModalTabId>(() => resolveValidTab(initialTab, drawing));

  React.useEffect(() => {
    setDraft(drawing);
    setTab(resolveValidTab(initialTab, drawing));
    setActiveColorSlot(null);
    setSheetPicker(null);
    setMoreMenuOpen(false);
    setEditingTitle(false);
  }, [drawing, initialTab, resolveValidTab]);

  if (!draft) return null;

  const isPosition = draft.type === 'longpos' || draft.type === 'shortpos';
  const isAdvancedFib = isAdvancedFibGannType(draft.type);
  const isTrendlineFamily = isTrendlineFamilyType(draft.type);
  const isPattern = isPatternType(draft.type);
  const activeColor = ('color' in draft && draft.color) || '#2962FF';
  const activeWidth = draft.lineWidth ?? 2;
  const activeStyle: LineDashStyle = draft.lineStyle ?? 'solid';
  const activeOpacity = Math.round((draft.opacity ?? 1) * 100);
  const inlineText = 'text' in draft ? draft.text : draft.labelText ?? '';
  const vis: DrawingVisibilityConfig = draft.visibility ?? createDefaultVisibility();

  const updateVis = (patch: Partial<DrawingVisibilityConfig>) => {
    setDraft({
      ...draft,
      visibility: {
        ...vis,
        ...patch,
      },
    });
  };

  const updateVisRange = (
    key: 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months',
    patch: Partial<VisibilityRangeSetting>,
    minBound: number,
    maxBound: number
  ) => {
    const cur = vis[key];
    const nextMin =
      patch.min !== undefined
        ? Math.max(minBound, Math.min(maxBound, Math.round(patch.min)))
        : cur.min;
    const nextMax =
      patch.max !== undefined
        ? Math.max(minBound, Math.min(maxBound, Math.round(patch.max)))
        : cur.max;
    updateVis({
      [key]: {
        enabled: patch.enabled ?? cur.enabled,
        min: Math.min(nextMin, nextMax),
        max: Math.max(nextMin, nextMax),
      },
    });
  };

  const handleResetDefaults = () => {
    setMoreMenuOpen(false);
    setActiveColorSlot(null);
    setSheetPicker(null);
    if (isAdvancedFibGannType(draft.type)) {
      const defaults = buildDefaultAdvancedDrawingProps(draft.type);
      setDraft({
        ...draft,
        ...defaults,
        lineWidth: 1,
        lineStyle: 'solid',
        opacity: 1,
        extendLeft: false,
        extendRight: false,
        hidden: false,
        locked: false,
      });
      return;
    }
    if (draft.type === 'longpos' || draft.type === 'shortpos') {
      setDraft({
        ...draft,
        accountSize: 1000,
        riskPct: 1,
        lotSize: 1,
        lineColor: '#787B86',
        lineWidth: 1,
        stopColor: '#F23645',
        targetColor: '#089981',
        textColor: '#FFFFFF',
        textSize: 12,
        showPriceLabel: true,
        statsMode: 'tp_sl_offset',
        compactStats: false,
        alwaysShowStats: false,
        hidden: false,
        locked: false,
        visibility: createDefaultVisibility(),
      });
      return;
    }
    if (draft.type === 'rect') {
      setDraft({
        ...draft,
        ...buildDefaultRectProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (draft.type === 'channel') {
      setDraft({
        ...draft,
        ...buildDefaultChannelProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (draft.type === 'regression_trend') {
      setDraft({
        ...draft,
        ...buildDefaultRegressionProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (draft.type === 'anchored_vwap') {
      setDraft({
        ...draft,
        ...buildDefaultAnchoredVwapProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (draft.type === 'fixed_range_vp' || draft.type === 'anchored_vp') {
      setDraft({
        ...draft,
        ...buildDefaultVolumeProfileProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (isPatternType(draft.type)) {
      setDraft({
        ...draft,
        ...buildDefaultPatternProps(),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    if (isTrendlineFamilyType(draft.type)) {
      setDraft({
        ...draft,
        ...buildDefaultTrendlineProps(draft.type),
        hidden: false,
        locked: false,
      } as DrawingObject);
      return;
    }
    setDraft({
      ...draft,
      color: '#2962FF',
      lineWidth: 2,
      lineStyle: 'solid',
      opacity: 1,
      extendLeft: false,
      extendRight: false,
      showMidpoint: false,
      showStats: false,
      textColor: '#2962FF',
      textSize: 12,
      textBold: false,
      textItalic: false,
      textAlignH: 'center',
      textAlignV: draft.type === 'circle' || draft.type === 'ellipse' ? 'middle' : 'top',
      hidden: false,
      locked: false,
      visibility: createDefaultVisibility(),
    } as DrawingObject);
  };

  const handleApply = () => {
    onUpdate(draft);
    onClose();
  };

  const renderLinePill = (
    slotKey: string,
    col: string,
    style: LineDashStyle,
    width: number,
    opacityVal = 1,
    muted = false
  ) => (
    <button
      type="button"
      onClick={() => setActiveColorSlot((p) => (p === slotKey ? null : slotKey))}
      className={`h-10 px-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all shrink-0 ${
        activeColorSlot === slotKey
          ? 'border-[#2962FF] ring-2 ring-[#2962FF]/20 bg-white dark:bg-[#0B0E14]'
          : 'border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#0B0E14]'
      } ${muted ? 'opacity-55' : ''}`}
    >
      <span
        className="w-6 h-6 rounded-md border border-black/10 dark:border-white/15 shrink-0 overflow-hidden relative"
        style={{
          backgroundImage:
            'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
          backgroundSize: '8px 8px',
          backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
        }}
      >
        <span
          className="absolute inset-0"
          style={{ backgroundColor: col, opacity: opacityVal }}
        />
      </span>
      <svg viewBox="0 0 36 8" className="w-8 h-2 shrink-0">
        <line
          x1="1"
          y1="4"
          x2="35"
          y2="4"
          stroke={col}
          strokeOpacity={Math.max(0.15, opacityVal)}
          strokeWidth={Math.min(3.2, Math.max(1.3, width))}
          strokeDasharray={
            style === 'dashed' ? '5 3' : style === 'dotted' ? '1.8 2.5' : undefined
          }
          strokeLinecap="round"
        />
      </svg>
    </button>
  );

  const renderCoordRow = (
    label: string,
    point: ChartPoint,
    onChangePoint: (next: ChartPoint) => void
  ) => {
    const barIdx = timeToBarIndex(point.time, candles);
    const step = 1 / Math.pow(10, Math.min(6, precision));
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            step={step}
            dir="ltr"
            value={Number(point.price.toFixed(precision))}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val)) {
                onChangePoint({ ...point, price: val });
              }
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
          />
          <input
            type="number"
            step={1}
            dir="ltr"
            value={barIdx}
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (Number.isFinite(idx)) {
                onChangePoint({ ...point, time: barIndexToTime(idx, candles) });
              }
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
          />
        </div>
      </div>
    );
  };

  const renderLevelGrid = (
    levels: DrawingLevelConfig[],
    onUpdateLevels: (next: DrawingLevelConfig[]) => void,
    slotPrefix: string
  ) => (
    <div className="grid grid-cols-2 gap-2">
      {levels.map((lvl, idx) => {
        const slotId = `${slotPrefix}-${idx}`;
        return (
          <div
            key={slotId}
            className="relative flex items-center gap-1.5 p-1.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14]/70"
          >
            <input
              type="checkbox"
              checked={lvl.enabled}
              onChange={(e) => {
                const next = levels.map((item, i) =>
                  i === idx ? { ...item, enabled: e.target.checked } : item
                );
                onUpdateLevels(next);
              }}
              className="w-4 h-4 accent-[#2962FF] shrink-0 cursor-pointer"
            />
            <InlineSwatch
              color={lvl.color}
              active={activeColorSlot === slotId}
              onClick={() =>
                setActiveColorSlot((prev) => (prev === slotId ? null : slotId))
              }
            />
            <input
              type="number"
              step="any"
              dir="ltr"
              value={lvl.value}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed)) {
                  const next = levels.map((item, i) =>
                    i === idx ? { ...item, value: parsed } : item
                  );
                  onUpdateLevels(next);
                }
              }}
              className="min-w-0 flex-1 px-2 py-1 rounded-lg bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
            {activeColorSlot === slotId && (
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
                onClick={() => setActiveColorSlot(null)}
              >
                <div onClick={(e) => e.stopPropagation()}>
                  <TradingColorPicker
                    color={lvl.color}
                    onChange={(hex) => {
                      const next = levels.map((item, i) =>
                        i === idx ? { ...item, color: hex } : item
                      );
                      onUpdateLevels(next);
                    }}
                    onClose={() => setActiveColorSlot(null)}
                    lang={lang}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderInlinePicker = (
    slotKey: string,
    color: string,
    onColorChange: (hex: string) => void,
    opacityVal?: number,
    onOpacityChange?: (op: number) => void,
    withStroke?: {
      width: number;
      onWidth: (w: 1 | 2 | 3 | 4) => void;
      style: LineDashStyle;
      onStyle: (ls: LineDashStyle) => void;
    }
  ) =>
    activeColorSlot === slotKey ? (
      <div className="my-2 flex justify-center">
        <TradingColorPicker
          color={color}
          opacity={opacityVal}
          onChange={onColorChange}
          onOpacityChange={onOpacityChange}
          lineWidth={
            withStroke
              ? (Math.min(4, Math.max(1, Math.round(withStroke.width))) as 1 | 2 | 3 | 4)
              : undefined
          }
          onLineWidthChange={withStroke?.onWidth}
          lineStyle={withStroke?.style}
          onLineStyleChange={withStroke?.onStyle}
          onClose={() => setActiveColorSlot(null)}
          lang={lang}
        />
      </div>
    ) : null;

  const isFibLineBased =
    draft.type === 'fibonacci' ||
    draft.type === 'fibext' ||
    draft.type === 'fib_channel' ||
    draft.type === 'fib_speed_fan' ||
    isPitchforkType(draft.type) ||
    draft.type === 'gann_fan';

  const hasTrendlineOption =
    draft.type === 'fibonacci' ||
    draft.type === 'fibext' ||
    draft.type === 'fib_channel' ||
    draft.type === 'fib_timezone' ||
    draft.type === 'fib_trend_time' ||
    draft.type === 'fib_arcs' ||
    draft.type === 'fib_circles' ||
    draft.type === 'fib_spiral' ||
    isPitchforkType(draft.type);

  const hasGridCorners =
    draft.type === 'fib_speed_fan' ||
    draft.type === 'gann_box' ||
    draft.type === 'gann_square' ||
    draft.type === 'gann_square_fixed';

  const currentStatsItems: TrendlineStatKey[] =
    draft.statsItems ?? (draft.type === 'infoline' || draft.type === 'trend_angle' ? ['price_range', 'percent_change', 'bars_range', 'angle'] : DEFAULT_TRENDLINE_STATS);
  const currentStatsPos: StatsPositionOption = draft.statsPosition ?? 'auto';
  const extendSummary =
    draft.extendLeft && draft.extendRight
      ? t(lang, 'extendBoth')
      : draft.extendRight
        ? t(lang, 'extendRight')
        : draft.extendLeft
          ? t(lang, 'extendLeft')
          : t(lang, 'extendNone');

  const statsSummaryText =
    currentStatsItems.length === 0
      ? t(lang, 'statsMultiSummaryEmpty')
      : currentStatsItems.map((k) => t(lang, STAT_LABEL_KEYS[k])).join('، ');

  const statsPosLabelMap: Record<StatsPositionOption, string> = {
    left: t(lang, 'alignLeft'),
    center: t(lang, 'alignCenter'),
    right: t(lang, 'alignRight'),
    auto: t(lang, 'statsPosAuto'),
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#121722] border-t sm:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={draft.customTitle ?? (t(lang, getToolTranslationKey(draft.type)) || '')}
                onChange={(e) => setDraft({ ...draft, customTitle: e.target.value })}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    setEditingTitle(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-[#2962FF] bg-slate-50 dark:bg-[#0B0E14] text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none max-w-[210px]"
              />
            ) : (
              <>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {draft.customTitle?.trim() ||
                    t(lang, getToolTranslationKey(draft.type)) ||
                    t(lang, 'settingsModalTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  aria-label="Edit title"
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dynamic TradingView Tabs */}
        <div className="px-5 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-6 overflow-x-auto">
          {availableTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setActiveColorSlot(null);
                setSheetPicker(null);
              }}
              className={`relative py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
              {tab === item.id && (
                <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-slate-900 dark:bg-white" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* ==================== LONG / SHORT POSITION INPUTS ==================== */}
          {tab === 'inputs' && isPosition && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {t(lang, 'posAccountSize')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={draft.accountSize ?? 1000}
                    onChange={(e) =>
                      setDraft({ ...draft, accountSize: Math.max(1, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {t(lang, 'posRiskPct')}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    dir="ltr"
                    value={draft.riskPct ?? 1}
                    onChange={(e) =>
                      setDraft({ ...draft, riskPct: Math.max(0.01, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {t(lang, 'posLotSize')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={draft.lotSize ?? 1}
                    onChange={(e) =>
                      setDraft({ ...draft, lotSize: Math.max(0.001, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs"
                  />
                </div>
              </div>

              {renderCoordRow(t(lang, 'entryPriceLabel'), draft.entry, (pt) =>
                setDraft({ ...draft, entry: pt })
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#089981] mb-1">
                    {t(lang, 'posTargetWord')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={Number(draft.targetPrice.toFixed(precision))}
                    onChange={(e) =>
                      setDraft({ ...draft, targetPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#F23645] mb-1">
                    {t(lang, 'posStopWord')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={Number(draft.stopPrice.toFixed(precision))}
                    onChange={(e) =>
                      setDraft({ ...draft, stopPrice: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ==================== ANALYTICAL INPUTS (VWAP / VP / REGRESSION / BARS) ==================== */}
          {tab === 'inputs' && draft.type === 'anchored_vwap' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t(lang, 'vwapSourceLabel')}
                </span>
                <select
                  value={draft.vwapSource ?? 'hlc3'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      vwapSource: e.target.value as 'hlc3' | 'close' | 'ohlc4' | 'hl2',
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                >
                  <option value="hlc3">HLC3</option>
                  <option value="close">Close</option>
                  <option value="ohlc4">OHLC4</option>
                  <option value="hl2">HL2</option>
                </select>
              </div>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'vwapBandsLabel')}</span>
                <input
                  type="checkbox"
                  checked={draft.vwapShowBands !== false}
                  onChange={(e) => setDraft({ ...draft, vwapShowBands: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {t(lang, 'vwapBand1Label')}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="5"
                    dir="ltr"
                    value={draft.vwapBandMult1 ?? 1}
                    onChange={(e) =>
                      setDraft({ ...draft, vwapBandMult1: Math.max(0.1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {t(lang, 'vwapBand2Label')}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="6"
                    dir="ltr"
                    value={draft.vwapBandMult2 ?? 2}
                    onChange={(e) =>
                      setDraft({ ...draft, vwapBandMult2: Math.max(0.1, Number(e.target.value) || 2) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'inputs' &&
            (draft.type === 'fixed_range_vp' || draft.type === 'anchored_vp') && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      {t(lang, 'vpRowCountLabel')}
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={100}
                      dir="ltr"
                      value={draft.vpRowCount ?? 24}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          vpRowCount: Math.max(8, Math.min(100, Number(e.target.value) || 24)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      {t(lang, 'vpValueAreaLabel')}
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={95}
                      dir="ltr"
                      value={draft.vpValueAreaPct ?? 70}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          vpValueAreaPct: Math.max(50, Math.min(95, Number(e.target.value) || 70)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'vpPlacementLabel')}
                  </span>
                  <select
                    value={draft.vpPlacement ?? 'left'}
                    onChange={(e) =>
                      setDraft({ ...draft, vpPlacement: e.target.value as 'left' | 'right' })
                    }
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                  >
                    <option value="left">{t(lang, 'alignLeft')}</option>
                    <option value="right">{t(lang, 'alignRight')}</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'vpWidthLabel')}
                  </span>
                  <div className="flex items-center gap-2 flex-1 max-w-[190px]">
                    <input
                      type="range"
                      min={15}
                      max={75}
                      value={draft.vpWidthPct ?? 35}
                      onChange={(e) => setDraft({ ...draft, vpWidthPct: Number(e.target.value) })}
                      className="flex-1 accent-[#2962FF]"
                    />
                    <span dir="ltr" className="w-9 text-end text-xs font-mono">
                      {draft.vpWidthPct ?? 35}%
                    </span>
                  </div>
                </div>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>{t(lang, 'vpShowPocLabel')}</span>
                  <input
                    type="checkbox"
                    checked={draft.vpShowPoc !== false}
                    onChange={(e) => setDraft({ ...draft, vpShowPoc: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                </label>
              </div>
            )}

          {tab === 'inputs' && draft.type === 'regression_trend' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {t(lang, 'regUpperDevLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="6"
                    dir="ltr"
                    value={draft.regUpperMult ?? 2}
                    onChange={(e) =>
                      setDraft({ ...draft, regUpperMult: Math.max(0.1, Number(e.target.value) || 2) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {t(lang, 'regLowerDevLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="6"
                    dir="ltr"
                    value={draft.regLowerMult ?? 2}
                    onChange={(e) =>
                      setDraft({ ...draft, regLowerMult: Math.max(0.1, Number(e.target.value) || 2) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  />
                </div>
              </div>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'regShowUpperLabel')}</span>
                <input
                  type="checkbox"
                  checked={draft.regShowUpper !== false}
                  onChange={(e) => setDraft({ ...draft, regShowUpper: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'regShowLowerLabel')}</span>
                <input
                  type="checkbox"
                  checked={draft.regShowLower !== false}
                  onChange={(e) => setDraft({ ...draft, regShowLower: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'regShowPearsonLabel')}</span>
                <input
                  type="checkbox"
                  checked={draft.regShowPearson !== false}
                  onChange={(e) => setDraft({ ...draft, regShowPearson: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'extendRight')}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.extendRight)}
                  onChange={(e) => setDraft({ ...draft, extendRight: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
            </div>
          )}

          {tab === 'inputs' && draft.type === 'bars_pattern' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t(lang, 'styleTab')}
                </span>
                <select
                  value={draft.barsPatternMode ?? 'candles'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      barsPatternMode: e.target.value as 'candles' | 'bars' | 'line',
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                >
                  <option value="candles">Candles</option>
                  <option value="bars">Bars</option>
                  <option value="line">Line</option>
                </select>
              </div>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'invertPatternLabel')}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.invertedPattern)}
                  onChange={(e) => setDraft({ ...draft, invertedPattern: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'mirrorPatternLabel')}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.mirroredPattern)}
                  onChange={(e) => setDraft({ ...draft, mirroredPattern: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>
            </div>
          )}

          {/* ==================== LONG / SHORT POSITION STYLE ==================== */}
          {tab === 'style' && isPosition && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t(lang, 'posLinesLabel')}
                </span>
                <div className="flex items-center gap-2">
                  <InlineSwatch
                    color={draft.lineColor ?? '#787B86'}
                    active={activeColorSlot === 'posLine'}
                    onClick={() =>
                      setActiveColorSlot((p) => (p === 'posLine' ? null : 'posLine'))
                    }
                  />
                  <select
                    value={draft.lineWidth ?? 1}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lineWidth: Number(e.target.value) as 1 | 2 | 3 | 4,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  >
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>
                        {w}px
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {renderInlinePicker('posLine', draft.lineColor ?? '#787B86', (hex) =>
                setDraft({ ...draft, lineColor: hex })
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t(lang, 'posStopColorLabel')}
                </span>
                <InlineSwatch
                  color={draft.stopColor ?? '#F23645'}
                  active={activeColorSlot === 'posStop'}
                  onClick={() =>
                    setActiveColorSlot((p) => (p === 'posStop' ? null : 'posStop'))
                  }
                />
              </div>
              {renderInlinePicker('posStop', draft.stopColor ?? '#F23645', (hex) =>
                setDraft({ ...draft, stopColor: hex })
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t(lang, 'posTargetColorLabel')}
                </span>
                <InlineSwatch
                  color={draft.targetColor ?? '#089981'}
                  active={activeColorSlot === 'posTarget'}
                  onClick={() =>
                    setActiveColorSlot((p) => (p === 'posTarget' ? null : 'posTarget'))
                  }
                />
              </div>
              {renderInlinePicker('posTarget', draft.targetColor ?? '#089981', (hex) =>
                setDraft({ ...draft, targetColor: hex })
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t(lang, 'textLabel')}
                </span>
                <div className="flex items-center gap-2">
                  <InlineSwatch
                    color={draft.textColor ?? '#FFFFFF'}
                    active={activeColorSlot === 'posText'}
                    onClick={() =>
                      setActiveColorSlot((p) => (p === 'posText' ? null : 'posText'))
                    }
                  />
                  <select
                    value={draft.textSize ?? 12}
                    onChange={(e) =>
                      setDraft({ ...draft, textSize: Number(e.target.value) })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  >
                    {[10, 11, 12, 13, 14, 16].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {renderInlinePicker('posText', draft.textColor ?? '#FFFFFF', (hex) =>
                setDraft({ ...draft, textColor: hex })
              )}

              <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <span>{t(lang, 'posPriceLabelCheck')}</span>
                <input
                  type="checkbox"
                  checked={draft.showPriceLabel !== false}
                  onChange={(e) => setDraft({ ...draft, showPriceLabel: e.target.checked })}
                  className="w-4 h-4 accent-[#2962FF]"
                />
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-[#1E2638] space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t(lang, 'posInfoSection')}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t(lang, 'posStatsLabel')}
                  </span>
                  <select
                    value={draft.statsMode ?? 'tp_sl_offset'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        statsMode: e.target.value as 'tp_sl_offset' | 'full' | 'ticks_only',
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="tp_sl_offset">{t(lang, 'posStatsTpSlOffset')}</option>
                    <option value="full">{t(lang, 'posStatsFull')}</option>
                    <option value="ticks_only">{t(lang, 'posStatsTicksOnly')}</option>
                  </select>
                </div>

                <label className="flex items-center justify-between py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>{t(lang, 'posCompactStats')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.compactStats)}
                    onChange={(e) => setDraft({ ...draft, compactStats: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                </label>

                <label className="flex items-center justify-between py-0.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>{t(lang, 'posAlwaysShowStats')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.alwaysShowStats)}
                    onChange={(e) => setDraft({ ...draft, alwaysShowStats: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* ==================== ADVANCED FIB / GANN / PITCHFORK STYLE ==================== */}
          {tab === 'style' && isAdvancedFib && (
            <div className="space-y-4">
              {hasTrendlineOption && (
                <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-[#1E2638]">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showTrendline !== false}
                        onChange={(e) => setDraft({ ...draft, showTrendline: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'trendlineToggleLabel')}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <InlineSwatch
                        color={draft.trendlineColor ?? '#787B86'}
                        active={activeColorSlot === 'trendline'}
                        onClick={() =>
                          setActiveColorSlot((p) => (p === 'trendline' ? null : 'trendline'))
                        }
                      />
                      <select
                        value={draft.trendlineStyle ?? 'dashed'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            trendlineStyle: e.target.value as LineDashStyle,
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                      >
                        <option value="solid">{t(lang, 'lineSolid')}</option>
                        <option value="dashed">{t(lang, 'lineDashed')}</option>
                        <option value="dotted">{t(lang, 'lineDotted')}</option>
                      </select>
                      <select
                        value={draft.trendlineWidth ?? 1}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            trendlineWidth: Number(e.target.value) as 1 | 2 | 3 | 4,
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                      >
                        {[1, 2, 3, 4].map((w) => (
                          <option key={w} value={w}>
                            {w}px
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {renderInlinePicker('trendline', draft.trendlineColor ?? '#787B86', (hex) =>
                    setDraft({ ...draft, trendlineColor: hex })
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t(lang, 'levelsLineLabel')}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={activeStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, lineStyle: e.target.value as LineDashStyle })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                  >
                    <option value="solid">{t(lang, 'lineSolid')}</option>
                    <option value="dashed">{t(lang, 'lineDashed')}</option>
                    <option value="dotted">{t(lang, 'lineDotted')}</option>
                  </select>
                  <select
                    value={activeWidth}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lineWidth: Number(e.target.value) as 1 | 2 | 3 | 4,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  >
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>
                        {w}px
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isFibLineBased && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendLeft)}
                      onChange={(e) => setDraft({ ...draft, extendLeft: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'extendLinesLeft')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendRight)}
                      onChange={(e) => setDraft({ ...draft, extendRight: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'extendLinesRight')}</span>
                  </label>
                </div>
              )}

              {draft.levelsConfig && draft.levelsConfig.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1E2638]">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {t(lang, 'levelsCheckLabel')}
                  </div>
                  {renderLevelGrid(
                    draft.levelsConfig,
                    (next) => setDraft({ ...draft, levelsConfig: next }),
                    'lvl'
                  )}
                </div>
              )}

              {draft.timeLevelsConfig && draft.timeLevelsConfig.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1E2638]">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {t(lang, 'timeScaleGroupLabel')}
                  </div>
                  {renderLevelGrid(
                    draft.timeLevelsConfig,
                    (next) => setDraft({ ...draft, timeLevelsConfig: next }),
                    'tlvl'
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.useSingleColor)}
                      onChange={(e) => setDraft({ ...draft, useSingleColor: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'useOneColorLabel')}</span>
                  </label>
                  <InlineSwatch
                    color={draft.singleColor ?? '#2962FF'}
                    active={activeColorSlot === 'single'}
                    onClick={() =>
                      setActiveColorSlot((p) => (p === 'single' ? null : 'single'))
                    }
                  />
                </div>
                {renderInlinePicker('single', draft.singleColor ?? '#2962FF', (hex) =>
                  setDraft({ ...draft, singleColor: hex })
                )}

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={draft.backgroundEnabled !== false}
                      onChange={(e) =>
                        setDraft({ ...draft, backgroundEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'backgroundToggleLabel')}</span>
                  </label>
                  <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={draft.backgroundOpacity ?? 15}
                      onChange={(e) =>
                        setDraft({ ...draft, backgroundOpacity: Number(e.target.value) })
                      }
                      className="flex-1 accent-[#2962FF] cursor-pointer"
                    />
                    <span dir="ltr" className="w-9 text-end text-[11px] font-mono tabular-nums text-slate-500">
                      {draft.backgroundOpacity ?? 15}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.reverse)}
                      onChange={(e) => setDraft({ ...draft, reverse: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'reverseToolLabel')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.invert)}
                      onChange={(e) => setDraft({ ...draft, invert: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'invertLevelsLabel')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showPrices !== false}
                      onChange={(e) => setDraft({ ...draft, showPrices: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'pricesCheckLabel')}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showLevels !== false}
                      onChange={(e) => setDraft({ ...draft, showLevels: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                    <span>{t(lang, 'levelsCheckLabel')}</span>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <select
                    value={draft.levelsFormat ?? 'values'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        levelsFormat: e.target.value as 'values' | 'percent',
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                  >
                    <option value="values">{t(lang, 'levelsFormatValues')}</option>
                    <option value="percent">{t(lang, 'levelsFormatPercent')}</option>
                  </select>

                  <select
                    value={draft.labelsAlignH ?? 'left'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        labelsAlignH: e.target.value as 'left' | 'center' | 'right',
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                  >
                    <option value="left">{t(lang, 'alignLeft')}</option>
                    <option value="center">{t(lang, 'alignCenter')}</option>
                    <option value="right">{t(lang, 'alignRight')}</option>
                  </select>

                  <select
                    value={draft.textSize ?? 11}
                    onChange={(e) => setDraft({ ...draft, textSize: Number(e.target.value) })}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                  >
                    {[9, 10, 11, 12, 14, 16].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}px
                      </option>
                    ))}
                  </select>
                </div>

                {(draft.type === 'fibonacci' || draft.type === 'fibext') && (
                  <label className="flex items-center justify-between pt-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <span>{t(lang, 'logScaleFibLabel')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.logScaleFib)}
                      onChange={(e) => setDraft({ ...draft, logScaleFib: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                  </label>
                )}

                {hasGridCorners && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showGrid !== false}
                        onChange={(e) => setDraft({ ...draft, showGrid: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'showGridFibLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showAngles !== false}
                        onChange={(e) => setDraft({ ...draft, showAngles: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'showAnglesGannLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.topLabels !== false}
                        onChange={(e) => setDraft({ ...draft, topLabels: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'topLabelsLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.bottomLabels !== false}
                        onChange={(e) => setDraft({ ...draft, bottomLabels: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'bottomLabelsLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.leftLabels !== false}
                        onChange={(e) => setDraft({ ...draft, leftLabels: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'leftLabelsLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.rightLabels !== false}
                        onChange={(e) => setDraft({ ...draft, rightLabels: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                      <span>{t(lang, 'rightLabelsLabel')}</span>
                    </label>
                  </div>
                )}

                {draft.type === 'fib_arcs' && (
                  <label className="flex items-center justify-between pt-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <span>{t(lang, 'fullCirclesLabel')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.fullCircles)}
                      onChange={(e) => setDraft({ ...draft, fullCircles: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                  </label>
                )}

                {draft.type === 'fib_spiral' && (
                  <label className="flex items-center justify-between pt-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <span>{t(lang, 'counterclockwiseLabel')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.counterclockwise)}
                      onChange={(e) =>
                        setDraft({ ...draft, counterclockwise: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                  </label>
                )}

                {(draft.type === 'gann_square' ||
                  draft.type === 'gann_square_fixed' ||
                  draft.type === 'gann_fan') && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'percentCoeffsLabel')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.percentCoeffs)}
                        onChange={(e) =>
                          setDraft({ ...draft, percentCoeffs: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(lang, 'priceBarRatioLabel')}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        dir="ltr"
                        value={draft.priceBarRatio ?? 1}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            priceBarRatio: Math.max(0.01, Number(e.target.value) || 1),
                          })
                        }
                        className="w-24 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== RECTANGLE STYLE (TradingView مستطيل) ==================== */}
          {tab === 'style' && draft.type === 'rect' && (() => {
            const borderColor = draft.color || '#2962FF';
            const borderOpacity = draft.opacity ?? 1;
            const borderStyle: LineDashStyle = draft.lineStyle ?? 'solid';
            const borderWidth = draft.lineWidth ?? 2;
            const midEnabled = Boolean(draft.showMiddleLine);
            const midColor = draft.middleLineColor ?? borderColor;
            const midOpacity = draft.middleLineOpacity ?? 1;
            const midStyle: LineDashStyle = draft.middleLineStyle ?? 'dashed';
            const midWidth = draft.middleLineWidth ?? 1;
            const bgEnabled = draft.backgroundEnabled !== false;
            const bgColor = draft.backgroundColor ?? borderColor;
            const bgOpacityPct = draft.backgroundOpacity ?? 18;

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'extendLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSheetPicker('extend')}
                    className="min-w-[165px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{extendSummary}</span>
                    <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'borderLabel')}
                  </span>
                  {renderLinePill('rectBorder', borderColor, borderStyle, borderWidth, borderOpacity)}
                </div>

                {renderInlinePicker(
                  'rectBorder',
                  borderColor,
                  (c) => setDraft({ ...draft, color: c }),
                  borderOpacity,
                  (op) => setDraft({ ...draft, opacity: op }),
                  {
                    width: borderWidth,
                    onWidth: (w) => setDraft({ ...draft, lineWidth: w }),
                    style: borderStyle,
                    onStyle: (ls) => setDraft({ ...draft, lineStyle: ls }),
                  }
                )}

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={midEnabled}
                      onChange={(e) => setDraft({ ...draft, showMiddleLine: e.target.checked })}
                      className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF] rounded cursor-pointer"
                    />
                    <span>{t(lang, 'middleLineLabel')}</span>
                  </label>
                  {renderLinePill('rectMid', midColor, midStyle, midWidth, midOpacity, !midEnabled)}
                </div>

                {renderInlinePicker(
                  'rectMid',
                  midColor,
                  (c) => setDraft({ ...draft, middleLineColor: c, showMiddleLine: true }),
                  midOpacity,
                  (op) => setDraft({ ...draft, middleLineOpacity: op, showMiddleLine: true }),
                  {
                    width: midWidth,
                    onWidth: (w) => setDraft({ ...draft, middleLineWidth: w, showMiddleLine: true }),
                    style: midStyle,
                    onStyle: (ls) => setDraft({ ...draft, middleLineStyle: ls, showMiddleLine: true }),
                  }
                )}

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgEnabled}
                      onChange={(e) => setDraft({ ...draft, backgroundEnabled: e.target.checked })}
                      className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF] rounded cursor-pointer"
                    />
                    <span>{t(lang, 'backgroundLabel')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveColorSlot((p) => (p === 'rectBg' ? null : 'rectBg'))}
                    className={`w-9 h-9 rounded-xl border p-1 cursor-pointer flex items-center justify-center ${
                      activeColorSlot === 'rectBg'
                        ? 'border-[#2962FF] ring-2 ring-[#2962FF]/30'
                        : 'border-slate-200 dark:border-[#1E2638]'
                    } ${!bgEnabled ? 'opacity-50' : ''}`}
                    style={{
                      backgroundImage:
                        'repeating-conic-gradient(#cbd5e1 0% 25%, transparent 0% 50%)',
                      backgroundSize: '10px 10px',
                    }}
                  >
                    <span
                      className="w-full h-full rounded-md"
                      style={{
                        backgroundColor: bgColor,
                        opacity: bgOpacityPct / 100,
                      }}
                    />
                  </button>
                </div>

                {renderInlinePicker(
                  'rectBg',
                  bgColor,
                  (c) => setDraft({ ...draft, backgroundColor: c, backgroundEnabled: true }),
                  bgOpacityPct / 100,
                  (op) => setDraft({ ...draft, backgroundOpacity: Math.round(op * 100) })
                )}
              </div>
            );
          })()}

          {/* ==================== PARALLEL CHANNEL STYLE (قناة متوازية) ==================== */}
          {tab === 'style' && draft.type === 'channel' && (() => {
            const channelLevels = draft.levelsConfig?.length
              ? draft.levelsConfig
              : getDefaultChannelLevels();
            const bgEnabled = draft.backgroundEnabled !== false;
            const bgColor = draft.backgroundColor ?? draft.color ?? '#2962FF';
            const bgOpacityPct = draft.backgroundOpacity ?? 12;

            return (
              <div className="space-y-3">
                <div className="space-y-2">
                  {channelLevels.map((lvl, idx) => {
                    const slotId = `ch-lvl-${idx}`;
                    const lvlStyle: LineDashStyle = lvl.lineStyle ?? (lvl.value === 0.5 ? 'dashed' : 'solid');
                    const lvlWidth = lvl.lineWidth ?? (lvl.value === 0 || lvl.value === 1 ? 2 : 1);
                    const isBaseLine = lvl.value === 0 || lvl.value === 1;
                    return (
                      <div key={idx} className="space-y-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-5 flex items-center justify-center shrink-0">
                            {isBaseLine ? (
                              <span className="w-3.5 h-3.5 rounded border border-transparent" />
                            ) : (
                              <input
                                type="checkbox"
                                checked={lvl.enabled}
                                onChange={(e) => {
                                  const next = channelLevels.map((item, i) =>
                                    i === idx ? { ...item, enabled: e.target.checked } : item
                                  );
                                  setDraft({ ...draft, levelsConfig: next });
                                }}
                                className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF] cursor-pointer"
                              />
                            )}
                          </div>

                          <input
                            type="number"
                            step="any"
                            dir="ltr"
                            value={lvl.value}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              if (!Number.isNaN(parsed)) {
                                const next = channelLevels.map((item, i) =>
                                  i === idx ? { ...item, value: parsed } : item
                                );
                                setDraft({ ...draft, levelsConfig: next });
                              }
                            }}
                            className={`flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs font-mono tabular-nums focus:outline-none focus:border-[#2962FF] ${
                              lvl.enabled
                                ? 'bg-white dark:bg-[#0B0E14] border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100'
                                : 'bg-slate-100 dark:bg-[#0B0E14]/40 border-slate-200/70 dark:border-[#1E2638]/60 text-slate-400'
                            }`}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setActiveColorSlot((prev) => (prev === slotId ? null : slotId))
                            }
                            className={`h-9 px-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer shrink-0 transition-opacity ${
                              activeColorSlot === slotId
                                ? 'border-[#2962FF] bg-[#2962FF]/10'
                                : 'border-slate-200 dark:border-[#1E2638] bg-slate-100/80 dark:bg-[#0B0E14]'
                            } ${!lvl.enabled ? 'opacity-50' : ''}`}
                          >
                            <svg viewBox="0 0 36 8" className="w-8 h-2 shrink-0">
                              <line
                                x1="1"
                                y1="4"
                                x2="35"
                                y2="4"
                                stroke={lvl.color}
                                strokeWidth={Math.min(3, Math.max(1.3, lvlWidth))}
                                strokeDasharray={
                                  lvlStyle === 'dashed'
                                    ? '5 3'
                                    : lvlStyle === 'dotted'
                                      ? '1.8 2.5'
                                      : undefined
                                }
                                strokeLinecap="round"
                              />
                            </svg>
                            <span
                              className="w-6 h-6 rounded-md border border-black/15 dark:border-white/20 shrink-0"
                              style={{ backgroundColor: lvl.color }}
                            />
                          </button>
                        </div>

                        {activeColorSlot === slotId && (
                          <div className="flex justify-center py-1">
                            <TradingColorPicker
                              color={lvl.color}
                              onChange={(hex) => {
                                const next = channelLevels.map((item, i) =>
                                  i === idx ? { ...item, color: hex, enabled: true } : item
                                );
                                setDraft({
                                  ...draft,
                                  ...(lvl.value === 0 ? { color: hex } : {}),
                                  levelsConfig: next,
                                });
                              }}
                              lineWidth={lvlWidth}
                              onLineWidthChange={(w) => {
                                const next = channelLevels.map((item, i) =>
                                  i === idx ? { ...item, lineWidth: w } : item
                                );
                                setDraft({ ...draft, levelsConfig: next });
                              }}
                              lineStyle={lvlStyle}
                              onLineStyleChange={(ls) => {
                                const next = channelLevels.map((item, i) =>
                                  i === idx ? { ...item, lineStyle: ls } : item
                                );
                                setDraft({ ...draft, levelsConfig: next });
                              }}
                              onClose={() => setActiveColorSlot(null)}
                              lang={lang}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'extendLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSheetPicker('extend')}
                    className="min-w-[165px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{extendSummary}</span>
                    <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgEnabled}
                      onChange={(e) => setDraft({ ...draft, backgroundEnabled: e.target.checked })}
                      className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF] rounded cursor-pointer"
                    />
                    <span>{t(lang, 'backgroundLabel')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveColorSlot((p) => (p === 'chBg' ? null : 'chBg'))}
                    className={`w-9 h-9 rounded-xl border p-1 cursor-pointer flex items-center justify-center ${
                      activeColorSlot === 'chBg'
                        ? 'border-[#2962FF] ring-2 ring-[#2962FF]/30'
                        : 'border-slate-200 dark:border-[#1E2638]'
                    } ${!bgEnabled ? 'opacity-50' : ''}`}
                    style={{
                      backgroundImage:
                        'repeating-conic-gradient(#cbd5e1 0% 25%, transparent 0% 50%)',
                      backgroundSize: '10px 10px',
                    }}
                  >
                    <span
                      className="w-full h-full rounded-md"
                      style={{
                        backgroundColor: bgColor,
                        opacity: Math.max(0.08, bgOpacityPct / 100),
                      }}
                    />
                  </button>
                </div>

                {renderInlinePicker(
                  'chBg',
                  bgColor,
                  (c) => setDraft({ ...draft, backgroundColor: c, backgroundEnabled: true }),
                  bgOpacityPct / 100,
                  (op) => setDraft({ ...draft, backgroundOpacity: Math.round(op * 100) })
                )}
              </div>
            );
          })()}

          {/* ==================== TRENDLINE FAMILY STYLE (TradingView خط اتجاه EXACT) ==================== */}
          {tab === 'style' && isTrendlineFamily && (() => {
            const leftCap: LineEndCap = draft.leftEndCap ?? 'normal';
            const rightCap: LineEndCap =
              draft.rightEndCap ?? (draft.type === 'arrow' ? 'arrow' : 'normal');
            const showExtendRow =
              draft.type !== 'hline' && draft.type !== 'vline' && draft.type !== 'crossline';

            return (
              <div className="space-y-4">
                {/* Line Row: [o—] [—o] [swatch+line] | خط */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'lineSingleLabel')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSheetPicker('leftCap')}
                      title={t(lang, 'endCapNormal')}
                      className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer hover:border-[#2962FF]"
                    >
                      <LineEndCapIcon side="left" cap={leftCap} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSheetPicker('rightCap')}
                      title={t(lang, 'endCapArrow')}
                      className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer hover:border-[#2962FF]"
                    >
                      <LineEndCapIcon side="right" cap={rightCap} />
                    </button>
                    {renderLinePill(
                      'trendMain',
                      activeColor,
                      activeStyle,
                      activeWidth,
                      draft.opacity ?? 1
                    )}
                  </div>
                </div>

                {renderInlinePicker(
                  'trendMain',
                  activeColor,
                  (c) => setDraft({ ...draft, color: c } as DrawingObject),
                  draft.opacity ?? 1,
                  (op) => setDraft({ ...draft, opacity: op }),
                  {
                    width: activeWidth,
                    onWidth: (w) => setDraft({ ...draft, lineWidth: w }),
                    style: activeStyle,
                    onStyle: (ls) => setDraft({ ...draft, lineStyle: ls }),
                  }
                )}

                {/* Extend Row */}
                {showExtendRow && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t(lang, 'extendLabel')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSheetPicker('extend')}
                      className="min-w-[175px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{extendSummary}</span>
                      <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                    </button>
                  </div>
                )}

                {/* Midpoint + Price Label Checkboxes */}
                <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>{t(lang, 'showMidpoint')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showMidpoint)}
                    onChange={(e) => setDraft({ ...draft, showMidpoint: e.target.checked })}
                    className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                  />
                </label>

                <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <span>{t(lang, 'priceLabelTitle')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showPriceTag)}
                    onChange={(e) => setDraft({ ...draft, showPriceTag: e.target.checked })}
                    className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                  />
                </label>

                {/* Info Section (معلومات) */}
                {showExtendRow && (
                  <div className="pt-3 border-t border-slate-200 dark:border-[#1E2638] space-y-3">
                    <div className="text-[11px] font-bold text-slate-400">
                      {t(lang, 'posInfoSection')}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                        {t(lang, 'posStatsLabel')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSheetPicker('stats')}
                        className="min-w-[175px] max-w-[220px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{statsSummaryText}</span>
                        <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                        {t(lang, 'statsPosLabel')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSheetPicker('statsPos')}
                        className="min-w-[175px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>{statsPosLabelMap[currentStatsPos]}</span>
                        <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                      </button>
                    </div>

                    <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'posAlwaysShowStats')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.alwaysShowStats ?? draft.showStats)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            alwaysShowStats: e.target.checked,
                            showStats: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ==================== STAMP / VISUALS / IMAGE / TABLE SPECIAL STYLE ==================== */}
          {tab === 'style' &&
            !isPosition &&
            !isAdvancedFib &&
            draft.type !== 'rect' &&
            draft.type !== 'channel' &&
            !isTrendlineFamily && (
              <div className="space-y-4">
                {/* Stamp Visuals Picker */}
                {draft.type === 'stamp' && (
                  <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-[#1E2638]">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t(lang, 'visualsPickTitle')}
                    </div>
                    <div className="grid grid-cols-6 gap-1.5 max-h-40 overflow-y-auto p-1 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]">
                      {VISUAL_ICONS.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              stampKind: 'icon',
                              stampValue: ic.value,
                              color: ic.defaultColor || draft.color,
                            })
                          }
                          className={`h-9 rounded-lg text-sm flex items-center justify-center cursor-pointer ${
                            draft.stampValue === ic.value || draft.stampValue === ic.id
                              ? 'bg-[#2962FF] text-white'
                              : 'hover:bg-slate-200 dark:hover:bg-[#1E2638] text-slate-700 dark:text-slate-200'
                          }`}
                          title={lang === 'ar' ? ic.labelAr : ic.labelEn}
                        >
                          {ic.value}
                        </button>
                      ))}
                      {VISUAL_STICKERS.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              stampKind: 'sticker',
                              stampValue: st.value,
                            } as DrawingObject)
                          }
                          className={`h-9 rounded-lg text-base flex items-center justify-center cursor-pointer border ${
                            draft.stampValue === st.value
                              ? 'border-[#2962FF] bg-[#2962FF]/15 ring-1 ring-[#2962FF]'
                              : 'border-slate-200 dark:border-[#1E2638] hover:bg-slate-200 dark:hover:bg-[#1E2638]'
                          }`}
                          title={lang === 'ar' ? st.labelAr : st.labelEn}
                        >
                          {st.value}
                        </button>
                      ))}
                      {VISUAL_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, stampKind: 'emoji', stampValue: em })
                          }
                          className={`h-9 rounded-lg text-base flex items-center justify-center cursor-pointer ${
                            draft.stampValue === em
                              ? 'bg-[#2962FF]/20 ring-1 ring-[#2962FF]'
                              : 'hover:bg-slate-200 dark:hover:bg-[#1E2638]'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(lang, 'fontSizeLabel')}
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={56}
                        value={draft.stampSize ?? 28}
                        onChange={(e) =>
                          setDraft({ ...draft, stampSize: Number(e.target.value) })
                        }
                        className="flex-1 max-w-[180px] accent-[#2962FF]"
                      />
                      <span dir="ltr" className="text-xs font-mono w-10 text-end">
                        {draft.stampSize ?? 28}px
                      </span>
                    </div>
                  </div>
                )}

                {/* Image Upload / URL for image_annotation */}
                {draft.type === 'image_annotation' && (
                  <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-[#1E2638]">
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-[#2962FF]/60 bg-[#2962FF]/5 text-xs font-semibold text-[#2962FF] cursor-pointer hover:bg-[#2962FF]/10">
                      <Upload className="w-4 h-4" />
                      <span>{t(lang, 'imageUploadLabel')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setDraft({ ...draft, imageDataUrl: reader.result });
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={draft.imageDataUrl ?? ''}
                      onChange={(e) => setDraft({ ...draft, imageDataUrl: e.target.value })}
                      placeholder={t(lang, 'imageUrlPlaceholder')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                    />
                  </div>
                )}

                {/* Table Editor for table_annotation */}
                {draft.type === 'table_annotation' && (
                  <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-[#1E2638]">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t(lang, 'tableRowsEditLabel')}
                    </label>
                    <textarea
                      rows={4}
                      dir="ltr"
                      value={(
                        draft.tableData ?? [
                          ['Level', 'Price', 'Note'],
                          ['Support', '0.00', 'Key zone'],
                        ]
                      )
                        .map((row) => row.join(' | '))
                        .join('\n')}
                      onChange={(e) => {
                        const rows = e.target.value
                          .split('\n')
                          .map((line) => line.split('|').map((c) => c.trim()));
                        setDraft({ ...draft, tableData: rows });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono"
                    />
                  </div>
                )}

                {/* Main Color + Stroke Pill */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t(lang, 'lineSingleLabel')}
                  </span>
                  {renderLinePill(
                    'style',
                    activeColor,
                    activeStyle,
                    activeWidth,
                    draft.opacity ?? 1
                  )}
                </div>

                {renderInlinePicker(
                  'style',
                  activeColor,
                  (c) =>
                    setDraft(
                      draft.type === 'text'
                        ? ({ ...draft, color: c, textColor: c } as DrawingObject)
                        : ({ ...draft, color: c } as DrawingObject)
                    ),
                  draft.opacity ?? 1,
                  (op) => setDraft({ ...draft, opacity: op }),
                  {
                    width: activeWidth,
                    onWidth: (w) => setDraft({ ...draft, lineWidth: w }),
                    style: activeStyle,
                    onStyle: (ls) => setDraft({ ...draft, lineStyle: ls }),
                  }
                )}

                {/* Background fill row for shapes, boxes, patterns & annotations */}
                {(isPattern ||
                  draft.type === 'ellipse' ||
                  draft.type === 'circle' ||
                  draft.type === 'rotated_rect' ||
                  draft.type === 'triangle' ||
                  draft.type === 'polyline' ||
                  draft.type === 'arc' ||
                  draft.type === 'note' ||
                  draft.type === 'price_note' ||
                  draft.type === 'callout' ||
                  draft.type === 'comment' ||
                  draft.type === 'table_annotation' ||
                  draft.type === 'regression_trend' ||
                  draft.type === 'flat_top_bottom' ||
                  draft.type === 'disjoint_channel') && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.backgroundEnabled !== false && draft.filled !== false}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backgroundEnabled: e.target.checked,
                              filled: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF] rounded cursor-pointer"
                        />
                        <span>{t(lang, 'backgroundLabel')}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setActiveColorSlot((p) => (p === 'shapeBg' ? null : 'shapeBg'))}
                        className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#1E2638] p-1 cursor-pointer flex items-center justify-center"
                        style={{
                          backgroundImage:
                            'repeating-conic-gradient(#cbd5e1 0% 25%, transparent 0% 50%)',
                          backgroundSize: '10px 10px',
                        }}
                      >
                        <span
                          className="w-full h-full rounded-md"
                          style={{
                            backgroundColor: draft.backgroundColor ?? activeColor,
                            opacity: (draft.backgroundOpacity ?? 18) / 100,
                          }}
                        />
                      </button>
                    </div>
                    {renderInlinePicker(
                      'shapeBg',
                      draft.backgroundColor ?? activeColor,
                      (c) =>
                        setDraft({
                          ...draft,
                          backgroundColor: c,
                          backgroundEnabled: true,
                          filled: true,
                        }),
                      (draft.backgroundOpacity ?? 18) / 100,
                      (op) => setDraft({ ...draft, backgroundOpacity: Math.round(op * 100) })
                    )}
                  </>
                )}

                {/* Polyline closed path */}
                {draft.type === 'polyline' && (
                  <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <span>{t(lang, 'closedPathLabel')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.closedPath)}
                      onChange={(e) => setDraft({ ...draft, closedPath: e.target.checked })}
                      className="w-4 h-4 accent-[#2962FF]"
                    />
                  </label>
                )}

                {/* Patterns & Elliott Waves Options */}
                {isPattern && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
                    <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'showWaveLabelsLabel')}</span>
                      <input
                        type="checkbox"
                        checked={draft.showWaveLabels !== false}
                        onChange={(e) => setDraft({ ...draft, showWaveLabels: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'showRatiosLabel')}</span>
                      <input
                        type="checkbox"
                        checked={draft.showRatios !== false}
                        onChange={(e) => setDraft({ ...draft, showRatios: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                    </label>
                    {draft.type.startsWith('elliott_') && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          {t(lang, 'waveDegreeLabel')}
                        </span>
                        <select
                          value={draft.waveDegree ?? 'intermediate'}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              waveDegree: e.target.value as DrawingObject['waveDegree'],
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs"
                        >
                          <option value="subminuette">Subminuette</option>
                          <option value="minuette">Minuette</option>
                          <option value="minute">Minute</option>
                          <option value="minor">Minor</option>
                          <option value="intermediate">Intermediate</option>
                          <option value="primary">Primary</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Volume Profile colors */}
                {(draft.type === 'fixed_range_vp' || draft.type === 'anchored_vp') && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(lang, 'vpUpColorLabel')}
                      </span>
                      <InlineSwatch
                        color={draft.vpUpColor ?? '#2962FF'}
                        active={activeColorSlot === 'vpUp'}
                        onClick={() => setActiveColorSlot((p) => (p === 'vpUp' ? null : 'vpUp'))}
                      />
                    </div>
                    {renderInlinePicker('vpUp', draft.vpUpColor ?? '#2962FF', (c) =>
                      setDraft({ ...draft, vpUpColor: c })
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(lang, 'vpDownColorLabel')}
                      </span>
                      <InlineSwatch
                        color={draft.vpDownColor ?? '#F59E0B'}
                        active={activeColorSlot === 'vpDown'}
                        onClick={() => setActiveColorSlot((p) => (p === 'vpDown' ? null : 'vpDown'))}
                      />
                    </div>
                    {renderInlinePicker('vpDown', draft.vpDownColor ?? '#F59E0B', (c) =>
                      setDraft({ ...draft, vpDownColor: c })
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(lang, 'vpPocColorLabel')}
                      </span>
                      <InlineSwatch
                        color={draft.vpPocColor ?? '#F23645'}
                        active={activeColorSlot === 'vpPoc'}
                        onClick={() => setActiveColorSlot((p) => (p === 'vpPoc' ? null : 'vpPoc'))}
                      />
                    </div>
                    {renderInlinePicker('vpPoc', draft.vpPocColor ?? '#F23645', (c) =>
                      setDraft({ ...draft, vpPocColor: c })
                    )}
                  </div>
                )}

                {/* Forecast Win/Loss Colors */}
                {draft.type === 'forecast' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#089981]">{t(lang, 'posTargetWord')}</span>
                      <InlineSwatch
                        color={draft.forecastSuccessColor ?? '#089981'}
                        active={activeColorSlot === 'fcWin'}
                        onClick={() => setActiveColorSlot((p) => (p === 'fcWin' ? null : 'fcWin'))}
                      />
                    </div>
                    {renderInlinePicker('fcWin', draft.forecastSuccessColor ?? '#089981', (c) =>
                      setDraft({ ...draft, forecastSuccessColor: c })
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#F23645]">{t(lang, 'posStopWord')}</span>
                      <InlineSwatch
                        color={draft.forecastFailColor ?? '#F23645'}
                        active={activeColorSlot === 'fcLose'}
                        onClick={() => setActiveColorSlot((p) => (p === 'fcLose' ? null : 'fcLose'))}
                      />
                    </div>
                    {renderInlinePicker('fcLose', draft.forecastFailColor ?? '#F23645', (c) =>
                      setDraft({ ...draft, forecastFailColor: c })
                    )}
                  </div>
                )}

                {/* Anchored VWAP Bands Color */}
                {draft.type === 'anchored_vwap' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      {t(lang, 'vwapBandsLabel')}
                    </span>
                    <InlineSwatch
                      color={draft.vwapBandColor ?? '#089981'}
                      active={activeColorSlot === 'vwapBand'}
                      onClick={() => setActiveColorSlot((p) => (p === 'vwapBand' ? null : 'vwapBand'))}
                    />
                  </div>
                )}
                {renderInlinePicker('vwapBand', draft.vwapBandColor ?? '#089981', (c) =>
                  setDraft({ ...draft, vwapBandColor: c })
                )}

                {/* Extend / Midpoint / Stats toggles for channels & cycles */}
                {(draft.type === 'flat_top_bottom' ||
                  draft.type === 'disjoint_channel' ||
                  draft.type === 'regression_trend' ||
                  draft.type === 'ellipse') && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2638] space-y-2">
                    <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'extendRight')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.extendRight)}
                        onChange={(e) => setDraft({ ...draft, extendRight: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                    </label>
                    <label className="flex items-center justify-between py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{t(lang, 'showMidpoint')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.showMidpoint)}
                        onChange={(e) => setDraft({ ...draft, showMidpoint: e.target.checked })}
                        className="w-4 h-4 accent-[#2962FF]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

          {/* ==================== TEXT TAB (TradingView النص EXACT) ==================== */}
          {tab === 'text' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <InlineSwatch
                    color={draft.textColor || activeColor}
                    active={activeColorSlot === 'text'}
                    onClick={() =>
                      setActiveColorSlot((prev) => (prev === 'text' ? null : 'text'))
                    }
                  />
                  <select
                    value={draft.textSize ?? 12}
                    onChange={(e) =>
                      setDraft({ ...draft, textSize: Number(e.target.value) })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono tabular-nums"
                  >
                    {[10, 11, 12, 14, 16, 18, 20, 24, 28].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, textBold: !draft.textBold })}
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                      draft.textBold
                        ? 'border-[#2962FF] bg-[#2962FF]/15 text-[#2962FF]'
                        : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Bold className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, textItalic: !draft.textItalic })}
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                      draft.textItalic
                        ? 'border-[#2962FF] bg-[#2962FF]/15 text-[#2962FF]'
                        : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Italic className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {renderInlinePicker('text', draft.textColor || activeColor, (c) =>
                setDraft(
                  draft.type === 'text'
                    ? ({ ...draft, color: c, textColor: c } as DrawingObject)
                    : ({ ...draft, textColor: c } as DrawingObject)
                )
              )}

              <div>
                <textarea
                  rows={3}
                  value={inlineText}
                  onChange={(e) => {
                    const val = e.target.value;
                    if ('text' in draft) {
                      setDraft({ ...draft, text: val } as DrawingObject);
                    } else {
                      setDraft({ ...draft, labelText: val });
                    }
                  }}
                  placeholder={t(lang, 'addTextHint')}
                  className="w-full px-3 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                />
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                  {t(lang, 'textAlignmentLabel')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSheetPicker('textAlignV')}
                    className="min-w-[100px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>
                      {(draft.textAlignV ??
                        (draft.type === 'rect' || draft.type === 'circle' ? 'middle' : 'top')) ===
                      'middle'
                        ? t(lang, 'alignInside')
                        : (draft.textAlignV ?? 'top') === 'top'
                          ? t(lang, 'alignTop')
                          : t(lang, 'alignBottom')}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSheetPicker('textAlignH')}
                    className="min-w-[100px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>
                      {(draft.textAlignH ?? 'center') === 'right'
                        ? t(lang, 'alignRight')
                        : (draft.textAlignH ?? 'center') === 'left'
                          ? t(lang, 'alignLeft')
                          : t(lang, 'alignCenter')}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== COORDINATES TAB ==================== */}
          {tab === 'coords' && (
            <div className="space-y-4">
              {draft.type === 'hline' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t(lang, 'priceLevel')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={Number(draft.price.toFixed(precision))}
                    onChange={(e) =>
                      setDraft({ ...draft, price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-sm"
                  />
                </div>
              )}

              {draft.type === 'vline' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t(lang, 'coordPoint1')}
                  </label>
                  <input
                    type="number"
                    step={1}
                    dir="ltr"
                    value={timeToBarIndex(draft.time, candles)}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      if (Number.isFinite(idx)) {
                        setDraft({ ...draft, time: barIndexToTime(idx, candles) });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] font-mono tabular-nums text-sm"
                  />
                </div>
              )}

              {'p1' in draft &&
                renderCoordRow(t(lang, 'coordPoint1'), draft.p1, (pt) =>
                  setDraft({ ...draft, p1: pt } as DrawingObject)
                )}

              {'p2' in draft &&
                renderCoordRow(t(lang, 'coordPoint2'), draft.p2, (pt) =>
                  setDraft({ ...draft, p2: pt } as DrawingObject)
                )}

              {'p3' in draft &&
                draft.p3 &&
                (isThreePointTool(draft.type) || Boolean(draft.p3)) &&
                renderCoordRow(t(lang, 'coordPoint3'), draft.p3, (pt) =>
                  setDraft({ ...draft, p3: pt } as DrawingObject)
                )}

              {'points' in draft &&
                Array.isArray(draft.points) &&
                draft.type !== 'brush' &&
                draft.type !== 'highlighter' &&
                draft.points.map((pt, idx) => {
                  const labels = PATTERN_VERTEX_LABELS[draft.type] ?? [];
                  const lbl = labels[idx]
                    ? `#${idx + 1} (${labels[idx]})`
                    : `#${idx + 1}`;
                  return (
                    <React.Fragment key={idx}>
                      {renderCoordRow(lbl, pt, (nextPt) => {
                        const updatedPts = draft.points.map((old, i) =>
                          i === idx ? nextPt : old
                        );
                        setDraft({ ...draft, points: updatedPts } as DrawingObject);
                      })}
                    </React.Fragment>
                  );
                })}

              {(draft.type === 'brush' || draft.type === 'highlighter') &&
                draft.points.length > 0 && (
                  <div className="space-y-3">
                    {renderCoordRow(t(lang, 'coordPoint1'), draft.points[0], (pt) => {
                      const next = [...draft.points];
                      next[0] = pt;
                      setDraft({ ...draft, points: next } as DrawingObject);
                    })}
                    {draft.points.length > 1 &&
                      renderCoordRow(
                        t(lang, 'coordPoint2'),
                        draft.points[draft.points.length - 1],
                        (pt) => {
                          const next = [...draft.points];
                          next[next.length - 1] = pt;
                          setDraft({ ...draft, points: next } as DrawingObject);
                        }
                      )}
                  </div>
                )}
            </div>
          )}

          {/* ==================== GRANULAR VISIBILITY TAB ==================== */}
          {tab === 'visibility' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-200 dark:border-[#1E2638]">
                <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold cursor-pointer">
                  <span>{t(lang, 'showDrawing')}</span>
                  <input
                    type="checkbox"
                    checked={!draft.hidden}
                    onChange={(e) => setDraft({ ...draft, hidden: !e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold cursor-pointer">
                  <span>{t(lang, 'lockDrawing')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.locked)}
                    onChange={(e) => setDraft({ ...draft, locked: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-center gap-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vis.ticks}
                    onChange={(e) => updateVis({ ticks: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                  <span>{t(lang, 'visTicksLabel')}</span>
                </label>

                {(
                  [
                    { key: 'seconds', labelKey: 'visSecondsLabel', min: 1, max: 59 },
                    { key: 'minutes', labelKey: 'visMinutesLabel', min: 1, max: 59 },
                    { key: 'hours', labelKey: 'visHoursLabel', min: 1, max: 24 },
                    { key: 'days', labelKey: 'visDaysLabel', min: 1, max: 366 },
                    { key: 'weeks', labelKey: 'visWeeksLabel', min: 1, max: 52 },
                    { key: 'months', labelKey: 'visMonthsLabel', min: 1, max: 12 },
                  ] as const
                ).map((row) => {
                  const cfg = vis[row.key];
                  return (
                    <div key={row.key} className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0 w-24">
                        <input
                          type="checkbox"
                          checked={cfg.enabled}
                          onChange={(e) =>
                            updateVisRange(row.key, { enabled: e.target.checked }, row.min, row.max)
                          }
                          className="w-4 h-4 accent-[#2962FF]"
                        />
                        <span>{t(lang, row.labelKey)}</span>
                      </label>

                      <div dir="ltr" className="flex items-center gap-2 flex-1 justify-end">
                        <input
                          type="number"
                          min={row.min}
                          max={row.max}
                          disabled={!cfg.enabled}
                          value={cfg.min}
                          onChange={(e) =>
                            updateVisRange(
                              row.key,
                              { min: Number(e.target.value) || row.min },
                              row.min,
                              row.max
                            )
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono tabular-nums text-center disabled:opacity-40"
                        />
                        <div className="flex-1 max-w-[70px] h-1 rounded-full bg-slate-200 dark:bg-[#1E2638] relative overflow-hidden">
                          <div
                            className={`h-full rounded-full ${cfg.enabled ? 'bg-[#131722] dark:bg-[#2962FF]' : 'bg-slate-400/40'}`}
                            style={{
                              marginLeft: `${((cfg.min - row.min) / Math.max(1, row.max - row.min)) * 100}%`,
                              width: `${Math.max(8, ((cfg.max - cfg.min) / Math.max(1, row.max - row.min)) * 100)}%`,
                            }}
                          />
                        </div>
                        <input
                          type="number"
                          min={row.min}
                          max={row.max}
                          disabled={!cfg.enabled}
                          value={cfg.max}
                          onChange={(e) =>
                            updateVisRange(
                              row.key,
                              { max: Number(e.target.value) || row.max },
                              row.min,
                              row.max
                            )
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-xs font-mono tabular-nums text-center disabled:opacity-40"
                        />
                      </div>
                    </div>
                  );
                })}

                <label className="flex items-center gap-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vis.ranges}
                    onChange={(e) => updateVis({ ranges: e.target.checked })}
                    className="w-4 h-4 accent-[#2962FF]"
                  />
                  <span>{t(lang, 'visRangesLabel')}</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer with [موافق] [إلغاء] [•••] */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2.5 rounded-xl bg-[#131722] dark:bg-white text-white dark:text-[#131722] text-xs font-bold cursor-pointer hover:opacity-90"
            >
              {t(lang, 'applySettings')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#263147] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1A2130]"
            >
              {t(lang, 'cancel')}
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="px-3.5 h-10 rounded-xl border border-slate-300 dark:border-[#263147] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
              title={t(lang, 'resetDefaultsDrawing')}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {moreMenuOpen && (
              <div className="absolute bottom-full mb-2 end-0 z-20 min-w-[200px] p-1.5 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] shadow-xl">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t(lang, 'resetDefaultsDrawing')}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ==================== TRADINGVIEW BOTTOM-SHEET SUB-PICKERS ==================== */}
        {sheetPicker && (
          <div
            className="absolute inset-0 z-30 bg-slate-950/35 flex items-end justify-center"
            onClick={() => setSheetPicker(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#161C29] border-t border-slate-200 dark:border-[#263147] rounded-t-2xl p-3 space-y-1.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {sheetPicker === 'leftCap' &&
                (['normal', 'arrow'] as const).map((capOpt) => {
                  const active = (draft.leftEndCap ?? 'normal') === capOpt;
                  return (
                    <button
                      key={capOpt}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, leftEndCap: capOpt });
                        setSheetPicker(null);
                      }}
                      className={`w-full px-4 py-3 rounded-xl flex items-center justify-between text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#131722] text-white dark:bg-white dark:text-[#131722]'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                      }`}
                    >
                      <span>{t(lang, capOpt === 'arrow' ? 'endCapArrow' : 'endCapNormal')}</span>
                      <LineEndCapIcon side="left" cap={capOpt} />
                    </button>
                  );
                })}

              {sheetPicker === 'rightCap' &&
                (['normal', 'arrow'] as const).map((capOpt) => {
                  const active =
                    (draft.rightEndCap ?? (draft.type === 'arrow' ? 'arrow' : 'normal')) === capOpt;
                  return (
                    <button
                      key={capOpt}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, rightEndCap: capOpt });
                        setSheetPicker(null);
                      }}
                      className={`w-full px-4 py-3 rounded-xl flex items-center justify-between text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#131722] text-white dark:bg-white dark:text-[#131722]'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                      }`}
                    >
                      <span>{t(lang, capOpt === 'arrow' ? 'endCapArrow' : 'endCapNormal')}</span>
                      <LineEndCapIcon side="right" cap={capOpt} />
                    </button>
                  );
                })}

              {sheetPicker === 'extend' && (
                <div className="space-y-1 p-1">
                  <label className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer">
                    <span>{t(lang, 'extendLineLeftOpt')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendLeft)}
                      onChange={(e) => setDraft({ ...draft, extendLeft: e.target.checked })}
                      className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                    />
                  </label>
                  <label className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer">
                    <span>{t(lang, 'extendLineRightOpt')}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendRight)}
                      onChange={(e) => setDraft({ ...draft, extendRight: e.target.checked })}
                      className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                    />
                  </label>
                </div>
              )}

              {sheetPicker === 'stats' && (
                <div className="space-y-1 p-1 max-h-72 overflow-y-auto">
                  {ALL_TRENDLINE_STATS.map((statKey) => {
                    const checked = currentStatsItems.includes(statKey);
                    return (
                      <label
                        key={statKey}
                        className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
                      >
                        <span>{t(lang, STAT_LABEL_KEYS[statKey])}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...currentStatsItems, statKey]
                              : currentStatsItems.filter((k) => k !== statKey);
                            setDraft({
                              ...draft,
                              statsItems: next,
                              showStats: next.length > 0,
                            });
                          }}
                          className="w-4 h-4 accent-[#131722] dark:accent-[#2962FF]"
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              {sheetPicker === 'statsPos' &&
                (['left', 'center', 'right', 'auto'] as const).map((posOpt) => {
                  const active = currentStatsPos === posOpt;
                  return (
                    <button
                      key={posOpt}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, statsPosition: posOpt });
                        setSheetPicker(null);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-center text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#131722] text-white dark:bg-white dark:text-[#131722]'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                      }`}
                    >
                      {statsPosLabelMap[posOpt]}
                    </button>
                  );
                })}

              {sheetPicker === 'textAlignV' &&
                (['top', 'middle', 'bottom'] as const).map((valOpt) => {
                  const curVal =
                    draft.textAlignV ??
                    (draft.type === 'rect' || draft.type === 'circle' ? 'middle' : 'top');
                  const active = curVal === valOpt;
                  const lbl =
                    valOpt === 'top'
                      ? t(lang, 'alignTop')
                      : valOpt === 'middle'
                        ? t(lang, 'alignInside')
                        : t(lang, 'alignBottom');
                  return (
                    <button
                      key={valOpt}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, textAlignV: valOpt });
                        setSheetPicker(null);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-center text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#131722] text-white dark:bg-white dark:text-[#131722]'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}

              {sheetPicker === 'textAlignH' &&
                (['left', 'center', 'right'] as const).map((hOpt) => {
                  const active = (draft.textAlignH ?? 'center') === hOpt;
                  const lbl =
                    hOpt === 'left'
                      ? t(lang, 'alignLeft')
                      : hOpt === 'center'
                        ? t(lang, 'alignCenter')
                        : t(lang, 'alignRight');
                  return (
                    <button
                      key={hOpt}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, textAlignH: hOpt });
                        setSheetPicker(null);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-center text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#131722] text-white dark:bg-white dark:text-[#131722]'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2638]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
