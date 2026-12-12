import React, { useMemo, useRef, useState } from 'react';
import {
  AUTOCOMPLETE_ITEMS,
  tokenizeLine,
  type AutocompleteItem,
  type SyntaxTokenType,
} from './languageDef';

interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  errorLine?: number;
  hasError?: boolean;
  onCursorChange?: (pos: { line: number; col: number }) => void;
  onRunShortcut?: () => void;
  editorRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
}

const TOKEN_CLASSES: Record<SyntaxTokenType, string> = {
  comment: 'text-slate-400 dark:text-slate-500 italic',
  string: 'text-emerald-600 dark:text-emerald-400',
  number: 'text-amber-600 dark:text-amber-300',
  keyword: 'text-purple-600 dark:text-purple-400 font-semibold',
  namespace: 'text-[#2962FF] dark:text-sky-400 font-medium',
  builtin: 'text-rose-600 dark:text-rose-400',
  operator: 'text-slate-500 dark:text-slate-400',
  plain: 'text-slate-900 dark:text-slate-100',
};

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  errorLine,
  hasError,
  onCursorChange,
  onRunShortcut,
  editorRef,
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const [activeLine, setActiveLine] = useState<number>(1);
  const [acQuery, setAcQuery] = useState<string>('');
  const [acPrefixStart, setAcPrefixStart] = useState<number>(0);
  const [acOpen, setAcOpen] = useState<boolean>(false);
  const [acIdx, setAcIdx] = useState<number>(0);

  const lines = useMemo(() => value.split('\n'), [value]);

  const tokenizedLines = useMemo(
    () => lines.map((ln) => tokenizeLine(ln)),
    [lines]
  );

  const suggestions = useMemo<AutocompleteItem[]>(() => {
    if (!acOpen || !acQuery) return [];
    const q = acQuery.toLowerCase();
    return AUTOCOMPLETE_ITEMS.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.insertText.toLowerCase().includes(q)
    ).slice(0, 7);
  }, [acOpen, acQuery]);

  const setRefs = (el: HTMLTextAreaElement | null) => {
    internalRef.current = el;
    if (editorRef) editorRef.current = el;
  };

  const syncScroll = (el: HTMLTextAreaElement) => {
    if (preRef.current) {
      preRef.current.scrollTop = el.scrollTop;
      preRef.current.scrollLeft = el.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = el.scrollTop;
    }
  };

  const updateCursorAndAutocomplete = (el: HTMLTextAreaElement, checkAc = false) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const split = before.split('\n');
    const curLine = split.length;
    const curCol = split[split.length - 1].length + 1;
    setActiveLine(curLine);
    onCursorChange?.({ line: curLine, col: curCol });

    if (checkAc) {
      const m = before.match(/([a-zA-Z_][a-zA-Z0-9_.]*)$/);
      if (m && m[1].length >= 2) {
        setAcQuery(m[1]);
        setAcPrefixStart(pos - m[1].length);
        setAcOpen(true);
        setAcIdx(0);
      } else {
        setAcOpen(false);
      }
    }
  };

  const acceptSuggestion = (item: AutocompleteItem) => {
    const el = internalRef.current;
    if (!el) return;
    const end = el.selectionEnd ?? el.selectionStart ?? value.length;
    const next = value.slice(0, acPrefixStart) + item.insertText + value.slice(end);
    onChange(next);
    setAcOpen(false);
    const nextPos = acPrefixStart + item.insertText.length;
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
      updateCursorAndAutocomplete(el, false);
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRunShortcut?.();
      return;
    }

    if (acOpen && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAcIdx((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAcIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        acceptSuggestion(suggestions[Math.min(acIdx, suggestions.length - 1)]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setAcOpen(false);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? start;
      const next = value.slice(0, start) + '  ' + value.slice(end);
      onChange(next);
      setTimeout(() => {
        el.setSelectionRange(start + 2, start + 2);
        updateCursorAndAutocomplete(el, false);
      }, 0);
      return;
    }

    const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']', '"': '"' };
    if (pairs[e.key] && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
      const el = e.currentTarget;
      const start = el.selectionStart ?? 0;
      const nextChar = value[start];
      if (!nextChar || /[\s)\]},;]/.test(nextChar)) {
        e.preventDefault();
        const close = pairs[e.key];
        const next = value.slice(0, start) + e.key + close + value.slice(start);
        onChange(next);
        setTimeout(() => {
          el.setSelectionRange(start + 1, start + 1);
          updateCursorAndAutocomplete(el, false);
        }, 0);
      }
    }
  };

  return (
    <div dir="ltr" className="relative flex-1 flex min-h-0 bg-white dark:bg-[#0B0E14] font-mono-tabular">
      {/* Line Number Gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-11 py-3 pe-2 text-right select-none overflow-hidden bg-slate-50/80 dark:bg-[#0E131D] border-r border-slate-200 dark:border-[#1E2638] text-xs leading-6 text-slate-400 shrink-0"
      >
        {lines.map((_, idx) => {
          const ln = idx + 1;
          const isErr = Boolean(hasError && errorLine === ln);
          const isActive = ln === activeLine;
          return (
            <div
              key={ln}
              className={`px-1 ${
                isErr
                  ? 'text-[#F23645] font-bold bg-red-500/15'
                  : isActive
                    ? 'text-[#2962FF] font-semibold bg-[#2962FF]/5'
                    : ''
              }`}
            >
              {ln}
            </div>
          );
        })}
      </div>

      {/* Synchronized Highlight Layer + Caret Textarea */}
      <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-0 p-3 text-xs sm:text-[13px] leading-6 whitespace-pre overflow-hidden select-none"
        >
          {tokenizedLines.map((toks, lineIdx) => {
            const ln = lineIdx + 1;
            const isErr = Boolean(hasError && errorLine === ln);
            const isActive = ln === activeLine;
            return (
              <div
                key={lineIdx}
                className={
                  isErr
                    ? 'bg-red-500/10'
                    : isActive
                      ? 'bg-slate-100/70 dark:bg-white/[0.03]'
                      : undefined
                }
              >
                {toks.length === 0 ? (
                  '\u200B'
                ) : (
                  toks.map((tok, ti) => (
                    <span key={ti} className={TOKEN_CLASSES[tok.type]}>
                      {tok.text}
                    </span>
                  ))
                )}
              </div>
            );
          })}
        </pre>

        <textarea
          ref={setRefs}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            onChange(e.target.value);
            updateCursorAndAutocomplete(e.target, true);
            syncScroll(e.target);
          }}
          onClick={(e) => {
            setAcOpen(false);
            updateCursorAndAutocomplete(e.currentTarget, false);
          }}
          onKeyDown={handleKeyDown}
          onKeyUp={(e) => {
            if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
              updateCursorAndAutocomplete(e.currentTarget, false);
            }
          }}
          onScroll={(e) => syncScroll(e.currentTarget)}
          className="relative z-10 w-full h-full p-3 bg-transparent text-transparent caret-slate-900 dark:caret-white selection:bg-[#2962FF]/25 text-xs sm:text-[13px] leading-6 resize-none focus:outline-none overflow-auto whitespace-pre"
        />

        {/* Floating Autocomplete Popup */}
        {acOpen && suggestions.length > 0 && (
          <div className="absolute bottom-2 left-3 right-3 sm:right-auto sm:w-96 z-30 rounded-xl bg-white dark:bg-[#151C2C] border border-slate-200 dark:border-[#242E42] shadow-2xl overflow-hidden">
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2638]">
              {suggestions.map((item, idx) => (
                <button
                  key={item.label + idx}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    acceptSuggestion(item);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-xs cursor-pointer ${
                    idx === acIdx
                      ? 'bg-[#2962FF]/15 text-[#2962FF] dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2234]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">
                      {item.kind}
                    </span>
                    <span className="font-semibold truncate">{item.label}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 truncate max-w-[170px]">
                    {item.detail}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
