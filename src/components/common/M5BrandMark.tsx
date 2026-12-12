import React, { useState } from 'react';
import type { Language } from '../../types/market';

export const M5_EMBLEM_SRC = '/src/assets/images/m5_brand_emblem_1797065168487.jpg';
export const M5_HERO_MARKETS_SRC = '/src/assets/images/m5_hero_markets_bg_1797065167911.jpg';
export const M5_DRAGON_WATERMARK_SRC = '/src/assets/images/m5_chart_dragon_watermark_1797065168862.jpg';
export const M5_ACADEMY_CREST_SRC = '/src/assets/images/m5_academy_crest_1797065168903.jpg';

interface M5BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const M5BrandMark: React.FC<M5BrandMarkProps> = ({
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg text-[10px]'
      : size === 'sm'
        ? 'w-9 h-9 rounded-xl text-xs'
        : size === 'lg'
          ? 'w-14 h-14 rounded-2xl text-base'
          : 'w-11 h-11 rounded-xl text-sm';

  if (failed) {
    return (
      <span
        className={`${sizeClass} ${className} bg-gradient-to-br from-[#0E1E42] via-[#173678] to-[#2962FF] border border-sky-400/35 text-white font-black tracking-tight flex items-center justify-center shrink-0 select-none shadow-sm`}
        style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        M-5
      </span>
    );
  }

  return (
    <span
      className={`${sizeClass} ${className} relative overflow-hidden border border-sky-400/30 bg-[#060A13] flex items-center justify-center shrink-0 shadow-sm`}
    >
      <img
        src={M5_EMBLEM_SRC}
        alt="M-5"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover scale-110"
      />
    </span>
  );
};

interface M5HeaderLockupProps {
  lang: Language;
  showSubtitle?: boolean;
  onClick?: () => void;
}

export const M5HeaderLockup: React.FC<M5HeaderLockupProps> = ({
  lang,
  showSubtitle = true,
  onClick,
}) => {
  const inner = (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <M5BrandMark size="sm" />
      <span className="flex flex-col text-start min-w-0 leading-tight">
        <span
          className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          style={{ fontFamily: '"Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif' }}
        >
          {lang === 'ar' ? 'إم-٥ للتداول' : 'M-5'}
        </span>
        {showSubtitle && (
          <span
            dir="ltr"
            className="text-[10px] font-semibold tracking-wider text-sky-600 dark:text-sky-400/90 whitespace-nowrap"
          >
            M-5 TRADING
          </span>
        )}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2962FF] rounded-xl"
      >
        {inner}
      </button>
    );
  }

  return inner;
};
