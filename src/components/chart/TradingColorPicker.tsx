import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Language, LineDashStyle } from '../../types/market';
import { t } from '../../i18n/translations';

const CUSTOM_COLORS_KEY = 'nextick_custom_colors_v1';

// 10 columns x 8 rows matching TradingView's color palette (Screenshot 2)
export const TRADINGVIEW_COLOR_MATRIX: string[][] = [
  // Row 0: Grayscale (Black -> White)
  ['#000000', '#131722', '#363A45', '#5D606B', '#787B86', '#9598A1', '#B2B5BE', '#D1D4DC', '#E0E3EB', '#FFFFFF'],
  // Row 1: Vivid primary hues
  ['#F23645', '#FF9800', '#FDD835', '#4CAF50', '#009688', '#00BCD4', '#2962FF', '#673AB7', '#9C27B0', '#E91E63'],
  // Row 2: Lightest tint
  ['#FCCBCD', '#FFE0B2', '#FFF59D', '#C8E6C9', '#B2DFDB', '#B2EBF2', '#BBD9FB', '#D1C4E9', '#E1BEE7', '#F8BBD0'],
  // Row 3: Soft tint
  ['#FAA1A4', '#FFCC80', '#FFF176', '#A5D6A7', '#80CBC4', '#80DEEA', '#90BFF9', '#B39DDB', '#CE93D8', '#F48FB1'],
  // Row 4: Medium-light
  ['#F77C80', '#FFB74D', '#FFEE58', '#81C784', '#4DB6AC', '#4DD0E1', '#5B9CF6', '#9575CD', '#BA68C8', '#F06292'],
  // Row 5: Medium-rich
  ['#F7525F', '#FFA726', '#FFEB3B', '#66BB6A', '#26A69A', '#26C6DA', '#3179F5', '#7E57C2', '#AB47BC', '#EC407A'],
  // Row 6: Deep rich
  ['#B22833', '#F57C00', '#FBC02D', '#388E3C', '#00796B', '#0097A7', '#1848CC', '#512DA8', '#7B1FA2', '#C2185B'],
  // Row 7: Darkest shade
  ['#801922', '#E65100', '#F57F17', '#1B5E20', '#004D40', '#006064', '#0C3299', '#311B92', '#4A148C', '#880E4F'],
];

const DEFAULT_CUSTOM_COLORS = ['#2962FF', '#F23645'];

function loadCustomColors(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_COLORS_KEY);
    if (!raw) return DEFAULT_CUSTOM_COLORS;
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CUSTOM_COLORS;
  } catch {
    return DEFAULT_CUSTOM_COLORS;
  }
}

function saveCustomColors(colors: string[]): void {
  try {
    localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(colors.slice(0, 14)));
  } catch {
    // ignore storage limits
  }
}

function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toUpperCase()}`;
  }
  return null;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const norm = normalizeHex(hex) ?? '#2962FF';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    r = c;
    g = x;
  } else if (hh < 120) {
    r = x;
    g = c;
  } else if (hh < 180) {
    g = c;
    b = x;
  } else if (hh < 240) {
    g = x;
    b = c;
  } else if (hh < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export interface TradingColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  opacity?: number; // 0..1
  onOpacityChange?: (opacity: number) => void;
  lineWidth?: 1 | 2 | 3 | 4;
  onLineWidthChange?: (width: 1 | 2 | 3 | 4) => void;
  lineStyle?: LineDashStyle;
  onLineStyleChange?: (style: LineDashStyle) => void;
  allowThemeDefault?: boolean;
  onSelectDefault?: () => void;
  onClose?: () => void;
  lang: Language;
  compact?: boolean;
}

export const TradingColorPicker: React.FC<TradingColorPickerProps> = ({
  color,
  onChange,
  opacity,
  onOpacityChange,
  lineWidth,
  onLineWidthChange,
  lineStyle,
  onLineStyleChange,
  allowThemeDefault,
  onSelectDefault,
  onClose,
  lang,
  compact = false,
}) => {
  const isRtl = lang === 'ar';
  const [mode, setMode] = useState<'grid' | 'custom'>('grid');
  const [customColors, setCustomColors] = useState<string[]>(() => loadCustomColors());

  const resolvedHex = useMemo(() => normalizeHex(color) ?? '#000000', [color]);
  const [hsv, setHsv] = useState<{ h: number; s: number; v: number }>(() => hexToHsv(resolvedHex));
  const [hexDraft, setHexDraft] = useState<string>(resolvedHex);

  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mode === 'custom') {
      const next = hexToHsv(resolvedHex);
      setHsv(next);
      setHexDraft(resolvedHex);
    }
  }, [mode, resolvedHex]);

  const opacityPct = Math.round((opacity ?? 1) * 100);

  const updateFromHsv = useCallback((nextHsv: { h: number; s: number; v: number }) => {
    setHsv(nextHsv);
    setHexDraft(hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v));
  }, []);

  const handleSvPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = svBoxRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
      updateFromHsv({ ...hsv, s, v });
    },
    [hsv, updateFromHsv]
  );

  const handleHuePointer = useCallback(
    (clientY: number) => {
      const el = hueBarRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      updateFromHsv({ ...hsv, h: Math.round(ratio * 360) });
    },
    [hsv, updateFromHsv]
  );

  const startDrag = (
    e: React.PointerEvent,
    onMove: (clientX: number, clientY: number) => void
  ) => {
    e.preventDefault();
    e.stopPropagation();
    onMove(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => onMove(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const handleAddCustomColor = () => {
    const valid = normalizeHex(hexDraft) ?? hsvToHex(hsv.h, hsv.s, hsv.v);
    const nextList = [valid, ...customColors.filter((c) => c.toUpperCase() !== valid)].slice(0, 14);
    setCustomColors(nextList);
    saveCustomColors(nextList);
    onChange(valid);
    setMode('grid');
  };

  const huePureColor = useMemo(() => hsvToHex(hsv.h, 1, 1), [hsv.h]);
  const BackIcon = isRtl ? ChevronRight : ChevronLeft;

  if (mode === 'custom') {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className={`${compact ? 'w-[248px]' : 'w-[272px]'} p-3 rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] shadow-2xl space-y-3 select-none`}
      >
        {/* Top Row: Add button + Hex Input + Color Preview */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('grid')}
            title={t(lang, 'back')}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#263147] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer shrink-0"
          >
            <BackIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleAddCustomColor}
            className="px-3.5 h-8 rounded-lg bg-[#131722] dark:bg-[#2962FF] hover:opacity-90 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            {t(lang, 'addColorBtn')}
          </button>

          <input
            type="text"
            dir="ltr"
            value={hexDraft}
            onChange={(e) => {
              const raw = e.target.value;
              setHexDraft(raw);
              const parsed = normalizeHex(raw);
              if (parsed) {
                setHsv(hexToHsv(parsed));
              }
            }}
            maxLength={7}
            className="min-w-0 flex-1 h-8 px-2 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#263147] text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 text-center focus:outline-none focus:border-[#2962FF]"
          />

          <span
            className="w-8 h-8 rounded-lg border border-slate-300 dark:border-[#2A344B] shrink-0 shadow-xs"
            style={{ backgroundColor: normalizeHex(hexDraft) ?? huePureColor }}
          />
        </div>

        {/* HSB Picker: Vertical Hue Rainbow + 2D Saturation/Value Square */}
        <div dir="ltr" className="flex items-stretch gap-2.5 h-48">
          {/* Vertical Hue Spectrum */}
          <div
            ref={hueBarRef}
            onPointerDown={(e) => startDrag(e, (_, cy) => handleHuePointer(cy))}
            className="relative w-5 rounded-md cursor-ns-resize touch-none shrink-0 border border-slate-200/80 dark:border-slate-700"
            style={{
              background:
                'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
            }}
          >
            <div
              className="absolute -left-0.5 -right-0.5 h-2 rounded-sm border-2 border-slate-900 dark:border-white bg-white/80 pointer-events-none shadow"
              style={{ top: `calc(${(hsv.h / 360) * 100}% - 4px)` }}
            />
          </div>

          {/* 2D Saturation / Brightness Gradient Box */}
          <div
            ref={svBoxRef}
            onPointerDown={(e) => startDrag(e, handleSvPointer)}
            className="relative flex-1 rounded-md overflow-hidden cursor-crosshair touch-none border border-slate-200/80 dark:border-slate-700"
            style={{ backgroundColor: huePureColor }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'linear-gradient(to right, #ffffff 0%, rgba(255,255,255,0) 100%)',
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, #000000 100%)',
              }}
            />
            <div
              className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={(e) => e.stopPropagation()}
      className={`${compact ? 'w-[248px]' : 'w-[272px]'} p-3 rounded-2xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] shadow-2xl space-y-2.5 select-none`}
    >
      {/* 10 x 8 TradingView Swatch Grid (rows 0-1 grouped, small gap before tints 2-7) */}
      <div className="space-y-1.5">
        {TRADINGVIEW_COLOR_MATRIX.map((row, rIdx) => (
          <div
            key={rIdx}
            dir="ltr"
            className={`grid grid-cols-10 gap-1.5 ${rIdx === 2 ? 'pt-1.5' : ''}`}
          >
            {row.map((hex) => {
              const isSelected = Boolean(color) && resolvedHex === hex.toUpperCase();
              return (
                <button
                  key={`${rIdx}-${hex}`}
                  type="button"
                  title={hex}
                  onClick={() => {
                    onChange(hex);
                    if (!onOpacityChange && !onLineWidthChange && !onLineStyleChange && onClose) {
                      onClose();
                    }
                  }}
                  className={`aspect-square w-full rounded-[5px] border transition-transform cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-[#151C2C] scale-105 border-white'
                      : hex === '#FFFFFF'
                        ? 'border-slate-300 dark:border-slate-600'
                        : 'border-black/10 dark:border-white/10 hover:scale-110'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Divider + Custom Colors Row */}
      <div className="pt-2 border-t border-slate-200 dark:border-[#242E42] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap flex-1">
          <button
            type="button"
            title={t(lang, 'addColorBtn')}
            onClick={() => setMode('custom')}
            className="w-6 h-6 rounded-[6px] border border-slate-300 dark:border-[#2C374F] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {customColors.map((c) => {
            const isSelected = Boolean(color) && resolvedHex === c.toUpperCase();
            return (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => {
                  onChange(c);
                  if (!onOpacityChange && !onLineWidthChange && !onLineStyleChange && onClose) {
                    onClose();
                  }
                }}
                className={`w-6 h-6 rounded-[6px] border cursor-pointer transition-transform ${
                  isSelected
                    ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-[#151C2C] border-white'
                    : 'border-black/10 dark:border-white/10 hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
              />
            );
          })}
        </div>

        {allowThemeDefault && onSelectDefault && (
          <button
            type="button"
            onClick={() => {
              onSelectDefault();
              if (onClose) onClose();
            }}
            className="text-[11px] font-semibold text-[#2962FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'themeDefaultOpt')}
          </button>
        )}
      </div>

      {/* Opacity Slider Section */}
      {onOpacityChange && (
        <div className="pt-1 space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t(lang, 'opacityLabel')}
          </div>
          <div dir="ltr" className="flex items-center gap-2.5">
            <div className="w-16 h-8 rounded-lg border border-slate-200 dark:border-[#263147] bg-slate-50 dark:bg-[#0B0E14] flex items-center justify-center gap-0.5 px-1.5 shrink-0">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">%</span>
              <input
                type="number"
                min={0}
                max={100}
                value={opacityPct}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                  onOpacityChange(v / 100);
                }}
                className="w-9 bg-transparent text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 text-center focus:outline-none"
              />
            </div>

            <div className="relative flex-1 h-3.5 rounded-full overflow-hidden border border-slate-300 dark:border-[#2C374F]">
              {/* Checkerboard transparency background */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                  backgroundSize: '8px 8px',
                  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                }}
              />
              {/* Gradient from transparent -> active color */}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(to right, transparent 0%, ${resolvedHex} 100%)`,
                }}
              />
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={opacityPct}
                onChange={(e) => onOpacityChange(Number(e.target.value) / 100)}
                className="relative z-10 w-full h-full opacity-0 cursor-pointer"
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-900 shadow pointer-events-none"
                style={{ left: `${Math.max(4, Math.min(96, opacityPct))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Thickness Visual Segmented Selector (السُمك) */}
      {onLineWidthChange && (
        <div className="pt-1 space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t(lang, 'lineThickness')}
          </div>
          <div
            dir="ltr"
            className="grid grid-cols-4 rounded-xl border border-slate-200 dark:border-[#263147] overflow-hidden divide-x divide-slate-200 dark:divide-[#263147]"
          >
            {([4, 3, 2, 1] as const).map((w) => {
              const active = (lineWidth ?? 2) === w;
              return (
                <button
                  key={w}
                  type="button"
                  aria-label={`${w}px`}
                  onClick={() => onLineWidthChange(w)}
                  className={`h-9 flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#131722] dark:bg-white text-white dark:text-[#131722]'
                      : 'bg-white dark:bg-[#0B0E14] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  <span
                    className="w-6 rounded-full bg-current"
                    style={{ height: `${w === 4 ? 4 : w === 3 ? 3 : w === 2 ? 2 : 1}px` }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Line Style Visual Segmented Selector (نمط الخط) */}
      {onLineStyleChange && (
        <div className="pt-1 space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t(lang, 'lineStyleLabel')}
          </div>
          <div
            dir="ltr"
            className="grid grid-cols-3 rounded-xl border border-slate-200 dark:border-[#263147] overflow-hidden divide-x divide-slate-200 dark:divide-[#263147]"
          >
            {(['dotted', 'dashed', 'solid'] as const).map((ls) => {
              const active = (lineStyle ?? 'solid') === ls;
              return (
                <button
                  key={ls}
                  type="button"
                  aria-label={t(
                    lang,
                    ls === 'solid' ? 'lineSolid' : ls === 'dashed' ? 'lineDashed' : 'lineDotted'
                  )}
                  onClick={() => onLineStyleChange(ls)}
                  className={`h-9 flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#131722] dark:bg-white text-white dark:text-[#131722]'
                      : 'bg-white dark:bg-[#0B0E14] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2130]'
                  }`}
                >
                  <svg viewBox="0 0 32 6" className="w-7 h-1.5">
                    <line
                      x1="1"
                      y1="3"
                      x2="31"
                      y2="3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray={
                        ls === 'dotted' ? '1.8 3.2' : ls === 'dashed' ? '5 3.5' : undefined
                      }
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface ColorPickerTriggerProps {
  color: string;
  onChange: (hex: string) => void;
  opacity?: number;
  onOpacityChange?: (opacity: number) => void;
  allowThemeDefault?: boolean;
  onSelectDefault?: () => void;
  lang: Language;
  align?: 'start' | 'end';
  compact?: boolean;
}

export const ColorPickerTrigger: React.FC<ColorPickerTriggerProps> = ({
  color,
  onChange,
  opacity,
  onOpacityChange,
  allowThemeDefault,
  onSelectDefault,
  lang,
  align = 'end',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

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
    <div ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-9 h-9 rounded-xl border border-slate-300 dark:border-[#2A344B] flex items-center justify-center overflow-hidden shadow-xs cursor-pointer"
        style={
          color
            ? { backgroundColor: color, opacity: opacity ?? 1 }
            : {
                backgroundImage:
                  'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                backgroundSize: '10px 10px',
                backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
              }
        }
      />

      {open && (
        <div
          className={`absolute z-50 top-full mt-2 ${
            align === 'end' ? 'end-0' : 'start-0'
          }`}
        >
          <TradingColorPicker
            color={color}
            onChange={onChange}
            opacity={opacity}
            onOpacityChange={onOpacityChange}
            allowThemeDefault={allowThemeDefault}
            onSelectDefault={onSelectDefault}
            onClose={() => setOpen(false)}
            lang={lang}
            compact={compact}
          />
        </div>
      )}
    </div>
  );
};
