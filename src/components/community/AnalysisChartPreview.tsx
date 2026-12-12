import React, { useMemo } from 'react';
import { GraduationCap, TrendingDown, TrendingUp } from 'lucide-react';
import { SYMBOLS_CATALOG } from '../../services/marketData';
import type { AnalysisDirection, Timeframe } from '../../types/market';

interface AnalysisChartPreviewProps {
  symbol: string;
  timeframe: Timeframe;
  direction: AnalysisDirection;
  chartBars: number[];
  onClick?: () => void;
  heightClass?: string;
}

export const AnalysisChartPreview: React.FC<AnalysisChartPreviewProps> = ({
  symbol,
  timeframe,
  direction,
  chartBars,
  onClick,
  heightClass = 'h-48 sm:h-52',
}) => {
  const meta = useMemo(
    () => SYMBOLS_CATALOG.find((s) => s.symbol === symbol),
    [symbol]
  );

  const candles = useMemo(() => {
    const out: { o: number; h: number; l: number; c: number }[] = [];
    for (let i = 0; i + 3 < chartBars.length; i += 4) {
      out.push({
        o: chartBars[i],
        h: chartBars[i + 1],
        l: chartBars[i + 2],
        c: chartBars[i + 3],
      });
    }
    if (out.length === 0) {
      out.push({ o: 100, h: 102, l: 99, c: 101 });
    }
    return out;
  }, [chartBars]);

  const { minP, maxP } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      if (c.l < min) min = c.l;
      if (c.h > max) max = c.h;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || max === min) {
      return { minP: 99, maxP: 101 };
    }
    const pad = (max - min) * 0.14;
    return { minP: min - pad, maxP: max + pad };
  }, [candles]);

  const W = 360;
  const H = 170;
  const priceY = (p: number) => H - ((p - minP) / Math.max(1e-9, maxP - minP)) * (H - 20) - 10;
  const stepX = (W - 28) / Math.max(1, candles.length);

  const lastCandle = candles[candles.length - 1];
  const lastX = 10 + (candles.length - 1) * stepX + stepX * 0.4;
  const lastY = priceY(lastCandle.c);
  const projX = Math.min(W - 14, lastX + 42);
  const projY =
    direction === 'long'
      ? Math.max(18, lastY - 34)
      : direction === 'short'
        ? Math.min(H - 18, lastY + 34)
        : lastY;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 dark:border-[#232D42] bg-[#F5F7FA] dark:bg-[#0B0F17] ${
        onClick ? 'cursor-pointer group' : ''
      }`}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        {/* Subtle horizontal & vertical chart grid */}
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={`h-${r}`}
            x1={0}
            y1={H * r}
            x2={W}
            y2={H * r}
            stroke="currentColor"
            className="text-slate-200/80 dark:text-[#1D2536]"
            strokeWidth="0.7"
          />
        ))}
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={`v-${r}`}
            x1={W * r}
            y1={0}
            x2={W * r}
            y2={H}
            stroke="currentColor"
            className="text-slate-200/80 dark:text-[#1D2536]"
            strokeWidth="0.7"
          />
        ))}

        {/* Directional zone highlight */}
        {direction !== 'edu' && (
          <rect
            x={Math.max(0, lastX - 18)}
            y={direction === 'long' ? projY : lastY}
            width={Math.min(W - lastX + 18, 68)}
            height={Math.max(12, Math.abs(projY - lastY))}
            fill={direction === 'long' ? 'rgba(8,153,129,0.14)' : 'rgba(242,54,69,0.14)'}
            rx={3}
          />
        )}

        {/* Candles */}
        {candles.map((c, idx) => {
          const x = 10 + idx * stepX;
          const cw = Math.max(2, stepX * 0.62);
          const cx = x + cw / 2;
          const yOpen = priceY(c.o);
          const yClose = priceY(c.c);
          const yHigh = priceY(c.h);
          const yLow = priceY(c.l);
          const isUp = c.c >= c.o;
          const color = isUp ? '#089981' : '#F23645';
          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
          return (
            <g key={idx}>
              <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1" />
              <rect
                x={x}
                y={bodyTop}
                width={cw}
                height={bodyH}
                fill={color}
                rx={0.5}
              />
            </g>
          );
        })}

        {/* Dashed projection line */}
        {direction !== 'edu' && (
          <g>
            <line
              x1={lastX}
              y1={lastY}
              x2={projX}
              y2={projY}
              stroke={direction === 'long' ? '#089981' : '#F23645'}
              strokeWidth="1.6"
              strokeDasharray="3 3"
            />
            <circle
              cx={projX}
              cy={projY}
              r={3}
              fill={direction === 'long' ? '#089981' : '#F23645'}
            />
          </g>
        )}
      </svg>

      {/* Timeframe Chip (Top Left) */}
      <div
        dir="ltr"
        className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#141A26]/90 border border-slate-200/80 dark:border-[#263047] text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 backdrop-blur-xs"
      >
        {timeframe}
      </div>

      {/* Bottom Overlay Badges matching TradingView screenshots */}
      <div
        dir="ltr"
        className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5"
      >
        <span
          className={`w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md ${
            direction === 'long'
              ? 'bg-[#089981]'
              : direction === 'short'
                ? 'bg-[#F23645]'
                : 'bg-[#2962FF]'
          }`}
        >
          {direction === 'long' ? (
            <TrendingUp className="w-4 h-4" />
          ) : direction === 'short' ? (
            <TrendingDown className="w-4 h-4" />
          ) : (
            <GraduationCap className="w-4 h-4" />
          )}
        </span>

        <div className="h-8 pl-2.5 pr-1.5 rounded-full bg-white/95 dark:bg-[#141A26]/95 border border-slate-200/90 dark:border-[#263047] shadow-md flex items-center gap-1.5">
          <span className="text-xs font-bold tracking-tight text-slate-900 dark:text-white font-mono">
            {meta?.displaySymbol ?? symbol}
          </span>
          <span
            className="w-5 h-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0"
            style={{ backgroundColor: meta?.badgeColor ?? '#2962FF' }}
          >
            {symbol.slice(0, 2)}
          </span>
        </div>
      </div>
    </div>
  );
};
