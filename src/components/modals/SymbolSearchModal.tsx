import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Check, Plus, Search, X } from 'lucide-react';
import type { AssetCategory, Language, SymbolMeta, TickerQuote } from '../../types/market';
import { t } from '../../i18n/translations';
import { formatPrice } from '../../utils/indicators';
import { InstrumentIcon, ProviderIcon } from '../common/MarketIcons';

interface SymbolSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbols: SymbolMeta[];
  quotes: Record<string, TickerQuote>;
  activeSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  favorites?: string[];
  onToggleFavorite?: (symbol: string) => void;
  initialQuery?: string;
  lang: Language;
}

const CATEGORIES: { id: 'all' | AssetCategory; key: string }[] = [
  { id: 'all', key: 'allAssets' },
  { id: 'stocks', key: 'stocks' },
  { id: 'etfs', key: 'etfsTab' },
  { id: 'futures', key: 'futuresTab' },
  { id: 'forex', key: 'forex' },
  { id: 'crypto', key: 'crypto' },
  { id: 'indices', key: 'indices' },
  { id: 'bonds', key: 'bondsTab' },
  { id: 'economy', key: 'economyTab' },
  { id: 'options', key: 'optionsTab' },
  { id: 'commodities', key: 'commodities' },
];

/** Safe recursive-descent arithmetic evaluator for leading "=" math expressions (no eval/Function). */
function evaluateSafeMathExpression(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().%]+$/.test(cleaned)) return null;
  let pos = 0;

  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (Math.abs(right) < 1e-12) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number | null => {
    if (pos >= cleaned.length) return null;
    if (cleaned[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (cleaned[pos] === '-') {
      pos++;
      const inner = parseFactor();
      return inner === null ? null : -inner;
    }
    let val: number | null = null;
    if (cleaned[pos] === '(') {
      pos++;
      val = parseExpression();
      if (val === null || cleaned[pos] !== ')') return null;
      pos++;
    } else {
      const start = pos;
      let dotCount = 0;
      while (pos < cleaned.length && (/[0-9]/.test(cleaned[pos]) || cleaned[pos] === '.')) {
        if (cleaned[pos] === '.') dotCount++;
        pos++;
      }
      if (pos === start || dotCount > 1) return null;
      const num = Number(cleaned.slice(start, pos));
      if (!Number.isFinite(num)) return null;
      val = num;
    }
    if (pos < cleaned.length && cleaned[pos] === '%') {
      pos++;
      val = val / 100;
    }
    return val;
  };

  const result = parseExpression();
  if (result === null || pos !== cleaned.length || !Number.isFinite(result)) return null;
  return result;
}

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  isOpen,
  onClose,
  symbols,
  quotes,
  activeSymbol,
  onSelectSymbol,
  favorites = [],
  onToggleFavorite,
  initialQuery = '',
  lang,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | AssetCategory>('all');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setHighlightedIdx(0);
      setTimeout(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      }, 20);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const mathResult = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed.startsWith('=')) return null;
    return evaluateSafeMathExpression(trimmed.slice(1));
  }, [query]);

  const filtered = useMemo(() => {
    const raw = query.trim();
    const q = raw.startsWith('=') ? '' : raw.toLowerCase();
    return symbols.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (!q) return true;
      const providerStr = (s.provider ?? s.exchange).toLowerCase();
      const typeStr = (s.instrumentType ?? s.category).toLowerCase();
      return (
        s.symbol.toLowerCase().includes(q) ||
        s.displaySymbol.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.nameAr.includes(raw) ||
        s.exchange.toLowerCase().includes(q) ||
        providerStr.includes(q) ||
        typeStr.includes(q)
      );
    });
  }, [symbols, category, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-6 sm:pt-20 px-2.5 sm:px-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2638]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightedIdx((prev) =>
                  filtered.length > 0 ? Math.min(filtered.length - 1, prev + 1) : 0
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightedIdx((prev) => Math.max(0, prev - 1));
              } else if (e.key === 'Enter' && !query.trim().startsWith('=') && filtered.length > 0) {
                e.preventDefault();
                const picked = filtered[Math.min(highlightedIdx, filtered.length - 1)] ?? filtered[0];
                if (picked) {
                  onSelectSymbol(picked.symbol);
                  onClose();
                }
              }
            }}
            placeholder={t(lang, 'searchPlaceholder')}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2130] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* All 9+ Asset Category Filter Chips */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-200 dark:border-[#1E2638] overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat.id
                  ? 'bg-slate-900 text-white dark:bg-[#2962FF] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 bg-slate-100/80 dark:bg-[#18202F] hover:bg-slate-200/70 dark:hover:bg-[#1E2638]'
              }`}
            >
              {t(lang, cat.key)}
            </button>
          ))}
        </div>

        {/* Optional Live Math Expression Result Banner */}
        {mathResult !== null && (
          <div className="px-4 py-2.5 bg-[#2962FF]/8 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2962FF]">
              <Calculator className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'mathResultLabel')}</span>
            </div>
            <span
              dir="ltr"
              className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100"
            >
              {Number.isInteger(mathResult)
                ? mathResult.toLocaleString('en-US')
                : mathResult.toLocaleString('en-US', { maximumFractionDigits: 6 })}
            </span>
          </div>
        )}

        {/* Instruments List with Liquidity Provider Under Every Symbol */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2638]">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(lang, 'noResults')}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const q = quotes[item.symbol];
              const isSelected = item.symbol === activeSymbol;
              const isHighlighted = idx === highlightedIdx;
              const isFav = favorites.includes(item.symbol);
              const isUp = (q?.changePercent ?? 0) >= 0;
              const providerName = item.provider ?? item.exchange;
              const subtypeLabel = item.instrumentType ?? item.category;

              return (
                <div
                  key={item.symbol}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => {
                    onSelectSymbol(item.symbol);
                    onClose();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSymbol(item.symbol);
                      onClose();
                    }
                  }}
                  className={`w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2962FF]/12'
                      : isHighlighted
                        ? 'bg-slate-100 dark:bg-[#18202F]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#18202F]'
                  }`}
                >
                  {/* Primary: Symbol Emblem + Display Symbol + Name */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <InstrumentIcon
                      symbol={item.symbol}
                      displaySymbol={item.displaySymbol}
                      badgeColor={item.badgeColor}
                      sizeClass="w-9 h-9"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        dir="ltr"
                        className="font-mono-tabular text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate text-start"
                      >
                        {item.displaySymbol}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {lang === 'ar' ? item.nameAr : item.nameEn}
                      </p>
                    </div>
                  </div>

                  {/* Provider Column: Provider Icon + Name & Instrument Type underneath (exact TV layout) */}
                  <div className="flex items-center gap-3 shrink-0">
                    {q && (
                      <div dir="ltr" className="hidden sm:block text-right me-1">
                        <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {formatPrice(q.price, item.precision)}
                        </div>
                        <div
                          className={`font-mono-tabular text-[11px] font-medium ${
                            isUp ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {isUp ? '+' : ''}
                          {q.changePercent.toFixed(2)}%
                        </div>
                      </div>
                    )}

                    <div dir="ltr" className="flex flex-col items-end min-w-[92px]">
                      <div className="flex items-center gap-1.5">
                        <ProviderIcon provider={providerName} sizeClass="w-4 h-4" />
                        <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                          {providerName}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 lowercase mt-0.5">
                        {subtypeLabel}
                      </span>
                    </div>

                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-label={isFav ? 'Remove from watchlist' : 'Add to watchlist'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.symbol);
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          isFav
                            ? 'text-slate-900 dark:text-white bg-slate-100/80 dark:bg-[#1A2130]'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130]'
                        }`}
                      >
                        {isFav ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

