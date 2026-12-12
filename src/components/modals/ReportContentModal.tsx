import React, { useEffect, useState } from 'react';
import { AlertTriangle, Flag, Loader2, X } from 'lucide-react';
import { t } from '../../i18n/translations';
import type { Language, ReportReason, ReportTargetDraft } from '../../types/market';

interface ReportContentModalProps {
  target: ReportTargetDraft | null;
  onClose: () => void;
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onSubmit: (reason: ReportReason, details: string) => Promise<void>;
  lang: Language;
}

const REPORT_REASONS: { id: ReportReason; labelKey: string }[] = [
  { id: 'abuse', labelKey: 'reportReasonAbuse' },
  { id: 'misleading', labelKey: 'reportReasonMisleading' },
  { id: 'inappropriate', labelKey: 'reportReasonInappropriate' },
  { id: 'spam', labelKey: 'reportReasonSpam' },
  { id: 'scam', labelKey: 'reportReasonScam' },
  { id: 'other', labelKey: 'reportReasonOther' },
];

export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  target,
  onClose,
  isAuthenticated,
  onRequireSignIn,
  onSubmit,
  lang,
}) => {
  const [reason, setReason] = useState<ReportReason>('misleading');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason('misleading');
      setDetails('');
      setErrorMsg(null);
    }
  }, [target]);

  if (!target) return null;

  const targetTypeLabelMap: Record<ReportTargetDraft['targetType'], string> = {
    analysis: t(lang, 'reportTypeAnalysis'),
    comment: t(lang, 'reportTypeComment'),
    indicator: t(lang, 'reportTypeIndicator'),
    group_message: t(lang, 'reportTypeGroupMsg'),
    group_analysis: t(lang, 'reportTypeGroupAnalysis'),
    user: t(lang, 'reportTypeUser'),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmit(reason, details.trim());
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('CANNOT_REPORT_SELF')) {
        setErrorMsg(t(lang, 'reportSelfError'));
      } else {
        setErrorMsg(t(lang, 'authFailedMsg'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {t(lang, 'reportModalTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'cancel')}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2638] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-bold text-rose-500">
                {targetTypeLabelMap[target.targetType]}
              </span>
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                {target.targetAuthorUsername
                  ? `@${target.targetAuthorUsername}`
                  : target.targetAuthorName}
              </span>
            </div>
            {target.targetTitle && (
              <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                {target.targetTitle}
              </div>
            )}
            {target.targetExcerpt && (
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {target.targetExcerpt}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'reportReasonLabel')}
            </label>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((opt) => {
                const selected = reason === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReason(opt.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold text-start flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                        : 'border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span>{t(lang, opt.labelKey)}</span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected ? 'border-rose-500' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selected && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              {t(lang, 'reportDetailsLabel')}
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t(lang, 'reportDetailsPlaceholder')}
              className="w-full p-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-11 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
              <span>{t(lang, 'reportSubmitBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl border border-slate-200 dark:border-[#1E2638] text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t(lang, 'cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
