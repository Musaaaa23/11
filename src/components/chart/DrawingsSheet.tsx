import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  Lock,
  Magnet,
  Ruler,
  Search,
  Star,
  Trash2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DrawingTool, Language, MagnetMode } from '../../types/market';
import { t } from '../../i18n/translations';
import { VISUAL_EMOJIS, VISUAL_ICONS, VISUAL_STICKERS } from '../../utils/visualStamps';

export type DrawingCategoryId =
  | 'all'
  | 'favorites'
  | 'tools'
  | 'trend'
  | 'fib'
  | 'patterns'
  | 'measure'
  | 'shapes'
  | 'annotate'
  | 'visuals';

export interface DrawingToolItem {
  id: DrawingTool;
  category: Exclude<DrawingCategoryId, 'all' | 'favorites' | 'tools'>;
  labelKey: string;
  icon: React.ReactNode;
}

const I = (children: React.ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    className="w-5 h-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const DRAWING_TOOL_ITEMS: DrawingToolItem[] = [
  // ==================== 1. TREND LINE TOOLS (17) ====================
  {
    id: 'trendline',
    category: 'trend',
    labelKey: 'toolTrendline',
    icon: I(
      <>
        <circle cx="6" cy="18" r="2" fill="currentColor" />
        <line x1="7.5" y1="16.5" x2="16.5" y2="7.5" />
        <circle cx="18" cy="6" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'ray',
    category: 'trend',
    labelKey: 'toolRay',
    icon: I(
      <>
        <circle cx="6" cy="18" r="2" fill="currentColor" />
        <circle cx="12.5" cy="11.5" r="2" fill="currentColor" />
        <line x1="7.5" y1="16.5" x2="20" y2="4" />
      </>
    ),
  },
  {
    id: 'infoline',
    category: 'trend',
    labelKey: 'toolInfoline',
    icon: I(
      <>
        <circle cx="5" cy="17" r="1.8" fill="currentColor" />
        <line x1="6.5" y1="15.5" x2="17.5" y2="5.5" />
        <circle cx="19" cy="4" r="1.8" fill="currentColor" />
        <rect x="9" y="13" width="10" height="6" rx="1.2" fill="currentColor" fillOpacity="0.16" />
      </>
    ),
  },
  {
    id: 'extended',
    category: 'trend',
    labelKey: 'toolExtended',
    icon: I(
      <>
        <line x1="3" y1="21" x2="21" y2="3" />
        <circle cx="9" cy="15" r="1.9" fill="currentColor" />
        <circle cx="15" cy="9" r="1.9" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'trend_angle',
    category: 'trend',
    labelKey: 'toolTrend_angle',
    icon: I(
      <>
        <circle cx="5" cy="18" r="1.8" fill="currentColor" />
        <line x1="6.5" y1="16.5" x2="19" y2="5" />
        <circle cx="15" cy="8.7" r="1.8" fill="currentColor" />
        <line x1="6.8" y1="18" x2="20" y2="18" strokeDasharray="2 2" />
        <path d="M 11.5 18 A 6.5 6.5 0 0 0 9.6 13.5" />
      </>
    ),
  },
  {
    id: 'hline',
    category: 'trend',
    labelKey: 'toolHline',
    icon: I(
      <>
        <line x1="3" y1="12" x2="21" y2="12" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'hray',
    category: 'trend',
    labelKey: 'toolHray',
    icon: I(
      <>
        <circle cx="5.5" cy="12" r="2" fill="currentColor" />
        <line x1="7.5" y1="12" x2="21" y2="12" />
      </>
    ),
  },
  {
    id: 'vline',
    category: 'trend',
    labelKey: 'toolVline',
    icon: I(
      <>
        <line x1="12" y1="3" x2="12" y2="21" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'crossline',
    category: 'trend',
    labelKey: 'toolCrossline',
    icon: I(
      <>
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="12" y1="3" x2="12" y2="21" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'channel',
    category: 'trend',
    labelKey: 'toolChannel',
    icon: I(
      <>
        <line x1="4" y1="14" x2="18" y2="4" />
        <line x1="6" y1="20" x2="20" y2="10" />
        <line x1="5" y1="17" x2="19" y2="7" strokeDasharray="2 2" opacity="0.6" />
      </>
    ),
  },
  {
    id: 'regression_trend',
    category: 'trend',
    labelKey: 'toolRegression_trend',
    icon: I(
      <>
        <line x1="4" y1="14" x2="19" y2="5" />
        <line x1="5" y1="17" x2="20" y2="8" strokeDasharray="2 2" />
        <line x1="6" y1="20" x2="21" y2="11" />
      </>
    ),
  },
  {
    id: 'flat_top_bottom',
    category: 'trend',
    labelKey: 'toolFlat_top_bottom',
    icon: I(
      <>
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="18" x2="20" y2="11" />
        <circle cx="6" cy="6" r="1.5" fill="currentColor" />
        <circle cx="18" cy="11.9" r="1.5" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'disjoint_channel',
    category: 'trend',
    labelKey: 'toolDisjoint_channel',
    icon: I(
      <>
        <line x1="4" y1="13" x2="20" y2="5" />
        <line x1="4" y1="17" x2="20" y2="19" />
        <circle cx="7" cy="11.5" r="1.5" fill="currentColor" />
        <circle cx="17" cy="18.6" r="1.5" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'pitchfork',
    category: 'trend',
    labelKey: 'toolPitchfork',
    icon: I(
      <>
        <line x1="4" y1="18" x2="20" y2="6" />
        <line x1="9" y1="9" x2="19" y2="3" />
        <line x1="12" y1="18" x2="21" y2="12" />
        <line x1="9" y1="9" x2="12" y2="18" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'schiff_pitchfork',
    category: 'trend',
    labelKey: 'toolSchiff_pitchfork',
    icon: I(
      <>
        <line x1="5" y1="15" x2="20" y2="6" />
        <line x1="10" y1="8" x2="20" y2="3" />
        <line x1="13" y1="16" x2="21" y2="11" />
        <line x1="5" y1="19" x2="5" y2="15" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'modified_schiff_pitchfork',
    category: 'trend',
    labelKey: 'toolModified_schiff_pitchfork',
    icon: I(
      <>
        <line x1="6" y1="14" x2="20" y2="6" />
        <line x1="9" y1="9" x2="20" y2="3" />
        <line x1="13" y1="16" x2="21" y2="11" />
        <line x1="4" y1="18" x2="10" y2="11" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'inside_pitchfork',
    category: 'trend',
    labelKey: 'toolInside_pitchfork',
    icon: I(
      <>
        <line x1="5" y1="18" x2="19" y2="6" />
        <line x1="9" y1="9" x2="19" y2="4" />
        <line x1="13" y1="17" x2="20" y2="11" />
        <circle cx="11" cy="13" r="1.4" fill="currentColor" />
      </>
    ),
  },

  // ==================== 2. GANN & FIBONACCI (15) ====================
  {
    id: 'fibonacci',
    category: 'fib',
    labelKey: 'toolFibonacci',
    icon: I(
      <>
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="10" x2="20" y2="10" strokeDasharray="2 2" />
        <line x1="4" y1="14" x2="20" y2="14" strokeDasharray="2 2" />
        <line x1="4" y1="18" x2="20" y2="18" />
      </>
    ),
  },
  {
    id: 'fibext',
    category: 'fib',
    labelKey: 'toolFibext',
    icon: I(
      <>
        <polyline points="4 17 10 8 15 13 20 5" />
        <line x1="4" y1="5" x2="20" y2="5" strokeDasharray="2 2" />
        <line x1="4" y1="13" x2="20" y2="13" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'fib_channel',
    category: 'fib',
    labelKey: 'toolFib_channel',
    icon: I(
      <>
        <line x1="4" y1="15" x2="17" y2="5" />
        <line x1="6" y1="18" x2="19" y2="8" strokeDasharray="2 2" />
        <line x1="8" y1="21" x2="21" y2="11" />
      </>
    ),
  },
  {
    id: 'fib_timezone',
    category: 'fib',
    labelKey: 'toolFib_timezone',
    icon: I(
      <>
        <line x1="5" y1="4" x2="5" y2="20" />
        <line x1="8" y1="4" x2="8" y2="20" />
        <line x1="13" y1="4" x2="13" y2="20" />
        <line x1="20" y1="4" x2="20" y2="20" />
      </>
    ),
  },
  {
    id: 'fib_trend_time',
    category: 'fib',
    labelKey: 'toolFib_trend_time',
    icon: I(
      <>
        <line x1="5" y1="4" x2="5" y2="20" strokeDasharray="2 2" />
        <line x1="11" y1="4" x2="11" y2="20" />
        <line x1="19" y1="4" x2="19" y2="20" />
        <polyline points="4 16 11 10 19 14" />
      </>
    ),
  },
  {
    id: 'fib_speed_fan',
    category: 'fib',
    labelKey: 'toolFib_speed_fan',
    icon: I(
      <>
        <rect x="4" y="5" width="16" height="14" strokeOpacity="0.4" />
        <line x1="4" y1="19" x2="20" y2="5" />
        <line x1="4" y1="19" x2="20" y2="10" />
        <line x1="4" y1="19" x2="13" y2="5" />
      </>
    ),
  },
  {
    id: 'fib_arcs',
    category: 'fib',
    labelKey: 'toolFib_arcs',
    icon: I(
      <>
        <line x1="5" y1="18" x2="19" y2="8" strokeDasharray="2 2" />
        <path d="M 8 18 A 7 7 0 0 1 19 13" />
        <path d="M 5 18 A 12 12 0 0 1 20 8" />
      </>
    ),
  },
  {
    id: 'fib_circles',
    category: 'fib',
    labelKey: 'toolFib_circles',
    icon: I(
      <>
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="8" strokeDasharray="2 2" />
        <line x1="12" y1="12" x2="19" y2="8" />
      </>
    ),
  },
  {
    id: 'fib_spiral',
    category: 'fib',
    labelKey: 'toolFib_spiral',
    icon: I(
      <path d="M12 12c0-1.5 1.5-2.5 2.5-1.5s.5 3.5-1.5 4c-2.5.5-4.5-2-3.5-4.5 1-3 5-4 7-1.5 2.5 3 .5 7.5-3.5 8.5-4.5 1-8-3-7-7.5" />
    ),
  },
  {
    id: 'fib_wedge',
    category: 'fib',
    labelKey: 'toolFib_wedge',
    icon: I(
      <>
        <line x1="4" y1="19" x2="20" y2="7" />
        <line x1="4" y1="19" x2="20" y2="17" />
        <path d="M 11 14 A 8 8 0 0 1 12 18.5" />
        <path d="M 15 10.8 A 13 13 0 0 1 16.5 17.5" />
      </>
    ),
  },
  {
    id: 'pitchfan',
    category: 'fib',
    labelKey: 'toolPitchfan',
    icon: I(
      <>
        <line x1="4" y1="19" x2="20" y2="6" />
        <line x1="4" y1="19" x2="20" y2="12" />
        <line x1="4" y1="19" x2="14" y2="4" />
        <line x1="10" y1="8" x2="16" y2="16" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'gann_box',
    category: 'fib',
    labelKey: 'toolGann_box',
    icon: I(
      <>
        <rect x="4" y="5" width="16" height="14" />
        <line x1="4" y1="19" x2="20" y2="5" />
        <line x1="4" y1="5" x2="20" y2="19" strokeOpacity="0.6" />
        <line x1="12" y1="5" x2="12" y2="19" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'gann_square',
    category: 'fib',
    labelKey: 'toolGann_square',
    icon: I(
      <>
        <rect x="4" y="4" width="16" height="16" />
        <line x1="4" y1="20" x2="20" y2="4" />
        <path d="M 4 20 A 16 16 0 0 1 20 4" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'gann_square_fixed',
    category: 'fib',
    labelKey: 'toolGann_square_fixed',
    icon: I(
      <>
        <rect x="5" y="5" width="14" height="14" />
        <line x1="5" y1="19" x2="19" y2="5" />
        <line x1="5" y1="12" x2="19" y2="12" />
        <line x1="12" y1="5" x2="12" y2="19" />
      </>
    ),
  },
  {
    id: 'gann_fan',
    category: 'fib',
    labelKey: 'toolGann_fan',
    icon: I(
      <>
        <line x1="4" y1="19" x2="10" y2="4" />
        <line x1="4" y1="19" x2="15" y2="5" />
        <line x1="4" y1="19" x2="20" y2="8" />
        <line x1="4" y1="19" x2="20" y2="13" />
        <line x1="4" y1="19" x2="20" y2="17" />
      </>
    ),
  },

  // ==================== 3. PATTERNS (14) ====================
  {
    id: 'xabcd',
    category: 'patterns',
    labelKey: 'toolXabcd',
    icon: I(
      <>
        <polyline points="3 17 8 6 12 13 16 8 21 16" />
        <line x1="3" y1="17" x2="12" y2="13" strokeDasharray="2 2" opacity="0.55" />
        <line x1="12" y1="13" x2="21" y2="16" strokeDasharray="2 2" opacity="0.55" />
      </>
    ),
  },
  {
    id: 'cypher',
    category: 'patterns',
    labelKey: 'toolCypher',
    icon: I(
      <>
        <polyline points="3 16 7 7 12 14 17 4 21 12" />
        <circle cx="17" cy="4" r="1.4" fill="currentColor" />
        <line x1="7" y1="7" x2="21" y2="12" strokeDasharray="2 2" opacity="0.55" />
      </>
    ),
  },
  {
    id: 'head_shoulders',
    category: 'patterns',
    labelKey: 'toolHead_shoulders',
    icon: I(
      <>
        <polyline points="3 17 6 10 9 15 12 5 15 15 18 10 21 17" />
        <line x1="4" y1="15" x2="20" y2="15" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'abcd',
    category: 'patterns',
    labelKey: 'toolAbcd',
    icon: I(
      <>
        <polyline points="4 17 9 7 14 14 20 5" />
        <circle cx="4" cy="17" r="1.4" fill="currentColor" />
        <circle cx="20" cy="5" r="1.4" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'triangle_pattern',
    category: 'patterns',
    labelKey: 'toolTriangle_pattern',
    icon: I(
      <>
        <polygon points="4 17 11 5 20 12 12 18" fill="currentColor" fillOpacity="0.14" />
      </>
    ),
  },
  {
    id: 'three_drives',
    category: 'patterns',
    labelKey: 'toolThree_drives',
    icon: I(<polyline points="3 17 6 11 9 14 12 8 15 12 18 5 21 9" />),
  },
  {
    id: 'elliott_12345',
    category: 'patterns',
    labelKey: 'toolElliott_12345',
    icon: I(
      <>
        <polyline points="3 18 7 10 10 14 15 4 17 9 21 3" />
        <circle cx="15" cy="4" r="1.3" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'elliott_abc',
    category: 'patterns',
    labelKey: 'toolElliott_abc',
    icon: I(
      <>
        <polyline points="4 6 10 15 14 10 20 19" />
        <circle cx="10" cy="15" r="1.3" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'elliott_abcde',
    category: 'patterns',
    labelKey: 'toolElliott_abcde',
    icon: I(
      <>
        <polyline points="3 7 8 17 12 8 16 15 19 10 21 13" />
        <line x1="3" y1="7" x2="21" y2="10" strokeDasharray="2 2" opacity="0.5" />
        <line x1="8" y1="17" x2="21" y2="13" strokeDasharray="2 2" opacity="0.5" />
      </>
    ),
  },
  {
    id: 'elliott_wxy',
    category: 'patterns',
    labelKey: 'toolElliott_wxy',
    icon: I(
      <>
        <polyline points="4 16 9 8 14 14 20 6" />
        <circle cx="9" cy="8" r="1.3" fill="currentColor" />
        <circle cx="14" cy="14" r="1.3" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'elliott_wxyxz',
    category: 'patterns',
    labelKey: 'toolElliott_wxyxz',
    icon: I(<polyline points="3 17 6 10 9 14 12 7 15 13 18 6 21 11" />),
  },
  {
    id: 'cyclic_lines',
    category: 'patterns',
    labelKey: 'toolCyclic_lines',
    icon: I(
      <>
        <line x1="5" y1="4" x2="5" y2="20" />
        <line x1="10" y1="4" x2="10" y2="20" />
        <line x1="15" y1="4" x2="15" y2="20" />
        <line x1="20" y1="4" x2="20" y2="20" />
      </>
    ),
  },
  {
    id: 'time_cycles',
    category: 'patterns',
    labelKey: 'toolTime_cycles',
    icon: I(
      <>
        <path d="M 3 18 A 4.5 8 0 0 1 12 18" />
        <path d="M 12 18 A 4.5 8 0 0 1 21 18" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </>
    ),
  },
  {
    id: 'sine_line',
    category: 'patterns',
    labelKey: 'toolSine_line',
    icon: I(<path d="M 3 12 C 5 4, 8 4, 10 12 C 12 20, 15 20, 17 12 C 18.5 6, 20 6, 21 12" />),
  },

  // ==================== 4. PROJECTION & MEASUREMENT (12) ====================
  {
    id: 'longpos',
    category: 'measure',
    labelKey: 'toolLongpos',
    icon: I(
      <>
        <rect x="4" y="4" width="16" height="8" rx="1" fill="#089981" fillOpacity="0.25" stroke="#089981" />
        <rect x="4" y="12" width="16" height="7" rx="1" fill="#F23645" fillOpacity="0.25" stroke="#F23645" />
      </>
    ),
  },
  {
    id: 'shortpos',
    category: 'measure',
    labelKey: 'toolShortpos',
    icon: I(
      <>
        <rect x="4" y="4" width="16" height="7" rx="1" fill="#F23645" fillOpacity="0.25" stroke="#F23645" />
        <rect x="4" y="11" width="16" height="8" rx="1" fill="#089981" fillOpacity="0.25" stroke="#089981" />
      </>
    ),
  },
  {
    id: 'forecast',
    category: 'measure',
    labelKey: 'toolForecast',
    icon: I(
      <>
        <circle cx="5" cy="17" r="1.8" fill="currentColor" />
        <line x1="6.5" y1="15.5" x2="18" y2="6" />
        <rect x="13" y="4" width="7" height="5" rx="1" fill="currentColor" fillOpacity="0.16" />
      </>
    ),
  },
  {
    id: 'bars_pattern',
    category: 'measure',
    labelKey: 'toolBars_pattern',
    icon: I(
      <>
        <line x1="6" y1="10" x2="6" y2="18" />
        <line x1="10" y1="7" x2="10" y2="15" />
        <line x1="14" y1="9" x2="14" y2="17" />
        <line x1="18" y1="5" x2="18" y2="14" />
      </>
    ),
  },
  {
    id: 'ghost_feed',
    category: 'measure',
    labelKey: 'toolGhost_feed',
    icon: I(
      <>
        <rect x="5" y="12" width="3" height="6" rx="0.5" fill="currentColor" fillOpacity="0.25" />
        <rect x="10.5" y="8" width="3" height="7" rx="0.5" fill="currentColor" fillOpacity="0.25" />
        <rect x="16" y="5" width="3" height="6" rx="0.5" fill="currentColor" fillOpacity="0.25" />
      </>
    ),
  },
  {
    id: 'projection',
    category: 'measure',
    labelKey: 'toolProjection',
    icon: I(
      <>
        <line x1="5" y1="18" x2="19" y2="18" />
        <line x1="5" y1="18" x2="14" y2="6" />
        <path d="M 14 6 A 14 14 0 0 1 19 18" strokeDasharray="2 2" />
      </>
    ),
  },
  {
    id: 'anchored_vwap',
    category: 'measure',
    labelKey: 'toolAnchored_vwap',
    icon: I(
      <>
        <circle cx="5" cy="17" r="1.8" fill="currentColor" />
        <path d="M 6.5 16 Q 11 10 15 12 T 21 5" />
      </>
    ),
  },
  {
    id: 'fixed_range_vp',
    category: 'measure',
    labelKey: 'toolFixed_range_vp',
    icon: I(
      <>
        <line x1="4" y1="4" x2="4" y2="20" strokeDasharray="2 2" />
        <line x1="20" y1="4" x2="20" y2="20" strokeDasharray="2 2" />
        <rect x="5" y="6" width="6" height="2.2" fill="currentColor" />
        <rect x="5" y="10" width="12" height="2.2" fill="currentColor" />
        <rect x="5" y="14" width="9" height="2.2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'anchored_vp',
    category: 'measure',
    labelKey: 'toolAnchored_vp',
    icon: I(
      <>
        <line x1="5" y1="4" x2="5" y2="20" />
        <rect x="7" y="6" width="7" height="2.4" fill="currentColor" />
        <rect x="7" y="10.5" width="13" height="2.4" fill="currentColor" />
        <rect x="7" y="15" width="9" height="2.4" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'pricerange',
    category: 'measure',
    labelKey: 'toolPricerange',
    icon: I(
      <>
        <rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor" fillOpacity="0.12" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <polyline points="9.5 10.5 12 8 14.5 10.5" />
      </>
    ),
  },
  {
    id: 'daterange',
    category: 'measure',
    labelKey: 'toolDaterange',
    icon: I(
      <>
        <rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor" fillOpacity="0.12" />
        <line x1="7" y1="12" x2="17" y2="12" />
        <polyline points="14.5 9.5 17 12 14.5 14.5" />
      </>
    ),
  },
  {
    id: 'date_price_range',
    category: 'measure',
    labelKey: 'toolDate_price_range',
    icon: I(
      <>
        <rect x="4" y="5" width="16" height="14" rx="1" fill="currentColor" fillOpacity="0.14" />
        <line x1="12" y1="7" x2="12" y2="17" />
        <line x1="6" y1="12" x2="18" y2="12" />
      </>
    ),
  },

  // ==================== 5. GEOMETRIC SHAPES (16) ====================
  {
    id: 'brush',
    category: 'shapes',
    labelKey: 'toolBrush',
    icon: I(<path d="M18 4l2 2-9 9-3 1 1-3 9-9zM6 16c-1.5 0-2 1.2-2 2.5C4 19.5 3 20 3 20s2.5.5 4-.5c1-.7 1-2.5-1-3.5z" />),
  },
  {
    id: 'highlighter',
    category: 'shapes',
    labelKey: 'toolHighlighter',
    icon: I(
      <>
        <path d="M15 4l5 5-8 8H7v-5l8-8z" fill="currentColor" fillOpacity="0.18" />
        <line x1="4" y1="20" x2="18" y2="20" strokeWidth="2.5" />
      </>
    ),
  },
  {
    id: 'arrow_marker',
    category: 'shapes',
    labelKey: 'toolArrow_marker',
    icon: I(
      <>
        <line x1="5" y1="18" x2="17" y2="6" strokeWidth="2.4" />
        <polygon points="19 4 12 5 18 11" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'arrow',
    category: 'shapes',
    labelKey: 'toolArrow',
    icon: I(
      <>
        <line x1="5" y1="19" x2="19" y2="5" />
        <polyline points="11 5 19 5 19 13" />
      </>
    ),
  },
  {
    id: 'arrow_up',
    category: 'shapes',
    labelKey: 'toolArrow_up',
    icon: I(
      <path d="M12 4l6 7h-4v9h-4v-9H6l6-7z" fill="currentColor" fillOpacity="0.2" />
    ),
  },
  {
    id: 'arrow_down',
    category: 'shapes',
    labelKey: 'toolArrow_down',
    icon: I(
      <path d="M12 20l6-7h-4V4h-4v9H6l6 7z" fill="currentColor" fillOpacity="0.2" />
    ),
  },
  {
    id: 'rect',
    category: 'shapes',
    labelKey: 'toolRect',
    icon: I(<rect x="4" y="6" width="16" height="12" rx="1.2" fill="currentColor" fillOpacity="0.12" />),
  },
  {
    id: 'rotated_rect',
    category: 'shapes',
    labelKey: 'toolRotated_rect',
    icon: I(
      <polygon points="4 14 14 4 20 10 10 20" fill="currentColor" fillOpacity="0.12" />
    ),
  },
  {
    id: 'path',
    category: 'shapes',
    labelKey: 'toolPath',
    icon: I(
      <>
        <polyline points="4 17 9 9 14 14 19 6" />
        <polyline points="15 6 19 6 19 10" />
      </>
    ),
  },
  {
    id: 'circle',
    category: 'shapes',
    labelKey: 'toolCircle',
    icon: I(<circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.12" />),
  },
  {
    id: 'ellipse',
    category: 'shapes',
    labelKey: 'toolEllipse',
    icon: I(
      <ellipse
        cx="12"
        cy="12"
        rx="9"
        ry="5.5"
        transform="rotate(-25 12 12)"
        fill="currentColor"
        fillOpacity="0.12"
      />
    ),
  },
  {
    id: 'polyline',
    category: 'shapes',
    labelKey: 'toolPolyline',
    icon: I(
      <polygon points="5 18 8 7 17 5 19 15 11 19" fill="currentColor" fillOpacity="0.12" />
    ),
  },
  {
    id: 'triangle',
    category: 'shapes',
    labelKey: 'toolTriangle',
    icon: I(<polygon points="12 5 20 19 4 19" fill="currentColor" fillOpacity="0.14" />),
  },
  {
    id: 'arc',
    category: 'shapes',
    labelKey: 'toolArc',
    icon: I(
      <>
        <path d="M 4 17 Q 12 3 20 17" />
        <circle cx="4" cy="17" r="1.5" fill="currentColor" />
        <circle cx="20" cy="17" r="1.5" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'curve',
    category: 'shapes',
    labelKey: 'toolCurve',
    icon: I(
      <>
        <path d="M 4 17 Q 12 4 20 15" />
        <line x1="12" y1="6" x2="12" y2="11" strokeDasharray="2 2" opacity="0.6" />
      </>
    ),
  },
  {
    id: 'double_curve',
    category: 'shapes',
    labelKey: 'toolDouble_curve',
    icon: I(<path d="M 4 17 C 9 4, 15 20, 20 7" />),
  },

  // ==================== 6. ANNOTATIONS (14) ====================
  {
    id: 'text',
    category: 'annotate',
    labelKey: 'toolText',
    icon: I(
      <>
        <path d="M5 7V5h14v2" />
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="9" y1="19" x2="15" y2="19" />
      </>
    ),
  },
  {
    id: 'anchored_text',
    category: 'annotate',
    labelKey: 'toolAnchored_text',
    icon: I(
      <>
        <path d="M5 7V5h11v2" />
        <line x1="10.5" y1="5" x2="10.5" y2="17" />
        <circle cx="17.5" cy="16.5" r="2.5" />
      </>
    ),
  },
  {
    id: 'note',
    category: 'annotate',
    labelKey: 'toolNote',
    icon: I(
      <>
        <path d="M5 5h14v11h-9l-5 4V5z" fill="currentColor" fillOpacity="0.12" />
        <line x1="8" y1="9" x2="16" y2="9" />
        <line x1="8" y1="12.5" x2="13" y2="12.5" />
      </>
    ),
  },
  {
    id: 'price_note',
    category: 'annotate',
    labelKey: 'toolPrice_note',
    icon: I(
      <>
        <circle cx="5" cy="18" r="1.7" fill="currentColor" />
        <line x1="6.3" y1="16.5" x2="11" y2="11" />
        <rect x="10" y="5" width="10" height="6" rx="1.2" fill="currentColor" fillOpacity="0.15" />
      </>
    ),
  },
  {
    id: 'pin',
    category: 'annotate',
    labelKey: 'toolPin',
    icon: I(
      <>
        <path d="M12 21s6-5.6 6-10.5A6 6 0 1 0 6 10.5C6 15.4 12 21 12 21z" fill="currentColor" fillOpacity="0.15" />
        <circle cx="12" cy="10.5" r="2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'table_annotation',
    category: 'annotate',
    labelKey: 'toolTable_annotation',
    icon: I(
      <>
        <rect x="4" y="5" width="16" height="14" rx="1.2" />
        <line x1="4" y1="10" x2="20" y2="10" />
        <line x1="4" y1="14.5" x2="20" y2="14.5" />
        <line x1="12" y1="5" x2="12" y2="19" />
      </>
    ),
  },
  {
    id: 'callout',
    category: 'annotate',
    labelKey: 'toolCallout',
    icon: I(
      <>
        <circle cx="5" cy="18" r="1.7" fill="currentColor" />
        <line x1="6.5" y1="16.5" x2="10" y2="12" />
        <rect x="8" y="4" width="12" height="8" rx="2" fill="currentColor" fillOpacity="0.15" />
      </>
    ),
  },
  {
    id: 'comment',
    category: 'annotate',
    labelKey: 'toolComment',
    icon: I(
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6z" fill="currentColor" fillOpacity="0.14" />
    ),
  },
  {
    id: 'pricelabel',
    category: 'annotate',
    labelKey: 'toolPricelabel',
    icon: I(
      <>
        <path d="M4 12l4-5h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8l-4-5z" fill="currentColor" fillOpacity="0.16" />
        <circle cx="9" cy="12" r="1.2" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'signpost',
    category: 'annotate',
    labelKey: 'toolSignpost',
    icon: I(
      <>
        <circle cx="12" cy="9" r="5" fill="currentColor" fillOpacity="0.14" />
        <line x1="12" y1="14" x2="12" y2="21" />
        <path d="M12 6.8l.7 1.4 1.5.2-1.1 1.1.3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1.1 1.5-.2z" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'flag_mark',
    category: 'annotate',
    labelKey: 'toolFlag_mark',
    icon: I(
      <>
        <line x1="6" y1="4" x2="6" y2="20" />
        <path d="M6 5h12l-2.5 4L18 13H6" fill="currentColor" fillOpacity="0.22" />
      </>
    ),
  },
  {
    id: 'image_annotation',
    category: 'annotate',
    labelKey: 'toolImage_annotation',
    icon: I(
      <>
        <rect x="4" y="5" width="16" height="14" rx="1.8" />
        <circle cx="9" cy="9.5" r="1.4" fill="currentColor" />
        <polyline points="5 17 10 12 14 15.5 16.5 13 19.5 17" />
      </>
    ),
  },
  {
    id: 'marker_x',
    category: 'annotate',
    labelKey: 'toolMarker_x',
    icon: I(
      <>
        <line x1="6" y1="6" x2="18" y2="18" strokeWidth="2.1" />
        <line x1="18" y1="6" x2="6" y2="18" strokeWidth="2.1" />
      </>
    ),
  },
  {
    id: 'idea',
    category: 'annotate',
    labelKey: 'toolIdea',
    icon: I(
      <>
        <path d="M9 15h6M10 18h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.3 1 2h6c0-.7.4-1.4 1-2A6 6 0 0 0 12 3z" />
      </>
    ),
  },

  // ==================== 7. VISUALS (3) ====================
  {
    id: 'visual_icon',
    category: 'visuals',
    labelKey: 'toolVisual_icon',
    icon: I(
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M9.5 10h.01M14.5 10h.01M8.5 14a4.5 4.5 0 0 0 7 0" />
      </>
    ),
  },
  {
    id: 'visual_sticker',
    category: 'visuals',
    labelKey: 'toolVisual_sticker',
    icon: I(
      <>
        <path d="M15 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h6l9-9V6a3 3 0 0 0-3-3z" fill="currentColor" fillOpacity="0.12" />
        <path d="M12 21v-6a3 3 0 0 1 3-3h6" />
      </>
    ),
  },
  {
    id: 'visual_emoji',
    category: 'visuals',
    labelKey: 'toolVisual_emoji',
    icon: I(
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="9.2" cy="10" r="1" fill="currentColor" />
        <circle cx="14.8" cy="10" r="1" fill="currentColor" />
        <path d="M8.5 14.2c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3" />
      </>
    ),
  },
];

const GROUP_ORDER: {
  id: Exclude<DrawingCategoryId, 'all' | 'favorites' | 'tools'>;
  labelKey: string;
}[] = [
  { id: 'trend', labelKey: 'catTrend' },
  { id: 'fib', labelKey: 'catFib' },
  { id: 'patterns', labelKey: 'catPatterns' },
  { id: 'measure', labelKey: 'catMeasure' },
  { id: 'shapes', labelKey: 'catShapes' },
  { id: 'annotate', labelKey: 'catAnnotate' },
  { id: 'visuals', labelKey: 'catVisuals' },
];

export interface ActiveStampConfig {
  kind: 'icon' | 'sticker' | 'emoji';
  value: string;
  color?: string;
}

interface DrawingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  activeTool: DrawingTool;
  onSelectTool: (tool: DrawingTool) => void;
  activeStamp?: ActiveStampConfig;
  onSelectStamp?: (stamp: ActiveStampConfig) => void;
  favoriteTools: DrawingTool[];
  onToggleFavoriteTool: (tool: DrawingTool) => void;
  showFavoritesBar: boolean;
  onToggleFavoritesBar: () => void;
  magnetMode: MagnetMode;
  onToggleMagnet: () => void;
  stayInDrawing: boolean;
  onToggleStayInDrawing: () => void;
  lockDrawings: boolean;
  onToggleLock: () => void;
  hideDrawings: boolean;
  onToggleHide: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onUndo: () => void;
  onDeleteAll: () => void;
  lang: Language;
}

export const DrawingsSheet: React.FC<DrawingsSheetProps> = ({
  isOpen,
  onClose,
  activeTool,
  onSelectTool,
  activeStamp,
  onSelectStamp,
  favoriteTools,
  onToggleFavoriteTool,
  showFavoritesBar,
  onToggleFavoritesBar,
  magnetMode,
  onToggleMagnet,
  stayInDrawing,
  onToggleStayInDrawing,
  lockDrawings,
  onToggleLock,
  hideDrawings,
  onToggleHide,
  onZoomIn,
  onZoomOut,
  onUndo,
  onDeleteAll,
  lang,
}) => {
  const [category, setCategory] = useState<DrawingCategoryId>('all');
  const [query, setQuery] = useState('');
  const [visualSubTab, setVisualSubTab] = useState<'icon' | 'sticker' | 'emoji' | null>(null);

  const categories: { id: DrawingCategoryId; label: string }[] = [
    { id: 'favorites', label: t(lang, 'catFavorites') },
    { id: 'all', label: t(lang, 'allToolsSection') },
    { id: 'tools', label: t(lang, 'catTools') },
    { id: 'trend', labelKey: 'catTrend', label: t(lang, 'catTrend') },
    { id: 'fib', label: t(lang, 'catFib') },
    { id: 'patterns', label: t(lang, 'catPatterns') },
    { id: 'measure', label: t(lang, 'catMeasure') },
    { id: 'shapes', label: t(lang, 'catShapes') },
    { id: 'annotate', label: t(lang, 'catAnnotate') },
    { id: 'visuals', label: t(lang, 'catVisuals') },
  ].map((c) => ({ id: c.id as DrawingCategoryId, label: c.label }));

  const groupedTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? DRAWING_TOOL_ITEMS.filter((item) =>
          t(lang, item.labelKey).toLowerCase().includes(q)
        )
      : category === 'favorites'
        ? DRAWING_TOOL_ITEMS.filter((item) => favoriteTools.includes(item.id))
        : category === 'all'
          ? DRAWING_TOOL_ITEMS
          : DRAWING_TOOL_ITEMS.filter((item) => item.category === category);

    return GROUP_ORDER.map((grp) => ({
      id: grp.id,
      label: t(lang, grp.labelKey),
      items: base.filter((it) => it.category === grp.id),
    })).filter((grp) => grp.items.length > 0);
  }, [category, query, favoriteTools, lang]);

  if (!isOpen) return null;

  const handleToolClick = (toolId: DrawingTool) => {
    if (toolId === 'visual_icon') {
      setVisualSubTab('icon');
      return;
    }
    if (toolId === 'visual_sticker') {
      setVisualSubTab('sticker');
      return;
    }
    if (toolId === 'visual_emoji') {
      setVisualSubTab('emoji');
      return;
    }
    onSelectTool(toolId);
    onClose();
  };

  const handleStampPick = (kind: 'icon' | 'sticker' | 'emoji', value: string, color?: string) => {
    onSelectStamp?.({ kind, value, color });
    onSelectTool(kind === 'icon' ? 'visual_icon' : kind === 'sticker' ? 'visual_sticker' : 'visual_emoji');
    setVisualSubTab(null);
    onClose();
  };

  const showVisualSubPicker = visualSubTab !== null || (category === 'visuals' && !query.trim());
  const activeVisualKind = visualSubTab ?? 'icon';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl bg-white dark:bg-[#121722] border-t md:border border-slate-200 dark:border-[#1E2638] rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile) */}
        <div className="pt-2.5 pb-1 flex justify-center md:hidden">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 py-2.5 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'drawingsTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -me-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="px-4 pb-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (e.target.value.trim()) setVisualSubTab(null);
              }}
              placeholder={t(lang, 'searchToolsPlaceholder')}
              className="w-full ps-10 pe-3 py-2.5 text-xs bg-slate-100 dark:bg-[#0B0E14] border border-transparent focus:border-[#2962FF] rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Category Tabs */}
        {!query.trim() && (
          <div className="px-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center gap-4 overflow-x-auto no-scrollbar">
            {categories.map((cat) => {
              const isActive = category === cat.id && !visualSubTab;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setVisualSubTab(null);
                  }}
                  className={`relative py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#2962FF] rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {showVisualSubPicker ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#0B0E14] p-1 rounded-xl">
                  {(
                    [
                      { id: 'icon', label: t(lang, 'toolVisual_icon') },
                      { id: 'sticker', label: t(lang, 'toolVisual_sticker') },
                      { id: 'emoji', label: t(lang, 'toolVisual_emoji') },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setVisualSubTab(sub.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        activeVisualKind === sub.id
                          ? 'bg-white dark:bg-[#1A2130] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
                {visualSubTab && (
                  <button
                    type="button"
                    onClick={() => setVisualSubTab(null)}
                    className="text-xs font-semibold text-[#2962FF] px-2 py-1 cursor-pointer"
                  >
                    {t(lang, 'allToolsSection')}
                  </button>
                )}
              </div>

              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'visualsPickTitle')}
              </div>

              {activeVisualKind === 'icon' && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {VISUAL_ICONS.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      onClick={() => handleStampPick('icon', ic.value, ic.defaultColor)}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors ${
                        activeStamp?.value === ic.value
                          ? 'border-[#2962FF] bg-[#2962FF]/10'
                          : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#171E2C] hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="text-xl leading-none"
                        style={{ color: ic.defaultColor || '#2962FF' }}
                      >
                        {ic.value}
                      </span>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {lang === 'ar' ? ic.labelAr : ic.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {activeVisualKind === 'sticker' && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {VISUAL_STICKERS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleStampPick('sticker', st.value)}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors ${
                        activeStamp?.value === st.value
                          ? 'border-[#2962FF] bg-[#2962FF]/10'
                          : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#171E2C] hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <span className="text-2xl leading-none">{st.value}</span>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {lang === 'ar' ? st.labelAr : st.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {activeVisualKind === 'emoji' && (
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                  {VISUAL_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleStampPick('emoji', em)}
                      className={`min-h-[48px] rounded-xl border flex items-center justify-center text-2xl cursor-pointer transition-transform active:scale-95 ${
                        activeStamp?.value === em
                          ? 'border-[#2962FF] bg-[#2962FF]/10'
                          : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#171E2C] hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : category === 'tools' && !query.trim() ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {/* Measure */}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('measure');
                  onClose();
                }}
                className={`min-h-[48px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                  activeTool === 'measure'
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Ruler className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolMeasure')}
                </span>
              </button>

              {/* Eraser / Undo */}
              <button
                type="button"
                onClick={() => {
                  onUndo();
                  onClose();
                }}
                className="min-h-[48px] px-3 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 flex items-center gap-2.5 text-start transition-colors cursor-pointer"
              >
                <Eraser className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolEraser')}
                </span>
              </button>

              {/* Stay in Drawing Mode */}
              <button
                type="button"
                onClick={onToggleStayInDrawing}
                className={`min-h-[48px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                  stayInDrawing
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200'
                }`}
              >
                <InfinityIcon className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolStayInDrawing')}
                </span>
              </button>

              {/* Magnet Mode */}
              <button
                type="button"
                onClick={onToggleMagnet}
                className={`min-h-[48px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                  magnetMode !== 'off'
                    ? 'border-[#2962FF] bg-[#2962FF] text-white'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200'
                }`}
              >
                <Magnet className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {magnetMode === 'strong'
                    ? t(lang, 'strongMagnet')
                    : magnetMode === 'weak'
                      ? t(lang, 'weakMagnet')
                      : t(lang, 'toolMagnet')}
                </span>
              </button>

              {/* Lock Drawings */}
              <button
                type="button"
                onClick={onToggleLock}
                className={`min-h-[48px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                  lockDrawings
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200'
                }`}
              >
                {lockDrawings ? <Lock className="w-5 h-5 shrink-0" /> : <Unlock className="w-5 h-5 shrink-0" />}
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolLock')}
                </span>
              </button>

              {/* Hide Drawings */}
              <button
                type="button"
                onClick={onToggleHide}
                className={`min-h-[48px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                  hideDrawings
                    ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200'
                }`}
              >
                {hideDrawings ? <EyeOff className="w-5 h-5 shrink-0" /> : <Eye className="w-5 h-5 shrink-0" />}
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolHide')}
                </span>
              </button>

              {/* Zoom In */}
              <button
                type="button"
                onClick={() => {
                  onZoomIn();
                  onClose();
                }}
                className="min-h-[48px] px-3 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 flex items-center gap-2.5 text-start cursor-pointer"
              >
                <ZoomIn className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolZoomIn')}
                </span>
              </button>

              {/* Zoom Out */}
              <button
                type="button"
                onClick={() => {
                  onZoomOut();
                  onClose();
                }}
                className="min-h-[48px] px-3 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 flex items-center gap-2.5 text-start cursor-pointer"
              >
                <ZoomOut className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolZoomOut')}
                </span>
              </button>

              {/* Delete All */}
              <button
                type="button"
                onClick={() => {
                  onDeleteAll();
                  onClose();
                }}
                className="min-h-[48px] px-3 py-3 rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-[#F23645] hover:bg-red-500/10 flex items-center gap-2.5 text-start cursor-pointer"
              >
                <Trash2 className="w-5 h-5 shrink-0" />
                <span className="text-xs font-medium truncate">
                  {t(lang, 'toolDeleteAll')}
                </span>
              </button>
            </div>
          ) : groupedTools.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {category === 'favorites' ? t(lang, 'noFavoriteTools') : t(lang, 'noResults')}
            </div>
          ) : (
            groupedTools.map((group) => (
              <div key={group.id} className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {group.label}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {group.items.map((tool) => {
                    const isSelected = activeTool === tool.id;
                    const isFav = favoriteTools.includes(tool.id);
                    return (
                      <div
                        key={tool.id}
                        onClick={() => handleToolClick(tool.id)}
                        className={`relative min-h-[48px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]'
                            : 'border-slate-200/80 dark:border-[#1E2638] bg-slate-100/75 dark:bg-[#171E2C] text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0 text-slate-700 dark:text-slate-200">
                            {tool.icon}
                          </span>
                          <span className="text-xs font-medium leading-tight line-clamp-2">
                            {t(lang, tool.labelKey)}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="Favorite tool"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteTool(tool.id);
                          }}
                          className={`p-1.5 rounded shrink-0 cursor-pointer ${
                            isFav
                              ? 'text-amber-500'
                              : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Show Favorites on Chart Switch */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0F141E]">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {t(lang, 'showFavoritesBar')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showFavoritesBar}
            onClick={onToggleFavoritesBar}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
              showFavoritesBar ? 'bg-slate-900 dark:bg-[#2962FF]' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform shadow-sm ${
                showFavoritesBar
                  ? lang === 'ar'
                    ? '-translate-x-5'
                    : 'translate-x-5'
                  : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};
