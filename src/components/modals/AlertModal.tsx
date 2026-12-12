import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Language, SymbolMeta } from '../../types/market';
import { t } from '../../i18n/translations';
import { formatPrice } from '../../utils/indicators';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbols: SymbolMeta[];
  defaultSymbol: string;
  defaultPrice?: number | null;
  currentPrices: Record<string, number>;
  onSave: (payload: {
    symbol: string;
    condition: 'above' | 'below';
    targetPrice: number;
    note: string;
  }) => void;
  lang: Language;
}

export const AlertModal: React.FC<AlertModalProps> = ({
  isOpen,
  onClose,
  symbols,
  defaultSymbol,
  defaultPrice = null,
  currentPrices,
  onSave,
  lang,
}) => {
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [priceStr, setPriceStr] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSymbol(defaultSymbol);
      const meta = symbols.find((s) => s.symbol === defaultSymbol);
      const cur = currentPrices[defaultSymbol] ?? meta?.basePrice ?? 100;
      if (defaultPrice !== null && Number.isFinite(defaultPrice)) {
        setPriceStr(String(Number(defaultPrice.toFixed(meta?.precision ?? 2))));
        setCondition(defaultPrice >= cur ? 'above' : 'below');
      } else {
        const suggested = Number((cur * 1.01).toFixed(meta?.precision ?? 2));
        setPriceStr(String(suggested));
        setCondition('above');
      }
      setNote('');
    }
  }, [isOpen, defaultSymbol, defaultPrice, symbols, currentPrices]);

  if (!isOpen) return null;

  const meta = symbols.find((s) => s.symbol === symbol) ?? symbols[0] ?? null;
  const livePrice = currentPrices[symbol] ?? meta?.basePrice ?? 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!meta) return;
    const targetPrice = Number(priceStr);
    if (!Number.isFinite(targetPrice) || targetPrice <= 0) return;
    onSave({ symbol, condition, targetPrice, note: note.trim() });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2638]">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t(lang, 'createAlert')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {!meta ? (
            <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(lang, 'noResults')}
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t(lang, 'symbol')}
                </label>
                <select
                  value={symbol}
                  onChange={(e) => {
                    const nextSym = e.target.value;
                    setSymbol(nextSym);
                    const nextMeta = symbols.find((s) => s.symbol === nextSym);
                    const cur = currentPrices[nextSym] ?? nextMeta?.basePrice ?? 100;
                    setPriceStr(String(Number((cur * 1.01).toFixed(nextMeta?.precision ?? 2))));
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                >
                  {symbols.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.displaySymbol} — {lang === 'ar' ? s.nameAr : s.nameEn}
                    </option>
                  ))}
                </select>
                <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span>{t(lang, 'lastPrice')}:</span>
                  <span dir="ltr" className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                    {formatPrice(livePrice, meta.precision)}
                  </span>
                </div>
              </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCondition('above')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                condition === 'above'
                  ? 'bg-[#089981]/15 border-[#089981] text-[#089981]'
                  : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-400'
              }`}
            >
              {t(lang, 'conditionAbove')}
            </button>
            <button
              type="button"
              onClick={() => setCondition('below')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                condition === 'below'
                  ? 'bg-[#F23645]/15 border-[#F23645] text-[#F23645]'
                  : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-400'
              }`}
            >
              {t(lang, 'conditionBelow')}
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t(lang, 'targetPrice')}
            </label>
            <input
              type="number"
              step="any"
              required
              dir="ltr"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              className="w-full px-3 py-2 font-mono-tabular text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t(lang, 'alertNote')}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: اختراق مقاومة رئيسية' : 'e.g., Key resistance breakout'}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
          </div>
          </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2130] rounded-lg cursor-pointer"
            >
              {t(lang, 'cancel')}
            </button>
            {meta && (
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] rounded-lg cursor-pointer"
              >
                {t(lang, 'saveAlert')}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
