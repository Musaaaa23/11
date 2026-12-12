import React from 'react';
import { Keyboard, X } from 'lucide-react';
import type { Language } from '../../types/market';
import { t } from '../../i18n/translations';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

interface ShortcutRow {
  keys: string[];
  label: string;
}

interface ShortcutGroup {
  title: string;
  rows: ShortcutRow[];
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  lang,
}) => {
  if (!isOpen) return null;

  const groups: ShortcutGroup[] = [
    {
      title: t(lang, 'shortcutCatNav'),
      rows: [
        { keys: ['A – Z'], label: t(lang, 'shortcutQuickSymbol') },
        { keys: ['0 – 9'], label: t(lang, 'shortcutQuickTf') },
        { keys: ['Ctrl / ⌘', 'K'], label: t(lang, 'shortcutSearch') },
        { keys: ['/'], label: t(lang, 'shortcutIndicators') },
        { keys: ['Alt', 'G'], label: t(lang, 'shortcutGoToDate') },
        { keys: ['+', '-', '↑', '↓'], label: t(lang, 'shortcutZoom') },
        { keys: ['←', '→'], label: t(lang, 'shortcutPan') },
        { keys: ['Home', 'End'], label: t(lang, 'shortcutHomeEnd') },
        { keys: ['Space'], label: t(lang, 'shortcutNextPrevSym') },
        { keys: ['Shift', '→'], label: t(lang, 'shortcutReplayStep') },
      ],
    },
    {
      title: t(lang, 'shortcutCatDrawings'),
      rows: [
        { keys: ['Alt', 'T'], label: t(lang, 'shortcutTrend') },
        { keys: ['Alt', 'F'], label: t(lang, 'shortcutFib') },
        { keys: ['Alt', 'H'], label: t(lang, 'shortcutHline') },
        { keys: ['Alt', 'J'], label: t(lang, 'shortcutHray') },
        { keys: ['Alt', 'V'], label: t(lang, 'shortcutVline') },
        { keys: ['Alt', 'C'], label: t(lang, 'shortcutCrossline') },
        { keys: ['Alt', 'M'], label: t(lang, 'shortcutMagnet') },
        { keys: ['Alt', 'K'], label: t(lang, 'shortcutLockAll') },
        { keys: ['Alt', 'E'], label: t(lang, 'shortcutHideAll') },
      ],
    },
    {
      title: t(lang, 'shortcutCatScales'),
      rows: [
        { keys: ['Alt', 'R'], label: t(lang, 'shortcutReset') },
        { keys: ['Alt', 'A / L / P'], label: t(lang, 'shortcutAutoLogPct') },
        { keys: ['Shift', 'F'], label: t(lang, 'shortcutFullscreen') },
        { keys: ['Alt', 'S'], label: t(lang, 'shortcutSnapshot') },
        { keys: ['Alt', 'W'], label: t(lang, 'shortcutWatchlist') },
        { keys: ['?'], label: t(lang, 'shortcutsTitle') },
      ],
    },
    {
      title: t(lang, 'shortcutCatActions'),
      rows: [
        { keys: ['Ctrl / ⌘', 'Z / Y'], label: t(lang, 'shortcutUndoRedo') },
        { keys: ['Ctrl / ⌘', 'C / V'], label: t(lang, 'shortcutCopyPaste') },
        { keys: ['Ctrl / ⌘', 'D'], label: t(lang, 'shortcutDuplicate') },
        { keys: ['Del'], label: t(lang, 'shortcutDelete') },
        { keys: ['Alt', 'Q'], label: t(lang, 'shortcutAlert') },
        { keys: ['Shift', 'B / S'], label: t(lang, 'shortcutQuickBuySell') },
        { keys: ['Esc'], label: t(lang, 'shortcutEscape') },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#121722] border border-slate-200 dark:border-[#1E2638] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#2962FF]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'shortcutsTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {groups.map((grp) => (
            <div
              key={grp.title}
              className="rounded-xl border border-slate-200 dark:border-[#1E2638] bg-slate-50/50 dark:bg-[#0B0E14]/50 p-3.5"
            >
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#2962FF] mb-2">
                {grp.title}
              </h3>
              <div className="divide-y divide-slate-200/70 dark:divide-[#1E2638]">
                {grp.rows.map((row) => (
                  <div
                    key={row.label}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {row.label}
                    </span>
                    <div dir="ltr" className="flex items-center gap-1 shrink-0">
                      {row.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-[#151C2C] border border-slate-300 dark:border-[#242E42] font-mono tabular-nums text-[10.5px] font-semibold text-slate-800 dark:text-slate-200 shadow-2xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
