import React, { useRef, useState } from 'react';

export interface WheelOption {
  value: string;
  label: string;
}

interface MobileWheelPickerProps {
  options: WheelOption[];
  value: string;
  onChange: (nextValue: string) => void;
  onTapActive: () => void;
  ariaLabel: string;
  minWidthClass?: string;
}

export const MobileWheelPicker: React.FC<MobileWheelPickerProps> = ({
  options,
  value,
  onChange,
  onTapActive,
  ariaLabel,
  minWidthClass = 'min-w-[74px]',
}) => {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragRef = useRef<{
    active: boolean;
    startY: number;
    accumulated: number;
    moved: boolean;
  }>({ active: false, startY: 0, accumulated: 0, moved: false });

  const safeOptions = options.length > 0 ? options : [{ value, label: value || '—' }];
  const len = safeOptions.length;
  const activeIdx = Math.max(
    0,
    safeOptions.findIndex((o) => o.value === value)
  );

  const prevOpt = len > 1 ? safeOptions[(activeIdx - 1 + len) % len] : null;
  const activeOpt = safeOptions[activeIdx];
  const nextOpt = len > 1 ? safeOptions[(activeIdx + 1) % len] : null;

  const stepBy = (delta: number) => {
    if (len <= 1) return;
    const targetIdx = (activeIdx + (delta % len) + len) % len;
    onChange(safeOptions[targetIdx].value);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startY: e.clientY,
      accumulated: 0,
      moved: false,
    };
    setDragOffsetY(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const STEP_PX = 18;
    const total = dragRef.current.accumulated + dy;
    const steps = Math.trunc(total / STEP_PX);
    if (steps !== 0) {
      // Swiping up (negative dy) advances to next item; swiping down goes to previous item
      stepBy(-steps);
      dragRef.current.startY = e.clientY;
      dragRef.current.accumulated = total - steps * STEP_PX;
      setDragOffsetY(dragRef.current.accumulated * 0.45);
    } else {
      setDragOffsetY(Math.max(-9, Math.min(9, dy * 0.45)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    setDragOffsetY(0);

    if (!wasMoved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      if (relY < rect.height * 0.28 && prevOpt) {
        stepBy(-1);
      } else if (relY > rect.height * 0.72 && nextOpt) {
        stepBy(1);
      } else {
        onTapActive();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (len <= 1) return;
    e.preventDefault();
    stepBy(e.deltaY > 0 ? 1 : -1);
  };

  return (
    <div
      role="listbox"
      aria-label={ariaLabel}
      dir="ltr"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current.active = false;
        setDragOffsetY(0);
      }}
      onWheel={handleWheel}
      className={`relative h-12 ${minWidthClass} max-w-[106px] px-1.5 flex flex-col items-center justify-center overflow-hidden select-none touch-none cursor-ns-resize`}
    >
      {/* Top & bottom subtle vignette masks */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-white dark:from-[#0B0E14] to-transparent z-10" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-gradient-to-t from-white dark:from-[#0B0E14] to-transparent z-10" />

      <div
        className="flex flex-col items-center justify-center transition-transform duration-75 ease-out w-full"
        style={{ transform: `translateY(${dragOffsetY}px)` }}
      >
        <span className="text-[10px] leading-[12px] font-mono-tabular font-medium text-slate-400/75 dark:text-slate-500 truncate max-w-full">
          {prevOpt ? prevOpt.label : '\u00A0'}
        </span>
        <span className="text-[13px] leading-[18px] font-mono-tabular font-bold text-slate-900 dark:text-white truncate max-w-full my-0.5">
          {activeOpt.label}
        </span>
        <span className="text-[10px] leading-[12px] font-mono-tabular font-medium text-slate-400/75 dark:text-slate-500 truncate max-w-full">
          {nextOpt ? nextOpt.label : '\u00A0'}
        </span>
      </div>
    </div>
  );
};
