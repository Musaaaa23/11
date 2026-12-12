import React, { useEffect, useState } from 'react';
import { Flag, Loader2, Send, Trash2, X } from 'lucide-react';
import { t } from '../../i18n/translations';
import { subscribeAnalysisComments } from '../../services/analysisStore';
import type { AnalysisCommentItem, Language, TradingAnalysisItem } from '../../types/market';
import { AccountAvatar } from '../modals/AccountProfileCard';

interface AnalysisCommentsModalProps {
  analysis: TradingAnalysisItem | null;
  currentUid?: string;
  isAdmin?: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onSubmitComment: (analysisId: string, text: string) => Promise<void>;
  onReportComment?: (comment: AnalysisCommentItem) => void;
  onDeleteComment?: (comment: AnalysisCommentItem) => Promise<void>;
  lang: Language;
}

export const AnalysisCommentsModal: React.FC<AnalysisCommentsModalProps> = ({
  analysis,
  currentUid,
  isAdmin,
  onClose,
  isAuthenticated,
  onRequireSignIn,
  onSubmitComment,
  onReportComment,
  onDeleteComment,
  lang,
}) => {
  const [comments, setComments] = useState<AnalysisCommentItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!analysis || analysis.isStarterPick) {
      setComments([]);
      return;
    }
    const unsub = subscribeAnalysisComments(analysis.id, (items) => {
      setComments(items);
    });
    return unsub;
  }, [analysis]);

  if (!analysis) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await onSubmitComment(analysis.id, trimmed);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2638] shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t(lang, 'commentsTitle')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {analysis.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {comments.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'noCommentsYet')}
            </div>
          ) : (
            comments.map((c) => {
              const isMine = Boolean(currentUid && c.authorId === currentUid);
              const canDelete = (isMine || isAdmin) && Boolean(onDeleteComment);
              return (
                <div
                  key={c.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/70 dark:border-[#1E2638]"
                >
                  <AccountAvatar
                    profile={{
                      displayName: c.authorName,
                      username: c.authorUsername,
                      photoURL: c.authorPhotoURL,
                      avatarPreset: c.authorAvatarPreset,
                    }}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {c.authorUsername ? `@${c.authorUsername}` : c.authorName}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!isMine && onReportComment && (
                          <button
                            type="button"
                            onClick={() => onReportComment(c)}
                            title={t(lang, 'reportAction')}
                            className="p-1 rounded-md text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && onDeleteComment && (
                          <button
                            type="button"
                            onClick={() => void onDeleteComment(c)}
                            title={t(lang, 'deleteAnalysisAction')}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed break-words">
                      {c.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-slate-200 dark:border-[#1E2638] bg-white dark:bg-[#121722] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t(lang, 'addCommentPlaceholder')}
            className="flex-1 h-10 px-3 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2638] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2962FF]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="h-10 px-3.5 rounded-xl bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{t(lang, 'sendCommentBtn')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
