import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  Flag,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import type {
  BannedUserItem,
  ContentReportItem,
  Language,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from '../../types/market';

interface ModerationPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  reports: ContentReportItem[];
  bannedUsers: BannedUserItem[];
  onDeleteContent: (report: ContentReportItem) => Promise<void>;
  onBanFromReport: (report: ContentReportItem, adminNote: string) => Promise<void>;
  onUpdateReportStatus: (
    reportId: string,
    status: ReportStatus,
    adminNote: string
  ) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onManualBan: (identifier: string, reason: string) => Promise<void>;
  onUnbanUser: (uid: string) => Promise<void>;
  lang: Language;
}

function formatModDate(ts: number, lang: Language): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 16);
  }
}

export const ModerationPanelModal: React.FC<ModerationPanelModalProps> = ({
  isOpen,
  onClose,
  reports,
  bannedUsers,
  onDeleteContent,
  onBanFromReport,
  onUpdateReportStatus,
  onDeleteReport,
  onManualBan,
  onUnbanUser,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'banned'>('reports');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('pending');
  const [notesByReport, setNotesByReport] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [banIdentifier, setBanIdentifier] = useState('');
  const [banReason, setBanReason] = useState('');
  const [manualBanError, setManualBanError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const bannedUidSet = useMemo(
    () => new Set(bannedUsers.map((b) => b.userId)),
    [bannedUsers]
  );

  const pendingCount = useMemo(
    () => reports.filter((r) => r.status === 'pending').length,
    [reports]
  );

  const filteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  if (!isOpen) return null;

  const targetTypeLabel: Record<ReportTargetType, string> = {
    analysis: t(lang, 'reportTypeAnalysis'),
    comment: t(lang, 'reportTypeComment'),
    indicator: t(lang, 'reportTypeIndicator'),
    group_message: t(lang, 'reportTypeGroupMsg'),
    group_analysis: t(lang, 'reportTypeGroupAnalysis'),
    user: t(lang, 'reportTypeUser'),
  };

  const reasonLabel: Record<ReportReason, string> = {
    spam: t(lang, 'reportReasonSpam'),
    abuse: t(lang, 'reportReasonAbuse'),
    misleading: t(lang, 'reportReasonMisleading'),
    inappropriate: t(lang, 'reportReasonInappropriate'),
    scam: t(lang, 'reportReasonScam'),
    other: t(lang, 'reportReasonOther'),
  };

  const handleCopyUid = (uid: string) => {
    try {
      void navigator.clipboard.writeText(uid);
      setCopiedId(uid);
      setTimeout(() => setCopiedId((cur) => (cur === uid ? null : cur)), 1500);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleManualBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const idTrimmed = banIdentifier.trim();
    const reasonTrimmed = banReason.trim();
    if (!idTrimmed || !reasonTrimmed) return;
    setManualBanError(null);
    setBusyKey('manual-ban');
    try {
      await onManualBan(idTrimmed, reasonTrimmed);
      setBanIdentifier('');
      setBanReason('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('USER_NOT_FOUND')) {
        setManualBanError(t(lang, 'adminUserNotFoundToast'));
      } else if (msg.includes('CANNOT_BAN_SELF')) {
        setManualBanError(t(lang, 'reportSelfError'));
      } else {
        setManualBanError(t(lang, 'authFailedMsg'));
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#2962FF]/12 text-[#2962FF] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {t(lang, 'adminPanelTitle')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {t(lang, 'adminPanelSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'cancel')}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Strip + Tabs */}
        <div className="px-5 pt-3 pb-2.5 border-b border-slate-200/80 dark:border-[#1E2638] space-y-3 shrink-0 bg-slate-50/60 dark:bg-[#0E131D]">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'adminPendingBadge')}
              </span>
              <span className="text-base font-extrabold font-mono-tabular text-rose-500">
                {pendingCount}
              </span>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'adminBannedCountLabel')}
              </span>
              <span className="text-base font-extrabold font-mono-tabular text-[#2962FF]">
                {bannedUsers.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'reports'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#1A2130]'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{t(lang, 'adminTabReports')}</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-mono-tabular">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('banned')}
              className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'banned'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#1A2130]'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              <span>{t(lang, 'adminTabBanned')}</span>
              <span className="text-[11px] font-mono-tabular opacity-80">
                ({bannedUsers.length})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'reports' ? (
            <>
              {/* Status Filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {(
                  [
                    { id: 'pending' as const, label: t(lang, 'adminFilterPending') },
                    { id: 'resolved' as const, label: t(lang, 'adminFilterResolved') },
                    { id: 'dismissed' as const, label: t(lang, 'adminFilterDismissed') },
                    { id: 'all' as const, label: t(lang, 'adminFilterAll') },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`h-8 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                      statusFilter === f.id
                        ? 'border-[#2962FF] bg-[#2962FF]/12 text-[#2962FF]'
                        : 'border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredReports.length === 0 ? (
                <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl">
                  <ShieldCheck className="w-8 h-8 mx-auto text-[#089981] opacity-70" />
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {t(lang, 'adminNoReports')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredReports.map((report) => {
                    const isAuthorBanned = bannedUidSet.has(report.targetAuthorId);
                    const noteDraft = notesByReport[report.id] ?? report.adminNote ?? '';
                    const isBusy = busyKey?.startsWith(report.id);
                    const canDeleteTarget = report.targetType !== 'user';

                    return (
                      <article
                        key={report.id}
                        className="rounded-2xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] p-4 space-y-3"
                      >
                        {/* Meta Header */}
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-[#2962FF]/12 text-[#2962FF] text-[11px] font-bold">
                              {targetTypeLabel[report.targetType]}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-500 text-[11px] font-bold">
                              {reasonLabel[report.reason]}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                report.status === 'pending'
                                  ? 'bg-amber-500/15 text-amber-500'
                                  : report.status === 'resolved'
                                    ? 'bg-[#089981]/15 text-[#089981]'
                                    : 'bg-slate-200 dark:bg-[#1E2638] text-slate-500'
                              }`}
                            >
                              {report.status === 'pending'
                                ? t(lang, 'adminFilterPending')
                                : report.status === 'resolved'
                                  ? t(lang, 'adminFilterResolved')
                                  : t(lang, 'adminFilterDismissed')}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono-tabular">
                            {formatModDate(report.createdAt, lang)}
                          </span>
                        </div>

                        {/* Target User + UID */}
                        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-slate-500 dark:text-slate-400">
                              {t(lang, 'reportAgainstPrefix')}:
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {report.targetAuthorName}
                            </span>
                            {report.targetAuthorUsername && (
                              <span dir="ltr" className="text-[#2962FF] font-mono">
                                @{report.targetAuthorUsername}
                              </span>
                            )}
                            {isAuthorBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold">
                                {t(lang, 'adminAlreadyBannedBadge')}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyUid(report.targetAuthorId)}
                            dir="ltr"
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-[10px] font-mono text-slate-500 hover:text-[#2962FF] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>
                              {copiedId === report.targetAuthorId
                                ? 'Copied'
                                : `${report.targetAuthorId.slice(0, 10)}…`}
                            </span>
                          </button>
                        </div>

                        {/* Reported Excerpt */}
                        {(report.targetTitle || report.targetExcerpt || report.details) && (
                          <div className="rounded-xl bg-white dark:bg-[#121722] border border-slate-200/80 dark:border-[#1E2638] p-3 space-y-1">
                            {report.targetTitle && (
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {report.targetTitle}
                              </div>
                            )}
                            {report.targetExcerpt && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                                {report.targetExcerpt}
                              </p>
                            )}
                            {report.details && (
                              <p className="text-[11px] text-amber-600 dark:text-amber-400 pt-1 border-t border-slate-100 dark:border-[#1E2638]">
                                “{report.details}”
                              </p>
                            )}
                          </div>
                        )}

                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t(lang, 'reportByPrefix')}: <strong className="text-slate-700 dark:text-slate-200">{report.reporterName}</strong>
                        </div>

                        {/* Admin Note */}
                        <input
                          type="text"
                          maxLength={400}
                          value={noteDraft}
                          onChange={(e) =>
                            setNotesByReport((prev) => ({
                              ...prev,
                              [report.id]: e.target.value,
                            }))
                          }
                          placeholder={t(lang, 'adminNotePlaceholder')}
                          className="w-full h-9 px-3 rounded-xl text-xs bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
                        />

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                          {canDeleteTarget && (
                            <button
                              type="button"
                              disabled={Boolean(isBusy)}
                              onClick={async () => {
                                setBusyKey(`${report.id}:del`);
                                try {
                                  await onDeleteContent(report);
                                  await onUpdateReportStatus(
                                    report.id,
                                    'resolved',
                                    noteDraft || t(lang, 'adminContentDeletedToast')
                                  );
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              {busyKey === `${report.id}:del` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              <span>{t(lang, 'adminDeleteContentBtn')}</span>
                            </button>
                          )}

                          {!isAuthorBanned && (
                            <button
                              type="button"
                              disabled={Boolean(isBusy)}
                              onClick={async () => {
                                setBusyKey(`${report.id}:ban`);
                                try {
                                  await onBanFromReport(report, noteDraft);
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="h-9 px-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              {busyKey === `${report.id}:ban` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Ban className="w-3.5 h-3.5" />
                              )}
                              <span>{t(lang, 'adminBanUserBtn')}</span>
                            </button>
                          )}

                          {report.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(isBusy)}
                                onClick={async () => {
                                  setBusyKey(`${report.id}:res`);
                                  try {
                                    await onUpdateReportStatus(report.id, 'resolved', noteDraft);
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                                className="h-9 px-3 rounded-xl bg-[#089981]/15 text-[#089981] hover:bg-[#089981]/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{t(lang, 'adminResolveBtn')}</span>
                              </button>

                              <button
                                type="button"
                                disabled={Boolean(isBusy)}
                                onClick={async () => {
                                  setBusyKey(`${report.id}:dis`);
                                  try {
                                    await onUpdateReportStatus(report.id, 'dismissed', noteDraft);
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-[#1E2638] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2638] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{t(lang, 'adminDismissBtn')}</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            disabled={Boolean(isBusy)}
                            onClick={async () => {
                              setBusyKey(`${report.id}:rm`);
                              try {
                                await onDeleteReport(report.id);
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="h-9 px-2.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ms-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t(lang, 'adminDeleteReportBtn')}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {/* Manual Ban Form */}
              <form
                onSubmit={handleManualBanSubmit}
                className="rounded-2xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#0B0E14] p-4 space-y-3"
              >
                <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-rose-500" />
                  <span>{t(lang, 'adminManualBanTitle')}</span>
                </div>

                <input
                  type="text"
                  required
                  maxLength={128}
                  value={banIdentifier}
                  onChange={(e) => setBanIdentifier(e.target.value)}
                  placeholder={t(lang, 'adminBanIdentifierPlaceholder')}
                  className="w-full h-10 px-3 rounded-xl text-xs bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
                />

                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder={t(lang, 'adminBanReasonPlaceholder')}
                  className="w-full p-3 rounded-xl text-xs bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500 resize-none"
                />

                {manualBanError && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-500">
                    {manualBanError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busyKey === 'manual-ban' || !banIdentifier.trim() || !banReason.trim()}
                  className="w-full h-10 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {busyKey === 'manual-ban' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Ban className="w-4 h-4" />
                  )}
                  <span>{t(lang, 'adminBanSubmitBtn')}</span>
                </button>
              </form>

              {/* Banned Accounts Directory */}
              {bannedUsers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#232D42] rounded-2xl">
                  {t(lang, 'adminNoBannedUsers')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {bannedUsers.map((banned) => (
                    <div
                      key={banned.userId}
                      className="rounded-2xl border border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#0B0E14] p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {banned.displayName || 'Trader'}
                          </span>
                          {banned.username && (
                            <span dir="ltr" className="text-xs font-mono text-[#2962FF]">
                              @{banned.username}
                            </span>
                          )}
                          <span dir="ltr" className="text-[10px] font-mono text-slate-400">
                            {banned.userId.slice(0, 12)}…
                          </span>
                        </div>
                        <p className="text-xs text-rose-500 leading-relaxed break-words">
                          {t(lang, 'bannedReasonPrefix')}: {banned.reason}
                        </p>
                        <div className="text-[10px] text-slate-400 font-mono-tabular">
                          {formatModDate(banned.bannedAt, lang)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busyKey === `unban:${banned.userId}`}
                        onClick={async () => {
                          setBusyKey(`unban:${banned.userId}`);
                          try {
                            await onUnbanUser(banned.userId);
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="h-9 px-3 rounded-xl border border-[#089981]/35 bg-[#089981]/10 hover:bg-[#089981]/20 text-[#089981] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {busyKey === `unban:${banned.userId}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" />
                        )}
                        <span>{t(lang, 'adminUnbanBtn')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
