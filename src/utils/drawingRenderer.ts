import type {
  AdvancedFibGannType,
  Candle,
  ChartPoint,
  DrawingObject,
  DrawingTool,
  Language,
  LineDashStyle,
  MultiPointDrawingType,
  OnePointAnnotationType,
  SymbolMeta,
  TrendlineStatKey,
  TwoPointLineDrawingType,
} from '../types/market';
import type { ActiveStampConfig } from '../components/chart/DrawingsSheet';
import {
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
  isAdvancedFibGannType,
  isMultiPointDrawingType,
  isPatternType,
  isThreePointTool,
  isTrendlineFamilyType,
  isTwoPointLineType,
} from './drawingDefaults';
import { formatPrice } from './indicators';
import { VISUAL_ICONS } from './visualStamps';

export interface RenderEnv {
  plotStartX: number;
  plotEndX: number;
  plotW: number;
  mainH: number;
  slotW: number;
  candles: Candle[];
  precision: number;
  isDark: boolean;
  lang: Language;
  indexToX: (idx: number) => number;
  priceToY: (price: number) => number;
  timeToIndex: (time: number) => number;
  yToPrice: (y: number) => number;
  getDashPattern: (style: LineDashStyle | undefined, isPreview: boolean) => number[];
  rgbaWithOpacity: (hex: string, alpha: number) => string;
  drawAnchor: (px: number, py: number, color: string) => void;
  drawInlineText: (
    text: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    opts: DrawingObject
  ) => void;
  drawBoxText: (
    text: string,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    color: string,
    opts: DrawingObject
  ) => void;
  onImageLoaded?: () => void;
}

const IMAGE_CACHE = new Map<string, HTMLImageElement>();

function getCachedImage(url: string, onLoad?: () => void): HTMLImageElement | null {
  if (!url) return null;
  const existing = IMAGE_CACHE.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => onLoad?.();
  img.src = url;
  IMAGE_CACHE.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function formatDurationSpan(sec: number): string {
  const abs = Math.max(0, Math.round(sec));
  if (abs < 60) return `${abs}s`;
  const mins = Math.floor(abs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    const remM = mins % 60;
    return remM > 0 ? `${hrs}h ${remM}m` : `${hrs}h`;
  }
  const days = Math.floor(hrs / 24);
  const remH = hrs % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  tipX: number,
  tipY: number,
  lineW: number,
  filled = false
) {
  const ang = Math.atan2(tipY - fromY, tipX - fromX);
  const len = 10 + lineW * 1.4;
  const spread = Math.PI / 6.2;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - len * Math.cos(ang - spread), tipY - len * Math.sin(ang - spread));
  if (filled) {
    ctx.lineTo(tipX - len * Math.cos(ang + spread), tipY - len * Math.sin(ang + spread));
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - len * Math.cos(ang + spread), tipY - len * Math.sin(ang + spread));
    ctx.stroke();
  }
}

export function drawTrendlineExtended(
  ctx: CanvasRenderingContext2D,
  d: Extract<DrawingObject, { type: TwoPointLineDrawingType }>,
  isPreview: boolean,
  isSelected: boolean,
  env: RenderEnv
): boolean {
  if (!isTrendlineFamilyType(d.type)) return false;
  const { plotStartX, plotEndX, plotW, indexToX, priceToY, timeToIndex, precision, isDark, drawAnchor, drawInlineText } = env;

  const idx1 = timeToIndex(d.p1.time);
  const idx2 = timeToIndex(d.p2.time);
  const x1 = indexToX(idx1);
  const y1 = priceToY(d.p1.price);
  const x2 = indexToX(idx2);
  const y2 = d.type === 'hray' ? y1 : priceToY(d.p2.price);

  const lineW = d.lineWidth ?? (d.type === 'arrow_marker' ? 3 : 2);
  const dash = env.getDashPattern(d.lineStyle, isPreview);

  let sx = x1;
  let sy = y1;
  let ex = x2;
  let ey = y2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len > 0.5) {
    const factor = Math.max(plotW * 2, 3200) / len;
    if (d.type === 'ray' || d.type === 'hray' || d.extendRight) {
      ex = x1 + dx * factor;
      ey = y1 + dy * factor;
    }
    if (d.type === 'extended' || d.extendLeft) {
      sx = x1 - dx * factor;
      sy = y1 - dy * factor;
      if (d.type === 'extended') {
        ex = x1 + dx * factor;
        ey = y1 + dy * factor;
      }
    }
  }

  // Trend Angle baseline + degree arc
  if (d.type === 'trend_angle') {
    const rayLen = Math.max(46, Math.min(130, Math.abs(dx) || 70));
    const dirX = dx >= 0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = env.rgbaWithOpacity(d.color, 0.55);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + dirX * rayLen, y1);
    ctx.stroke();
    ctx.setLineDash([]);
    const arcR = Math.min(34, Math.max(18, len * 0.35));
    const baseAng = dirX > 0 ? 0 : Math.PI;
    const lineAng = Math.atan2(dy, dx);
    ctx.fillStyle = env.rgbaWithOpacity(d.color, 0.14);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const anticlockwise = (lineAng - baseAng + Math.PI * 2) % (Math.PI * 2) > Math.PI;
    ctx.arc(x1, y1, arcR, baseAng, lineAng, anticlockwise);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = d.color;
    ctx.beginPath();
    ctx.arc(x1, y1, arcR, baseAng, lineAng, anticlockwise);
    ctx.stroke();
    ctx.restore();
  }

  // Line stroke
  ctx.strokeStyle = d.color;
  ctx.fillStyle = d.color;
  ctx.lineWidth = d.type === 'arrow_marker' ? Math.max(4, lineW * 2) : lineW;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left & Right End Caps
  const leftCap = d.leftEndCap ?? 'normal';
  const rightCap = d.rightEndCap ?? (d.type === 'arrow' || d.type === 'arrow_marker' ? 'arrow' : 'normal');
  if (leftCap === 'arrow' && len > 4) {
    drawArrowHead(ctx, x2, y2, x1, y1, lineW, d.type === 'arrow_marker');
  }
  if (rightCap === 'arrow' && len > 4) {
    drawArrowHead(ctx, x1, y1, x2, y2, lineW, d.type === 'arrow_marker');
  }

  if (d.showMidpoint) {
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Price Tag badges on endpoints
  if (d.showPriceTag) {
    const drawTag = (tx: number, ty: number, pVal: number) => {
      const txt = formatPrice(pVal, precision);
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const w = ctx.measureText(txt).width + 10;
      const bx = Math.max(plotStartX + 4, Math.min(plotEndX - w - 4, tx - w / 2));
      const by = Math.max(6, ty - 22);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, 17, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + w / 2, by + 8.5);
      ctx.restore();
    };
    drawTag(x1, y1, d.p1.price);
    if (d.type !== 'hray') drawTag(x2, y2, d.p2.price);
  }

  // Stats Box (TradingView 7-option stats)
  const activeStats: TrendlineStatKey[] =
    d.statsItems ??
    (d.type === 'infoline' || d.type === 'trend_angle'
      ? ['price_range', 'percent_change', 'bars_range', 'angle']
      : DEFAULT_TRENDLINE_STATS);
  const shouldShowStats =
    d.type === 'infoline' ||
    d.type === 'trend_angle' ||
    (activeStats.length > 0 && (Boolean(d.alwaysShowStats) || Boolean(d.showStats)));

  if (shouldShowStats && activeStats.length > 0) {
    const pDiff = (d.type === 'hray' ? 0 : d.p2.price - d.p1.price);
    const pct = (pDiff / Math.max(Math.abs(d.p1.price), 1e-9)) * 100;
    const ticks = Math.round(pDiff * Math.pow(10, precision));
    const bars = Math.abs(Math.round(idx2 - idx1));
    const distPx = Math.round(Math.hypot(x2 - x1, y2 - y1));
    const deg = (-Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;

    const lines: string[] = [];
    for (const st of activeStats) {
      if (st === 'price_range') lines.push(`${pDiff >= 0 ? '+' : ''}${formatPrice(pDiff, precision)}`);
      else if (st === 'percent_change') lines.push(`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`);
      else if (st === 'pips_change') lines.push(`${ticks >= 0 ? '+' : ''}${ticks} pts`);
      else if (st === 'bars_range') lines.push(`${bars} bars`);
      else if (st === 'datetime_range') lines.push(formatDurationSpan(Math.abs(d.p2.time - d.p1.time)));
      else if (st === 'distance') lines.push(`${distPx} px`);
      else if (st === 'angle') lines.push(`${deg.toFixed(1)}°`);
    }

    if (lines.length > 0) {
      ctx.save();
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const padX = 10;
      const boxW = maxW + padX * 2;
      const lh = 15;
      const boxH = lines.length * lh + 8;

      const pos = d.statsPosition ?? 'auto';
      let anchorX = (x1 + x2) / 2;
      let anchorY = (y1 + y2) / 2 + 12;
      if (pos === 'left') {
        anchorX = Math.min(x1, x2) + boxW / 2;
        anchorY = (x1 <= x2 ? y1 : y2) + 14;
      } else if (pos === 'right') {
        anchorX = Math.max(x1, x2) - boxW / 2;
        anchorY = (x2 >= x1 ? y2 : y1) + 14;
      } else if (pos === 'center') {
        anchorX = (x1 + x2) / 2;
        anchorY = (y1 + y2) / 2 - boxH / 2 - 10;
      }

      const bx = Math.max(plotStartX + 6, Math.min(plotEndX - boxW - 6, anchorX - boxW / 2));
      const by = Math.max(8, Math.min(env.mainH - boxH - 8, anchorY));

      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.92)' : 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => {
        ctx.fillText(l, bx + boxW / 2, by + 4 + i * lh + lh / 2);
      });
      ctx.restore();
    }
  }

  if (d.labelText) {
    drawInlineText(d.labelText, x1, y1, x2, y2, d.color, d);
  }

  if (isSelected || isPreview) {
    drawAnchor(x1, y1, d.color);
    if (d.type !== 'hray') drawAnchor(x2, y2, d.color);
  }
  return true;
}

export function drawPitchforkVariant(
  ctx: CanvasRenderingContext2D,
  d: Extract<DrawingObject, { type: AdvancedFibGannType }>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  enabledLevels: { value: number; color: string }[],
  levelColor: (c: string) => string,
  bgAlpha: number,
  lineW: number,
  dash: number[],
  drawTrendGuide: (ax: number, ay: number, bx: number, by: number) => void
): boolean {
  if (
    d.type !== 'schiff_pitchfork' &&
    d.type !== 'modified_schiff_pitchfork' &&
    d.type !== 'inside_pitchfork' &&
    d.type !== 'pitchfan'
  ) {
    return false;
  }

  drawTrendGuide(x2, y2, x3, y3);
  const mx23 = (x2 + x3) / 2;
  const my23 = (y2 + y3) / 2;

  let ax = x1;
  let ay = y1;
  let targetX = mx23;
  let targetY = my23;

  if (d.type === 'schiff_pitchfork') {
    ay = (y1 + y2) / 2;
  } else if (d.type === 'modified_schiff_pitchfork') {
    ax = (x1 + x2) / 2;
    ay = (y1 + y2) / 2;
  } else if (d.type === 'inside_pitchfork') {
    const mid123x = (x1 + mx23) / 2;
    const mid123y = (y1 + my23) / 2;
    ax = mid123x;
    ay = mid123y;
    drawTrendGuide(x1, y1, ax, ay);
  }

  const mdx = targetX - ax;
  const mdy = targetY - ay;
  const extLen = 2800 / Math.max(1, Math.hypot(mdx, mdy));
  const medEndX = ax + mdx * extLen;
  const medEndY = ay + mdy * extLen;

  const medCol = levelColor(d.trendlineColor || d.color || '#F23645');
  ctx.strokeStyle = medCol;
  ctx.lineWidth = lineW;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(medEndX, medEndY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (d.type === 'pitchfan') {
    const halfDx = x2 - mx23;
    const halfDy = y2 - my23;
    for (const l of enabledLevels) {
      const col = levelColor(l.color);
      const pxPos = mx23 + halfDx * l.value;
      const pyPos = my23 + halfDy * l.value;
      const pxNeg = mx23 - halfDx * l.value;
      const pyNeg = my23 - halfDy * l.value;

      const extPos = 2800 / Math.max(1, Math.hypot(pxPos - x1, pyPos - y1));
      const extNeg = 2800 / Math.max(1, Math.hypot(pxNeg - x1, pyNeg - y1));
      const exP = x1 + (pxPos - x1) * extPos;
      const eyP = y1 + (pyPos - y1) * extPos;
      const exN = x1 + (pxNeg - x1) * extNeg;
      const eyN = y1 + (pyNeg - y1) * extNeg;

      if (bgAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = bgAlpha * 0.45;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(exP, eyP);
        ctx.lineTo(exN, eyN);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, lineW - 0.3);
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(exP, eyP);
      ctx.moveTo(x1, y1);
      ctx.lineTo(exN, eyN);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return true;
  }

  const halfDx = x2 - mx23;
  const halfDy = y2 - my23;
  for (const l of enabledLevels) {
    const col = levelColor(l.color);
    const ox = halfDx * l.value;
    const oy = halfDy * l.value;
    const baseX = d.type === 'inside_pitchfork' ? x1 : mx23;
    const baseY = d.type === 'inside_pitchfork' ? y1 : my23;
    const pStartX = baseX + ox;
    const pStartY = baseY + oy;
    const nStartX = baseX - ox;
    const nStartY = baseY - oy;
    const pEndX = pStartX + mdx * extLen;
    const pEndY = pStartY + mdy * extLen;
    const nEndX = nStartX + mdx * extLen;
    const nEndY = nStartY + mdy * extLen;

    if (bgAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = bgAlpha * 0.5;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(pStartX, pStartY);
      ctx.lineTo(pEndX, pEndY);
      ctx.lineTo(nEndX, nEndY);
      ctx.lineTo(nStartX, nStartY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, lineW - 0.3);
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(pStartX, pStartY);
    ctx.lineTo(pEndX, pEndY);
    ctx.moveTo(nStartX, nStartY);
    ctx.lineTo(nEndX, nEndY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  return true;
}

function getSourcePrice(c: Candle, src: 'hlc3' | 'close' | 'ohlc4' | 'hl2'): number {
  if (src === 'close') return c.close;
  if (src === 'hl2') return (c.high + c.low) / 2;
  if (src === 'ohlc4') return (c.open + c.high + c.low + c.close) / 4;
  return (c.high + c.low + c.close) / 3;
}

export function drawExtendedObject(
  ctx: CanvasRenderingContext2D,
  d: DrawingObject,
  isPreview: boolean,
  isSelected: boolean,
  env: RenderEnv
): boolean {
  const {
    plotStartX,
    plotEndX,
    plotW,
    mainH,
    slotW,
    candles,
    precision,
    isDark,
    indexToX,
    priceToY,
    timeToIndex,
    drawAnchor,
    drawInlineText,
    drawBoxText,
    rgbaWithOpacity,
    getDashPattern,
  } = env;

  const lineW = d.lineWidth ?? 2;
  const dash = getDashPattern(d.lineStyle, isPreview);
  const col = ('color' in d && d.color) || '#2962FF';
  const strokeAlpha = Math.max(0, Math.min(1, d.opacity ?? 1));
  const strokeCol = rgbaWithOpacity(col, strokeAlpha);

  // ==================== 1. TWO-POINT ANALYTICAL / SHAPE TOOLS ====================
  if (d.type === 'regression_trend') {
    const i1 = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p1.time))));
    const i2 = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p2.time))));
    const startI = Math.min(i1, i2);
    const endI = Math.max(i1, i2);
    const count = Math.max(2, endI - startI + 1);

    let sumX = 0;
    let sumY = 0;
    for (let i = startI; i <= endI; i++) {
      const c = candles[i];
      if (!c) continue;
      sumX += i - startI;
      sumY += c.close;
    }
    const meanX = sumX / count;
    const meanY = sumY / count;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (let i = startI; i <= endI; i++) {
      const c = candles[i];
      if (!c) continue;
      const dx = i - startI - meanX;
      const dy = c.close - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const slope = denX > 0 ? num / denX : 0;
    const intercept = meanY - slope * meanX;
    const r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;

    let sumSqRes = 0;
    for (let i = startI; i <= endI; i++) {
      const c = candles[i];
      if (!c) continue;
      const pred = intercept + slope * (i - startI);
      const err = c.close - pred;
      sumSqRes += err * err;
    }
    const stdDev = Math.sqrt(sumSqRes / count) || Math.abs(d.p2.price - d.p1.price) * 0.2;

    const extEndI = d.extendRight ? Math.max(endI, candles.length - 1 + 12) : endI;
    const sx = indexToX(startI);
    const ex = indexToX(extEndI);
    const midP1 = intercept;
    const midP2 = intercept + slope * (extEndI - startI);
    const upMult = d.regUpperMult ?? 2;
    const loMult = d.regLowerMult ?? 2;

    const yMid1 = priceToY(midP1);
    const yMid2 = priceToY(midP2);
    const yUp1 = priceToY(midP1 + stdDev * upMult);
    const yUp2 = priceToY(midP2 + stdDev * upMult);
    const yLo1 = priceToY(midP1 - stdDev * loMult);
    const yLo2 = priceToY(midP2 - stdDev * loMult);

    if (d.backgroundEnabled !== false) {
      ctx.fillStyle = rgbaWithOpacity(col, (d.backgroundOpacity ?? 14) / 100);
      ctx.beginPath();
      ctx.moveTo(sx, d.regShowUpper !== false ? yUp1 : yMid1);
      ctx.lineTo(ex, d.regShowUpper !== false ? yUp2 : yMid2);
      ctx.lineTo(ex, d.regShowLower !== false ? yLo2 : yMid2);
      ctx.lineTo(sx, d.regShowLower !== false ? yLo1 : yMid1);
      ctx.closePath();
      ctx.fill();
    }

    // Midline
    ctx.strokeStyle = col;
    ctx.lineWidth = lineW;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, yMid1);
    ctx.lineTo(ex, yMid2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (d.regShowUpper !== false) {
      ctx.strokeStyle = '#F23645';
      ctx.lineWidth = Math.max(1.2, lineW - 0.3);
      ctx.beginPath();
      ctx.moveTo(sx, yUp1);
      ctx.lineTo(ex, yUp2);
      ctx.stroke();
    }
    if (d.regShowLower !== false) {
      ctx.strokeStyle = '#089981';
      ctx.lineWidth = Math.max(1.2, lineW - 0.3);
      ctx.beginPath();
      ctx.moveTo(sx, yLo1);
      ctx.lineTo(ex, yLo2);
      ctx.stroke();
    }

    if (d.regShowPearson !== false) {
      const rTxt = `R = ${r.toFixed(3)} · R² = ${(r * r).toFixed(3)}`;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const tw = ctx.measureText(rTxt).width + 12;
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.9)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.roundRect(sx + 6, Math.min(yUp1, yLo1) - 22, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rTxt, sx + 12, Math.min(yUp1, yLo1) - 13);
    }

    if (isSelected || isPreview) {
      drawAnchor(indexToX(i1), priceToY(d.p1.price), col);
      drawAnchor(indexToX(i2), priceToY(d.p2.price), col);
    }
    return true;
  }

  if (d.type === 'fixed_range_vp' || d.type === 'anchored_vp') {
    const i1 = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p1.time))));
    const i2 =
      d.type === 'anchored_vp'
        ? candles.length - 1
        : Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex('p2' in d ? d.p2.time : d.p1.time))));
    const sIdx = Math.min(i1, i2);
    const eIdx = Math.max(i1, i2);
    const slice = candles.slice(sIdx, eIdx + 1);
    if (slice.length === 0) return true;

    let lo = Infinity;
    let hi = -Infinity;
    for (const c of slice) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    if (!Number.isFinite(lo) || hi <= lo) return true;

    const rows = Math.max(8, Math.min(100, d.vpRowCount ?? 24));
    const step = (hi - lo) / rows;
    const upBins = new Array<number>(rows).fill(0);
    const dnBins = new Array<number>(rows).fill(0);

    for (const c of slice) {
      const r0 = Math.max(0, Math.min(rows - 1, Math.floor((c.low - lo) / step)));
      const r1 = Math.max(0, Math.min(rows - 1, Math.floor((c.high - lo) / step)));
      const span = Math.max(1, r1 - r0 + 1);
      const volShare = c.volume / span;
      for (let b = r0; b <= r1; b++) {
        if (c.close >= c.open) upBins[b] += volShare;
        else dnBins[b] += volShare;
      }
    }

    const totalBins = upBins.map((u, idx) => u + dnBins[idx]);
    const totalVol = totalBins.reduce((a, b) => a + b, 0) || 1;
    let maxBin = 0;
    let pocRow = 0;
    for (let r = 0; r < rows; r++) {
      if (totalBins[r] > maxBin) {
        maxBin = totalBins[r];
        pocRow = r;
      }
    }

    // 70% Value Area expansion around POC
    const targetVaVol = totalVol * ((d.vpValueAreaPct ?? 70) / 100);
    let vaVol = totalBins[pocRow];
    let vaLoRow = pocRow;
    let vaHiRow = pocRow;
    while (vaVol < targetVaVol && (vaLoRow > 0 || vaHiRow < rows - 1)) {
      const addLo = vaLoRow > 0 ? totalBins[vaLoRow - 1] : -1;
      const addHi = vaHiRow < rows - 1 ? totalBins[vaHiRow + 1] : -1;
      if (addHi >= addLo && vaHiRow < rows - 1) {
        vaHiRow++;
        vaVol += totalBins[vaHiRow];
      } else if (vaLoRow > 0) {
        vaLoRow--;
        vaVol += totalBins[vaLoRow];
      } else break;
    }

    const xLeft = indexToX(sIdx);
    const xRight = Math.max(xLeft + 80, indexToX(eIdx));
    const spanW = xRight - xLeft;
    const histMaxW = spanW * ((d.vpWidthPct ?? 35) / 100);
    const alignRight = d.vpPlacement === 'right';
    const yTop = priceToY(hi);
    const yBot = priceToY(lo);

    ctx.fillStyle = rgbaWithOpacity(col, 0.06);
    ctx.fillRect(xLeft, yTop, spanW, yBot - yTop);
    ctx.strokeStyle = rgbaWithOpacity(col, 0.35);
    ctx.lineWidth = 1;
    ctx.strokeRect(xLeft, yTop, spanW, yBot - yTop);

    const upCol = d.vpUpColor ?? '#2962FF';
    const dnCol = d.vpDownColor ?? '#F59E0B';
    const pocCol = d.vpPocColor ?? '#F23645';

    for (let r = 0; r < rows; r++) {
      const rPriceLo = lo + r * step;
      const rPriceHi = rPriceLo + step;
      const ry1 = priceToY(rPriceHi);
      const ry2 = priceToY(rPriceLo);
      const bh = Math.max(1.5, Math.abs(ry2 - ry1) - 1);
      const inVa = r >= vaLoRow && r <= vaHiRow;
      const totW = maxBin > 0 ? (totalBins[r] / maxBin) * histMaxW : 0;
      const upW = totalBins[r] > 0 ? totW * (upBins[r] / totalBins[r]) : 0;
      const dnW = Math.max(0, totW - upW);
      const alpha = inVa ? 0.82 : 0.35;

      if (alignRight) {
        ctx.fillStyle = rgbaWithOpacity(upCol, alpha);
        ctx.fillRect(xRight - upW, ry1, upW, bh);
        ctx.fillStyle = rgbaWithOpacity(dnCol, alpha);
        ctx.fillRect(xRight - upW - dnW, ry1, dnW, bh);
      } else {
        ctx.fillStyle = rgbaWithOpacity(upCol, alpha);
        ctx.fillRect(xLeft, ry1, upW, bh);
        ctx.fillStyle = rgbaWithOpacity(dnCol, alpha);
        ctx.fillRect(xLeft + upW, ry1, dnW, bh);
      }
    }

    if (d.vpShowPoc !== false) {
      const pocPrice = lo + (pocRow + 0.5) * step;
      const yPoc = priceToY(pocPrice);
      ctx.strokeStyle = pocCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(xLeft, yPoc);
      ctx.lineTo(xRight, yPoc);
      ctx.stroke();

      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = pocCol;
      ctx.textAlign = 'left';
      ctx.fillText(`POC ${formatPrice(pocPrice, precision)}`, xLeft + 4, yPoc - 6);
    }

    if (isSelected || isPreview) {
      drawAnchor(indexToX(i1), priceToY(d.p1.price), col);
      if ('p2' in d) drawAnchor(indexToX(i2), priceToY(d.p2.price), col);
    }
    return true;
  }

  if (d.type === 'anchored_vwap') {
    const startIdx = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p1.time))));
    const src = d.vwapSource ?? 'hlc3';
    const b1 = d.vwapBandMult1 ?? 1;
    const b2 = d.vwapBandMult2 ?? 2;
    const bandCol = d.vwapBandColor ?? '#089981';

    let cumPV = 0;
    let cumV = 0;
    let cumP2V = 0;
    const pts: { x: number; vwap: number; std: number }[] = [];

    for (let i = startIdx; i < candles.length; i++) {
      const c = candles[i];
      if (!c) continue;
      const p = getSourcePrice(c, src);
      const v = Math.max(1, c.volume);
      cumPV += p * v;
      cumV += v;
      cumP2V += p * p * v;
      const vwap = cumPV / cumV;
      const variance = Math.max(0, cumP2V / cumV - vwap * vwap);
      pts.push({ x: indexToX(i), vwap, std: Math.sqrt(variance) });
    }

    if (pts.length > 0) {
      if (d.vwapShowBands !== false) {
        const drawBand = (mult: number, alpha: number, dashed: boolean) => {
          ctx.strokeStyle = rgbaWithOpacity(bandCol, alpha);
          ctx.lineWidth = 1.2;
          ctx.setLineDash(dashed ? [4, 4] : []);
          for (const sign of [1, -1]) {
            ctx.beginPath();
            pts.forEach((pt, idx) => {
              const py = priceToY(pt.vwap + sign * mult * pt.std);
              if (idx === 0) ctx.moveTo(pt.x, py);
              else ctx.lineTo(pt.x, py);
            });
            ctx.stroke();
          }
          ctx.setLineDash([]);
        };
        drawBand(b1, 0.75, true);
        drawBand(b2, 0.45, true);
      }

      ctx.strokeStyle = col;
      ctx.lineWidth = lineW;
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const py = priceToY(pt.vwap);
        if (idx === 0) ctx.moveTo(pt.x, py);
        else ctx.lineTo(pt.x, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      const last = pts[pts.length - 1];
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = col;
      ctx.textAlign = 'left';
      ctx.fillText(`AVWAP ${formatPrice(last.vwap, precision)}`, pts[0].x + 6, priceToY(pts[0].vwap) - 8);
    }

    if (isSelected || isPreview) {
      drawAnchor(indexToX(startIdx), priceToY(d.p1.price), col);
    }
    return true;
  }

  if (d.type === 'forecast') {
    const x1 = indexToX(timeToIndex(d.p1.time));
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(timeToIndex(d.p2.time));
    const y2 = priceToY(d.p2.price);
    const isBullTarget = d.p2.price >= d.p1.price;
    const latestClose = candles[candles.length - 1]?.close ?? d.p1.price;
    const inTargetZone = isBullTarget ? latestClose >= d.p2.price : latestClose <= d.p2.price;
    const winCol = d.forecastSuccessColor ?? '#089981';
    const loseCol = d.forecastFailColor ?? '#F23645';
    const activeCol = inTargetZone ? winCol : col;

    ctx.fillStyle = rgbaWithOpacity(activeCol, 0.14);
    ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));

    ctx.strokeStyle = activeCol;
    ctx.lineWidth = lineW;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Status pill at p2
    const pct = ((d.p2.price - d.p1.price) / Math.max(Math.abs(d.p1.price), 1e-9)) * 100;
    const badge = `${inTargetZone ? '✓ ' : ''}${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    const bw = ctx.measureText(badge).width + 14;
    ctx.fillStyle = inTargetZone ? winCol : loseCol;
    ctx.beginPath();
    ctx.roundRect(x2 - bw / 2, y2 - 22, bw, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, x2, y2 - 13);

    if (isSelected || isPreview) {
      drawAnchor(x1, y1, activeCol);
      drawAnchor(x2, y2, activeCol);
    }
    return true;
  }

  if (d.type === 'bars_pattern' || d.type === 'ghost_feed') {
    const i1 = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p1.time))));
    const i2 = Math.max(0, Math.min(candles.length - 1, Math.round(timeToIndex(d.p2.time))));
    const sIdx = Math.min(i1, i2);
    const eIdx = Math.max(sIdx + 1, Math.max(i1, i2));
    const slice = candles.slice(sIdx, Math.min(candles.length, eIdx + 1));

    if (d.type === 'bars_pattern' && slice.length > 1) {
      const origin = slice[0].open;
      const targetAnchorPrice = d.p2.price;
      const ordered = d.mirroredPattern ? [...slice].reverse() : slice;
      const mult = d.invertedPattern ? -1 : 1;
      const barW = Math.max(2, slotW * 0.65);

      ctx.save();
      ctx.globalAlpha = 0.65;
      if (d.barsPatternMode === 'line') {
        ctx.strokeStyle = col;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ordered.forEach((c, idx) => {
          const px = indexToX(i2 + idx);
          const py = priceToY(targetAnchorPrice + (c.close - origin) * mult);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      } else {
        ordered.forEach((c, idx) => {
          const px = indexToX(i2 + idx);
          const o = targetAnchorPrice + (c.open - origin) * mult;
          const cl = targetAnchorPrice + (c.close - origin) * mult;
          const h = targetAnchorPrice + (c.high - origin) * mult;
          const l = targetAnchorPrice + (c.low - origin) * mult;
          const yo = priceToY(o);
          const yc = priceToY(cl);
          const yh = priceToY(Math.max(h, l));
          const yl = priceToY(Math.min(h, l));
          const cCol = cl >= o ? '#089981' : '#F23645';
          ctx.strokeStyle = cCol;
          ctx.fillStyle = cCol;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, yh);
          ctx.lineTo(px, yl);
          ctx.stroke();
          if (d.barsPatternMode !== 'bars') {
            ctx.fillRect(px - barW / 2, Math.min(yo, yc), barW, Math.max(1.5, Math.abs(yc - yo)));
          }
        });
      }
      ctx.restore();
    } else {
      // ghost_feed projected wave candles from p1 to p2
      const steps = Math.max(4, Math.min(28, Math.abs(Math.round(timeToIndex(d.p2.time) - timeToIndex(d.p1.time))) || 10));
      const baseX = indexToX(i1);
      const endX = indexToX(timeToIndex(d.p2.time));
      const stepPx = (endX - baseX) / steps;
      const barW = Math.max(2, Math.min(10, Math.abs(stepPx) * 0.6));
      ctx.save();
      ctx.globalAlpha = 0.55;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const wave = Math.sin(s * 1.15) * (d.p2.price - d.p1.price) * 0.14;
        const oP = d.p1.price + (d.p2.price - d.p1.price) * (s / steps) + wave * 0.6;
        const cP = d.p1.price + (d.p2.price - d.p1.price) * t + wave;
        const hP = Math.max(oP, cP) + Math.abs(d.p2.price - d.p1.price) * 0.06;
        const lP = Math.min(oP, cP) - Math.abs(d.p2.price - d.p1.price) * 0.06;
        const px = baseX + stepPx * s;
        const cCol = cP >= oP ? '#089981' : '#F23645';
        ctx.strokeStyle = cCol;
        ctx.fillStyle = cCol;
        ctx.beginPath();
        ctx.moveTo(px, priceToY(hP));
        ctx.lineTo(px, priceToY(lP));
        ctx.stroke();
        ctx.fillRect(px - barW / 2, Math.min(priceToY(oP), priceToY(cP)), barW, Math.max(2, Math.abs(priceToY(cP) - priceToY(oP))));
      }
      ctx.restore();
    }

    if (isSelected || isPreview) {
      drawAnchor(indexToX(i1), priceToY(d.p1.price), col);
      drawAnchor(indexToX(timeToIndex(d.p2.time)), priceToY(d.p2.price), col);
    }
    return true;
  }

  if (d.type === 'cyclic_lines' || d.type === 'time_cycles' || d.type === 'sine_line') {
    const x1 = indexToX(timeToIndex(d.p1.time));
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(timeToIndex(d.p2.time));
    const y2 = priceToY(d.p2.price);
    const stepX = x2 - x1;
    const absStep = Math.max(12, Math.abs(stepX));
    const dir = stepX >= 0 ? 1 : -1;

    ctx.strokeStyle = col;
    ctx.lineWidth = lineW;
    ctx.setLineDash(dash);

    if (d.type === 'cyclic_lines') {
      for (let k = 0; k < 40; k++) {
        const lx = x1 + dir * k * absStep;
        if (lx < plotStartX - 20 || lx > plotEndX + 20) {
          if (k > 2 && ((dir > 0 && lx > plotEndX + 20) || (dir < 0 && lx < plotStartX - 20))) break;
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, mainH);
        ctx.stroke();
      }
    } else if (d.type === 'time_cycles') {
      const rX = absStep / 2;
      const rY = Math.max(24, Math.min(mainH * 0.45, rX * 0.85));
      for (let k = 0; k < 24; k++) {
        const cx = x1 + dir * (k + 0.5) * absStep;
        if (cx + rX < plotStartX || cx - rX > plotEndX) continue;
        ctx.beginPath();
        ctx.ellipse(cx, y1, rX, rY, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // sine_line
      const amp = Math.max(8, Math.abs(y2 - y1));
      const midY = (y1 + y2) / 2;
      ctx.beginPath();
      const startX = Math.max(plotStartX, x1 - absStep * 2);
      const endX = Math.min(plotEndX, x1 + absStep * 8);
      for (let px = startX; px <= endX; px += 3) {
        const phase = ((px - x1) / absStep) * Math.PI;
        const py = midY - Math.sin(phase) * (amp / 2);
        if (px === startX) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    if (isSelected || isPreview) {
      drawAnchor(x1, y1, col);
      drawAnchor(x2, y2, col);
    }
    return true;
  }

  if (d.type === 'date_price_range') {
    const idx1 = timeToIndex(d.p1.time);
    const idx2 = timeToIndex(d.p2.time);
    const x1 = indexToX(idx1);
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(idx2);
    const y2 = priceToY(d.p2.price);
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    const pDiff = d.p2.price - d.p1.price;
    const pct = (pDiff / Math.max(d.p1.price, 1e-9)) * 100;
    const isPos = pDiff >= 0;
    const boxCol = isPos ? '#089981' : '#F23645';

    ctx.fillStyle = rgbaWithOpacity(boxCol, 0.14);
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = boxCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, rw, rh);

    // Inner cross arrows
    ctx.strokeStyle = rgbaWithOpacity(boxCol, 0.65);
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(rx + rw / 2, ry);
    ctx.lineTo(rx + rw / 2, ry + rh);
    ctx.moveTo(rx, ry + rh / 2);
    ctx.lineTo(rx + rw, ry + rh / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const bars = Math.abs(Math.round(idx2 - idx1));
    const dur = formatDurationSpan(Math.abs(d.p2.time - d.p1.time));
    const l1 = `${pDiff >= 0 ? '+' : ''}${formatPrice(pDiff, precision)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
    const l2 = `${bars} bars · ${dur}`;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    const bw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 18;
    const bx = rx + rw / 2 - bw / 2;
    const by = ry + rh + 6;
    ctx.fillStyle = boxCol;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(l1, bx + bw / 2, by + 11);
    ctx.fillText(l2, bx + bw / 2, by + 26);

    if (isSelected || isPreview) {
      drawAnchor(x1, y1, boxCol);
      drawAnchor(x2, y2, boxCol);
    }
    return true;
  }

  if (d.type === 'ellipse') {
    const x1 = indexToX(timeToIndex(d.p1.time));
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(timeToIndex(d.p2.time));
    const y2 = priceToY(d.p2.price);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.max(6, Math.abs(x2 - x1) / 2);
    const ry = Math.max(6, Math.abs(y2 - y1) / 2);

    if (d.backgroundEnabled !== false && d.filled !== false) {
      ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 18) / 100);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (strokeAlpha > 0) {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lineW;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (d.labelText) drawBoxText(d.labelText, cx - rx, cy - ry, rx * 2, ry * 2, col, d);
    if (isSelected || isPreview) {
      drawAnchor(x1, y1, col);
      drawAnchor(x2, y2, col);
    }
    return true;
  }

  if (d.type === 'price_note' || d.type === 'callout') {
    const x1 = indexToX(timeToIndex(d.p1.time));
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(timeToIndex(d.p2.time));
    const y2 = priceToY(d.p2.price);

    ctx.strokeStyle = col;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const text =
      d.type === 'price_note'
        ? `${formatPrice(d.p1.price, precision)}${d.labelText ? ` · ${d.labelText}` : ''}`
        : d.labelText || 'Callout';
    ctx.font = `${d.textBold ? '700' : '600'} ${d.textSize ?? 12}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
    const bw = Math.max(64, ctx.measureText(text).width + 20);
    const bh = (d.textSize ?? 12) + 14;
    ctx.fillStyle = d.backgroundColor ?? col;
    ctx.beginPath();
    ctx.roundRect(x2 - bw / 2, y2 - bh / 2, bw, bh, 7);
    ctx.fill();
    ctx.strokeStyle = d.borderColor ?? '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = d.textColor ?? '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x2, y2);

    if (isSelected || isPreview) {
      drawAnchor(x1, y1, col);
      drawAnchor(x2, y2, col);
    }
    return true;
  }

  if (d.type === 'image_annotation') {
    const x1 = indexToX(timeToIndex(d.p1.time));
    const y1 = priceToY(d.p1.price);
    const x2 = indexToX(timeToIndex(d.p2.time));
    const y2 = priceToY(d.p2.price);
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.max(48, Math.abs(x2 - x1));
    const rh = Math.max(48, Math.abs(y2 - y1));

    const img = d.imageDataUrl ? getCachedImage(d.imageDataUrl, env.onImageLoaded) : null;
    if (img) {
      ctx.drawImage(img, rx, ry, rw, rh);
    } else {
      ctx.fillStyle = rgbaWithOpacity(col, 0.12);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = col;
      ctx.font = '600 11px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IMG', rx + rw / 2, ry + rh / 2);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx, ry, rw, rh);
    if (isSelected || isPreview) {
      drawAnchor(x1, y1, col);
      drawAnchor(x2, y2, col);
    }
    return true;
  }

  // ==================== 2. MULTI-POINT SHAPES, PATTERNS & ELLIOTT ====================
  if ('points' in d && Array.isArray(d.points) && isMultiPointDrawingType(d.type)) {
    const pts = d.points.map((p) => ({
      x: indexToX(timeToIndex(p.time)),
      y: priceToY(p.price),
      raw: p,
    }));
    if (pts.length === 0) return true;

    if (d.type === 'highlighter') {
      if (pts.length > 1) {
        ctx.save();
        ctx.globalAlpha = d.opacity ?? 0.35;
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(10, (d.lineWidth ?? 4) * 3.5);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }
      return true;
    }

    if (d.type === 'rotated_rect' && pts.length >= 2) {
      const pA = pts[0];
      const pB = pts[1];
      const pC = pts[2] ?? { x: pB.x, y: pB.y + 45 };
      const vx = pB.x - pA.x;
      const vy = pB.y - pA.y;
      const len = Math.max(1, Math.hypot(vx, vy));
      const nx = -vy / len;
      const ny = vx / len;
      const proj = (pC.x - pA.x) * nx + (pC.y - pA.y) * ny;
      const ox = nx * proj;
      const oy = ny * proj;
      const quad = [pA, pB, { x: pB.x + ox, y: pB.y + oy }, { x: pA.x + ox, y: pA.y + oy }];
      if (d.backgroundEnabled !== false && d.filled !== false) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 18) / 100);
        ctx.beginPath();
        quad.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
        ctx.closePath();
        ctx.fill();
      }
      if (strokeAlpha > 0) {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.beginPath();
        quad.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (d.type === 'triangle' && pts.length >= 2) {
      if (pts.length >= 3 && d.backgroundEnabled !== false && d.filled !== false) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 18) / 100);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.fill();
      }
      if (strokeAlpha > 0) {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        if (pts.length >= 3) ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if ((d.type === 'curve' || d.type === 'arc') && pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const p2 = pts[2] ?? { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - 32 };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p2.x, p2.y, p1.x, p1.y);
      if (strokeAlpha > 0) {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (d.type === 'arc' && d.backgroundEnabled !== false && d.filled !== false) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 14) / 100);
        ctx.closePath();
        ctx.fill();
      }
    } else if (d.type === 'double_curve' && pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const p2 = pts[2] ?? p1;
      const p3 = pts[3] ?? p2;
      ctx.strokeStyle = col;
      ctx.lineWidth = lineW;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if ((d.type === 'flat_top_bottom' || d.type === 'disjoint_channel') && pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const p2 = pts[2] ?? { x: p1.x, y: p1.y + 40 };
      const sx = Math.min(p0.x, p1.x, p2.x);
      const ex = d.extendRight ? plotEndX : Math.max(p0.x, p1.x, p2.x);
      const topY1 = p0.y;
      const topY2 = d.type === 'flat_top_bottom' ? p0.y : p1.y;
      const slopeTop = Math.abs(p1.x - p0.x) > 1 ? (topY2 - topY1) / (p1.x - p0.x) : 0;
      const tyStart = topY1 + slopeTop * (sx - p0.x);
      const tyEnd = topY1 + slopeTop * (ex - p0.x);
      const botSlope = d.type === 'disjoint_channel' ? -slopeTop : Math.abs(p2.x - p0.x) > 1 ? (p2.y - p1.y) / Math.max(1, p2.x - p0.x) : 0;
      const byStart = p2.y + botSlope * (sx - p2.x);
      const byEnd = p2.y + botSlope * (ex - p2.x);

      if (d.backgroundEnabled !== false) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 14) / 100);
        ctx.beginPath();
        ctx.moveTo(sx, tyStart);
        ctx.lineTo(ex, tyEnd);
        ctx.lineTo(ex, byEnd);
        ctx.lineTo(sx, byStart);
        ctx.closePath();
        ctx.fill();
      }
      if (strokeAlpha > 0) {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(sx, tyStart);
        ctx.lineTo(ex, tyEnd);
        ctx.moveTo(sx, byStart);
        ctx.lineTo(ex, byEnd);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (d.type === 'projection' && pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const p2 = pts[2] ?? p1;
      const r = Math.max(16, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const a1 = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const a2 = Math.atan2(p2.y - p0.y, p2.x - p0.x);
      ctx.fillStyle = rgbaWithOpacity(col, 0.16);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.arc(p0.x, p0.y, r, Math.min(a1, a2), Math.max(a1, a2));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = lineW;
      ctx.stroke();
    } else if (isPatternType(d.type)) {
      // Shaded pattern triangles
      if (d.filled !== false && pts.length >= 3) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 16) / 100);
        for (let k = 0; k + 2 < pts.length; k += 2) {
          ctx.beginPath();
          ctx.moveTo(pts[k].x, pts[k].y);
          ctx.lineTo(pts[k + 1].x, pts[k + 1].y);
          ctx.lineTo(pts[k + 2].x, pts[k + 2].y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Main pattern polyline
      ctx.strokeStyle = col;
      ctx.lineWidth = lineW;
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.setLineDash([]);

      // Dashed structural diagonals + Fibonacci ratios
      if (d.showRatios !== false && pts.length >= 3) {
        ctx.save();
        ctx.strokeStyle = rgbaWithOpacity(col, 0.55);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let k = 0; k + 2 < pts.length; k++) {
          const a = pts[k];
          const b = pts[k + 1];
          const c = pts[k + 2];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
          const leg1 = Math.abs(b.raw.price - a.raw.price);
          const leg2 = Math.abs(c.raw.price - b.raw.price);
          if (leg1 > 1e-9) {
            const ratio = leg2 / leg1;
            const mx = (a.x + c.x) / 2;
            const my = (a.y + c.y) / 2;
            const rTxt = ratio.toFixed(3);
            const tw = ctx.measureText(rTxt).width + 8;
            ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.88)' : 'rgba(255, 255, 255, 0.92)';
            ctx.fillRect(mx - tw / 2, my - 7, tw, 14);
            ctx.fillStyle = col;
            ctx.fillText(rTxt, mx, my);
          }
        }
        ctx.restore();
      }

      // Vertex Wave / Harmonic Labels
      if (d.showWaveLabels !== false) {
        const labels = PATTERN_VERTEX_LABELS[d.type] ?? [];
        ctx.save();
        ctx.font = '700 10.5px "JetBrains Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        pts.forEach((p, idx) => {
          const lbl = labels[idx] ?? String(idx + 1);
          const prevY = idx > 0 ? pts[idx - 1].y : p.y + 10;
          const isPeak = p.y <= prevY;
          const ly = isPeak ? p.y - 14 : p.y + 14;
          const bw = Math.max(20, ctx.measureText(lbl).width + 10);
          ctx.fillStyle = d.waveLabelColor ?? col;
          ctx.beginPath();
          ctx.roundRect(p.x - bw / 2, ly - 9, bw, 18, 9);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(lbl, p.x, ly);
        });
        ctx.restore();
      }
    } else {
      // path & polyline
      if (d.type === 'polyline' && d.closedPath && pts.length >= 3 && d.backgroundEnabled !== false) {
        ctx.fillStyle = rgbaWithOpacity(d.backgroundColor ?? col, (d.backgroundOpacity ?? 18) / 100);
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fill();
      }
      if (strokeAlpha > 0) {
        ctx.strokeStyle = strokeCol;
        ctx.fillStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        if (d.type === 'polyline' && d.closedPath && pts.length >= 3) ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        if (d.type === 'path' && pts.length >= 2) {
          const prev = pts[pts.length - 2];
          const tip = pts[pts.length - 1];
          drawArrowHead(ctx, prev.x, prev.y, tip.x, tip.y, lineW, false);
        }
      }
    }

    if (isSelected || isPreview) {
      pts.forEach((p) => drawAnchor(p.x, p.y, col));
    }
    return true;
  }

  // ==================== 3. ONE-POINT ANNOTATIONS & STAMPS ====================
  if ('p1' in d && !('p2' in d) && d.type !== 'crossline' && d.type !== 'text' && d.type !== 'pricelabel') {
    const x =
      d.type === 'anchored_text' && d.screenXRatio !== undefined
        ? plotStartX + d.screenXRatio * plotW
        : indexToX(timeToIndex(d.p1.time));
    const y =
      d.type === 'anchored_text' && d.screenYRatio !== undefined
        ? d.screenYRatio * mainH
        : priceToY(d.p1.price);
    const dWithText = d as DrawingObject & { text?: string };
    const txt = dWithText.text ?? dWithText.labelText ?? '';
    const fsz = d.textSize ?? 12;

    if (d.type === 'stamp') {
      const sz = d.stampSize ?? 28;
      if (d.stampKind === 'sticker') {
        const val = d.stampValue || '🚀';
        const r = Math.max(16, Math.round(sz * 0.7));
        ctx.fillStyle = isDark ? 'rgba(30,38,56,0.88)' : 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = `${Math.round(sz * 0.9)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(val, x, y + 1);
      } else if (d.stampKind === 'icon') {
        const found = VISUAL_ICONS.find((i) => i.id === d.stampValue || i.value === d.stampValue);
        const glyph = found?.value ?? d.stampValue ?? '★';
        ctx.font = `700 ${sz}px "JetBrains Mono", sans-serif`;
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, x, y);
      } else {
        ctx.font = `${sz}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.stampValue || '🎯', x, y);
      }
    } else if (d.type === 'arrow_up' || d.type === 'arrow_down') {
      const up = d.type === 'arrow_up';
      const arrowCol = col || (up ? '#089981' : '#F23645');
      ctx.fillStyle = arrowCol;
      ctx.beginPath();
      if (up) {
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x + 9, y + 2);
        ctx.lineTo(x + 3.5, y + 2);
        ctx.lineTo(x + 3.5, y + 14);
        ctx.lineTo(x - 3.5, y + 14);
        ctx.lineTo(x - 3.5, y + 2);
        ctx.lineTo(x - 9, y + 2);
      } else {
        ctx.moveTo(x, y + 12);
        ctx.lineTo(x + 9, y - 2);
        ctx.lineTo(x + 3.5, y - 2);
        ctx.lineTo(x + 3.5, y - 14);
        ctx.lineTo(x - 3.5, y - 14);
        ctx.lineTo(x - 3.5, y - 2);
        ctx.lineTo(x - 9, y - 2);
      }
      ctx.closePath();
      ctx.fill();
    } else if (d.type === 'marker_x') {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(2.5, lineW);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 8);
      ctx.lineTo(x + 8, y + 8);
      ctx.moveTo(x + 8, y - 8);
      ctx.lineTo(x - 8, y + 8);
      ctx.stroke();
    } else if (d.type === 'pin') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y - 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 8);
      ctx.lineTo(x, y + 2);
      ctx.lineTo(x + 6, y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y - 12, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'flag_mark') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 24);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x + 18, y - 18);
      ctx.lineTo(x, y - 12);
      ctx.closePath();
      ctx.fill();
    } else if (d.type === 'table_annotation') {
      const rows = d.tableData && d.tableData.length > 0 ? d.tableData : [['Level', 'Price'], ['Zone', formatPrice(d.p1.price, precision)]];
      const colsCount = Math.max(...rows.map((r) => r.length), 1);
      ctx.font = `600 ${fsz}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
      const colWidths = Array.from({ length: colsCount }, (_, cIdx) =>
        Math.max(48, ...rows.map((r) => ctx.measureText(r[cIdx] ?? '').width + 16))
      );
      const totalW = colWidths.reduce((a, b) => a + b, 0);
      const rowH = fsz + 12;
      const totalH = rows.length * rowH;

      ctx.fillStyle = d.backgroundColor ?? (isDark ? 'rgba(18, 23, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)');
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, totalW, totalH, 6);
      ctx.fill();
      ctx.stroke();

      rows.forEach((row, rIdx) => {
        const ry = y + rIdx * rowH;
        if (rIdx === 0) {
          ctx.fillStyle = rgbaWithOpacity(col, 0.16);
          ctx.fillRect(x + 1, ry + 1, totalW - 2, rowH - 1);
        } else {
          ctx.strokeStyle = rgbaWithOpacity(col, 0.25);
          ctx.beginPath();
          ctx.moveTo(x, ry);
          ctx.lineTo(x + totalW, ry);
          ctx.stroke();
        }
        let cxCursor = x;
        for (let cIdx = 0; cIdx < colsCount; cIdx++) {
          ctx.fillStyle = d.textColor ?? (isDark ? '#F1F5F9' : '#0F172A');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(row[cIdx] ?? '', cxCursor + colWidths[cIdx] / 2, ry + rowH / 2);
          cxCursor += colWidths[cIdx];
        }
      });
    } else if (d.type === 'note' || d.type === 'comment' || d.type === 'signpost' || d.type === 'idea' || d.type === 'anchored_text') {
      const label =
        txt ||
        (d.type === 'idea'
          ? '💡 Idea'
          : d.type === 'note'
            ? '📝 Note'
            : d.type === 'comment'
              ? '💬 Comment'
              : d.type === 'signpost'
                ? 'Signpost'
                : 'Pinned Text');
      ctx.font = `${d.textBold ? '700' : '600'} ${fsz}px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif`;
      if (d.type === 'anchored_text') {
        ctx.fillStyle = d.textColor || col;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y);
      } else {
        const bw = Math.max(54, ctx.measureText(label).width + 20);
        const bh = fsz + 14;
        ctx.fillStyle = d.backgroundColor ?? (isDark ? '#182032' : '#FFFFFF');
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(x, y - bh, bw, bh, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = d.textColor ?? (isDark ? '#F1F5F9' : '#0F172A');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + bw / 2, y - bh / 2);
      }
    }

    if (isSelected || isPreview) {
      drawAnchor(x, y, col);
    }
    return true;
  }

  return false;
}

export function buildDrawingFromPending(
  tool: DrawingTool,
  pts: ChartPoint[],
  meta: SymbolMeta,
  activeStamp?: ActiveStampConfig,
  screenPos?: { xRatio: number; yRatio: number }
): DrawingObject | null {
  const id = `drw-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  if (tool === 'hline' && pts[0]) {
    return { id, type: 'hline', price: pts[0].price, color: '#F59E0B', visibility: createDefaultVisibility() };
  }
  if (tool === 'vline' && pts[0]) {
    return { id, type: 'vline', time: pts[0].time, color: '#2962FF', visibility: createDefaultVisibility() };
  }
  if (tool === 'crossline' && pts[0]) {
    return { id, type: 'crossline', p1: pts[0], color: '#2962FF', visibility: createDefaultVisibility() };
  }
  if (tool === 'stamp' || tool === 'visual_icon' || tool === 'visual_sticker' || tool === 'visual_emoji') {
    const kind =
      tool === 'visual_icon'
        ? 'icon'
        : tool === 'visual_sticker'
          ? 'sticker'
          : tool === 'visual_emoji'
            ? 'emoji'
            : activeStamp?.kind ?? 'emoji';
    const val =
      activeStamp?.value ??
      (kind === 'icon' ? 'star' : kind === 'sticker' ? 'ENTRY' : '🎯');
    return {
      id,
      type: 'stamp',
      p1: pts[0],
      text: val,
      color: activeStamp?.color ?? '#2962FF',
      stampKind: kind,
      stampValue: val,
      stampSize: 28,
      visibility: createDefaultVisibility(),
    };
  }
  if (
    tool === 'anchored_text' ||
    tool === 'note' ||
    tool === 'pin' ||
    tool === 'table_annotation' ||
    tool === 'comment' ||
    tool === 'signpost' ||
    tool === 'flag_mark' ||
    tool === 'arrow_up' ||
    tool === 'arrow_down' ||
    tool === 'marker_x' ||
    tool === 'idea'
  ) {
    return {
      id,
      type: tool as OnePointAnnotationType,
      p1: pts[0],
      text: '',
      color: tool === 'arrow_up' ? '#089981' : tool === 'arrow_down' ? '#F23645' : '#2962FF',
      ...(tool === 'anchored_text' && screenPos
        ? { screenXRatio: screenPos.xRatio, screenYRatio: screenPos.yRatio }
        : {}),
      ...(tool === 'table_annotation'
        ? {
            tableData: [
              ['Zone', 'Price', 'Bias'],
              ['Key', formatPrice(pts[0].price, meta.precision), 'Watch'],
            ],
          }
        : {}),
      visibility: createDefaultVisibility(),
    };
  }
  if (tool === 'anchored_vwap' && pts[0]) {
    return {
      id,
      type: 'anchored_vwap',
      p1: pts[0],
      text: 'AVWAP',
      ...buildDefaultAnchoredVwapProps(),
    };
  }
  if (tool === 'anchored_vp' && pts[0]) {
    return {
      id,
      type: 'anchored_vp',
      p1: pts[0],
      text: 'AVP',
      ...buildDefaultVolumeProfileProps(),
    };
  }

  if (pts.length < 2) return null;
  const p1 = pts[0];
  const p2 = pts[1];

  if (isTrendlineFamilyType(tool)) {
    return {
      id,
      type: tool as TwoPointLineDrawingType,
      p1,
      p2: tool === 'hray' ? { time: p2.time, price: p1.price } : p2,
      ...buildDefaultTrendlineProps(tool),
    };
  }
  if (tool === 'channel') {
    let offsetPrice = 0;
    if (pts.length >= 3) {
      const p3 = pts[2];
      const tSpan = p2.time - p1.time;
      const linePriceAtP3 =
        Math.abs(tSpan) > 1e-6
          ? p1.price + ((p2.price - p1.price) * (p3.time - p1.time)) / tSpan
          : p1.price;
      offsetPrice = p3.price - linePriceAtP3;
    }
    return {
      id,
      type: 'channel',
      p1,
      p2,
      offsetPrice,
      ...buildDefaultChannelProps(),
    };
  }
  if (isAdvancedFibGannType(tool)) {
    const is3Pt = isThreePointTool(tool);
    return {
      id,
      type: tool,
      p1,
      p2,
      ...(is3Pt ? { p3: pts[2] ?? p2 } : {}),
      color: '#2962FF',
      ...buildDefaultAdvancedDrawingProps(tool),
    };
  }
  if (tool === 'regression_trend') {
    return { id, type: 'regression_trend', p1, p2, ...buildDefaultRegressionProps() };
  }
  if (tool === 'fixed_range_vp') {
    return { id, type: 'fixed_range_vp', p1, p2, ...buildDefaultVolumeProfileProps() };
  }
  if (tool === 'rect') {
    return { id, type: 'rect', p1, p2, ...buildDefaultRectProps() };
  }
  if (tool === 'circle' || tool === 'pricerange' || tool === 'daterange' || tool === 'measure') {
    return {
      id,
      type: tool,
      p1,
      p2,
      color: tool === 'measure' ? '#38BDF8' : '#2962FF',
      visibility: createDefaultVisibility(),
    };
  }
  if (isTwoPointLineType(tool)) {
    return {
      id,
      type: tool,
      p1,
      p2,
      color: '#2962FF',
      backgroundColor: '#2962FF',
      backgroundOpacity: 16,
      backgroundEnabled: true,
      filled: true,
      visibility: createDefaultVisibility(),
    };
  }
  if (tool === 'longpos' || tool === 'shortpos') {
    const isLong = tool === 'longpos';
    const delta = Math.max(Math.abs(p2.price - p1.price), meta.basePrice * 0.006);
    return {
      id,
      type: tool,
      entry: p1,
      endTime: p2.time,
      targetPrice: isLong ? p1.price + delta * 2 : p1.price - delta * 2,
      stopPrice: isLong ? p1.price - delta : p1.price + delta,
      accountSize: 1000,
      riskPct: 25,
      lotSize: 1,
      lineColor: '#787B86',
      stopColor: '#F23645',
      targetColor: '#089981',
      showPriceLabel: true,
      statsMode: 'tp_sl_offset',
      compactStats: false,
      alwaysShowStats: true,
      visibility: createDefaultVisibility(),
    };
  }
  if (isMultiPointDrawingType(tool)) {
    return {
      id,
      type: tool as MultiPointDrawingType,
      points: pts,
      ...(isPatternType(tool) ? buildDefaultPatternProps() : { color: '#2962FF', visibility: createDefaultVisibility() }),
      backgroundColor: '#2962FF',
      backgroundOpacity: 16,
      backgroundEnabled: true,
      filled: true,
    };
  }

  return null;
}

export function hitTestExtendedDrawing(
  x: number,
  y: number,
  d: DrawingObject,
  env: {
    plotStartX: number;
    plotW: number;
    mainH: number;
    indexToX: (idx: number) => number;
    priceToY: (price: number) => number;
    timeToIndex: (time: number) => number;
    distToSegment: (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => number;
  }
): { id: string; handle: string; drawing: DrawingObject } | null {
  const HIT_TOL = 18;
  const HANDLE_TOL = 24;

  if ('points' in d && Array.isArray(d.points)) {
    for (let idx = 0; idx < d.points.length; idx++) {
      const px = env.indexToX(env.timeToIndex(d.points[idx].time));
      const py = env.priceToY(d.points[idx].price);
      if (Math.hypot(x - px, y - py) <= HANDLE_TOL && d.type !== 'brush' && d.type !== 'highlighter') {
        return { id: d.id, handle: `pt:${idx}`, drawing: d };
      }
    }
    for (let idx = 0; idx < d.points.length - 1; idx++) {
      const x1 = env.indexToX(env.timeToIndex(d.points[idx].time));
      const y1 = env.priceToY(d.points[idx].price);
      const x2 = env.indexToX(env.timeToIndex(d.points[idx + 1].time));
      const y2 = env.priceToY(d.points[idx + 1].price);
      if (env.distToSegment(x, y, x1, y1, x2, y2) <= HIT_TOL) {
        return { id: d.id, handle: 'move', drawing: d };
      }
    }
    if (d.points.length === 1) {
      const px = env.indexToX(env.timeToIndex(d.points[0].time));
      const py = env.priceToY(d.points[0].price);
      if (Math.hypot(x - px, y - py) <= HIT_TOL) {
        return { id: d.id, handle: 'move', drawing: d };
      }
    }
    return null;
  }

  if ('p1' in d && 'p2' in d) {
    const x1 = env.indexToX(env.timeToIndex(d.p1.time));
    const y1 = env.priceToY(d.p1.price);
    const x2 = env.indexToX(env.timeToIndex(d.p2.time));
    const y2 = d.type === 'hray' ? y1 : env.priceToY(d.p2.price);
    if (Math.hypot(x - x1, y - y1) <= HANDLE_TOL) return { id: d.id, handle: 'p1', drawing: d };
    if (d.type !== 'hray' && Math.hypot(x - x2, y - y2) <= HANDLE_TOL) return { id: d.id, handle: 'p2', drawing: d };

    // Account for ray / hray / extended / extendLeft / extendRight full segment hit-testing
    let sx = x1;
    let sy = y1;
    let ex = x2;
    let ey = y2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len > 0.5 && isTrendlineFamilyType(d.type)) {
      const factor = Math.max(env.plotW * 2, 3200) / len;
      const extRight = d.type === 'ray' || d.type === 'hray' || d.type === 'extended' || Boolean((d as { extendRight?: boolean }).extendRight);
      const extLeft = d.type === 'extended' || Boolean((d as { extendLeft?: boolean }).extendLeft);
      if (extRight) {
        ex = x1 + dx * factor;
        ey = y1 + dy * factor;
      }
      if (extLeft) {
        sx = x1 - dx * factor;
        sy = y1 - dy * factor;
      }
    }

    if (env.distToSegment(x, y, sx, sy, ex, ey) <= HIT_TOL) return { id: d.id, handle: 'move', drawing: d };
    if (!isTrendlineFamilyType(d.type)) {
      const minX = Math.min(x1, x2) - 10;
      const maxX = Math.max(x1, x2) + 10;
      const minY = Math.min(y1, y2) - 10;
      const maxY = Math.max(y1, y2) + 10;
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        return { id: d.id, handle: 'move', drawing: d };
      }
    }
    return null;
  }

  if ('p1' in d) {
    const tx =
      d.type === 'anchored_text' && d.screenXRatio !== undefined
        ? env.plotStartX + d.screenXRatio * env.plotW
        : env.indexToX(env.timeToIndex(d.p1.time));
    const ty =
      d.type === 'anchored_text' && d.screenYRatio !== undefined
        ? d.screenYRatio * env.mainH
        : env.priceToY(d.p1.price);
    if (Math.abs(x - tx) <= 55 && Math.abs(y - ty) <= 32) {
      return { id: d.id, handle: 'move', drawing: d };
    }
  }

  return null;
}

export function applyEditExtendedDrawing(
  orig: DrawingObject,
  handle: string,
  curPt: ChartPoint,
  dt: number,
  dp: number,
  screenRatio?: { xRatio: number; yRatio: number }
): DrawingObject | null {
  if ('points' in orig && Array.isArray(orig.points)) {
    if (handle.startsWith('pt:')) {
      const idx = Number(handle.slice(3));
      return {
        ...orig,
        points: orig.points.map((pt, i) => (i === idx ? curPt : pt)),
      } as DrawingObject;
    }
    return {
      ...orig,
      points: orig.points.map((pt) => ({ time: pt.time + dt, price: pt.price + dp })),
    } as DrawingObject;
  }
  if ('p1' in orig && !('p2' in orig) && orig.type !== 'crossline') {
    if (orig.type === 'anchored_text' && screenRatio) {
      return {
        ...orig,
        p1: curPt,
        screenXRatio: screenRatio.xRatio,
        screenYRatio: screenRatio.yRatio,
      };
    }
    return {
      ...orig,
      p1: { time: orig.p1.time + dt, price: orig.p1.price + dp },
    } as DrawingObject;
  }
  return null;
}
