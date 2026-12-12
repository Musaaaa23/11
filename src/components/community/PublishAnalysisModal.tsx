import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { t, TIMEFRAME_SHORT } from '../../i18n/translations';
import { extractCompactChartBars } from '../../services/analysisStore';
import { FALLBACK_SYMBOL_META, getInstantCandles, SYMBOLS_CATALOG } from '../../services/marketData';
import type {
  AnalysisDirection,
  AnalysisVisibility,
  Candle,
  Language,
  Timeframe,
} from '../../types/market';
import { AnalysisChartPreview } from './AnalysisChartPreview';

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W'];

interface PublishAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSymbol: string;
  defaultTimeframe: Timeframe;
  activeCandles: Candle[];
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onPublish: (payload: {
    symbol: string;
    timeframe: Timeframe;
    direction: AnalysisDirection;
    title: string;
    body: string;
    visibility: AnalysisVisibility;
    chartBars: number[];
  }) => Promise<void>;
  lang: Language;
}

export const PublishAnalysisModal: React.FC<PublishAnalysisModalProps> = ({
  isOpen,
  onClose,
  defaultSymbol,
  defaultTimeframe,
  activeCandles,
  isAuthenticated,
  onRequireSignIn,
  onPublish,
  lang,
}) => {
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [timeframe, setTimeframe] = useState<Timeframe>(defaultTimeframe);
  const [direction, setDirection] = useState<AnalysisDirection>('long');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState<AnalysisVisibility>('public');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSymbol(defaultSymbol);
      setTimeframe(defaultTimeframe);
      setDirection('long');
      setTitle('');
      setBody('');
      setVisibility('public');
      setErrorMsg(null);
    }
  }, [isOpen, defaultSymbol, defaultTimeframe]);

  const previewBars = useMemo(() => {
    if (symbol === defaultSymbol && timeframe === defaultTimeframe && activeCandles.length >= 4) {
      return extractCompactChartBars(activeCandles);
    }
    const meta =
      SYMBOLS_CATALOG.find((s) => s.symbol === symbol) ??
      SYMBOLS_CATALOG[0] ??
      FALLBACK_SYMBOL_META;
    const instant = getInstantCandles(meta, timeframe, 60);
    return extractCompactChartBars(instant.candles);
  }, [symbol, timeframe, defaultSymbol, defaultTimeframe, activeCandles]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    if (!title.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onPublish({
        symbol,
        timeframe,
        direction,
        title: title.trim(),
        body: body.trim(),
        visibility,
        chartBars: previewBars,
      });
      onClose();
    } catch {
      setErrorMsg(t(lang, 'authFailedMsg'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t(lang, 'publishAnalysisModalTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {!isAuthenticated && (
            <div className="p-3.5 rounded-2xl border border-[#2962FF]/30 bg-[#2962FF]/5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {t(lang, 'signInCreateAccountSubtitle')}
              </span>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="h-9 px-3 rounded-xl bg-[#2962FF] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t(lang, 'signInCreateAccountBtn')}</span>
              </button>
            </div>
          )}

          {/* Live Chart Preview */}
          <AnalysisChartPreview
            symbol={symbol}
            timeframe={timeframe}
            direction={direction}
            chartBars={previewBars}
            heightClass="h-40"
          />

          {/* Symbol & Timeframe Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {t(lang, 'analysisSymbolLabel')}
              </label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                dir="ltr"
                className="w-full h-10 px-3 rounded-xl text-xs font-mono font-semibold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
              >
                {SYMBOLS_CATALOG.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.displaySymbol} — {lang === 'ar' ? s.nameAr : s.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {t(lang, 'analysisTimeframeLabel')}
              </label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                className="w-full h-10 px-3 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {TIMEFRAME_SHORT[lang][tf]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Direction */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'analysisDirectionLabel')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'long' as AnalysisDirection,
                    label: t(lang, 'dirLongLabel'),
                    icon: <TrendingUp className="w-3.5 h-3.5" />,
                    activeCls: 'border-[#089981] bg-[#089981]/10 text-[#089981]',
                  },
                  {
                    id: 'short' as AnalysisDirection,
                    label: t(lang, 'dirShortLabel'),
                    icon: <TrendingDown className="w-3.5 h-3.5" />,
                    activeCls: 'border-[#F23645] bg-[#F23645]/10 text-[#F23645]',
                  },
                  {
                    id: 'edu' as AnalysisDirection,
                    label: t(lang, 'dirEduLabel'),
                    icon: <GraduationCap className="w-3.5 h-3.5" />,
                    activeCls: 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF]',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDirection(opt.id)}
                  className={`h-10 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    direction === opt.id
                      ? opt.activeCls
                      : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.icon}
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'analysisTitleLabel')}
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, 'analysisTitlePlaceholder')}
              className="w-full h-10 px-3 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
          </div>

          {/* Body */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'analysisBodyLabel')}
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t(lang, 'analysisBodyPlaceholder')}
              className="w-full p-3 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF] resize-none"
            />
          </div>

          {/* Public vs Private Visibility */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'analysisVisibilityLabel')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                  visibility === 'public'
                    ? 'border-[#2962FF] bg-[#2962FF]/10'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Globe className="w-4 h-4 text-[#2962FF]" />
                  <span>{t(lang, 'analysisPublicTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(lang, 'analysisPublicDesc')}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`p-3 rounded-2xl border text-start transition-colors cursor-pointer ${
                  visibility === 'private'
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-200 dark:border-[#1E2638] bg-slate-50 dark:bg-[#0B0E14]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Lock className="w-4 h-4 text-amber-500" />
                  <span>{t(lang, 'analysisPrivateTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(lang, 'analysisPrivateDesc')}
                </p>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !title.trim()}
            className={`w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer ${
              visibility === 'private'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#2962FF] hover:bg-[#1E53E5]'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {visibility === 'private'
                ? t(lang, 'savePrivateAnalysisSubmit')
                : t(lang, 'publishAnalysisSubmit')}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
