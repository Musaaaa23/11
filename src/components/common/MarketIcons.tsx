import React from 'react';

interface InstrumentIconProps {
  symbol: string;
  displaySymbol?: string;
  badgeColor?: string;
  sizeClass?: string;
}

export const InstrumentIcon: React.FC<InstrumentIconProps> = ({
  symbol,
  displaySymbol,
  badgeColor = '#475569',
  sizeClass = 'w-8 h-8',
}) => {
  const norm = (displaySymbol || symbol).toUpperCase();

  // Exact TradingView Gold bars emblem on rich gold circle
  if (norm === 'XAUUSD' || symbol === 'XAUUSD') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ backgroundColor: '#D99B06' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="#FFFFFF">
          {/* Top gold bar */}
          <polygon points="9.2,6.2 14.8,6.2 15.8,10.4 8.2,10.4" />
          {/* Bottom-left gold bar */}
          <polygon points="4.8,12.2 10.6,12.2 11.6,16.8 3.8,16.8" />
          {/* Bottom-right gold bar */}
          <polygon points="13.4,12.2 19.2,12.2 20.2,16.8 12.4,16.8" />
        </svg>
      </span>
    );
  }

  // Exact TradingView Bitcoin emblem on #F7931A orange circle
  if (norm === 'BTCUSDT' || norm === 'BTCUSD' || symbol === 'BTCUSDT') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ backgroundColor: '#F7931A' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="#FFFFFF">
          <g transform="rotate(13 12 12)">
            <path d="M14.7 11.1c.9-.5 1.5-1.3 1.3-2.5-.2-1.5-1.4-2.1-3-2.3V4.4h-1.2v1.8h-1V4.4H9.6v1.9H7.2v1.4h.9c.5 0 .7.2.7.6v7.4c0 .4-.2.6-.7.6h-.9v1.5h2.4v1.9h1.2v-1.9h1v1.9H13v-1.9c2-.2 3.3-1 3.5-2.8.2-1.3-.4-2.3-1.8-2.9zm-3.9-3.4h1.3c.9 0 1.6.4 1.6 1.2s-.7 1.3-1.6 1.3h-1.3V7.7zm1.6 7.8h-1.6v-2.8h1.6c1.1 0 1.8.4 1.8 1.4 0 1-.7 1.4-1.8 1.4z" />
          </g>
        </svg>
      </span>
    );
  }

  // Crude Oil (USOIL / WTI) droplet emblem on dark circle
  if (norm === 'USOIL' || norm === 'WTICOUSD' || symbol === 'USOIL') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ backgroundColor: '#111827' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="#FFFFFF">
          <path d="M12 3.2C12 3.2 6.2 10.3 6.2 14.7C6.2 18 8.8 20.6 12 20.6C15.2 20.6 17.8 18 17.8 14.7C17.8 10.3 12 3.2 12 3.2ZM9.9 16.9C9.1 16.2 8.7 15.1 8.8 14C8.9 13.5 9.6 13.6 9.6 14.1C9.5 14.8 9.8 15.6 10.4 16.1C10.8 16.4 10.3 17.2 9.9 16.9Z" />
        </svg>
      </span>
    );
  }

  const label = norm.replace(/[^A-Z0-9]/g, '').slice(0, 2) || '—';
  return (
    <span
      className={`${sizeClass} rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0`}
      style={{ backgroundColor: badgeColor }}
      aria-hidden="true"
    >
      {label}
    </span>
  );
};

interface ProviderIconProps {
  provider: string;
  sizeClass?: string;
}

export const ProviderIcon: React.FC<ProviderIconProps> = ({
  provider,
  sizeClass = 'w-4 h-4',
}) => {
  const p = provider.trim().toLowerCase();

  // Exact OANDA dark navy circular icon with white chart pulse mark
  if (p === 'oanda') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ backgroundColor: '#001B3A' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" className="w-[70%] h-[70%]" fill="none">
          <path
            d="M3.5 9.2L5.6 13.6L8.2 7.2L10.8 12.6L14.2 5.4V14.2"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  // Exact Binance yellow circular icon with dark diamond emblem
  if (p === 'binance') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ backgroundColor: '#F3BA2F' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="#0B0E14">
          <path d="M12 4.8L8.4 8.4l1.6 1.6L12 8l2 2 1.6-1.6L12 4.8zm-5.6 5.6L4.8 12l1.6 1.6L8 12l-1.6-1.6zm11.2 0L16 12l1.6 1.6L19.2 12l-1.6-1.6zM12 10.4L10.4 12 12 13.6 13.6 12 12 10.4zm0 8.8l3.6-3.6-1.6-1.6-2 2-2-2-1.6 1.6L12 19.2z" />
        </svg>
      </span>
    );
  }

  // NYMEX dark slate circular icon with crisp N mark
  if (p === 'nymex') {
    return (
      <span
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden text-white font-black text-[9px]`}
        style={{ backgroundColor: '#1E293B' }}
        aria-hidden="true"
      >
        NY
      </span>
    );
  }

  const initial = provider.trim().slice(0, 1).toUpperCase() || '·';
  return (
    <span
      className={`${sizeClass} rounded-full bg-slate-600 text-white text-[9px] font-bold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};
